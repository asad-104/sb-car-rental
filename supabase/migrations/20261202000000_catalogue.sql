-- Phase 1: settings, the branch, cars and car photos.
--
-- Who can do what
--   * Anyone (incl. anonymous visitors) sees active cars through the public.car_catalogue view,
--     which leaves out internal columns.
--   * Staff read every car, add cars and edit a car's details.
--   * Prices, deposit, late fee and retiring a car are admin-with-MFA only, through RPCs.
--   * Car status changes only through RPCs (handover, return, send to service), never directly.

create type public.car_status as enum ('available', 'on_rent', 'maintenance');
create type public.transmission as enum ('auto', 'manual');

-- ---------------------------------------------------------------------------
-- settings: exactly one row, edited by admins.
-- Late fee and security deposit are per car (cars table), not here.
-- ---------------------------------------------------------------------------
create table public.settings (
  id int primary key default 1 check (id = 1),
  force_manual_approval boolean not null default false,
  min_age int not null default 18 check (min_age between 16 and 99),
  turnaround_min int not null default 120 check (turnaround_min between 0 and 1440),
  late_grace_min int not null default 60 check (late_grace_min between 0 and 1440),
  no_show_grace_min int not null default 120 check (no_show_grace_min between 0 and 2880),
  approval_reminder_min int not null default 60 check (approval_reminder_min between 5 and 1440),
  pickup_reminder_hours int not null default 24 check (pickup_reminder_hours between 1 and 168),
  return_reminder_hours int not null default 3 check (return_reminder_hours between 1 and 48),
  kyc_retention_days int not null default 365 check (kyc_retention_days between 30 and 3650),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id)
);

insert into public.settings (id) values (1);

create trigger settings_set_updated_at
before update on public.settings
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- branches: one today (open 24/7). Kept as a table so more can be added later.
-- ---------------------------------------------------------------------------
create table public.branches (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  address text check (char_length(address) <= 500),
  created_at timestamptz not null default now()
);

insert into public.branches (name) values ('SB Car Rental');

-- The branch a new car or booking belongs to when none is given: the first (today, the only) one.
create function public.default_branch_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select b.id from public.branches b order by b.created_at limit 1;
$$;

