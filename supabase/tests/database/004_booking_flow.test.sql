-- Phase 1: customer details and documents, the auto-approval rules, create_booking and cancel_booking.
begin;
create extension if not exists pgtap with schema extensions;

select plan(34);

insert into auth.users (id, email) values
  ('11111111-1111-4111-a111-111111111111', 'adult@test.local'),
  ('22222222-2222-4222-a222-222222222222', 'young@test.local'),
  ('33333333-3333-4333-a333-333333333333', 'staff@test.local'),
  ('55555555-5555-4555-a555-555555555555', 'abroad@test.local'),
  ('66666666-6666-4666-a666-666666666666', 'nodocs@test.local');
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

insert into public.cars (id, plate, make, model, year, transmission, seats, daily_rate_sen, security_deposit_sen, late_fee_per_hour_sen)
values ('c0000000-0000-4000-a000-000000000001', 'TST 1', 'Perodua', 'Myvi', 2023, 'auto', 5, 12000, 20000, 1500),
       ('c0000000-0000-4000-a000-000000000002', 'TST 2', 'Proton', 'Saga', 2021, 'manual', 5, 9000, 15000, 1000);

-- ---------------------------------------------------------------------------
-- 1. Details and documents: own only
-- ---------------------------------------------------------------------------
reset role; select pg_temp.act_as('11111111-1111-4111-a111-111111111111', 'customer');
select lives_ok(
  $$insert into public.customer_profiles (passport_number, nationality, date_of_birth, passport_expiry, licence_expiry)
    values ('a12 345 678', 'Malaysia', '1990-05-01', '2035-01-01', '2033-01-01')$$,
  'a customer saves their own details');
select is((select passport_number from public.customer_profiles), 'A12345678', 'passport number is stored tidy');
select throws_ok(
  $$insert into public.customer_profiles (user_id, passport_number, nationality, date_of_birth, passport_expiry, licence_expiry)
    values ('22222222-2222-4222-a222-222222222222', 'X1234567', 'Malaysia', '1990-01-01', '2035-01-01', '2033-01-01')$$,
  '42501', null, 'a customer cannot write someone else''s details');
select throws_ok($$update public.customer_profiles set blocked = false$$, '42501', null, 'a customer cannot change the blocked flag');
select lives_ok(
  $$insert into public.customer_documents (kind, storage_path) values
      ('passport', '11111111-1111-4111-a111-111111111111/passport.jpg'),
      ('licence_front', '11111111-1111-4111-a111-111111111111/licence.jpg')$$,
  'a customer records their own documents');
select throws_ok(
  $$insert into public.customer_documents (kind, storage_path) values ('passport', '22222222-2222-4222-a222-222222222222/x.jpg')$$,
  '23514', null, 'a document must sit in the customer''s own folder');
select throws_ok($$delete from public.customer_documents$$, '42501', null, 'customers cannot delete documents');

reset role;
-- The other fixtures' details, written as the database owner.
insert into public.customer_profiles (user_id, passport_number, nationality, date_of_birth, passport_expiry, licence_expiry, licence_foreign) values
  ('22222222-2222-4222-a222-222222222222', 'Y1234567', 'Malaysia', current_date - interval '17 years', '2035-01-01', '2033-01-01', false),
  ('55555555-5555-4555-a555-555555555555', 'Z1234567', 'United Kingdom', '1985-03-03', '2035-01-01', '2033-01-01', true),
  ('66666666-6666-4666-a666-666666666666', 'W1234567', 'Malaysia', '1985-03-03', '2035-01-01', '2029-01-01', false);
insert into public.customer_documents (user_id, kind, storage_path) values
  ('22222222-2222-4222-a222-222222222222', 'passport', '22222222-2222-4222-a222-222222222222/p.jpg'),
  ('22222222-2222-4222-a222-222222222222', 'licence_front', '22222222-2222-4222-a222-222222222222/l.jpg'),
  ('55555555-5555-4555-a555-555555555555', 'passport', '55555555-5555-4555-a555-555555555555/p.jpg'),
  ('55555555-5555-4555-a555-555555555555', 'licence_front', '55555555-5555-4555-a555-555555555555/l.jpg');

