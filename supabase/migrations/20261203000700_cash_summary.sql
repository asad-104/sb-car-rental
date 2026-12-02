-- Phase 1: the Cash tab's numbers for one day (Malaysia time), from cash_movements only.
--
-- Cash and bank transfers are summed apart: only cash is in the drawer. "Net cash" is cash in minus cash out for
-- the day; the drawer's opening float and the counted close come with Close day (Phase 3). Deposits held is what
-- is still owed back to customers right now, across all days.
--
-- Runs as the caller, so RLS applies: staff see the day, anyone else sees zeros.

create function public.cash_summary(p_day date)
returns table (
  cash_in_sen bigint,
  cash_out_sen bigint,
  net_cash_sen bigint,
  transfer_in_sen bigint,
  transfer_out_sen bigint,
  movements int,
  deposits_held_cash_sen bigint,
  deposits_held_transfer_sen bigint,
  deposits_held int
)
language sql
stable
set search_path = ''
as $$
  with day as (
    select m.*
      from public.cash_movements m
     where m.at >= (p_day::timestamp at time zone 'Asia/Kuala_Lumpur')
       and m.at < ((p_day + 1)::timestamp at time zone 'Asia/Kuala_Lumpur')
  ), held as (
    select d.* from public.security_deposits d where d.returned_at is null and d.amount_sen > 0
  )
  select coalesce(sum(amount_sen) filter (where method = 'cash' and direction = 'in'), 0)::bigint,
         coalesce(sum(amount_sen) filter (where method = 'cash' and direction = 'out'), 0)::bigint,
         coalesce(sum(case when direction = 'in' then amount_sen else -amount_sen end) filter (where method = 'cash'), 0)::bigint,
         coalesce(sum(amount_sen) filter (where method = 'transfer' and direction = 'in'), 0)::bigint,
         coalesce(sum(amount_sen) filter (where method = 'transfer' and direction = 'out'), 0)::bigint,
         count(*)::int,
         (select coalesce(sum(amount_sen), 0) from held where method = 'cash')::bigint,
         (select coalesce(sum(amount_sen), 0) from held where method = 'transfer')::bigint,
         (select count(*) from held)::int
    from day;
$$;

revoke execute on function public.cash_summary(date) from public, anon;
grant execute on function public.cash_summary(date) to authenticated;
