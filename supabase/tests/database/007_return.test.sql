-- Phase 1: mark_returned works out the late fee and damage, settles the deposit and closes the booking.
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

insert into auth.users (id, email) values
  ('11111111-1111-4111-a111-111111111111', 'cust@test.local'),
  ('33333333-3333-4333-a333-333333333333', 'staff@test.local'),
  ('44444444-4444-4444-a444-444444444444', 'admin@test.local');
update public.profiles set role = 'staff' where id = '33333333-3333-4333-a333-333333333333';
update public.profiles set role = 'admin' where id = '44444444-4444-4444-a444-444444444444';

create function pg_temp.act_as(p_uid uuid, p_role text, p_aal text default 'aal1')
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated', 'user_role', p_role, 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
grant execute on function pg_temp.act_as(uuid, text, text) to authenticated, anon;

create function pg_temp.photos(p_booking uuid, p_kind text default 'return') returns text[] language sql as $$
  select array[p_booking || '/' || p_kind || '-front.jpg', p_booking || '/' || p_kind || '-back.jpg',
               p_booking || '/' || p_kind || '-left.jpg', p_booking || '/' || p_kind || '-right.jpg'] $$;
grant execute on function pg_temp.photos(uuid, text) to authenticated;

-- Three cars, each handed over on a booking that started yesterday.
--   b1: due back 3 h ago (2 hours past the grace period), cash deposit RM 200, late fee RM 15/h
--   b2: due back tomorrow (returned early, damaged), deposit RM 150 by transfer
--   b3: due back 3 h ago, an admin waives the late fee
insert into public.cars (id, plate, make, model, year, transmission, seats, daily_rate_sen, security_deposit_sen, late_fee_per_hour_sen, odometer_km)
values ('c0000000-0000-4000-a000-000000000001', 'TST 1', 'Perodua', 'Myvi', 2023, 'auto', 5, 12000, 20000, 1500, 18000),
       ('c0000000-0000-4000-a000-000000000002', 'TST 2', 'Proton', 'Saga', 2021, 'manual', 5, 9000, 15000, 1000, 50000),
       ('c0000000-0000-4000-a000-000000000003', 'TST 3', 'Perodua', 'Axia', 2022, 'auto', 5, 8000, 10000, 1000, 30000);

insert into public.bookings (id, customer_id, car_id, branch_id, pickup_at, return_at, status, days, daily_rate_sen, rental_sen, security_deposit_sen, late_fee_per_hour_sen)
select v.id, '11111111-1111-4111-a111-111111111111', v.car, c.branch_id, now() - interval '1 day 3 hours', v.ret, 'confirmed', 1, c.daily_rate_sen, c.daily_rate_sen, c.security_deposit_sen, c.late_fee_per_hour_sen
  from (values ('b0000000-0000-4000-a000-000000000001'::uuid, 'c0000000-0000-4000-a000-000000000001'::uuid, now() - interval '3 hours'),
               ('b0000000-0000-4000-a000-000000000002'::uuid, 'c0000000-0000-4000-a000-000000000002'::uuid, now() + interval '1 day'),
               ('b0000000-0000-4000-a000-000000000003'::uuid, 'c0000000-0000-4000-a000-000000000003'::uuid, now() - interval '3 hours')) v(id, car, ret)
  join public.cars c on c.id = v.car;

select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff');
select public.hand_over('b0000000-0000-4000-a000-000000000001', true, 18100, 'full', pg_temp.photos('b0000000-0000-4000-a000-000000000001', 'handover'), 'cash', 12000);
select public.hand_over('b0000000-0000-4000-a000-000000000002', true, 50100, 'full', pg_temp.photos('b0000000-0000-4000-a000-000000000002', 'handover'), 'transfer', 9000);
select public.hand_over('b0000000-0000-4000-a000-000000000003', true, 30100, 'full', pg_temp.photos('b0000000-0000-4000-a000-000000000003', 'handover'), 'cash', 8000);

-- The quote
select results_eq(
  $$select late_minutes, late_fee_sen, deposit_sen, deposit_method::text, handover_odometer_km from public.return_quote('b0000000-0000-4000-a000-000000000001', now())$$,
  $$values (180, 3000::bigint, 20000::bigint, 'cash'::text, 18100)$$,
  '3 hours late = 2 started hours past the grace period');
select is((select late_fee_sen from public.return_quote('b0000000-0000-4000-a000-000000000002', now())), 0::bigint, 'an early return has no late fee');

-- Refusals (b1: RM 30 late fee comes out of the RM 200 deposit, RM 170 goes back)
reset role; select pg_temp.act_as('11111111-1111-4111-a111-111111111111', 'customer');
select throws_ok($$select public.mark_returned('b0000000-0000-4000-a000-000000000001', now(), 18400, 'full', pg_temp.photos('b0000000-0000-4000-a000-000000000001'), false, 0, false, 17000, 0)$$,
  '42501', null, 'a customer cannot return a car');
reset role; select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff');
select is((select count(*) from public.return_quote('b0000000-0000-4000-a000-000000000001', now())), 1::bigint, 'staff can get a quote');
select throws_ok($$select public.mark_returned('b0000000-0000-4000-a000-000000000001', now(), 18400, 'full', array['b0000000-0000-4000-a000-000000000001/x.jpg'], false, 0, false, 17000, 0)$$,
  '22023', null, 'at least 4 photos');
select throws_ok($$select public.mark_returned('b0000000-0000-4000-a000-000000000001', now(), 18000, 'full', pg_temp.photos('b0000000-0000-4000-a000-000000000001'), false, 0, false, 17000, 0)$$,
  '22023', null, 'the odometer cannot be lower than at pick-up');