-- ---------------------------------------------------------------------------
-- cars
-- ---------------------------------------------------------------------------
create table public.cars (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null default public.default_branch_id() references public.branches (id),
  plate text not null unique
    check (plate = upper(plate) and plate ~ '^[A-Z0-9 ]{2,12}$'),
  make text not null check (char_length(make) between 1 and 40),
  model text not null check (char_length(model) between 1 and 60),
  year int not null check (year between 1990 and 2100),
  transmission public.transmission not null,
  seats int not null check (seats between 2 and 15),
  fuel_type text not null default 'petrol' check (fuel_type in ('petrol', 'diesel', 'hybrid', 'electric')),
  colour text check (char_length(colour) <= 30),
  daily_rate_sen bigint not null check (daily_rate_sen > 0),
  security_deposit_sen bigint not null check (security_deposit_sen >= 0),
  late_fee_per_hour_sen bigint not null check (late_fee_per_hour_sen >= 0),
  status public.car_status not null default 'available',
  odometer_km int check (odometer_km >= 0),
  is_active boolean not null default true,
  cover_photo_path text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.cars is 'Fleet. Prices are integer sen. status changes only via RPCs.';
comment on column public.cars.is_active is 'false = retired (soft delete). Retired cars never appear to customers.';

create index cars_active_status_idx on public.cars (status) where is_active;

create trigger cars_set_updated_at
before update on public.cars
for each row execute function public.set_updated_at();

-- Record who added the car and tidy the plate.
create function public.cars_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.created_by := auth.uid();
  new.plate := upper(regexp_replace(trim(new.plate), '\s+', ' ', 'g'));
  return new;
end;
$$;

create trigger cars_before_insert
before insert on public.cars
for each row execute function public.cars_before_insert();

-- ---------------------------------------------------------------------------
-- car_photos: files live in the public `car-photos` storage bucket.
-- ---------------------------------------------------------------------------
create table public.car_photos (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null references public.cars (id) on delete cascade,
  path text not null unique check (path ~ '^[0-9a-f-]{36}/[^/]+$'),
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create index car_photos_car_idx on public.car_photos (car_id, sort);

-- ---------------------------------------------------------------------------
-- Public catalogue view: active cars, customer-facing columns only.
-- Runs with the view owner's rights so anonymous visitors don't need table access.
-- ---------------------------------------------------------------------------
create view public.car_catalogue
with (security_invoker = false, security_barrier = true)
as
select c.id, c.make, c.model, c.year, c.transmission, c.seats, c.fuel_type, c.colour,
       c.daily_rate_sen, c.security_deposit_sen, c.late_fee_per_hour_sen,
       c.cover_photo_path,
       coalesce(
         (select array_agg(p.path order by p.sort, p.created_at) from public.car_photos p where p.car_id = c.id),
         '{}'::text[]
       ) as photo_paths
  from public.cars c
 where c.is_active;

comment on view public.car_catalogue is 'What customers may see about cars. Availability comes from search_available_cars().';

-- ---------------------------------------------------------------------------
-- RLS and grants
-- ---------------------------------------------------------------------------
alter table public.settings enable row level security;
alter table public.branches enable row level security;
alter table public.cars enable row level security;
alter table public.car_photos enable row level security;

revoke all on public.settings, public.branches, public.cars, public.car_photos from anon;
revoke all on public.settings, public.branches, public.cars, public.car_photos from authenticated;

grant select on public.car_catalogue to anon, authenticated;

-- settings: staff read; admins change them through update_settings().
grant select on public.settings to authenticated;
create policy "settings: staff read" on public.settings for select to authenticated
using ((select public.is_staff()));

-- branches: staff read.
grant select on public.branches to authenticated;
create policy "branches: staff read" on public.branches for select to authenticated
using ((select public.is_staff()));

-- cars: staff read all, add, and edit details. Not price, status or is_active.
grant select on public.cars to authenticated;
-- id is allowed so the Add-car wizard can upload photos to {car_id}/ before saving the car.
grant insert (id, branch_id, plate, make, model, year, transmission, seats, fuel_type, colour,
              daily_rate_sen, security_deposit_sen, late_fee_per_hour_sen, odometer_km, cover_photo_path)
  on public.cars to authenticated;
grant update (plate, make, model, year, transmission, seats, fuel_type, colour, odometer_km, cover_photo_path)
  on public.cars to authenticated;

create policy "cars: staff read" on public.cars for select to authenticated
using ((select public.is_staff()));
create policy "cars: staff add" on public.cars for insert to authenticated
with check ((select public.is_staff()));
create policy "cars: staff edit details" on public.cars for update to authenticated
using ((select public.is_staff()))
with check ((select public.is_staff()));

-- car_photos: staff manage.
grant select, insert, delete on public.car_photos to authenticated;
grant update (sort) on public.car_photos to authenticated;
create policy "car_photos: staff read" on public.car_photos for select to authenticated
using ((select public.is_staff()));
create policy "car_photos: staff add" on public.car_photos for insert to authenticated
with check ((select public.is_staff()));
create policy "car_photos: staff reorder" on public.car_photos for update to authenticated
using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "car_photos: staff delete" on public.car_photos for delete to authenticated
using ((select public.is_staff()));

-- ---------------------------------------------------------------------------
-- Admin RPCs (admin with MFA)
-- ---------------------------------------------------------------------------
create function public.set_car_pricing(
  p_car_id uuid,
  p_daily_rate_sen bigint,
  p_security_deposit_sen bigint,
  p_late_fee_per_hour_sen bigint
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin_mfa() then
    raise exception 'Only an admin with MFA can change prices' using errcode = '42501';
  end if;
  update public.cars
     set daily_rate_sen = p_daily_rate_sen,
         security_deposit_sen = p_security_deposit_sen,
         late_fee_per_hour_sen = p_late_fee_per_hour_sen
   where id = p_car_id;
  if not found then
    raise exception 'Car % not found', p_car_id using errcode = 'P0002';
  end if;
end;
$$;

create function public.set_car_active(p_car_id uuid, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin_mfa() then
    raise exception 'Only an admin with MFA can retire or restore a car' using errcode = '42501';
  end if;
  update public.cars set is_active = p_active where id = p_car_id;
  if not found then
    raise exception 'Car % not found', p_car_id using errcode = 'P0002';
  end if;
end;
$$;

-- Admin edits settings. Pass only the fields to change, as JSON, e.g. {"force_manual_approval": true}.
create function public.update_settings(p_changes jsonb)
returns public.settings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_allowed text[] := array['force_manual_approval', 'min_age', 'turnaround_min', 'late_grace_min',
    'no_show_grace_min', 'approval_reminder_min', 'pickup_reminder_hours', 'return_reminder_hours',
    'kyc_retention_days'];
  v_bad text;
  v_row public.settings;
begin
  if not public.is_admin_mfa() then
    raise exception 'Only an admin with MFA can change settings' using errcode = '42501';
  end if;
  select k into v_bad from jsonb_object_keys(p_changes) k where k <> all (v_allowed) limit 1;
  if v_bad is not null then
    raise exception 'Unknown setting: %', v_bad using errcode = '22023';
  end if;

  update public.settings s set
    force_manual_approval = coalesce((p_changes ->> 'force_manual_approval')::boolean, s.force_manual_approval),
    min_age               = coalesce((p_changes ->> 'min_age')::int, s.min_age),
    turnaround_min        = coalesce((p_changes ->> 'turnaround_min')::int, s.turnaround_min),
    late_grace_min        = coalesce((p_changes ->> 'late_grace_min')::int, s.late_grace_min),
    no_show_grace_min     = coalesce((p_changes ->> 'no_show_grace_min')::int, s.no_show_grace_min),
    approval_reminder_min = coalesce((p_changes ->> 'approval_reminder_min')::int, s.approval_reminder_min),
    pickup_reminder_hours = coalesce((p_changes ->> 'pickup_reminder_hours')::int, s.pickup_reminder_hours),
    return_reminder_hours = coalesce((p_changes ->> 'return_reminder_hours')::int, s.return_reminder_hours),
    kyc_retention_days    = coalesce((p_changes ->> 'kyc_retention_days')::int, s.kyc_retention_days),
    updated_by = auth.uid()
  where s.id = 1
  returning * into v_row;
  return v_row;
end;
$$;

-- The settings customers need to see (for the rules shown on the site).
create function public.public_settings()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'min_age', s.min_age,
    'late_grace_min', s.late_grace_min,
    'no_show_grace_min', s.no_show_grace_min
  )
  from public.settings s where s.id = 1;
$$;

revoke execute on function public.set_car_pricing(uuid, bigint, bigint, bigint) from anon, public;
revoke execute on function public.set_car_active(uuid, boolean) from anon, public;
revoke execute on function public.update_settings(jsonb) from anon, public;
grant execute on function public.set_car_pricing(uuid, bigint, bigint, bigint) to authenticated;
grant execute on function public.set_car_active(uuid, boolean) to authenticated;
grant execute on function public.update_settings(jsonb) to authenticated;
grant execute on function public.public_settings() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Storage: public bucket for car photos. Anyone reads; staff upload and delete.
-- Path: {car_id}/{file}. 8 MB max; images only.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('car-photos', 'car-photos', true, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "car-photos: staff upload" on storage.objects for insert to authenticated
with check (bucket_id = 'car-photos' and (select public.is_staff()));
create policy "car-photos: staff replace" on storage.objects for update to authenticated
using (bucket_id = 'car-photos' and (select public.is_staff()))
with check (bucket_id = 'car-photos' and (select public.is_staff()));
create policy "car-photos: staff delete" on storage.objects for delete to authenticated
using (bucket_id = 'car-photos' and (select public.is_staff()));
