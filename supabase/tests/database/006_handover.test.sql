-- Phase 1: hand_over records the inspection, the deposit and the cash, and puts the booking and car on rent.
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

insert into auth.users (id, email) values
  ('11111111-1111-4111-a111-111111111111', 'cust@test.local'),
  ('33333333-3333-4333-a333-333333333333', 'staff@test.local');
update public.profiles set role = 'staff' where id = '33333333-3333-4333-a333-333333333333';

create function pg_temp.act_as(p_uid uuid, p_role text, p_aal text default 'aal1')
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated', 'user_role', p_role, 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
grant execute on function pg_temp.act_as(uuid, text, text) to authenticated, anon;

insert into public.cars (id, plate, make, model, year, transmission, seats, daily_rate_sen, security_deposit_sen, late_fee_per_hour_sen, odometer_km)
values ('c0000000-0000-4000-a000-000000000001', 'TST 1', 'Perodua', 'Myvi', 2023, 'auto', 5, 12000, 20000, 1500, 18000),
       ('c0000000-0000-4000-a000-000000000002', 'TST 2', 'Proton', 'Saga', 2021, 'manual', 5, 9000, 15000, 1000, 50000);

insert into public.bookings (id, customer_id, car_id, branch_id, pickup_at, return_at, status, days, daily_rate_sen, rental_sen, security_deposit_sen, late_fee_per_hour_sen)
select v.id, '11111111-1111-4111-a111-111111111111', v.car, c.branch_id, now() + interval '1 hour', now() + interval '2 days', v.s::public.booking_status, 2, c.daily_rate_sen, 2 * c.daily_rate_sen, c.security_deposit_sen, c.late_fee_per_hour_sen
  from (values ('b0000000-0000-4000-a000-000000000001'::uuid, 'c0000000-0000-4000-a000-000000000001'::uuid, 'confirmed'),
               ('b0000000-0000-4000-a000-000000000002'::uuid, 'c0000000-0000-4000-a000-000000000002'::uuid, 'flagged')) v(id, car, s)
  join public.cars c on c.id = v.car;

create function pg_temp.photos(p_booking uuid) returns text[] language sql as $$
  select array[p_booking || '/front.jpg', p_booking || '/back.jpg', p_booking || '/left.jpg', p_booking || '/right.jpg'] $$;
grant execute on function pg_temp.photos(uuid) to authenticated;

-- Refusals
select pg_temp.act_as('11111111-1111-4111-a111-111111111111', 'customer');
select throws_ok($$select public.hand_over('b0000000-0000-4000-a000-000000000001', true, 18100, 'full', pg_temp.photos('b0000000-0000-4000-a000-000000000001'), 'cash', 24000)$$,
  '42501', null, 'a customer cannot hand over');
reset role; select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff');
select throws_ok($$select public.hand_over('b0000000-0000-4000-a000-000000000002', true, 50100, 'full', pg_temp.photos('b0000000-0000-4000-a000-000000000002'), 'cash', 18000)$$,
  '22023', null, 'a flagged booking cannot be handed over');
select throws_ok($$select public.hand_over('b0000000-0000-4000-a000-000000000001', false, 18100, 'full', pg_temp.photos('b0000000-0000-4000-a000-000000000001'), 'cash', 24000)$$,
  '22023', null, 'the documents must be checked');
select throws_ok($$select public.hand_over('b0000000-0000-4000-a000-000000000001', true, 18100, 'full', array['b0000000-0000-4000-a000-000000000001/front.jpg'], 'cash', 24000)$$,
  '22023', null, 'at least 4 photos');
select throws_ok($$select public.hand_over('b0000000-0000-4000-a000-000000000001', true, 18100, 'full', pg_temp.photos('b0000000-0000-4000-a000-000000000002'), 'cash', 24000)$$,
  '22023', null, 'photos must be in this booking''s folder');
select throws_ok($$select public.hand_over('b0000000-0000-4000-a000-000000000001', true, 17000, 'full', pg_temp.photos('b0000000-0000-4000-a000-000000000001'), 'cash', 24000)$$,
  '22023', null, 'the odometer cannot go backwards');
select throws_ok($$select public.hand_over('b0000000-0000-4000-a000-000000000001', true, 18100, 'full', pg_temp.photos('b0000000-0000-4000-a000-000000000001'), 'cash', 20000)$$,
  '22023', null, 'the cash must match the rental due');

-- The handover
select lives_ok($$select public.hand_over('b0000000-0000-4000-a000-000000000001', true, 18100, 'three_quarters', pg_temp.photos('b0000000-0000-4000-a000-000000000001'), 'cash', 24000, 'Small scratch rear bumper, already there')$$,
  'staff hand over a confirmed car');
select throws_ok($$select public.hand_over('b0000000-0000-4000-a000-000000000001', true, 18100, 'full', pg_temp.photos('b0000000-0000-4000-a000-000000000001'), 'cash', 24000)$$,
  '22023', null, 'a car cannot be handed over twice');
reset role;

select results_eq(
  $$select status::text, payment_status::text, amount_paid_sen, handed_over_by from public.bookings where id = 'b0000000-0000-4000-a000-000000000001'$$,
  $$values ('on_rent'::text, 'paid'::text, 24000::bigint, '33333333-3333-4333-a333-333333333333'::uuid)$$,
  'the booking is on rent and paid');
select results_eq(
  $$select status::text, odometer_km from public.cars where id = 'c0000000-0000-4000-a000-000000000001'$$,
  $$values ('on_rent'::text, 18100)$$,
  'the car is on rent with the new odometer reading');
select results_eq(
  $$select odometer_km, fuel::text, cardinality(photo_paths), notes from public.inspections where booking_id = 'b0000000-0000-4000-a000-000000000001' and kind = 'handover'$$,
  $$values (18100, 'three_quarters'::text, 4, 'Small scratch rear bumper, already there'::text)$$,
  'the handover inspection is kept');
select results_eq(
  $$select reason::text, amount_sen, method::text from public.cash_movements where booking_id = 'b0000000-0000-4000-a000-000000000001' order by reason::text$$,
  $$values ('deposit_taken'::text, 20000::bigint, 'cash'::text), ('rental', 24000, 'cash')$$,
  'the rental and the deposit go into the cash drawer');
select is((select amount_sen from public.security_deposits where booking_id = 'b0000000-0000-4000-a000-000000000001'), 20000::bigint, 'the deposit is recorded');

-- A deposit paid by bank transfer is recorded as such.
update public.bookings set status = 'confirmed' where id = 'b0000000-0000-4000-a000-000000000002';
select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff');
select lives_ok($$select public.hand_over('b0000000-0000-4000-a000-000000000002', true, 50100, 'full', pg_temp.photos('b0000000-0000-4000-a000-000000000002'), 'transfer', 18000)$$,
  'a deposit can be taken by bank transfer');
reset role;
select is((select method::text from public.cash_movements where booking_id = 'b0000000-0000-4000-a000-000000000002' and reason = 'deposit_taken'), 'transfer',
  'the transfer is marked so it is not counted as cash in the drawer');

select * from finish();
rollback;
