-- Phase 1: pricing rules, the double-booking guard, booking RLS and the availability search.
begin;
create extension if not exists pgtap with schema extensions;

select plan(36);

insert into auth.users (id, email) values
  ('11111111-1111-4111-a111-111111111111', 'cust-a@test.local'),
  ('22222222-2222-4222-a222-222222222222', 'cust-b@test.local'),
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

-- Fixture cars: 1 and 2 available, 3 in the workshop, 4 retired.
insert into public.cars (id, plate, make, model, year, transmission, seats,
                         daily_rate_sen, security_deposit_sen, late_fee_per_hour_sen, status, is_active)
values
  ('c0000000-0000-4000-a000-000000000001', 'TST 1', 'Perodua', 'Myvi',  2023, 'auto',   5, 12000, 20000, 1500, 'available',   true),
  ('c0000000-0000-4000-a000-000000000002', 'TST 2', 'Proton',  'Saga',  2021, 'manual', 5,  9000, 15000, 1000, 'available',   true),
  ('c0000000-0000-4000-a000-000000000003', 'TST 3', 'Honda',   'City',  2022, 'auto',   5, 15000, 30000, 2000, 'maintenance', true),
  ('c0000000-0000-4000-a000-000000000004', 'TST 4', 'Toyota',  'Vios',  2020, 'auto',   5, 14000, 30000, 2000, 'available',   false);

-- Insert a booking the way the RPCs will, with the price snapshot.
create function pg_temp.book(p_car uuid, p_customer uuid, p_from timestamptz, p_to timestamptz,
                             p_status public.booking_status default 'confirmed')
returns uuid language sql as $$
  insert into public.bookings (customer_id, car_id, branch_id, pickup_at, return_at, status,
                               days, daily_rate_sen, rental_sen, security_deposit_sen, late_fee_per_hour_sen)
  select p_customer, c.id, c.branch_id, p_from, p_to, p_status,
         p.days, p.daily_rate_sen, p.rental_sen, p.security_deposit_sen, c.late_fee_per_hour_sen
    from public.cars c, public.price_booking(c.id, p_from, p_to) p
   where c.id = p_car
  returning id;
$$;

-- ---------------------------------------------------------------------------
-- 1. Rental days: 24 h blocks, 60 min grace, minimum 1
-- ---------------------------------------------------------------------------
select is(public.rental_days('2030-01-10 10:00+08', '2030-01-10 11:00+08', 60), 1, '1 hour = 1 day (minimum)');
select is(public.rental_days('2030-01-10 10:00+08', '2030-01-11 10:00+08', 60), 1, '24 h = 1 day');
select is(public.rental_days('2030-01-10 10:00+08', '2030-01-11 10:59+08', 60), 1, '24 h 59 min = 1 day (grace)');
select is(public.rental_days('2030-01-10 10:00+08', '2030-01-11 11:00+08', 60), 2, '25 h = 2 days');
select is(public.rental_days('2030-01-10 10:00+08', '2030-01-13 10:30+08', 60), 3, '3 days 30 min = 3 days');
select throws_ok($$select public.rental_days('2030-01-10 10:00+08', '2030-01-10 10:00+08', 60)$$,
  '22023', null, 'return must be after pick-up');

-- ---------------------------------------------------------------------------
-- 2. Late fee: free within 60 min, then each started hour, no cap
-- ---------------------------------------------------------------------------
select is(public.late_fee_sen('2030-01-10 10:00+08', '2030-01-10 09:00+08', 1500, 60), 0::bigint, 'early return: no fee');
select is(public.late_fee_sen('2030-01-10 10:00+08', '2030-01-10 11:00+08', 1500, 60), 0::bigint, '60 min late: no fee');
select is(public.late_fee_sen('2030-01-10 10:00+08', '2030-01-10 11:01+08', 1500, 60), 1500::bigint, '61 min late: 1 hour');
select is(public.late_fee_sen('2030-01-10 10:00+08', '2030-01-10 12:01+08', 1500, 60), 3000::bigint, '121 min late: 2 hours');
select is(public.late_fee_sen('2030-01-10 10:00+08', '2030-01-12 11:00+08', 1500, 60), 72000::bigint, '2 days late: 48 hours, no cap');

-- ---------------------------------------------------------------------------
-- 3. Price
-- ---------------------------------------------------------------------------
select results_eq(
  $$select days, rental_sen, security_deposit_sen, due_at_pickup_sen
      from public.price_booking('c0000000-0000-4000-a000-000000000001', '2030-01-10 10:00+08', '2030-01-13 10:00+08')$$,
  $$values (3, 36000::bigint, 20000::bigint, 56000::bigint)$$,
  '3 days of RM 120 + RM 200 deposit = RM 560 at pick-up');
select is(
  (select count(*)::int from public.price_booking('c0000000-0000-4000-a000-000000000004', '2030-01-10 10:00+08', '2030-01-11 10:00+08')),
  0, 'retired cars have no price');

-- ---------------------------------------------------------------------------
-- 4. The double-booking guard (turnaround 120 min)
-- ---------------------------------------------------------------------------
-- Booking A: car 1, 10 Jan 10:00 -> 11 Jan 10:00. Car is held until 11 Jan 12:00.
create temp table ids (name text primary key, id uuid);
insert into ids values ('A', pg_temp.book('c0000000-0000-4000-a000-000000000001', '11111111-1111-4111-a111-111111111111',
                                          '2030-01-10 10:00+08', '2030-01-11 10:00+08'));

select is((select upper(block_range) from public.bookings where id = (select id from ids where name = 'A')),
  '2030-01-11 12:00+08'::timestamptz, 'the car is held until return + 2 h turnaround');
