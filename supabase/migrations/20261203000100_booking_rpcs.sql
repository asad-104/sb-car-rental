-- Phase 1: the auto-approval rules, creating a booking and cancelling one.
--
-- MVP is cash at pick-up (owner decision 5): a clean booking is `confirmed` straight away; any failed rule (or
-- the admin's manual-approval switch) makes it `flagged` for staff, who approve or reject it. Flagged bookings
-- are never cancelled automatically (decision 7). Customers can cancel free before pick-up (decision 6, Q-C).

-- Dates in Malaysia: age and document validity are judged on the calendar day there.
create function public.myt_date(p_at timestamptz)
returns date
language sql
immutable
set search_path = ''
as $$
  select (p_at at time zone 'Asia/Kuala_Lumpur')::date;
$$;

/**
 * Why a booking needs a person: an empty array means it can be confirmed automatically.
 * Reasons (stable codes, shown translated in the staff app):
 *   missing_details, manual_mode, blocked, missing_passport, missing_licence, underage,
 *   passport_expires, licence_expires, foreign_licence_no_idp
 */
create function public.evaluate_auto_approval(p_customer uuid, p_pickup timestamptz, p_return timestamptz)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  cp public.customer_profiles;
  s public.settings;
  reasons text[] := '{}';
  has_doc boolean;
begin
  select * into s from public.settings where id = 1;
  if s.force_manual_approval then reasons := reasons || 'manual_mode'::text; end if;

  select * into cp from public.customer_profiles where user_id = p_customer;
  if cp.user_id is null then
    return reasons || 'missing_details'::text;
  end if;
  if cp.blocked then reasons := reasons || 'blocked'::text; end if;

  select exists (select 1 from public.customer_documents d where d.user_id = p_customer and d.kind = 'passport' and d.deleted_at is null) into has_doc;
  if not has_doc then reasons := reasons || 'missing_passport'::text; end if;
  select exists (select 1 from public.customer_documents d where d.user_id = p_customer and d.kind = 'licence_front' and d.deleted_at is null) into has_doc;
  if not has_doc then reasons := reasons || 'missing_licence'::text; end if;

  if extract(year from age(public.myt_date(p_pickup), cp.date_of_birth)) < s.min_age then
    reasons := reasons || 'underage'::text;
  end if;
  if cp.passport_expiry < public.myt_date(p_return) then reasons := reasons || 'passport_expires'::text; end if;
  if cp.licence_expiry < public.myt_date(p_return) then reasons := reasons || 'licence_expires'::text; end if;

  if cp.licence_foreign then
    select exists (select 1 from public.customer_documents d where d.user_id = p_customer and d.kind = 'idp' and d.deleted_at is null) into has_doc;
    if not has_doc then reasons := reasons || 'foreign_licence_no_idp'::text; end if;
  end if;

  return reasons;
end;
$$;

/**
 * Book a car for the signed-in customer. The price is worked out here from the car's current rates (never sent
 * by the browser) and kept on the booking. Two people booking the same car at once: the exclusion constraint
 * lets exactly one through, and the other gets a plain message. Messages are written for customers.
 */
create function public.create_booking(p_car_id uuid, p_pickup timestamptz, p_return timestamptz)
returns table (id uuid, ref text, status public.booking_status, flag_reasons text[])
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  car public.cars;
  price record;
  live int;
  reasons text[];
  new_id uuid;
  new_ref text;
  new_status public.booking_status;
begin
  if uid is null then
    raise exception 'Sign in to book a car.' using errcode = '42501';
  end if;
  if p_pickup is null or p_return is null or p_return <= p_pickup then
    raise exception 'The return must be after the pick-up.' using errcode = '22023';
  end if;
  if p_pickup < now() - interval '5 minutes' then
    raise exception 'That pick-up time has already passed. Choose a later time.' using errcode = '22023';
  end if;
  if p_return > p_pickup + interval '90 days' then
    raise exception 'Rentals longer than 90 days need to be arranged with us directly.' using errcode = '22023';
  end if;

  select * into car from public.cars c where c.id = p_car_id;
  if car.id is null or not car.is_active or car.status = 'maintenance' then
    raise exception 'This car cannot be booked right now. Choose another car.' using errcode = 'P0002';
  end if;

  -- A simple brake on runaway booking: at most 3 bookings waiting to start or running per customer.
  select count(*) into live from public.bookings b
   where b.customer_id = uid and b.status in ('pending_payment', 'flagged', 'confirmed', 'on_rent', 'overdue');
  if live >= 3 then
    raise exception 'You already have 3 bookings. Cancel one or wait until a rental ends.' using errcode = '22023';
  end if;

  select * into price from public.price_booking(p_car_id, p_pickup, p_return);
  reasons := public.evaluate_auto_approval(uid, p_pickup, p_return);
  new_status := case when cardinality(reasons) = 0 then 'confirmed' else 'flagged' end;

  begin
    insert into public.bookings (customer_id, car_id, branch_id, pickup_at, return_at, status, payment_method,
                                 days, daily_rate_sen, rental_sen, security_deposit_sen, late_fee_per_hour_sen, flag_reasons)
    values (uid, car.id, car.branch_id, p_pickup, p_return, new_status, 'cash',
            price.days, price.daily_rate_sen, price.rental_sen, price.security_deposit_sen, car.late_fee_per_hour_sen, reasons)
    returning bookings.id, bookings.ref into new_id, new_ref;
  exception
    when exclusion_violation then
      raise exception 'This car was just booked for those times. Choose another car.' using errcode = '23P01';
  end;

  return query select new_id, new_ref, new_status, reasons;
end;
$$;

/**
 * Cancel a booking before it starts. Customers: their own, before the pick-up time. Staff: any booking that has
 * not started. Nothing is paid before pick-up in the MVP, so there is nothing to refund.
 */
create function public.cancel_booking(p_booking_id uuid, p_note text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  b public.bookings;
  staff boolean := public.is_staff();
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if b.id is null or (not staff and b.customer_id is distinct from auth.uid()) then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;
  if b.status not in ('pending_payment', 'flagged', 'confirmed') then
    raise exception 'This booking can no longer be cancelled.' using errcode = '22023';
  end if;
  if not staff and now() >= b.pickup_at then
    raise exception 'The pick-up time has passed. Call the counter to change this booking.' using errcode = '22023';
  end if;

  update public.bookings
     set status = 'cancelled',
         cancel_reason = (case when staff then 'staff' else 'customer' end)::public.cancel_reason,
         cancel_note = left(p_note, 500),
         cancelled_by = auth.uid(),
         cancelled_at = now()
   where id = b.id;
end;
$$;

revoke execute on function public.evaluate_auto_approval(uuid, timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function public.create_booking(uuid, timestamptz, timestamptz) from public, anon;
revoke execute on function public.cancel_booking(uuid, text) from public, anon;
grant execute on function public.create_booking(uuid, timestamptz, timestamptz) to authenticated;
grant execute on function public.cancel_booking(uuid, text) to authenticated;
