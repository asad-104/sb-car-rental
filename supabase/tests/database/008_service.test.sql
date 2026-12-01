-- Phase 1: send to service flags bookings that need another car; back in service and reassign_car clear them.
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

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

-- Car 1 (Myvi) goes to the workshop. Car 2 (another Myvi) is free. Car 3 (Saga) is booked on the same dates.
insert into public.cars (id, plate, make, model, year, transmission, seats, daily_rate_sen, security_deposit_sen, late_fee_per_hour_sen, odometer_km)
values ('c0000000-0000-4000-a000-000000000001', 'TST 1', 'Perodua', 'Myvi', 2023, 'auto', 5, 12000, 20000, 1500, 18000),
       ('c0000000-0000-4000-a000-000000000002', 'TST 2', 'Perodua', 'Myvi', 2022, 'auto', 5, 11000, 20000, 1500, 25000),
       ('c0000000-0000-4000-a000-000000000003', 'TST 3', 'Proton', 'Saga', 2021, 'manual', 5, 9000, 15000, 1000, 50000);

-- b1: car 1 in 2 days (auto-confirmed). b2: car 1 in 3 weeks (approved earlier, with an old reason).
-- b3: car 1 in 5 days, still waiting for approval (missing passport). b4: car 3, same dates as b1.
insert into public.bookings (id, customer_id, car_id, branch_id, pickup_at, return_at, status, days, daily_rate_sen, rental_sen, security_deposit_sen, late_fee_per_hour_sen, flag_reasons, approved_at)
select v.id, '11111111-1111-4111-a111-111111111111', v.car, c.branch_id, now() + v.p, now() + v.p + interval '2 days', v.s::public.booking_status,
       2, c.daily_rate_sen, 2 * c.daily_rate_sen, c.security_deposit_sen, c.late_fee_per_hour_sen, v.r, v.appr
  from (values
    ('b0000000-0000-4000-a000-000000000001'::uuid, 'c0000000-0000-4000-a000-000000000001'::uuid, interval '2 days',  'confirmed', '{}'::text[],                 null::timestamptz),
    ('b0000000-0000-4000-a000-000000000002'::uuid, 'c0000000-0000-4000-a000-000000000001'::uuid, interval '21 days', 'confirmed', '{missing_passport}'::text[], now() - interval '1 day'),
    ('b0000000-0000-4000-a000-000000000003'::uuid, 'c0000000-0000-4000-a000-000000000001'::uuid, interval '5 days',  'flagged',   '{missing_passport}'::text[], null),
    ('b0000000-0000-4000-a000-000000000004'::uuid, 'c0000000-0000-4000-a000-000000000003'::uuid, interval '2 days',  'confirmed', '{}'::text[],                 null)
  ) v(id, car, p, s, r, appr)
  join public.cars c on c.id = v.car;

-- Send to service for about a week: b1 and b3 are hit, b2 (3 weeks out) is not.
select pg_temp.act_as('11111111-1111-4111-a111-111111111111', 'customer');
select throws_ok($$select public.send_to_service('c0000000-0000-4000-a000-000000000001', 'Brakes', now() + interval '7 days')$$, '42501', null, 'a customer cannot send a car to service');
reset role; select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff');
select throws_ok($$select public.send_to_service('c0000000-0000-4000-a000-000000000001', '', now() + interval '7 days')$$, '22023', null, 'a reason is needed');
select is(public.send_to_service('c0000000-0000-4000-a000-000000000001', 'Brakes squeal', now() + interval '7 days'), 2, 'two bookings need another car');
select throws_ok($$select public.send_to_service('c0000000-0000-4000-a000-000000000001', 'Again')$$, '22023', null, 'a car cannot go to service twice');
reset role;

select is((select status::text from public.cars where id = 'c0000000-0000-4000-a000-000000000001'), 'maintenance', 'the car is in service');
select results_eq(
  $$select id, status::text, flag_reasons from public.bookings where car_id = 'c0000000-0000-4000-a000-000000000001' order by pickup_at$$,
  $$values ('b0000000-0000-4000-a000-000000000001'::uuid, 'flagged'::text, '{car_unavailable}'::text[]),
           ('b0000000-0000-4000-a000-000000000003'::uuid, 'flagged', '{missing_passport,car_unavailable}'::text[]),
           ('b0000000-0000-4000-a000-000000000002'::uuid, 'confirmed', '{missing_passport}'::text[])$$,
  'bookings inside the service time are flagged; one after it is not');
select ok((select count(*) from public.search_available_cars(now() + interval '30 days', now() + interval '31 days') where id = 'c0000000-0000-4000-a000-000000000001') = 0,
  'customers cannot find a car that is in service');

-- Approve is refused while the car is in the workshop.
select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff');
select throws_ok($$select public.approve_booking('b0000000-0000-4000-a000-000000000003')$$, '22023', null, 'a booking cannot be approved onto a car in service');

