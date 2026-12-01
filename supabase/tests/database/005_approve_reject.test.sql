-- Phase 1: staff approve or reject flagged bookings.
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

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

insert into public.cars (id, plate, make, model, year, transmission, seats, daily_rate_sen, security_deposit_sen, late_fee_per_hour_sen)
values ('c0000000-0000-4000-a000-000000000001', 'TST 1', 'Perodua', 'Myvi', 2023, 'auto', 5, 12000, 20000, 1500);

-- Three flagged bookings and one confirmed, written as create_booking leaves them.
insert into public.bookings (id, customer_id, car_id, branch_id, pickup_at, return_at, status, days, daily_rate_sen, rental_sen, security_deposit_sen, late_fee_per_hour_sen, flag_reasons)
select v.id, '11111111-1111-4111-a111-111111111111', c.id, c.branch_id, v.p, v.r, v.s::public.booking_status, 1, 12000, 12000, 20000, 1500, v.f
  from public.cars c,
       (values ('b0000000-0000-4000-a000-000000000001'::uuid, '2030-01-01 10:00+08'::timestamptz, '2030-01-02 10:00+08'::timestamptz, 'flagged', '{underage}'::text[]),
               ('b0000000-0000-4000-a000-000000000002'::uuid, '2030-02-01 10:00+08', '2030-02-02 10:00+08', 'flagged', '{foreign_licence_no_idp}'),
               ('b0000000-0000-4000-a000-000000000003'::uuid, '2030-03-01 10:00+08', '2030-03-02 10:00+08', 'confirmed', '{}'),
               ('b0000000-0000-4000-a000-000000000004'::uuid, now() - interval '3 hours', now() + interval '1 day', 'flagged', '{manual_mode}')) v(id, p, r, s, f)
 where c.id = 'c0000000-0000-4000-a000-000000000001';

-- Customers cannot decide on their own bookings.
select pg_temp.act_as('11111111-1111-4111-a111-111111111111', 'customer');
select throws_ok($$select public.approve_booking('b0000000-0000-4000-a000-000000000001')$$, '42501', null, 'a customer cannot approve');
select throws_ok($$select public.reject_booking('b0000000-0000-4000-a000-000000000001', 'no')$$, '42501', null, 'a customer cannot reject');
reset role;

select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff');
select lives_ok($$select public.approve_booking('b0000000-0000-4000-a000-000000000001', 'Checked passport at the desk')$$, 'staff approve a flagged booking');
select throws_ok($$select public.approve_booking('b0000000-0000-4000-a000-000000000003')$$, '22023', null, 'a booking that is not flagged cannot be approved');
select throws_ok($$select public.approve_booking('b0000000-0000-4000-a000-000000000004')$$, '22023', null, 'too late to approve once the pick-up time is 2 hours gone');
select throws_ok($$select public.reject_booking('b0000000-0000-4000-a000-000000000002', '')$$, '22023', null, 'a rejection needs a reason');
select lives_ok($$select public.reject_booking('b0000000-0000-4000-a000-000000000002', 'No International Driving Permit')$$, 'staff reject a flagged booking with a reason');
select throws_ok($$select public.reject_booking('b0000000-0000-4000-a000-000000000002', 'again')$$, '22023', null, 'a rejected booking cannot be rejected again');
reset role;

select results_eq(
  $$select status::text, approved_by from public.bookings where id = 'b0000000-0000-4000-a000-000000000001'$$,
  $$values ('confirmed'::text, '33333333-3333-4333-a333-333333333333'::uuid)$$,
  'approval confirms the booking and records who approved it');
select is((select note from public.booking_events where booking_id = 'b0000000-0000-4000-a000-000000000001' and to_status = 'confirmed'),
  'Checked passport at the desk', 'the approval note is kept in the history');
select results_eq(
  $$select status::text, cancel_reason::text, cancel_note, cancelled_by from public.bookings where id = 'b0000000-0000-4000-a000-000000000002'$$,
  $$values ('cancelled'::text, 'rejected'::text, 'No International Driving Permit'::text, '33333333-3333-4333-a333-333333333333'::uuid)$$,
  'rejection cancels with the reason and who rejected it');
select is((select actor_id from public.booking_events where booking_id = 'b0000000-0000-4000-a000-000000000002' and to_status = 'cancelled'),
  '33333333-3333-4333-a333-333333333333'::uuid, 'the history names the staff member');

select * from finish();
rollback;
