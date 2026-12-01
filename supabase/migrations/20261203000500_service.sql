-- Phase 1: cars in the workshop, and moving bookings to another car.
--
-- A maintenance record (maintenance_windows) is opened by "Send to service" or by a damaged return, and closed by
-- "Back in service". Opening one flags every live booking of that car in the window with `car_unavailable`, so it
-- shows on Today for staff to swap the car (reassign_car). Maintenance is not part of the double-booking
-- constraint on purpose: a damaged car can already have future bookings, and the repair must still be recorded.
-- A booking keeps the price it was booked at when it moves to another car.

create table public.maintenance_windows (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null references public.cars (id) on delete cascade,
  starts_at timestamptz not null default now(),
  expected_end_at timestamptz,                 -- an estimate; null = not sure. The car is back only when closed.
  reason text check (char_length(reason) <= 500),
  booking_id uuid references public.bookings (id) on delete set null,  -- the return it came back damaged from
  opened_by uuid references public.profiles (id),
  closed_at timestamptz,
  closed_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  check (expected_end_at is null or expected_end_at > starts_at)
);

comment on table public.maintenance_windows is 'Times a car is in the workshop. Open while closed_at is null; written only by RPCs.';

create unique index maintenance_windows_one_open on public.maintenance_windows (car_id) where closed_at is null;

alter table public.maintenance_windows enable row level security;
revoke all on public.maintenance_windows from anon, authenticated;
grant select on public.maintenance_windows to authenticated;
create policy "maintenance_windows: staff read" on public.maintenance_windows for select to authenticated using ((select public.is_staff()));

-- ---------------------------------------------------------------------------
-- Opening a window flags the bookings it hits.
-- ---------------------------------------------------------------------------
create function public.maintenance_flag_conflicts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.bookings b
     set status = 'flagged',
         flag_reasons = case when 'car_unavailable' = any (b.flag_reasons) then b.flag_reasons else b.flag_reasons || 'car_unavailable'::text end
   where b.car_id = new.car_id
     and b.status in ('pending_payment', 'flagged', 'confirmed')
     and b.block_range && tstzrange(new.starts_at, new.expected_end_at);
  return null;
end;
$$;

create trigger maintenance_windows_flag after insert on public.maintenance_windows
for each row execute function public.maintenance_flag_conflicts();

-- A booking that only needed a car goes back to confirmed; one still waiting for approval for other reasons stays
-- flagged. A booking approved before its car went to the workshop is not approved again.
create function public.clear_car_unavailable(p_booking_id uuid)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.bookings b
     set flag_reasons = array_remove(b.flag_reasons, 'car_unavailable'),
         status = case
           when b.status = 'flagged' and (b.approved_at is not null or cardinality(array_remove(b.flag_reasons, 'car_unavailable')) = 0)
             then 'confirmed'::public.booking_status
           else b.status
         end
   where b.id = p_booking_id and 'car_unavailable' = any (b.flag_reasons);
$$;

