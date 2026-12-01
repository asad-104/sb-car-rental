-- Phase 1: bookings, the double-booking guard, pricing and the availability search.
--
-- The double-booking guard
--   Every booking stores block_range = [pickup_at, return_at + turnaround). An exclusion
--   constraint refuses two live bookings of the same car whose ranges overlap. Postgres
--   enforces this inside the insert itself, so it holds for any number of simultaneous
--   requests, from any app or job.
--
-- Bookings are never written directly by users. Creating and moving bookings happens only
-- in SECURITY DEFINER RPCs (create_booking, approve, hand over, return, cancel), added in
-- later Phase 1 migrations.

create type public.booking_status as enum (
  'pending_payment',  -- Phase 4 (online payment). Unused while the MVP is cash only.
  'flagged',          -- waiting for staff approval
  'confirmed',
  'on_rent',
  'overdue',
  'returned',
  'closed',
  'cancelled'
);
create type public.payment_status as enum ('unpaid', 'deposit_paid', 'paid', 'refund_due', 'refunded');
create type public.payment_method as enum ('cash', 'online');
create type public.cancel_reason as enum ('no_show', 'customer', 'staff', 'rejected', 'payment_timeout');

-- Statuses that hold the car. Used by the exclusion constraint and the search.
create function public.is_live_booking_status(p_status public.booking_status)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_status in ('pending_payment', 'flagged', 'confirmed', 'on_rent', 'overdue');
$$;

-- ---------------------------------------------------------------------------
-- Pricing rules (pure functions; the apps only display what these return)
-- ---------------------------------------------------------------------------

-- Rental days: 24-hour blocks, minimum 1. Time over the last full day is free if it is
-- shorter than the grace period. With 60 min grace: 24 h 59 min = 1 day, 25 h = 2 days.
create function public.rental_days(p_pickup timestamptz, p_return timestamptz, p_grace_min int)
returns int
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_minutes bigint;
  v_days int;
begin
  if p_return <= p_pickup then
    raise exception 'Return must be after pick-up' using errcode = '22023';
  end if;
  v_minutes := floor(extract(epoch from (p_return - p_pickup)) / 60);
  v_days := (v_minutes / 1440)::int;
  if v_minutes % 1440 >= p_grace_min then
    v_days := v_days + 1;
  end if;
  return greatest(v_days, 1);
end;
$$;

-- Late fee: nothing within the grace period. After it, each started hour past the grace
-- period costs the car's hourly late fee. No cap (owner decision).
-- With 60 min grace: 60 min late = RM 0, 61 min late = 1 hour, 121 min late = 2 hours.
create function public.late_fee_sen(
  p_due timestamptz, p_actual timestamptz, p_fee_per_hour_sen bigint, p_grace_min int
)
returns bigint
language sql
immutable
set search_path = ''
as $$
  select case
    when p_actual <= p_due + make_interval(mins => p_grace_min) then 0::bigint
    else ceil(extract(epoch from (p_actual - p_due - make_interval(mins => p_grace_min))) / 3600)::bigint
         * p_fee_per_hour_sen
  end;
$$;

