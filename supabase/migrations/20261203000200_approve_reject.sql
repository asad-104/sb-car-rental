-- Phase 1: staff decide on flagged bookings (owner decision 7: staff approve before the customer pays; a flagged
-- booking is never cancelled automatically). Approve: flagged → confirmed (cash at pick-up). Reject: flagged →
-- cancelled with reason `rejected` and a note the customer can be told. booking_events records who did it.

create function public.approve_booking(p_booking_id uuid, p_note text default null)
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

create function public.reject_booking(p_booking_id uuid, p_note text)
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
    raise exception 'Only staff can reject bookings.' using errcode = '42501';
  end if;
  if p_note is null or char_length(trim(p_note)) < 3 then
    raise exception 'Say why, so the customer can be told.' using errcode = '22023';
  end if;
  select * into b from public.bookings where id = p_booking_id for update;
  if b.id is null then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;
  if b.status <> 'flagged' then
    raise exception 'Only a booking waiting for approval can be rejected.' using errcode = '22023';
  end if;

  update public.bookings
     set status = 'cancelled',
         cancel_reason = 'rejected',
         cancel_note = left(trim(p_note), 500),
         cancelled_by = auth.uid(),
         cancelled_at = now()
   where id = b.id;
end;
$$;

revoke execute on function public.approve_booking(uuid, text) from public, anon;
revoke execute on function public.reject_booking(uuid, text) from public, anon;
grant execute on function public.approve_booking(uuid, text) to authenticated;
grant execute on function public.reject_booking(uuid, text) to authenticated;
