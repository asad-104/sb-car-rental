import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Banknote, ChevronLeft, ChevronRight } from "lucide-react";
import { formatMYT, formatRM } from "@sb/core";
import { EmptyState, ListGroup, ListRow, NavBar } from "@sb/ui";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { middayMYT, shiftDay, todayDateMYT } from "@/lib/today";

type Movement = {
  id: number;
  at: string;
  direction: "in" | "out";
  reason: "rental" | "deposit_taken" | "deposit_returned" | "late_fee" | "damage" | "float_adjust";
  amount_sen: number;
  method: "cash" | "transfer";
  booking: { id: string; ref: string } | null;
  staff: { full_name: string | null; email: string | null } | null;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Cash: one day's drawer (Malaysia time). The totals come from the database's cash_summary, the same sum the
 * tests check; the list below is every movement of that day. Bank transfers are shown but never counted as cash.
 * Counting the drawer and closing the day come later (Phase 3).
 */
export default async function CashPage({ searchParams }: PageProps<"/cash">) {
  await requireStaff();
  const t = await getTranslations("cash");
  const today = todayDateMYT();
  const raw = (await searchParams).day;
  const asked = typeof raw === "string" && DAY.test(raw) ? raw : today;
  const day = asked > today ? today : asked;
  const isToday = day === today;

  const supabase = await createClient();
  const start = middayMYT(day).getTime() - 12 * 3_600_000;
  const [{ data: sum }, { data: moves }] = await Promise.all([
    supabase.rpc("cash_summary", { p_day: day }).single(),
    supabase
      .from("cash_movements")
      .select("id, at, direction, reason, amount_sen, method, booking:bookings(id, ref), staff:profiles!cash_movements_staff_id_fkey(full_name, email)")
      .gte("at", new Date(start).toISOString())
      .lt("at", new Date(start + 86_400_000).toISOString())
      .order("at", { ascending: false })
      .returns<Movement[]>(),
  ]);

  const rm = (sen: number) => <span dir="ltr" className="ui-num">{formatRM(sen)}</span>;
  const signed = (m: Movement) => (
    <span dir="ltr" className={`ui-num font-semibold ${m.direction === "in" ? "text-ink" : "text-ink-2"}`}>
      {m.direction === "in" ? "+" : "−"}
      {formatRM(m.amount_sen)}
    </span>
  );

  return (
    <>
      <NavBar title={t("title")} />
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-(--margin)">
        {/* Day switcher: earlier days on the start side, later on the end side (mirrors in Arabic). */}
        <nav aria-label={t("days")} className="flex items-center justify-between gap-2">
          <Link
            href={`/cash?day=${shiftDay(day, -1)}`}
            aria-label={t("earlier")}
            className="ui-press ui-focus grid size-11 place-items-center rounded-full bg-surface-1 text-accent"
          >
            <ChevronLeft aria-hidden className="size-5 rtl:rotate-180" strokeWidth={2.25} />
          </Link>
          <p className="text-(length:--t-body) font-semibold">
            {isToday ? t("today") : <span dir="ltr" className="ui-num">{formatMYT(middayMYT(day), "EEE d MMM yyyy")}</span>}
          </p>
          {isToday ? (
            <span className="size-11" aria-hidden />
          ) : (
            <Link
              href={day === shiftDay(today, -1) ? "/cash" : `/cash?day=${shiftDay(day, 1)}`}
              aria-label={t("later")}
              className="ui-press ui-focus grid size-11 place-items-center rounded-full bg-surface-1 text-accent"
            >
              <ChevronRight aria-hidden className="size-5 rtl:rotate-180" strokeWidth={2.25} />
            </Link>
          )}
        </nav>

        <div className="flex flex-col gap-1">
          <p className="text-(length:--t-subhead) text-ink-2">{t("net")}</p>
          <p className="text-(length:--t-large-title) font-bold">
            <span dir="ltr" className="ui-num">
              {(sum?.net_cash_sen ?? 0) < 0 ? "−" : ""}
              {formatRM(Math.abs(sum?.net_cash_sen ?? 0))}
            </span>
          </p>
        </div>

        <ListGroup footer={t("netHelp")}>
          <ListRow title={t("cashIn")} value={rm(sum?.cash_in_sen ?? 0)} />
          <ListRow title={t("cashOut")} value={rm(sum?.cash_out_sen ?? 0)} />
          {(sum?.transfer_in_sen ?? 0) > 0 && <ListRow title={t("transferIn")} value={rm(sum!.transfer_in_sen)} />}
          {(sum?.transfer_out_sen ?? 0) > 0 && <ListRow title={t("transferOut")} value={rm(sum!.transfer_out_sen)} />}
        </ListGroup>

        <ListGroup header={t("held", { n: sum?.deposits_held ?? 0 })} footer={t("heldHelp")}>
          <ListRow title={t("heldCash")} value={rm(sum?.deposits_held_cash_sen ?? 0)} />
          {(sum?.deposits_held_transfer_sen ?? 0) > 0 && <ListRow title={t("heldTransfer")} value={rm(sum!.deposits_held_transfer_sen)} />}
        </ListGroup>

        {moves?.length ? (
          <ListGroup header={t("movements", { n: moves.length })}>
            {moves.map((m) => (
              <ListRow
                key={m.id}
                href={m.booking ? `/bookings/${m.booking.id}` : undefined}
                as={Link}
                title={t(`reasons.${m.reason}`)}
                subtitle={
                  <span>
                    <span dir="ltr" className="ui-num">
                      {formatMYT(m.at, "HH:mm")}
                      {m.booking ? ` · ${m.booking.ref}` : ""}
                    </span>
                    {m.method === "transfer" ? ` · ${t("transfer")}` : ""}
                    {m.staff ? ` · ${m.staff.full_name || m.staff.email}` : ""}
                  </span>
                }
                value={signed(m)}
              />
            ))}
          </ListGroup>
        ) : (
          <div className="rounded-(--r-group) bg-surface-1">
            <EmptyState icon={<Banknote />} title={t("empty.title")} message={isToday ? t("empty.today") : t("empty.day")} />
          </div>
        )}
      </main>
    </>
  );
}