revoke execute on function public.clear_car_unavailable(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Send to service / Back in service
-- ---------------------------------------------------------------------------
create function public.send_to_service(p_car_id uuid, p_reason text, p_expected_end_at timestamptz default null)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  car public.cars;
  flagged int;
begin
  if not public.is_staff() then
    raise exception 'Only staff can send a car to service.' using errcode = '42501';
  end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 then
    raise exception 'Say what the car needs.' using errcode = '22023';
  end if;
  if p_expected_end_at is not null and p_expected_end_at <= now() then
    raise exception 'The expected return from service must be in the future.' using errcode = '22023';
  end if;
  select * into car from public.cars where id = p_car_id for update;
  if car.id is null then
    raise exception 'Car not found.' using errcode = 'P0002';
  end if;
  if car.status = 'on_rent' then
    raise exception 'This car is out with a customer. Take it back first.' using errcode = '22023';
  end if;
  if car.status = 'maintenance' then
    raise exception 'This car is already in service.' using errcode = '22023';
  end if;

  insert into public.maintenance_windows (car_id, expected_end_at, reason, opened_by)
  values (car.id, p_expected_end_at, left(trim(p_reason), 500), auth.uid());
  update public.cars set status = 'maintenance' where id = car.id;

  select count(*) into flagged from public.bookings b
   where b.car_id = car.id and b.status = 'flagged' and 'car_unavailable' = any (b.flag_reasons);
  return flagged;
end;
$$;

create function public.back_in_service(p_car_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  car public.cars;
  bid uuid;
begin
  if not public.is_staff() then
    raise exception 'Only staff can put a car back in service.' using errcode = '42501';
  end if;
  select * into car from public.cars where id = p_car_id for update;
  if car.id is null then
    raise exception 'Car not found.' using errcode = 'P0002';
  end if;
  if car.status <> 'maintenance' then
    raise exception 'This car is not in service.' using errcode = '22023';
  end if;

  update public.maintenance_windows set closed_at = now(), closed_by = auth.uid() where car_id = car.id and closed_at is null;
  update public.cars set status = 'available' where id = car.id;

  -- The car can take its bookings again.
  for bid in select b.id from public.bookings b where b.car_id = car.id and b.status = 'flagged' and 'car_unavailable' = any (b.flag_reasons) loop
    perform public.clear_car_unavailable(bid);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Swap the car on a booking
-- ---------------------------------------------------------------------------
create function public.swap_options(p_booking_id uuid)
returns table (id uuid, plate text, make text, model text, transmission public.transmission, seats int, daily_rate_sen bigint, same_model boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.plate, c.make, c.model, c.transmission, c.seats, c.daily_rate_sen,
         (c.make = cur.make and c.model = cur.model)
    from public.bookings b
    join public.cars cur on cur.id = b.car_id
    join public.cars c on c.id <> b.car_id and c.is_active and c.status <> 'maintenance'
   where b.id = p_booking_id
     and public.is_staff()
     and not exists (
       select 1 from public.bookings o
        where o.car_id = c.id and o.id <> b.id
          and o.status in ('pending_payment', 'flagged', 'confirmed', 'on_rent', 'overdue')
          and o.block_range && b.block_range)
     and not exists (
       select 1 from public.maintenance_windows w
        where w.car_id = c.id and w.closed_at is null
          and tstzrange(w.starts_at, w.expected_end_at) && b.block_range)
   order by (c.make = cur.make and c.model = cur.model) desc, (c.transmission = cur.transmission) desc,
            abs(c.daily_rate_sen - cur.daily_rate_sen), c.plate;
$$;

create function public.reassign_car(p_booking_id uuid, p_car_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  b public.bookings;
  old_car public.cars;
  new_car public.cars;
begin
  if not public.is_staff() then
    raise exception 'Only staff can change the car on a booking.' using errcode = '42501';
  end if;
  select * into b from public.bookings where id = p_booking_id for update;
  if b.id is null then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;
  if b.status not in ('pending_payment', 'flagged', 'confirmed') then
    raise exception 'The car can only be changed before pick-up.' using errcode = '22023';
  end if;
  select * into new_car from public.cars where id = p_car_id for update;
  if new_car.id is null or not new_car.is_active then
    raise exception 'Car not found.' using errcode = 'P0002';
  end if;
  if new_car.id = b.car_id then
    raise exception 'That is the car already on this booking.' using errcode = '22023';
  end if;
  if new_car.status = 'maintenance' or exists (
       select 1 from public.maintenance_windows w
        where w.car_id = new_car.id and w.closed_at is null and tstzrange(w.starts_at, w.expected_end_at) && b.block_range) then
    raise exception 'That car is in service.' using errcode = '22023';
  end if;
  select * into old_car from public.cars where id = b.car_id;

  begin
    update public.bookings set car_id = new_car.id where id = b.id;
  exception when exclusion_violation then
    raise exception 'That car is already booked for these dates. Choose another.' using errcode = '22023';
  end;
  perform public.clear_car_unavailable(b.id);

  -- History: the car change, with the booking's status after it.
  insert into public.booking_events (booking_id, from_status, to_status, actor_id, note)
  select b.id, b.status, x.status, auth.uid(), format('Car changed from %s to %s', old_car.plate, new_car.plate)
    from public.bookings x where x.id = b.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Approve: never onto a car that is in the workshop.
-- ---------------------------------------------------------------------------
create or replace function public.approve_booking(p_booking_id uuid, p_note text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  b public.bookings;
begin
  if not public.is_staff() then
    raise exception 'Only staff can approve bookings.' using errcode = '42501';
  end if;
  select * into b from public.bookings where id = p_booking_id for update;
  if b.id is null then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;
  if b.status <> 'flagged' then
    raise exception 'Only a booking waiting for approval can be approved.' using errcode = '22023';
  end if;
  if 'car_unavailable' = any (b.flag_reasons) then
    raise exception 'The car is in service. Swap the car first.' using errcode = '22023';
  end if;
  if b.pickup_at + interval '2 hours' < now() then
    raise exception 'The pick-up time has passed. Cancel this booking or ask the customer to book again.' using errcode = '22023';
  end if;

  update public.bookings
     set status = 'confirmed',
         approved_by = auth.uid(),
         approved_at = now(),
         cancel_note = null
   where id = b.id;
  if p_note is not null then
    update public.booking_events set note = left(p_note, 500)
     where id = (select max(e.id) from public.booking_events e where e.booking_id = b.id);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Return: a damaged car also opens a maintenance record (same function as before, plus that insert).
-- ---------------------------------------------------------------------------
create or replace function public.mark_returned(
  p_booking_id uuid,
  p_returned_at timestamptz,
  p_odometer_km int,
  p_fuel public.fuel_level,
  p_photo_paths text[],
  p_has_damage boolean,
  p_damage_fee_sen bigint,
  p_waive_late_fee boolean,
  p_deposit_returned_sen bigint,
  p_cash_collected_sen bigint,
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
  q record;
  dep public.security_deposits;
  me uuid := auth.uid();
  late bigint;
  damage bigint := coalesce(p_damage_fee_sen, 0);
  owed bigint;
  from_deposit bigint;
  give_back bigint;
  collect bigint;
  late_cash bigint;
begin
  if not public.is_staff() then
    raise exception 'Only staff can take a car back.' using errcode = '42501';
  end if;

  select * into b from public.bookings where id = p_booking_id for update;
  if b.id is null then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;
  if b.status not in ('on_rent', 'overdue') then
    raise exception 'This car is not out on this booking.' using errcode = '22023';
  end if;
  if p_returned_at is null or p_returned_at > now() + interval '1 minute' or p_returned_at < now() - interval '30 minutes' then
    raise exception 'The return took too long to save. Start the return again.' using errcode = '22023';
  end if;
  if coalesce(cardinality(p_photo_paths), 0) < 4 then
    raise exception 'Take at least 4 photos of the car: front, back and both sides.' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(p_photo_paths) p where p not like b.id::text || '/%') then
    raise exception 'Photos must belong to this booking.' using errcode = '22023';
  end if;

  select * into q from public.return_quote(b.id, p_returned_at);
  if p_odometer_km is null or p_odometer_km < coalesce(q.handover_odometer_km, 0) then
    raise exception 'The odometer reading is lower than at pick-up (% km). Check it again.', q.handover_odometer_km using errcode = '22023';
  end if;
  if damage < 0 then
    raise exception 'The damage charge cannot be negative.' using errcode = '22023';
  end if;
  if damage > 0 and not coalesce(p_has_damage, false) then
    raise exception 'A damage charge needs the damage to be recorded.' using errcode = '22023';
  end if;
  if damage > 0 and char_length(trim(coalesce(p_notes, ''))) < 3 then
    raise exception 'Describe the damage in the notes.' using errcode = '22023';
  end if;
  if coalesce(p_waive_late_fee, false) and q.late_fee_sen > 0 and not public.is_admin_mfa() then
    raise exception 'Only an admin can waive a late fee.' using errcode = '42501';
  end if;

  -- What is owed comes out of the deposit first; the rest of the deposit goes back; any shortfall is paid in cash.
  late := case when coalesce(p_waive_late_fee, false) then 0 else q.late_fee_sen end;
  owed := late + damage;
  from_deposit := least(owed, q.deposit_sen);
  give_back := q.deposit_sen - from_deposit;
  collect := owed - from_deposit;
  if coalesce(p_deposit_returned_sen, -1) <> give_back or coalesce(p_cash_collected_sen, -1) <> collect then
    raise exception 'The amounts changed. Go back to the money step and check them again.' using errcode = '22023';
  end if;

  insert into public.inspections (booking_id, kind, odometer_km, fuel, has_damage, notes, photo_paths, created_by)
  values (b.id, 'return', p_odometer_km, p_fuel, coalesce(p_has_damage, false), nullif(trim(p_notes), ''), p_photo_paths, me);

  select * into dep from public.security_deposits where booking_id = b.id for update;
  if dep.id is not null then
    update public.security_deposits
       set returned_sen = give_back,
           deducted_sen = from_deposit,
           deduction_reason = case when from_deposit > 0 then concat_ws(', ', case when late > 0 then 'late fee' end, case when damage > 0 then 'damage' end) end,
           returned_by = me,
           returned_at = now()
     where id = dep.id;
    if give_back > 0 then
      insert into public.cash_movements (booking_id, direction, reason, amount_sen, method, staff_id)
      values (b.id, 'out', 'deposit_returned', give_back, dep.method, me);
    end if;
  end if;

  -- Cash paid on top of the deposit: the late fee part first, then the damage part.
  if collect > 0 then
    late_cash := greatest(0, late - from_deposit);
    if late_cash > 0 then
      insert into public.cash_movements (booking_id, direction, reason, amount_sen, method, staff_id)
      values (b.id, 'in', 'late_fee', late_cash, 'cash', me);
    end if;
    if collect - late_cash > 0 then
      insert into public.cash_movements (booking_id, direction, reason, amount_sen, method, staff_id)
      values (b.id, 'in', 'damage', collect - late_cash, 'cash', me);
    end if;
  end if;

  update public.bookings
     set status = 'closed',
         late_fee_sen = late,
         damage_fee_sen = damage,
         amount_paid_sen = amount_paid_sen + owed,
         returned_by = me,
         returned_at = p_returned_at,
         closed_at = now()
   where id = b.id;

  -- A damaged car goes to the workshop: its maintenance record flags any booking that needs another car.
  if coalesce(p_has_damage, false) then
    insert into public.maintenance_windows (car_id, reason, booking_id, opened_by)
    select b.car_id, left(nullif(trim(p_notes), ''), 500), b.id, me
     where not exists (select 1 from public.maintenance_windows w where w.car_id = b.car_id and w.closed_at is null);
  end if;

  update public.cars
     set status = case when coalesce(p_has_damage, false) then 'maintenance'::public.car_status else 'available'::public.car_status end,
         odometer_km = p_odometer_km
   where id = b.car_id;
end;
$$;

revoke execute on function public.send_to_service(uuid, text, timestamptz) from public, anon;
revoke execute on function public.back_in_service(uuid) from public, anon;
revoke execute on function public.swap_options(uuid) from public, anon;
revoke execute on function public.reassign_car(uuid, uuid) from public, anon;
grant execute on function public.send_to_service(uuid, text, timestamptz) to authenticated;
grant execute on function public.back_in_service(uuid) to authenticated;
grant execute on function public.swap_options(uuid) to authenticated;
grant execute on function public.reassign_car(uuid, uuid) to authenticated;
