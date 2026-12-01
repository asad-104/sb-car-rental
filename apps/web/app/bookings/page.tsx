import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { CalendarDays } from "lucide-react";
import { BOOKING_STATUS_TONE, formatMYT } from "@sb/core";
import { EmptyState, ListGroup, ListRow, Skeleton, StatusBadge } from "@sb/ui";
import { createClient } from "@/lib/supabase/server";
import { BOOKING_LABEL } from "./labels";

export const metadata: Metadata = { title: "My bookings" };

export default function BookingsPage() {
  return (
    <main className="mx-auto w-full max-w-xl px-(--margin) pt-10 pb-20">
      <h1 className="pb-6 text-(length:--t-large-title) leading-tight font-bold tracking-(--tracking-title)">My bookings</h1>
      <Suspense fallback={<Skeleton className="h-40 w-full rounded-(--r-group)" />}>
        <List />
      </Suspense>
    </main>
  );
}

async function List() {
  await connection();
  const supabase = await createClient();
  // RLS returns only this customer's bookings.
  const { data } = await supabase
    .from("bookings")
    .select("id, ref, status, pickup_at, return_at, car:car_catalogue(make, model)")
    .order("pickup_at", { ascending: false })
    .returns<{ id: string; ref: string; status: keyof typeof BOOKING_LABEL; pickup_at: string; return_at: string; car: { make: string; model: string } | null }[]>();
  const rows = data ?? [];
  const now = new Date().toISOString();
  const upcoming = rows.filter((b) => b.return_at >= now && b.status !== "cancelled" && b.status !== "closed");
  const past = rows.filter((b) => !upcoming.includes(b));

  if (rows.length === 0) {
    return (
      <div className="rounded-(--r-group) bg-surface-1">
        <EmptyState
          icon={<CalendarDays />}
          title="No bookings yet"
          message="Pick your dates and choose a car; your bookings show up here."
          action={
            <Link href="/#book" className="ui-press ui-focus inline-flex min-h-11 items-center rounded-full bg-accent px-6 font-semibold text-on-accent">
              Find a car
            </Link>
          }
        />
      </div>
    );
  }

  const group = (title: string, list: typeof rows) =>
    list.length > 0 && (
      <ListGroup header={title}>
        {list.map((b) => (
          <ListRow
            key={b.id}
            href={`/bookings/${b.ref}`}
            as={Link}
            title={b.car ? `${b.car.make} ${b.car.model}` : b.ref}
            subtitle={<span className="ui-num">{formatMYT(b.pickup_at, "EEE d MMM, HH:mm")} · {b.ref}</span>}
            value={<StatusBadge tone={BOOKING_STATUS_TONE[b.status]} label={BOOKING_LABEL[b.status]} />}
          />
        ))}
      </ListGroup>
    );

  return (
    <div className="flex flex-col gap-6">
      {group("Coming up", upcoming)}
      {group("Earlier", past)}
    </div>
  );
}