select ok((select ref ~ '^SB-[A-HJKMNP-Z2-9]{5}$' from public.bookings where id = (select id from ids where name = 'A')),
  'booking gets a short readable reference');

select throws_ok(
  $$select pg_temp.book('c0000000-0000-4000-a000-000000000001', '22222222-2222-4222-a222-222222222222',
                        '2030-01-10 18:00+08', '2030-01-12 10:00+08')$$,
  '23P01', null, 'overlapping booking of the same car is refused');
select throws_ok(
  $$select pg_temp.book('c0000000-0000-4000-a000-000000000001', '22222222-2222-4222-a222-222222222222',
                        '2030-01-11 11:00+08', '2030-01-12 11:00+08')$$,
  '23P01', null, 'a booking inside the turnaround buffer is refused');
select throws_ok(
  $$select pg_temp.book('c0000000-0000-4000-a000-000000000001', '22222222-2222-4222-a222-222222222222',
                        '2030-01-10 18:00+08', '2030-01-12 10:00+08', 'flagged')$$,
  '23P01', null, 'a flagged booking also holds the car');
select lives_ok(
  $$insert into ids values ('B', pg_temp.book('c0000000-0000-4000-a000-000000000001', '22222222-2222-4222-a222-222222222222',
                        '2030-01-11 12:00+08', '2030-01-12 12:00+08'))$$,
  'a booking starting right after the turnaround is allowed');
select lives_ok(
  $$select pg_temp.book('c0000000-0000-4000-a000-000000000002', '22222222-2222-4222-a222-222222222222',
                        '2030-01-10 10:00+08', '2030-01-10 20:00+08')$$,
  'another car at the same time is allowed');

update public.bookings set status = 'cancelled', cancel_reason = 'customer'
 where id = (select id from ids where name = 'B');
select lives_ok(
  $$select pg_temp.book('c0000000-0000-4000-a000-000000000001', '11111111-1111-4111-a111-111111111111',
                        '2030-01-11 12:00+08', '2030-01-12 12:00+08')$$,
  'a cancelled booking frees the car');
select throws_ok(
  $$update public.bookings set status = 'cancelled' where id = (select id from ids where name = 'A')$$,
  '23514', null, 'a cancelled booking must have a reason');

select results_eq(
  $$select from_status::text, to_status::text from public.booking_events
     where booking_id = (select id from ids where name = 'B') order by id$$,
  $$values (null::text, 'confirmed'::text), ('confirmed', 'cancelled')$$,
  'status changes are recorded in the booking history');

-- ---------------------------------------------------------------------------
-- 5. Who can see bookings
-- ---------------------------------------------------------------------------
reset role; select pg_temp.act_as('11111111-1111-4111-a111-111111111111', 'customer');
select is((select count(*)::int from public.bookings where customer_id = '11111111-1111-4111-a111-111111111111'), 2,
  'customer sees their own bookings');
select is((select count(*)::int from public.bookings where customer_id <> '11111111-1111-4111-a111-111111111111'), 0,
  'customer sees nobody else''s bookings');
select throws_ok(
  $$insert into public.bookings (customer_id, car_id, branch_id, pickup_at, return_at, status, days,
      daily_rate_sen, rental_sen, security_deposit_sen, late_fee_per_hour_sen)
    values ('11111111-1111-4111-a111-111111111111', 'c0000000-0000-4000-a000-000000000002',
            gen_random_uuid(), '2030-02-01', '2030-02-02', 'confirmed', 1, 1, 1, 0, 0)$$,
  '42501', null, 'customers cannot write bookings directly');
select throws_ok(
  $$update public.bookings set status = 'closed'$$,
  '42501', null, 'customers cannot change booking status');

reset role; select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff');
select is((select count(*)::int from public.bookings where car_id in (
  'c0000000-0000-4000-a000-000000000001', 'c0000000-0000-4000-a000-000000000002')), 4,
  'staff see every booking');
select throws_ok($$update public.bookings set status = 'closed'$$, '42501', null,
  'staff change bookings only through RPCs');
reset role;

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok('select count(*) from public.bookings', '42501', null, 'visitors cannot read bookings');

-- ---------------------------------------------------------------------------
-- 6. Availability search (as a visitor)
-- ---------------------------------------------------------------------------
create function pg_temp.found(p_from timestamptz, p_to timestamptz)
returns text language sql as $$
  select coalesce(string_agg(make, ',' order by make), '')
    from public.search_available_cars(p_from, p_to)
   where id::text like 'c0000000-%';
$$;
grant execute on function pg_temp.found(timestamptz, timestamptz) to anon;

select is(pg_temp.found('2030-01-10 12:00+08', '2030-01-10 13:00+08'), '',
  'both free cars are booked then; workshop and retired cars never show');
select is(pg_temp.found('2030-01-10 21:00+08', '2030-01-10 23:00+08'), '',
  'a car inside its turnaround buffer is hidden (car 2 held until 22:00)');
select is(pg_temp.found('2030-01-10 22:00+08', '2030-01-10 23:00+08'), 'Proton',
  'the car shows again once the turnaround buffer ends');
select is(pg_temp.found('2030-01-20 10:00+08', '2030-01-21 10:00+08'), 'Perodua,Proton',
  'free dates show both available cars');
select is(
  (select due_at_pickup_sen from public.search_available_cars('2030-01-20 10:00+08', '2030-01-22 11:00+08')
    where id = 'c0000000-0000-4000-a000-000000000001'),
  3 * 12000 + 20000::bigint, 'the search shows the total due at pick-up (25 h over 2 days = 3 days)');
select throws_ok(
  $$select * from public.search_available_cars(now() - interval '1 hour', now() + interval '1 day')$$,
  '22023', null, 'searching from a past time is refused');
reset role;

select * from finish();
rollback;