select pg_temp.act_as('11111111-1111-4111-a111-111111111111', 'customer');
select is((select count(*)::int from public.customer_profiles), 1, 'a customer sees only their own details');
select is((select count(*)::int from public.customer_documents), 2, 'a customer sees only their own documents');
reset role; select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff');
select is((select count(*)::int from public.customer_profiles where user_id in (
  '11111111-1111-4111-a111-111111111111', '22222222-2222-4222-a222-222222222222', '55555555-5555-4555-a555-555555555555', '66666666-6666-4666-a666-666666666666')),
  4, 'staff see everyone''s details');
reset role;

-- ---------------------------------------------------------------------------
-- 2. The auto-approval rules
-- ---------------------------------------------------------------------------
select is(public.evaluate_auto_approval('11111111-1111-4111-a111-111111111111', '2030-03-01 10:00+08', '2030-03-03 10:00+08'),
  '{}'::text[], 'adult with passport, licence and valid dates: no reasons');
select ok('underage' = any(public.evaluate_auto_approval('22222222-2222-4222-a222-222222222222', now() + interval '1 day', now() + interval '2 days')),
  'under 18 on the pick-up day is flagged');
select ok('foreign_licence_no_idp' = any(public.evaluate_auto_approval('55555555-5555-4555-a555-555555555555', '2030-03-01 10:00+08', '2030-03-02 10:00+08')),
  'a licence from abroad without an IDP is flagged');
select ok(public.evaluate_auto_approval('66666666-6666-4666-a666-666666666666', '2030-03-01 10:00+08', '2030-03-02 10:00+08')
          @> array['missing_passport', 'missing_licence', 'licence_expires'],
  'missing documents and a licence that ends before the return are flagged');
select is(public.evaluate_auto_approval('44444444-4444-4444-a444-444444444444', '2030-03-01 10:00+08', '2030-03-02 10:00+08'),
  '{missing_details}'::text[], 'no details at all: missing_details');
insert into public.customer_documents (user_id, kind, storage_path) values
  ('55555555-5555-4555-a555-555555555555', 'idp', '55555555-5555-4555-a555-555555555555/i.jpg');
select is(public.evaluate_auto_approval('55555555-5555-4555-a555-555555555555', '2030-03-01 10:00+08', '2030-03-02 10:00+08'),
  '{}'::text[], 'with the IDP uploaded, the foreign licence passes');

-- ---------------------------------------------------------------------------
-- 3. create_booking
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$select * from public.create_booking('c0000000-0000-4000-a000-000000000001', '2030-03-01 10:00+08', '2030-03-03 10:00+08')$$,
  '42501', null, 'visitors cannot book');
reset role;

create temp table made (name text primary key, id uuid, ref text, status text, reasons text[]);
grant all on made to authenticated;

select pg_temp.act_as('11111111-1111-4111-a111-111111111111', 'customer');
insert into made select 'A', b.id, b.ref, b.status::text, b.flag_reasons
  from public.create_booking('c0000000-0000-4000-a000-000000000001', '2030-03-01 10:00+08', '2030-03-03 10:00+08') b;
select is((select status from made where name = 'A'), 'confirmed', 'a clean booking is confirmed at once');
reset role;
select results_eq(
  $$select customer_id, days, rental_sen, security_deposit_sen, late_fee_per_hour_sen, payment_method::text
      from public.bookings where id = (select id from made where name = 'A')$$,
  $$values ('11111111-1111-4111-a111-111111111111'::uuid, 2, 24000::bigint, 20000::bigint, 1500::bigint, 'cash'::text)$$,
  'the price is worked out by the database and kept on the booking');

select pg_temp.act_as('55555555-5555-4555-a555-555555555555', 'customer');
select throws_ok($$select * from public.create_booking('c0000000-0000-4000-a000-000000000001', '2030-03-02 10:00+08', '2030-03-04 10:00+08')$$,
  '23P01', 'This car was just booked for those times. Choose another car.', 'an overlapping booking gets a plain message');
select throws_ok($$select * from public.create_booking('c0000000-0000-4000-a000-000000000002', now() - interval '1 day', now() + interval '1 day')$$,
  '22023', null, 'a pick-up in the past is refused');
reset role;

select pg_temp.act_as('22222222-2222-4222-a222-222222222222', 'customer');
insert into made select 'Y', b.id, b.ref, b.status::text, b.flag_reasons
  from public.create_booking('c0000000-0000-4000-a000-000000000002', now() + interval '1 day', now() + interval '2 days') b;
