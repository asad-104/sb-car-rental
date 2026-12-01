import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ChevronLeft, IdCard } from "lucide-react";
import { BOOKING_STATUS_TONE, formatMYT, formatRMShort } from "@sb/core";
import { ListGroup, ListRow, Notice, Skeleton, StatusBadge } from "@sb/ui";
import { createClient } from "@/lib/supabase/server";
import { BOOKING_LABEL } from "../labels";
import { CancelButton } from "./cancel-button";

export const metadata: Metadata = { title: "Booking" };

export default function BookingPage({ params }: PageProps<"/bookings/[ref]">) {
  return (
    <main className="mx-auto w-full max-w-xl px-(--margin) pt-8 pb-20">
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-(--r-tile)" />}>
        <Booking params={params} />
      </Suspense>
    </main>
  );
}

type Row = {
  id: string;
  ref: string;
  status: keyof typeof BOOKING_LABEL;
  pickup_at: string;
  return_at: string;
  days: number;
  rental_sen: number;
  security_deposit_sen: number;
  late_fee_per_hour_sen: number;
  amount_paid_sen: number;
  cancel_reason: string | null;
  cancel_note: string | null;
  car: { make: string; model: string } | null;
};

async function Booking({ params }: { params: PageProps<"/bookings/[ref]">["params"] }) {
  await connection();
  const { ref } = await params;
  if (!/^SB-[A-Z0-9]{5}$/.test(ref)) notFound();
  const supabase = await createClient();
  const { data: b } = await supabase
    .from("bookings")
    .select("id, ref, status, pickup_at, return_at, days, rental_sen, security_deposit_sen, late_fee_per_hour_sen, amount_paid_sen, cancel_reason, cancel_note, car:car_catalogue(make, model)")
    .eq("ref", ref)
    .returns<Row[]>()
    .maybeSingle();
  if (!b) notFound(); // RLS: another customer's booking is simply not found
  const { data: me } = await supabase.from("customer_profiles").select("licence_foreign").maybeSingle();

  const due = b.rental_sen + b.security_deposit_sen - b.amount_paid_sen;
  const cancellable = (b.status === "confirmed" || b.status === "flagged") && new Date(b.pickup_at) > new Date();

  return (
    <div className="flex flex-col gap-6">
      <Link href="/bookings" className="ui-focus -ms-1 inline-flex min-h-11 items-center gap-0.5 self-start rounded-(--r-control) text-(length:--t-body) text-accent-ink">
        <ChevronLeft aria-hidden className="size-5" strokeWidth={2} /> My bookings
      </Link>
      <header className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <p className="ui-num text-(length:--t-subhead) font-semibold text-ink-2">{b.ref}</p>
          <StatusBadge tone={BOOKING_STATUS_TONE[b.status]} label={BOOKING_LABEL[b.status]} />
        </div>
        <h1 className="text-(length:--t-large-title) leading-tight font-bold tracking-(--tracking-title)">{b.car ? `${b.car.make} ${b.car.model}` : "Your booking"}</h1>
        <p className="ui-num text-(length:--t-body) text-ink-2">
          {formatMYT(b.pickup_at, "EEE d MMM, HH:mm")} to {formatMYT(b.return_at, "EEE d MMM, HH:mm")}
        </p>
      </header>

      {b.status === "confirmed" && <Notice tone="info">Your car is booked. Come to the counter at the pick-up time with your passport and licence.</Notice>}
      {b.status === "flagged" && (
        <Notice tone="warning">Staff check this booking before it is confirmed, for example your documents or your licence. You can still cancel it for free.</Notice>
      )}
      {b.status === "overdue" && (
        <Notice tone="warning">
          {`Your car was due back ${formatMYT(b.return_at, "EEE d MMM, HH:mm")}. After the first free hour, each started hour costs ${formatRMShort(b.late_fee_per_hour_sen)}. Please bring it back or call us.`}
        </Notice>
      )}
      {b.status === "cancelled" && (
        <Notice tone="info">
          {b.cancel_reason === "customer"
            ? "You cancelled this booking."
            : b.cancel_reason === "rejected"
              ? `We could not accept this booking${b.cancel_note ? `: ${b.cancel_note}` : "."}`
              : b.cancel_reason === "no_show"
                ? "This booking was cancelled because the car was not picked up within 2 hours of the pick-up time. Nothing was charged."
                : "This booking was cancelled."}
        </Notice>
      )}

      <ListGroup header="Money">
        <ListRow title={`Rental, ${b.days} ${b.days === 1 ? "day" : "days"}`} value={formatRMShort(b.rental_sen)} />
        <ListRow title="Deposit, returned after the rental" value={formatRMShort(b.security_deposit_sen)} />
        {b.amount_paid_sen > 0 && <ListRow title="Paid" value={formatRMShort(b.amount_paid_sen)} />}
        {(b.status === "pending_payment" || b.status === "flagged" || b.status === "confirmed") && <ListRow title="To pay in cash at pick-up" value={<span className="font-semibold text-ink">{formatRMShort(Math.max(0, due))}</span>} />}
      </ListGroup>

      {(b.status === "confirmed" || b.status === "flagged") && (
        <ListGroup header="Bring to the counter" footer={`The first hour after your return time is free; then ${formatRMShort(b.late_fee_per_hour_sen)} for each started hour.`}>
          <ListRow leading={<IdCard />} title="Your passport and driving licence" />
          {me?.licence_foreign && <ListRow leading={<IdCard />} title="Your International Driving Permit" />}
        </ListGroup>
      )}

      {cancellable && <CancelButton bookingId={b.id} />}
    </div>
  );
}
