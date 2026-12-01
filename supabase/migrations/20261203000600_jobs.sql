-- Phase 1: the two jobs that run on their own, every 5 minutes, day and night (one branch, open 24/7).
--
--   mark_overdue   a car still out after its return time plus the free hour (settings.late_grace_min) becomes
--                  `overdue`. It shows on staff Today and on the customer's booking. Messages come in Phase 2.
--   no_show_cancel a confirmed booking not picked up within settings.no_show_grace_min (2 h) of its pick-up time
--                  is cancelled with reason `no_show`, which frees the car. Flagged bookings are never cancelled
--                  automatically (owner decision 7): they wait for a person.
--
-- Both take the time as a parameter so tests can run them with a fake clock. Only the database (pg_cron) runs
-- them; apps cannot call them.

create function public.mark_overdue(p_now timestamptz default now())
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  n int;
begin
  update public.bookings b
     set status = 'overdue'
    from public.settings s
   where s.id = 1
     and b.status = 'on_rent'
     and b.return_at + make_interval(mins => s.late_grace_min) < p_now;
  get diagnostics n = row_count;
  return n;
end;
$$;

create function public.no_show_cancel(p_now timestamptz default now())
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  n int;
begin
  update public.bookings b
     set status = 'cancelled',
         cancel_reason = 'no_show',
         cancelled_at = p_now
    from public.settings s
   where s.id = 1
     and b.status = 'confirmed'
     and b.handed_over_at is null
     and b.pickup_at + make_interval(mins => s.no_show_grace_min) < p_now;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke execute on function public.mark_overdue(timestamptz) from public, anon, authenticated;
revoke execute on function public.no_show_cancel(timestamptz) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Schedule (re-running this migration replaces the jobs instead of adding copies).
-- ---------------------------------------------------------------------------
create extension if not exists pg_cron;

select cron.unschedule(jobid) from cron.job where jobname in ('mark-overdue', 'no-show-cancel');
select cron.schedule('mark-overdue', '*/5 * * * *', 'select public.mark_overdue()');
select cron.schedule('no-show-cancel', '*/5 * * * *', 'select public.no_show_cancel()');
