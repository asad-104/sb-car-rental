-- Phase 1: the overdue and no-show jobs, run with a fake clock.
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (id, email) values ('11111111-1111-4111-a111-111111111111', 'cust@test.local');

insert into public.cars (id, plate, make, model, year, transmission, seats, daily_rate_sen, security_deposit_sen, late_fee_per_hour_sen)
select ('c0000000-0000-4000-a000-00000000000' || n)::uuid, 'TST ' || n, 'Perodua', 'Myvi', 2023, 'auto', 5, 12000, 20000, 1500
  from generate_series(1, 6) n;

-- One clock for the whole test: T. Every booking is 1 day long.
--   b1 on_rent,   due back T-59min  -> still inside the free hour
--   b2 on_rent,   due back T-61min  -> overdue
--   b3 confirmed, pick-up T-121min  -> no-show
--   b4 confirmed, pick-up T-119min  -> still has time
--   b5 flagged,   pick-up T-5h      -> never cancelled by the job
--   b6 on_rent,   pick-up T-5h      -> already out, not a no-show
create temp table clock as select date_trunc('minute', now()) + interval '3 days' as t;

insert into public.bookings (id, customer_id, car_id, branch_id, pickup_at, return_at, status, days, daily_rate_sen, rental_sen, security_deposit_sen, late_fee_per_hour_sen, handed_over_at)
select ('b0000000-0000-4000-a000-00000000000' || v.n)::uuid, '11111111-1111-4111-a111-111111111111',
       ('c0000000-0000-4000-a000-00000000000' || v.n)::uuid, public.default_branch_id(),
       v.ret - interval '1 day', v.ret, v.s::public.booking_status, 1, 12000, 12000, 20000, 1500,
       case when v.s = 'on_rent' then v.ret - interval '1 day' end
  from clock c,
       lateral (values
         (1, c.t - interval '59 minutes', 'on_rent'),
         (2, c.t - interval '61 minutes', 'on_rent'),
         (3, c.t - interval '121 minutes' + interval '1 day', 'confirmed'),
         (4, c.t - interval '119 minutes' + interval '1 day', 'confirmed'),
         (5, c.t - interval '5 hours' + interval '1 day', 'flagged'),
         (6, c.t - interval '5 hours' + interval '1 day', 'on_rent')
       ) v(n, ret, s);

-- Apps cannot run the jobs.
select ok(not has_function_privilege('authenticated', 'public.mark_overdue(timestamptz)', 'execute'), 'signed-in users cannot run mark_overdue');
select ok(not has_function_privilege('anon', 'public.no_show_cancel(timestamptz)', 'execute'), 'visitors cannot run no_show_cancel');

-- Overdue
select ok(public.mark_overdue((select t from clock)) >= 1, 'the job reports the cars it marked (other local data may add to the count)');
select is((select status::text from public.bookings where id = 'b0000000-0000-4000-a000-000000000001'), 'on_rent', '59 minutes late is still inside the free hour');
select is((select status::text from public.bookings where id = 'b0000000-0000-4000-a000-000000000002'), 'overdue', '61 minutes late is overdue');
select is(public.mark_overdue((select t from clock)), 0, 'running it again changes nothing');

-- No-show
select ok(public.no_show_cancel((select t from clock)) >= 1, 'the job reports the bookings it cancelled');
select results_eq(
  $$select status::text, cancel_reason::text, cancelled_at = (select t from clock) from public.bookings where id = 'b0000000-0000-4000-a000-000000000003'$$,
  $$values ('cancelled'::text, 'no_show'::text, true)$$,
  '2 h 1 min after pick-up time without the car: cancelled as a no-show');
select is((select status::text from public.bookings where id = 'b0000000-0000-4000-a000-000000000004'), 'confirmed', '1 h 59 min after pick-up time it still waits');
select is((select status::text from public.bookings where id = 'b0000000-0000-4000-a000-000000000005'), 'flagged', 'a booking waiting for approval is never cancelled by the job');
select is((select status::text from public.bookings where id = 'b0000000-0000-4000-a000-000000000006'), 'on_rent', 'a car already handed over is not a no-show');

-- Both jobs are scheduled.
select results_eq(
  $$select jobname::text, schedule::text from cron.job where jobname in ('mark-overdue', 'no-show-cancel') order by jobname$$,
  $$values ('mark-overdue'::text, '*/5 * * * *'::text), ('no-show-cancel', '*/5 * * * *')$$,
  'both jobs run every 5 minutes');

select * from finish();
rollback;