-- Price of renting a car for a period, from the car's current prices.
create function public.price_booking(p_car_id uuid, p_pickup timestamptz, p_return timestamptz)
returns table (
  days int,
  daily_rate_sen bigint,
  rental_sen bigint,
  security_deposit_sen bigint,
  due_at_pickup_sen bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.days,
         c.daily_rate_sen,
         d.days * c.daily_rate_sen,
         c.security_deposit_sen,
         d.days * c.daily_rate_sen + c.security_deposit_sen
    from public.cars c
   cross join lateral (
     select public.rental_days(p_pickup, p_return, (select s.late_grace_min from public.settings s where s.id = 1)) as days
   ) d
   where c.id = p_car_id and c.is_active;
$$;

-- ---------------------------------------------------------------------------
-- Short booking reference, easy to read over the phone: SB-7F3K2.
-- No 0/O, 1/I/L to avoid mix-ups.
-- ---------------------------------------------------------------------------
create function public.new_booking_ref()
returns text
language sql
volatile
set search_path = ''
as $$
  select 'SB-' || string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
    from generate_series(1, 5);
$$;

-- ---------------------------------------------------------------------------
-- bookings
-- ---------------------------------------------------------------------------
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default public.new_booking_ref(),
  customer_id uuid not null references public.profiles (id),
  car_id uuid not null references public.cars (id),
  branch_id uuid not null references public.branches (id),
  pickup_at timestamptz not null,
  return_at timestamptz not null,
  block_range tstzrange not null,           -- set by trigger: [pickup_at, return_at + turnaround)
  status public.booking_status not null,
  payment_method public.payment_method not null default 'cash',
  payment_status public.payment_status not null default 'unpaid',

  -- Price snapshot taken when booked. Never recomputed from the car's current prices.
  days int not null check (days >= 1),
  daily_rate_sen bigint not null check (daily_rate_sen > 0),
  rental_sen bigint not null check (rental_sen >= 0),
  security_deposit_sen bigint not null check (security_deposit_sen >= 0),
  late_fee_per_hour_sen bigint not null check (late_fee_per_hour_sen >= 0),
  late_fee_sen bigint not null default 0 check (late_fee_sen >= 0),
  damage_fee_sen bigint not null default 0 check (damage_fee_sen >= 0),
  amount_paid_sen bigint not null default 0 check (amount_paid_sen >= 0),

  flag_reasons text[] not null default '{}',
  approved_by uuid references public.profiles (id),
  approved_at timestamptz,
  cancel_reason public.cancel_reason,
  cancel_note text check (char_length(cancel_note) <= 500),
  cancelled_by uuid references public.profiles (id),
  cancelled_at timestamptz,
  handed_over_by uuid references public.profiles (id),
  handed_over_at timestamptz,
  returned_by uuid references public.profiles (id),
  returned_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint bookings_return_after_pickup check (return_at > pickup_at),
  constraint bookings_cancel_has_reason check ((status = 'cancelled') = (cancel_reason is not null)),
  -- THE double-booking guard.
  constraint bookings_no_overlap exclude using gist (car_id with =, block_range with &&)
    where (status in ('pending_payment', 'flagged', 'confirmed', 'on_rent', 'overdue'))
);

comment on table public.bookings is 'Rentals. Written only by RPCs. bookings_no_overlap prevents double bookings.';
comment on column public.bookings.block_range is 'Time the car is held: pickup to return plus the turnaround buffer. Set by trigger.';

create index bookings_status_pickup_idx on public.bookings (status, pickup_at);
create index bookings_status_return_idx on public.bookings (status, return_at);
create index bookings_customer_idx on public.bookings (customer_id, created_at desc);
create index bookings_car_idx on public.bookings (car_id, pickup_at);

create trigger bookings_set_updated_at
before update on public.bookings
for each row execute function public.set_updated_at();

-- block_range can't be a generated column (timestamptz + interval isn't immutable), so a trigger sets it.
-- The turnaround is read from settings at the time the booking is written.
create function public.bookings_set_block_range()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_turnaround int;
begin
  if tg_op = 'INSERT'
     or new.pickup_at is distinct from old.pickup_at
     or new.return_at is distinct from old.return_at then
    select s.turnaround_min into v_turnaround from public.settings s where s.id = 1;
    new.block_range := tstzrange(new.pickup_at, new.return_at + make_interval(mins => coalesce(v_turnaround, 0)), '[)');
  end if;
  return new;
end;
$$;

create trigger bookings_set_block_range
before insert or update of pickup_at, return_at on public.bookings
for each row execute function public.bookings_set_block_range();

-- ---------------------------------------------------------------------------
-- booking_events: history of every status change (who, when, from, to).
-- ---------------------------------------------------------------------------
create table public.booking_events (
  id bigint generated always as identity primary key,
  booking_id uuid not null references public.bookings (id) on delete cascade,
  from_status public.booking_status,
  to_status public.booking_status not null,
  actor_id uuid references public.profiles (id),
  note text,
  created_at timestamptz not null default now()
);

create index booking_events_booking_idx on public.booking_events (booking_id, created_at);

