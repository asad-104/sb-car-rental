-- Phase 1: cash_summary adds up one Malaysia day of cash_movements, keeps transfers apart, and only staff see it.
begin;
create extension if not exists pgtap with schema extensions;

select plan(7);

insert into auth.users (id, email) values
  ('11111111-1111-4111-a111-111111111111', 'cust@test.local'),
  ('33333333-3333-4333-a333-333333333333', 'staff@test.local');
update public.profiles set role = 'staff' where id = '33333333-3333-4333-a333-333333333333';

create function pg_temp.act_as(p_uid uuid, p_role text)
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated', 'user_role', p_role, 'aal', 'aal1')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
grant execute on function pg_temp.act_as(uuid, text) to authenticated;

-- A day far in the future so local data never mixes in: 1 June 2030, Malaysia time (UTC+8).
-- Inside the day: 00:00 and 23:59 MYT. Outside: 23:59 the day before and 00:00 the day after.
insert into public.cash_movements (direction, reason, amount_sen, method, at) values
  ('in',  'rental',           24000, 'cash',     '2030-06-01 00:00:00+08'),
  ('in',  'deposit_taken',    20000, 'cash',     '2030-06-01 09:30:00+08'),
  ('in',  'deposit_taken',    15000, 'transfer', '2030-06-01 10:00:00+08'),
  ('out', 'deposit_returned', 17000, 'cash',     '2030-06-01 18:00:00+08'),
  ('in',  'late_fee',          3000, 'cash',     '2030-06-01 23:59:00+08'),
  ('out', 'deposit_returned', 15000, 'transfer', '2030-06-01 20:00:00+08'),
  ('in',  'rental',           99900, 'cash',     '2030-05-31 23:59:00+08'),
  ('in',  'rental',           88800, 'cash',     '2030-06-02 00:00:00+08');

select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff');
select results_eq(
  $$select cash_in_sen, cash_out_sen, net_cash_sen, transfer_in_sen, transfer_out_sen, movements from public.cash_summary('2030-06-01')$$,
  $$values (47000::bigint, 17000::bigint, 30000::bigint, 15000::bigint, 15000::bigint, 6)$$,
  'the day is midnight to midnight in Malaysia, and transfers are kept out of the cash');
select is(
  (select net_cash_sen from public.cash_summary('2030-06-01')),
  (select sum(case when direction = 'in' then amount_sen else -amount_sen end)::bigint from public.cash_movements
    where method = 'cash' and public.myt_date(at) = '2030-06-01'),
  'net cash equals the sum of that day''s cash movements');
select results_eq(
  $$select cash_in_sen, net_cash_sen, movements from public.cash_summary('2030-06-02')$$,
  $$values (88800::bigint, 88800::bigint, 1)$$,
  'the next day starts at midnight');
select results_eq(
  $$select cash_in_sen, cash_out_sen, net_cash_sen, movements from public.cash_summary('2030-07-01')$$,
  $$values (0::bigint, 0::bigint, 0::bigint, 0)$$,
  'a day with nothing shows zeros, not nothing');

-- Deposits held: taken and not yet returned.
reset role;
insert into public.cars (id, plate, make, model, year, transmission, seats, daily_rate_sen, security_deposit_sen, late_fee_per_hour_sen)
values ('c0000000-0000-4000-a000-000000000001', 'TST 1', 'Perodua', 'Myvi', 2023, 'auto', 5, 12000, 20000, 1500);
insert into public.bookings (id, customer_id, car_id, branch_id, pickup_at, return_at, status, days, daily_rate_sen, rental_sen, security_deposit_sen, late_fee_per_hour_sen)
values ('b0000000-0000-4000-a000-000000000001', '11111111-1111-4111-a111-111111111111', 'c0000000-0000-4000-a000-000000000001', public.default_branch_id(),
        '2030-06-01 10:00+08', '2030-06-02 10:00+08', 'on_rent', 1, 12000, 12000, 20000, 1500);
select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff');
create temp table before as select deposits_held_cash_sen, deposits_held from public.cash_summary('2030-06-01');
reset role;
insert into public.security_deposits (booking_id, amount_sen, method) values ('b0000000-0000-4000-a000-000000000001', 20000, 'cash');
select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff');
select results_eq(
  $$select s.deposits_held_cash_sen - b.deposits_held_cash_sen, s.deposits_held - b.deposits_held from public.cash_summary('2030-06-01') s, before b$$,
  $$values (20000::bigint, 1)$$,
  'a deposit taken and not returned counts as held');

-- Customers see nothing.
reset role;
select pg_temp.act_as('11111111-1111-4111-a111-111111111111', 'customer');
select results_eq(
  $$select cash_in_sen, movements from public.cash_summary('2030-06-01')$$,
  $$values (0::bigint, 0)$$,
  'a customer sees no cash');
select is((select count(*) from public.cash_movements), 0::bigint, 'a customer cannot read the cash movements');

select * from finish();
rollback;