select throws_ok($$select public.mark_returned('b0000000-0000-4000-a000-000000000001', now(), 18400, 'full', pg_temp.photos('b0000000-0000-4000-a000-000000000001'), false, 0, true, 20000, 0)$$,
  '42501', null, 'staff cannot waive a late fee');
select throws_ok($$select public.mark_returned('b0000000-0000-4000-a000-000000000001', now(), 18400, 'full', pg_temp.photos('b0000000-0000-4000-a000-000000000001'), false, 5000, false, 12000, 0, 'dent')$$,
  '22023', null, 'a damage charge needs the damage recorded');
select throws_ok($$select public.mark_returned('b0000000-0000-4000-a000-000000000001', now(), 18400, 'full', pg_temp.photos('b0000000-0000-4000-a000-000000000001'), true, 5000, false, 12000, 0)$$,
  '22023', null, 'a damage charge needs a description');
select throws_ok($$select public.mark_returned('b0000000-0000-4000-a000-000000000001', now(), 18400, 'full', pg_temp.photos('b0000000-0000-4000-a000-000000000001'), false, 0, false, 20000, 0)$$,
  '22023', null, 'the amounts must match what the database works out');
select throws_ok($$select public.mark_returned('b0000000-0000-4000-a000-000000000001', now() - interval '2 hours', 18400, 'full', pg_temp.photos('b0000000-0000-4000-a000-000000000001'), false, 0, false, 18500, 0)$$,
  '22023', null, 'the return time cannot be set far back to lower the fee');

-- b1: late, fee taken from the deposit
select lives_ok($$select public.mark_returned('b0000000-0000-4000-a000-000000000001', now(), 18400, 'half', pg_temp.photos('b0000000-0000-4000-a000-000000000001'), false, 0, false, 17000, 0)$$,
  'staff take back a late car');
select throws_ok($$select public.mark_returned('b0000000-0000-4000-a000-000000000001', now(), 18400, 'half', pg_temp.photos('b0000000-0000-4000-a000-000000000001'), false, 0, false, 17000, 0)$$,
  '22023', null, 'a car cannot be returned twice');

-- b2: early, damaged: RM 250 damage, the RM 150 transfer deposit covers part, RM 100 paid in cash
select lives_ok($$select public.mark_returned('b0000000-0000-4000-a000-000000000002', now(), 50300, 'quarter', pg_temp.photos('b0000000-0000-4000-a000-000000000002'), true, 25000, false, 0, 10000, 'Cracked wing mirror, left side')$$,
  'a damaged car comes back with a charge larger than the deposit');

-- b3: an admin with MFA waives the late fee
reset role; select pg_temp.act_as('44444444-4444-4444-a444-444444444444', 'admin', 'aal2');
select lives_ok($$select public.mark_returned('b0000000-0000-4000-a000-000000000003', now(), 30300, 'full', pg_temp.photos('b0000000-0000-4000-a000-000000000003'), false, 0, true, 10000, 0)$$,
  'an admin can waive a late fee');
reset role;

select results_eq(
  $$select status::text, late_fee_sen, damage_fee_sen, amount_paid_sen, returned_by from public.bookings where id = 'b0000000-0000-4000-a000-000000000001'$$,
  $$values ('closed'::text, 3000::bigint, 0::bigint, 15000::bigint, '33333333-3333-4333-a333-333333333333'::uuid)$$,
  'the late booking is closed with its late fee paid');
select results_eq(
  $$select status::text, odometer_km from public.cars where id = 'c0000000-0000-4000-a000-000000000001'$$,
  $$values ('available'::text, 18400)$$,
  'the car is available again with the new odometer reading');
select results_eq(
  $$select returned_sen, deducted_sen, deduction_reason from public.security_deposits where booking_id = 'b0000000-0000-4000-a000-000000000001'$$,
  $$values (17000::bigint, 3000::bigint, 'late fee'::text)$$,
  'the late fee came out of the deposit');
select results_eq(
  $$select direction::text, reason::text, amount_sen, method::text from public.cash_movements where booking_id = 'b0000000-0000-4000-a000-000000000001' and at > now() - interval '1 second' and reason = 'deposit_returned'$$,
  $$values ('out'::text, 'deposit_returned'::text, 17000::bigint, 'cash'::text)$$,
  'the rest of the deposit left the drawer in cash');
select results_eq(
  $$select c.status::text, b.damage_fee_sen, i.has_damage from public.bookings b join public.cars c on c.id = b.car_id join public.inspections i on i.booking_id = b.id and i.kind = 'return' where b.id = 'b0000000-0000-4000-a000-000000000002'$$,
  $$values ('maintenance'::text, 25000::bigint, true)$$,
  'a damaged car goes to maintenance');
select results_eq(
  $$select reason::text, amount_sen, method::text from public.cash_movements where booking_id = 'b0000000-0000-4000-a000-000000000002' and reason in ('damage', 'deposit_returned')$$,
  $$values ('damage'::text, 10000::bigint, 'cash'::text)$$,
  'only the part not covered by the deposit is paid in cash, and nothing goes back');
select results_eq(
  $$select b.late_fee_sen, d.returned_sen from public.bookings b join public.security_deposits d on d.booking_id = b.id where b.id = 'b0000000-0000-4000-a000-000000000003'$$,
  $$values (0::bigint, 10000::bigint)$$,
  'a waived late fee leaves the whole deposit to give back');

select * from finish();
rollback;
