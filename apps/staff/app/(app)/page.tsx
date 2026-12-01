import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CalendarCheck } from "lucide-react";
import { BOOKING_STATUS_TONE, formatMYT } from "@sb/core";
import { EmptyState, ListGroup, ListRow, NavBar, StatusBadge } from "@sb/ui";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayMYT } from "@/lib/today";

type Row = {
  id: string;
  ref: string;
  status: "pending_payment" | "flagged" | "confirmed" | "on_rent" | "overdue" | "returned" | "closed" | "cancelled";
  pickup_at: string;
  return_at: string;
  flag_reasons: string[];
  car: { plate: string; make: string; model: string } | null;
  customer: { full_name: string | null } | null;
};

/**
 * Today: what needs a person now. Every list comes from the bookings table (real data only); a list with nothing
 * in it is left out, and a quiet day says so. Live updates arrive with Realtime in a later step.
 */
export default async function TodayPage() {
  const user = await requireStaff();
  const t = await getTranslations("today");
  const tb = await getTranslations("bookingStatus");

  const { label: todayLabel, start, end } = todayMYT();

  const supabase = await createClient();
  const select = "id, ref, status, pickup_at, return_at, flag_reasons, car:cars(plate, make, model), customer:profiles!bookings_customer_id_fkey(full_name)";
  const [flagged, overdue, pickups, returns] = await Promise.all([
    supabase.from("bookings").select(select).eq("status", "flagged").order("pickup_at").returns<Row[]>(),
    supabase.from("bookings").select(select).eq("status", "overdue").order("return_at").returns<Row[]>(),
    supabase.from("bookings").select(select).eq("status", "confirmed").gte("pickup_at", start).lt("pickup_at", end).order("pickup_at").returns<Row[]>(),
    supabase.from("bookings").select(select).eq("status", "on_rent").gte("return_at", start).lt("return_at", end).order("return_at").returns<Row[]>(),
  ]);

  // A booking whose car went to the workshop needs a swap before anything else; the rest wait for approval.
  const needsCar = (flagged.data ?? []).filter((r) => r.flag_reasons.includes("car_unavailable"));
  const approval = (flagged.data ?? []).filter((r) => !r.flag_reasons.includes("car_unavailable"));

  const sections = [
    { key: "needsCar", rows: needsCar, time: (r: Row) => r.pickup_at, pattern: "EEE d MMM, HH:mm" },
    // Approvals and overdue cars can be on any day, so they show the date; today's lists show the time only.
    { key: "approval", rows: approval, time: (r: Row) => r.pickup_at, pattern: "EEE d MMM, HH:mm" },
    { key: "overdue", rows: overdue.data ?? [], time: (r: Row) => r.return_at, pattern: "EEE d MMM, HH:mm" },
    { key: "pickups", rows: pickups.data ?? [], time: (r: Row) => r.pickup_at, pattern: "HH:mm" },
    { key: "returns", rows: returns.data ?? [], time: (r: Row) => r.return_at, pattern: "HH:mm" },
  ] as const;
  const anything = sections.some((s) => s.rows.length > 0);

  return (
    <>
      <NavBar title={t("title")} />
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-(--margin)">
        <p className="text-(length:--t-subhead) text-ink-2">
          {t("hello", { name: user.name })} · <span className="ui-num">{todayLabel}</span>
        </p>
        {anything ? (
          sections
            .filter((s) => s.rows.length > 0)
            .map((s) => (
              <ListGroup key={s.key} header={`${t(`sections.${s.key}`)} · ${s.rows.length}`}>
                {s.rows.map((r) => (
                  <ListRow
                    key={r.id}
                    href={`/bookings/${r.id}`}
                    as={Link}
                    title={r.customer?.full_name || r.ref}
                    subtitle={
                      <span dir="ltr" className="ui-num">
                        {formatMYT(s.time(r), s.pattern)} · {r.car?.plate}
                      </span>
                    }
                    value={
                      s.key === "needsCar" ? (
                        <StatusBadge tone={BOOKING_STATUS_TONE[r.status]} label={t("needsCarBadge")} />
                      ) : (
                        <StatusBadge tone={BOOKING_STATUS_TONE[r.status]} label={tb(r.status)} />
                      )
                    }
                  />
                ))}
              </ListGroup>
            ))
        ) : (
          <div className="rounded-(--r-group) bg-surface-1">
            <EmptyState icon={<CalendarCheck />} title={t("quiet.title")} message={t("quiet.message")} />
          </div>
        )}
      </main>
    </>
  );
}