-- Swap options for b1: car 2 only (car 3 is booked on the same dates), same model first.
select results_eq(
  $$select id, same_model from public.swap_options('b0000000-0000-4000-a000-000000000001') where plate like 'TST %'$$,
  $$values ('c0000000-0000-4000-a000-000000000002'::uuid, true)$$,
  'only free cars are offered, the same model first');
select throws_ok($$select public.reassign_car('b0000000-0000-4000-a000-000000000001', 'c0000000-0000-4000-a000-000000000003')$$, '22023', null, 'a car booked on the same dates cannot be swapped in');
select throws_ok($$select public.reassign_car('b0000000-0000-4000-a000-000000000004', 'c0000000-0000-4000-a000-000000000001')$$, '22023', null, 'a car in service cannot be swapped in');
select lives_ok($$select public.reassign_car('b0000000-0000-4000-a000-000000000001', 'c0000000-0000-4000-a000-000000000002')$$, 'staff swap the car');
select lives_ok($$select public.reassign_car('b0000000-0000-4000-a000-000000000003', 'c0000000-0000-4000-a000-000000000003')$$, 'a booking still waiting for approval can be swapped too');
reset role;

select results_eq(
  $$select car_id, status::text, flag_reasons, daily_rate_sen from public.bookings where id = 'b0000000-0000-4000-a000-000000000001'$$,
  $$values ('c0000000-0000-4000-a000-000000000002'::uuid, 'confirmed'::text, '{}'::text[], 12000::bigint)$$,
  'the swapped booking is confirmed again and keeps its price');
select results_eq(
  $$select status::text, flag_reasons from public.bookings where id = 'b0000000-0000-4000-a000-000000000003'$$,
  $$values ('flagged'::text, '{missing_passport}'::text[])$$,
  'a booking that still needs approval stays waiting');
select ok((select note from public.booking_events where booking_id = 'b0000000-0000-4000-a000-000000000001' order by id desc limit 1) = 'Car changed from TST 1 to TST 2',
  'the car change is in the history');

-- Back in service.
select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff');
select throws_ok($$select public.back_in_service('c0000000-0000-4000-a000-000000000002')$$, '22023', null, 'a car not in service cannot come back');
-- Flag b2 by a second, open-ended visit first, then bring the car back: b2 was approved before, so it is confirmed again.
reset role;
update public.maintenance_windows set closed_at = now() where car_id = 'c0000000-0000-4000-a000-000000000001';
insert into public.maintenance_windows (car_id, reason) values ('c0000000-0000-4000-a000-000000000001', 'Not sure how long');
select is((select status::text from public.bookings where id = 'b0000000-0000-4000-a000-000000000002'), 'flagged', 'an open-ended visit flags later bookings too');
select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff');
select lives_ok($$select public.back_in_service('c0000000-0000-4000-a000-000000000001')$$, 'staff put the car back in service');
reset role;
select results_eq(
  $$select c.status::text, (select count(*) from public.maintenance_windows w where w.car_id = c.id and w.closed_at is null) from public.cars c where c.id = 'c0000000-0000-4000-a000-000000000001'$$,
  $$values ('available'::text, 0::bigint)$$,
  'the car is available and nothing is left open');
select results_eq(
  $$select status::text, flag_reasons from public.bookings where id = 'b0000000-0000-4000-a000-000000000002'$$,
  $$values ('confirmed'::text, '{missing_passport}'::text[])$$,
  'a booking approved before is confirmed again without a new approval');

-- A damaged return opens a maintenance record, which flags the next booking of that car.
update public.bookings set pickup_at = now() - interval '1 hour', return_at = now() + interval '1 day' where id = 'b0000000-0000-4000-a000-000000000004';
select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff');
select public.hand_over('b0000000-0000-4000-a000-000000000004', true, 50100, 'full',
  array['b0000000-0000-4000-a000-000000000004/a.jpg', 'b0000000-0000-4000-a000-000000000004/b.jpg', 'b0000000-0000-4000-a000-000000000004/c.jpg', 'b0000000-0000-4000-a000-000000000004/d.jpg'], 'cash', 18000);
select lives_ok($$select public.mark_returned('b0000000-0000-4000-a000-000000000004', now(), 50200, 'full',
  array['b0000000-0000-4000-a000-000000000004/e.jpg', 'b0000000-0000-4000-a000-000000000004/f.jpg', 'b0000000-0000-4000-a000-000000000004/g.jpg', 'b0000000-0000-4000-a000-000000000004/h.jpg'],
  true, 0, false, 15000, 0, 'Windscreen cracked')$$, 'a damaged car comes back');
reset role;
select results_eq(
  $$select reason, booking_id from public.maintenance_windows where car_id = 'c0000000-0000-4000-a000-000000000003' and closed_at is null$$,
  $$values ('Windscreen cracked'::text, 'b0000000-0000-4000-a000-000000000004'::uuid)$$,
  'a damaged return opens a maintenance record');
select results_eq(
  $$select status::text, 'car_unavailable' = any (flag_reasons) from public.bookings where id = 'b0000000-0000-4000-a000-000000000003'$$,
  $$values ('flagged'::text, true)$$,
  'and flags the next booking of that car for a swap');

select * from finish();
rollback;
