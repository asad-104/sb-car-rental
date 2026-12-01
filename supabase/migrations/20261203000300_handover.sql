-- Phase 1: handing a car over at the counter.
--
-- One staff action, one transaction (hand_over): the documents were checked, the car's photos, odometer and fuel
-- are recorded, the security deposit is taken (cash or bank transfer: owner question Q-A is still open, so both
-- are offered), the rental is paid in cash, and the booking and the car both go `on_rent`. Nothing can be half
-- done. Money is only ever written by these functions, never directly.

create type public.inspection_kind as enum ('handover', 'return');
create type public.fuel_level as enum ('empty', 'quarter', 'half', 'three_quarters', 'full');
create type public.money_method as enum ('cash', 'transfer');
create type public.cash_direction as enum ('in', 'out');
create type public.cash_reason as enum ('rental', 'deposit_taken', 'deposit_returned', 'late_fee', 'damage', 'float_adjust');

create table public.inspections (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  kind public.inspection_kind not null,
  odometer_km int not null check (odometer_km between 0 and 2000000),
  fuel public.fuel_level not null,
  has_damage boolean not null default false,
  notes text check (char_length(notes) <= 1000),
  photo_paths text[] not null default '{}',
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  unique (booking_id, kind)
);

create table public.security_deposits (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings (id) on delete cascade,
  amount_sen bigint not null check (amount_sen >= 0),
  method public.money_method not null,
  taken_by uuid references public.profiles (id),
  taken_at timestamptz not null default now(),
  returned_sen bigint check (returned_sen >= 0),
  deducted_sen bigint check (deducted_sen >= 0),
  deduction_reason text check (char_length(deduction_reason) <= 500),
  returned_by uuid references public.profiles (id),
  returned_at timestamptz
);

create table public.cash_movements (
  id bigint generated always as identity primary key,
  booking_id uuid references public.bookings (id) on delete restrict,
  direction public.cash_direction not null,
  reason public.cash_reason not null,
  amount_sen bigint not null check (amount_sen > 0),
  method public.money_method not null default 'cash',
  staff_id uuid references public.profiles (id),
  at timestamptz not null default now(),
  note text check (char_length(note) <= 500)
);

comment on table public.cash_movements is 'Every ringgit in or out at the counter. Written only by RPCs; the Cash tab and reports read it.';

create index cash_movements_at_idx on public.cash_movements (at);
create index cash_movements_booking_idx on public.cash_movements (booking_id);

-- ---------------------------------------------------------------------------
-- RLS: staff read; customers read their own booking's inspections. No direct writes.
-- ---------------------------------------------------------------------------
alter table public.inspections enable row level security;
alter table public.security_deposits enable row level security;
alter table public.cash_movements enable row level security;

revoke all on public.inspections, public.security_deposits, public.cash_movements from anon, authenticated;
grant select on public.inspections, public.security_deposits, public.cash_movements to authenticated;

create policy "inspections: staff read" on public.inspections for select to authenticated using ((select public.is_staff()));
create policy "inspections: customer reads own" on public.inspections for select to authenticated
using (exists (select 1 from public.bookings b where b.id = booking_id and b.customer_id = (select auth.uid())));
create policy "security_deposits: staff read" on public.security_deposits for select to authenticated using ((select public.is_staff()));
create policy "security_deposits: customer reads own" on public.security_deposits for select to authenticated
using (exists (select 1 from public.bookings b where b.id = booking_id and b.customer_id = (select auth.uid())));
create policy "cash_movements: staff read" on public.cash_movements for select to authenticated using ((select public.is_staff()));

-- Private bucket for inspection photos: {booking_id}/{file}. Staff upload and read; customers read their own.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('inspections', 'inspections', false, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "inspections: staff upload" on storage.objects for insert to authenticated
with check (bucket_id = 'inspections' and (select public.is_staff()));
create policy "inspections: staff read" on storage.objects for select to authenticated
using (bucket_id = 'inspections' and (select public.is_staff()));
create policy "inspections: customer reads own" on storage.objects for select to authenticated
using (
  bucket_id = 'inspections'
  and exists (select 1 from public.bookings b where b.id::text = (storage.foldername(name))[1] and b.customer_id = (select auth.uid()))
);

-- ---------------------------------------------------------------------------
-- hand_over
-- ---------------------------------------------------------------------------
create function public.hand_over(
  p_booking_id uuid,
  p_documents_checked boolean,
  p_odometer_km int,
  p_fuel public.fuel_level,
  p_photo_paths text[],
  p_deposit_method public.money_method,
  p_cash_received_sen bigint,
  p_notes text default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  b public.bookings;
  car public.cars;
  due bigint;
  me uuid := auth.uid();
begin
  if not public.is_staff() then
    raise exception 'Only staff can hand over a car.' using errcode = '42501';
  end if;

  select * into b from public.bookings where id = p_booking_id for update;
  if b.id is null then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;
  if b.status <> 'confirmed' then
    raise exception 'Only a confirmed booking can be handed over. Approve it first if it is waiting.' using errcode = '22023';
  end if;
  if not coalesce(p_documents_checked, false) then
    raise exception 'Check the passport and licence against the person first.' using errcode = '22023';
  end if;
  if coalesce(cardinality(p_photo_paths), 0) < 4 then
    raise exception 'Take at least 4 photos of the car: front, back and both sides.' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(p_photo_paths) p where p not like b.id::text || '/%') then
    raise exception 'Photos must belong to this booking.' using errcode = '22023';
  end if;

  select * into car from public.cars where id = b.car_id for update;
  if car.status <> 'available' then
    raise exception 'This car is not back yet or is in service. Swap the car or wait for it.' using errcode = '22023';
  end if;
  if p_odometer_km is null or (car.odometer_km is not null and p_odometer_km < car.odometer_km) then
    raise exception 'The odometer reading is lower than the last one recorded (% km). Check it again.', car.odometer_km using errcode = '22023';
  end if;

  -- Cash MVP: the whole rental is paid at pick-up.
  due := b.rental_sen - b.amount_paid_sen;
  if due > 0 and coalesce(p_cash_received_sen, 0) <> due then
    raise exception 'Collect exactly the rental due in cash.' using errcode = '22023';
  end if;

  insert into public.inspections (booking_id, kind, odometer_km, fuel, notes, photo_paths, created_by)
  values (b.id, 'handover', p_odometer_km, p_fuel, nullif(trim(p_notes), ''), p_photo_paths, me);

  insert into public.security_deposits (booking_id, amount_sen, method, taken_by)
  values (b.id, b.security_deposit_sen, p_deposit_method, me);
  if b.security_deposit_sen > 0 then
    insert into public.cash_movements (booking_id, direction, reason, amount_sen, method, staff_id)
    values (b.id, 'in', 'deposit_taken', b.security_deposit_sen, p_deposit_method, me);
  end if;

  if due > 0 then
    insert into public.cash_movements (booking_id, direction, reason, amount_sen, method, staff_id)
    values (b.id, 'in', 'rental', due, 'cash', me);
  end if;

  update public.bookings
     set status = 'on_rent',
         amount_paid_sen = amount_paid_sen + greatest(due, 0),
         payment_status = 'paid',
         handed_over_by = me,
         handed_over_at = now()
   where id = b.id;

  update public.cars set status = 'on_rent', odometer_km = p_odometer_km where id = car.id;
end;
$$;

revoke execute on function public.hand_over(uuid, boolean, int, public.fuel_level, text[], public.money_method, bigint, text) from public, anon;
grant execute on function public.hand_over(uuid, boolean, int, public.fuel_level, text[], public.money_method, bigint, text) to authenticated;
