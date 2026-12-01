-- Phase 1: taking a car back at the counter.
--
-- mark_returned records the return inspection, works out the late fee (1 h grace, then each started hour at the
-- car's hourly rate, no cap) and any damage charge, takes what is owed out of the security deposit first, gives
-- the rest of the deposit back (cash, or by transfer if it was paid by transfer), collects any shortfall in cash,
-- and closes the booking. The car goes back to `available`, or to `maintenance` when it came back damaged.
--
-- The return time is the moment the staff member started checking the car (given by the app, at most 30 minutes
-- earlier), so the late fee shown in the wizard is exactly the fee saved, even if an hour ticks over meanwhile.

create function public.return_quote(p_booking_id uuid, p_returned_at timestamptz)
returns table (late_minutes int, late_fee_sen bigint, deposit_sen bigint, deposit_method public.money_method, handover_odometer_km int)
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(0, floor(extract(epoch from (p_returned_at - b.return_at)) / 60))::int,
         public.late_fee_sen(b.return_at, p_returned_at, b.late_fee_per_hour_sen, s.late_grace_min),
         coalesce(d.amount_sen, 0),
         d.method,
         i.odometer_km
    from public.bookings b
    cross join public.settings s
    left join public.security_deposits d on d.booking_id = b.id
    left join public.inspections i on i.booking_id = b.id and i.kind = 'handover'
   where b.id = p_booking_id and s.id = 1 and public.is_staff();
$$;

revoke execute on function public.return_quote(uuid, timestamptz) from public, anon;
grant execute on function public.return_quote(uuid, timestamptz) to authenticated;

create function public.mark_returned(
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

  update public.cars
     set status = case when coalesce(p_has_damage, false) then 'maintenance'::public.car_status else 'available'::public.car_status end,
         odometer_km = p_odometer_km
   where id = b.car_id;
end;
$$;

revoke execute on function public.mark_returned(uuid, timestamptz, int, public.fuel_level, text[], boolean, bigint, boolean, bigint, bigint, text) from public, anon;
grant execute on function public.mark_returned(uuid, timestamptz, int, public.fuel_level, text[], boolean, bigint, boolean, bigint, bigint, text) to authenticated;