create function public.bookings_log_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.booking_events (booking_id, from_status, to_status, actor_id)
    values (new.id, null, new.status, auth.uid());
  elsif new.status is distinct from old.status then
    insert into public.booking_events (booking_id, from_status, to_status, actor_id, note)
    values (new.id, old.status, new.status, auth.uid(), new.cancel_note);
  end if;
  return new;
end;
$$;

create trigger bookings_log_status
after insert or update of status on public.bookings
for each row execute function public.bookings_log_status();

-- ---------------------------------------------------------------------------
-- RLS: customers read their own bookings, staff read all. No direct writes.
-- ---------------------------------------------------------------------------
alter table public.bookings enable row level security;
alter table public.booking_events enable row level security;

revoke all on public.bookings, public.booking_events from anon, authenticated;
grant select on public.bookings, public.booking_events to authenticated;

create policy "bookings: customer reads own" on public.bookings for select to authenticated
using (customer_id = (select auth.uid()));
create policy "bookings: staff read all" on public.bookings for select to authenticated
using ((select public.is_staff()));

create policy "booking_events: customer reads own" on public.booking_events for select to authenticated
using (exists (select 1 from public.bookings b where b.id = booking_id and b.customer_id = (select auth.uid())));
create policy "booking_events: staff read all" on public.booking_events for select to authenticated
using ((select public.is_staff()));

-- ---------------------------------------------------------------------------
-- search_available_cars: cars free for the whole period, with the price.
-- A car is free when no live booking's range (incl. its turnaround) overlaps
-- [pickup, return + turnaround), and it isn't in the workshop.
-- ---------------------------------------------------------------------------
create function public.search_available_cars(
  p_pickup timestamptz,
  p_return timestamptz,
  p_now timestamptz default now()
)
returns table (
  id uuid,
  make text,
  model text,
  year int,
  transmission public.transmission,
  seats int,
  fuel_type text,
  colour text,
  cover_photo_path text,
  photo_paths text[],
  daily_rate_sen bigint,
  security_deposit_sen bigint,
  late_fee_per_hour_sen bigint,
  days int,
  rental_sen bigint,
  due_at_pickup_sen bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_s public.settings;
  v_days int;
  v_range tstzrange;
begin
  if p_pickup is null or p_return is null then
    raise exception 'Pick-up and return times are required' using errcode = '22023';
  end if;
  if p_pickup < p_now then
    raise exception 'Pick-up time is in the past' using errcode = '22023';
  end if;
  if p_return <= p_pickup then
    raise exception 'Return must be after pick-up' using errcode = '22023';
  end if;
  if p_return > p_pickup + interval '90 days' then
    raise exception 'Rentals longer than 90 days need to be arranged with us directly' using errcode = '22023';
  end if;

  select * into v_s from public.settings s where s.id = 1;
  v_days := public.rental_days(p_pickup, p_return, v_s.late_grace_min);
  v_range := tstzrange(p_pickup, p_return + make_interval(mins => v_s.turnaround_min), '[)');

  return query
  select cc.id, cc.make, cc.model, cc.year, cc.transmission, cc.seats, cc.fuel_type, cc.colour,
         cc.cover_photo_path, cc.photo_paths,
         cc.daily_rate_sen, cc.security_deposit_sen, cc.late_fee_per_hour_sen,
         v_days,
         v_days * cc.daily_rate_sen,
         v_days * cc.daily_rate_sen + cc.security_deposit_sen
    from public.car_catalogue cc
    join public.cars c on c.id = cc.id
   where c.status <> 'maintenance'
     and not exists (
       select 1 from public.bookings b
        where b.car_id = c.id
          and public.is_live_booking_status(b.status)
          and b.block_range && v_range
     )
   order by cc.daily_rate_sen, cc.make, cc.model;
end;
$$;

revoke execute on function public.price_booking(uuid, timestamptz, timestamptz) from public;
revoke execute on function public.search_available_cars(timestamptz, timestamptz, timestamptz) from public;
grant execute on function public.price_booking(uuid, timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.search_available_cars(timestamptz, timestamptz, timestamptz) to anon, authenticated;