reset role;
select is((select status from made where name = 'Y'), 'flagged', 'an underage customer''s booking waits for staff');
select ok((select 'underage' = any(reasons) from made where name = 'Y'), 'the booking says why it was flagged');

update public.settings set force_manual_approval = true;
select pg_temp.act_as('11111111-1111-4111-a111-111111111111', 'customer');
insert into made select 'M', b.id, b.ref, b.status::text, b.flag_reasons
  from public.create_booking('c0000000-0000-4000-a000-000000000002', '2030-05-01 10:00+08', '2030-05-02 10:00+08') b;
reset role;
select is((select reasons from made where name = 'M'), '{manual_mode}'::text[], 'with manual approval on, every booking is flagged');
update public.settings set force_manual_approval = false;

select pg_temp.act_as('11111111-1111-4111-a111-111111111111', 'customer');
insert into made select 'C', b.id, b.ref, b.status::text, b.flag_reasons
  from public.create_booking('c0000000-0000-4000-a000-000000000002', '2030-06-01 10:00+08', '2030-06-02 10:00+08') b;
select throws_ok($$select * from public.create_booking('c0000000-0000-4000-a000-000000000002', '2030-07-01 10:00+08', '2030-07-02 10:00+08')$$,
  '22023', 'You already have 3 bookings. Cancel one or wait until a rental ends.', 'at most 3 bookings at a time');
reset role;

-- ---------------------------------------------------------------------------
-- 4. cancel_booking
-- ---------------------------------------------------------------------------
select pg_temp.act_as('55555555-5555-4555-a555-555555555555', 'customer');
select throws_ok(format($$select public.cancel_booking(%L)$$, (select id from made where name = 'A')),
  'P0002', null, 'a customer cannot cancel someone else''s booking');
reset role;

select pg_temp.act_as('11111111-1111-4111-a111-111111111111', 'customer');
select lives_ok(format($$select public.cancel_booking(%L)$$, (select id from made where name = 'C')), 'a customer cancels their own booking before pick-up');
reset role;
select results_eq(
  format($$select status::text, cancel_reason::text, cancelled_by from public.bookings where id = %L$$, (select id from made where name = 'C')),
  $$values ('cancelled'::text, 'customer'::text, '11111111-1111-4111-a111-111111111111'::uuid)$$,
  'the cancellation records who and why');
select results_eq(
  format($$select from_status::text, to_status::text from public.booking_events where booking_id = %L order by id$$, (select id from made where name = 'C')),
  $$values (null::text, 'confirmed'::text), ('confirmed', 'cancelled')$$,
  'the booking history shows the cancellation');

select pg_temp.act_as('11111111-1111-4111-a111-111111111111', 'customer');
select throws_ok(format($$select public.cancel_booking(%L)$$, (select id from made where name = 'C')),
  '22023', null, 'a cancelled booking cannot be cancelled again');
reset role;

-- A booking whose pick-up time has passed (written directly, as a running clock would leave it).
insert into public.bookings (id, customer_id, car_id, branch_id, pickup_at, return_at, status, days, daily_rate_sen, rental_sen, security_deposit_sen, late_fee_per_hour_sen)
select 'b0000000-0000-4000-a000-000000000009', '11111111-1111-4111-a111-111111111111', id, branch_id, now() - interval '1 hour', now() + interval '1 day', 'confirmed', 2, 9000, 18000, 15000, 1000
  from public.cars where id = 'c0000000-0000-4000-a000-000000000001';
select pg_temp.act_as('11111111-1111-4111-a111-111111111111', 'customer');
select throws_ok($$select public.cancel_booking('b0000000-0000-4000-a000-000000000009')$$,
  '22023', null, 'after the pick-up time a customer cannot cancel online');
reset role; select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff');
select lives_ok($$select public.cancel_booking('b0000000-0000-4000-a000-000000000009', 'Customer phoned')$$, 'staff can cancel a booking that has not started');
reset role;
select is((select cancel_reason::text from public.bookings where id = 'b0000000-0000-4000-a000-000000000009'), 'staff', 'a staff cancellation is marked as staff');
select pg_temp.act_as('11111111-1111-4111-a111-111111111111', 'customer');
select throws_ok($$select public.evaluate_auto_approval('11111111-1111-4111-a111-111111111111', now(), now() + interval '1 day')$$,
  '42501', null, 'customers cannot call the rules directly; only create_booking uses them');
reset role;

select * from finish();
rollback;
