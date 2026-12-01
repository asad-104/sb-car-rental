import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ChevronLeft, MessageCircle, Phone } from "lucide-react";
import { BOOKING_STATUS_TONE, formatMYT, formatRM } from "@sb/core";
import { ListGroup, ListRow, NavBar, Notice, StatusBadge } from "@sb/ui";
import { createClient } from "@/lib/supabase/server";
import { ageOn, hasStarted } from "@/lib/age";
import { nowISO } from "@/lib/today";
import { BookingActions } from "./actions";

type Booking = {
  id: string;
  ref: string;
  status: "pending_payment" | "flagged" | "confirmed" | "on_rent" | "overdue" | "returned" | "closed" | "cancelled";
  approved_at: string | null;
  pickup_at: string;
  return_at: string;
  days: number;
  rental_sen: number;
  security_deposit_sen: number;
  amount_paid_sen: number;
  late_fee_sen: number;
  damage_fee_sen: number;
  flag_reasons: string[];
  cancel_reason: string | null;
  cancel_note: string | null;
  customer_id: string;
  car: { id: string; plate: string; make: string; model: string } | null;
  customer: { full_name: string | null; phone: string | null; email: string | null } | null;
};

const KINDS = ["passport", "licence_front", "licence_back", "idp"] as const;

export default async function StaffBookingPage({ params }: PageProps<"/bookings/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTranslations("booking");
  const tb = await getTranslations("bookingStatus");
  const th = await getTranslations("handover");
  const tr = await getTranslations("return");

  const supabase = await createClient();
  const { data: b } = await supabase
    .from("bookings")
    .select(
      "id, ref, status, approved_at, pickup_at, return_at, days, rental_sen, security_deposit_sen, amount_paid_sen, late_fee_sen, damage_fee_sen, flag_reasons, cancel_reason, cancel_note, customer_id, car:cars(id, plate, make, model), customer:profiles!bookings_customer_id_fkey(full_name, phone, email)",
    )
    .eq("id", id)
    .returns<Booking[]>()
    .maybeSingle();
  if (!b) notFound();

  const [{ data: details }, { data: docs }, { data: deposit }, { data: inspections }] = await Promise.all([
    supabase.from("customer_profiles").select("*").eq("user_id", b.customer_id).maybeSingle(),
    supabase.from("customer_documents").select("kind, storage_path, created_at").eq("user_id", b.customer_id).is("deleted_at", null).order("created_at", { ascending: false }),
    supabase.from("security_deposits").select("amount_sen, method, returned_sen, deducted_sen").eq("booking_id", b.id).maybeSingle(),
    supabase.from("inspections").select("kind, odometer_km, fuel, has_damage, notes, photo_paths").eq("booking_id", b.id),
  ]);

  // Newest of each kind, opened through links that expire after 5 minutes.
  const newest = new Map<string, string>();
  for (const d of docs ?? []) if (!newest.has(d.kind)) newest.set(d.kind, d.storage_path);
  const photos = (
    await Promise.all(
      KINDS.filter((k) => newest.has(k)).map(async (k) => {
        const path = newest.get(k)!;
        const { data } = await supabase.storage.from("kyc").createSignedUrl(path, 300);
        return { kind: k, url: data?.signedUrl ?? null, pdf: path.endsWith(".pdf") };
      }),
    )
  ).filter((p) => p.url);

  const phone = b.customer?.phone?.replace(/[^\d+]/g, "") ?? "";
  // Before the handover: everything still to collect. After it: what was recorded at the counter.
  const due = b.rental_sen + b.security_deposit_sen - b.amount_paid_sen;
  const handover = inspections?.find((x) => x.kind === "handover");
  const returned = inspections?.find((x) => x.kind === "return");
  // Its car is in the workshop: offer the cars that are free for the same dates.
  const needsCar = b.status === "flagged" && b.flag_reasons.includes("car_unavailable");
  const { data: swap } = needsCar ? await supabase.rpc("swap_options", { p_booking_id: b.id }) : { data: null };
  // Once approved, the old reasons are settled: only the car still needs a person.
  const reasons = b.approved_at ? b.flag_reasons.filter((r) => r === "car_unavailable") : b.flag_reasons;
  const tsv = await getTranslations("cars.service");
  // Overdue: how late, and the late fee if the car came back now.
  const { data: late } = b.status === "overdue" ? await supabase.rpc("return_quote", { p_booking_id: b.id, p_returned_at: nowISO() }).single() : { data: null };
  const beforeHandover = b.status === "flagged" || b.status === "confirmed" || b.status === "pending_payment";

  return (
    <>
      <NavBar
        title={b.ref}
        leading={
          <Link href="/" className="ui-focus -ms-1 flex min-h-11 items-center gap-0.5 rounded-(--r-control) pe-2 text-(length:--t-body) text-accent">
            <ChevronLeft aria-hidden className="size-6 rtl:rotate-180" strokeWidth={2} />
            {t("back")}
          </Link>
        }
      />
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-(--margin)">
        <div className="flex items-center justify-between gap-3">
          <p className="text-(length:--t-title3) font-semibold">{b.customer?.full_name || b.customer?.email}</p>
          <StatusBadge tone={BOOKING_STATUS_TONE[b.status]} label={needsCar ? tsv("needsCar") : tb(b.status)} />
        </div>

        {b.status === "flagged" && reasons.length > 0 && (
          <Notice tone="warning">
            <span className="block font-semibold">{t("why")}</span>
            {reasons.map((r) => (t.has(`reasons.${r}`) ? t(`reasons.${r}`) : r)).join(" · ")}
          </Notice>
        )}
        {b.status === "cancelled" && b.cancel_reason === "no_show" && <Notice tone="info">{t("noShow")}</Notice>}
        {b.status === "cancelled" && b.cancel_note && <Notice tone="info">{b.cancel_note}</Notice>}
        {late && (
          <Notice tone="warning">
            <span className="block font-semibold">{tr("money.late", { h: Math.floor(late.late_minutes / 60), m: late.late_minutes % 60 })}</span>
            {t("lateFeeSoFar", { amount: formatRM(late.late_fee_sen) })}
          </Notice>
        )}

        <ListGroup header={t("rental")}>
          <ListRow title={t("car")} value={<span dir="ltr">{b.car ? `${b.car.plate} · ${b.car.make} ${b.car.model}` : ""}</span>} href={b.car ? `/cars/${b.car.id}` : undefined} as={Link} />
          <ListRow title={t("pickup")} value={<span dir="ltr" className="ui-num">{formatMYT(b.pickup_at, "EEE d MMM, HH:mm")}</span>} />
          <ListRow title={t("return")} value={<span dir="ltr" className="ui-num">{formatMYT(b.return_at, "EEE d MMM, HH:mm")}</span>} />
          {beforeHandover && <ListRow title={t("toCollect")} value={<span dir="ltr" className="font-semibold text-ink">{formatRM(Math.max(0, due))}</span>} />}
        </ListGroup>

        {handover && (
          <ListGroup header={t("handedOver")}>
            {deposit && (
              <ListRow
                title={th("review.deposit", { method: th(`deposit.${deposit.method}`) })}
                value={<span dir="ltr" className="ui-num">{formatRM(deposit.amount_sen)}</span>}
              />
            )}
            <ListRow title={th("odometer.title")} value={<span dir="ltr" className="ui-num">{handover.odometer_km.toLocaleString("en-MY")} km</span>} />
            <ListRow title={th("fuel.title")} value={th(`fuel.levels.${handover.fuel}`)} />
            <ListRow title={th("review.photos")} value={<span className="ui-num">{handover.photo_paths.length}</span>} />
            {handover.notes && <ListRow title={th("review.notes")} subtitle={handover.notes} />}
          </ListGroup>
        )}

        {returned && (
          <ListGroup header={t("returned")}>
            <ListRow title={th("odometer.title")} value={<span dir="ltr" className="ui-num">{returned.odometer_km.toLocaleString("en-MY")} km</span>} />
            <ListRow title={th("fuel.title")} value={th(`fuel.levels.${returned.fuel}`)} />
            <ListRow title={th("review.photos")} value={<span className="ui-num">{returned.photo_paths.length}</span>} />
            <ListRow title={tr("money.damage")} value={returned.has_damage ? tr("damage.damage") : tr("damage.none")} subtitle={returned.notes ?? undefined} />
            <ListRow title={tr("money.lateFee")} value={<span dir="ltr" className="ui-num">{formatRM(b.late_fee_sen)}</span>} />
            {b.damage_fee_sen > 0 && <ListRow title={tr("money.damage")} value={<span dir="ltr" className="ui-num">{formatRM(b.damage_fee_sen)}</span>} />}
            {deposit?.returned_sen != null && (
              <ListRow title={tr("money.backTo", { method: th(`deposit.${deposit.method}`) })} value={<span dir="ltr" className="ui-num">{formatRM(deposit.returned_sen)}</span>} />
            )}
          </ListGroup>
        )}

        {phone && (
          <div className="grid grid-cols-2 gap-2">
            <a href={`tel:${phone}`} className="ui-press ui-focus flex min-h-11 items-center justify-center gap-2 rounded-(--r-cell) bg-surface-1 text-(length:--t-body) font-semibold text-accent-ink">
              <Phone aria-hidden className="size-4" /> {t("call")}
            </a>
            <a href={`https://wa.me/${phone.replace("+", "")}`} target="_blank" rel="noreferrer" className="ui-press ui-focus flex min-h-11 items-center justify-center gap-2 rounded-(--r-cell) bg-surface-1 text-(length:--t-body) font-semibold text-accent-ink">
              <MessageCircle aria-hidden className="size-4" /> WhatsApp
            </a>
          </div>
        )}

        <ListGroup header={t("customer")}>
          <ListRow title={t("phone")} value={<span dir="ltr">{b.customer?.phone ?? t("none")}</span>} />
          {details ? (
            <>
              <ListRow title={t("passportNo")} value={<span dir="ltr">{details.passport_number}</span>} />
              <ListRow title={t("nationality")} value={details.nationality} />
              <ListRow title={t("age")} value={ageOn(details.date_of_birth, formatMYT(b.pickup_at, "yyyy-MM-dd"))} />
              <ListRow title={t("passportExpiry")} value={<span dir="ltr">{details.passport_expiry}</span>} />
              <ListRow title={t("licenceExpiry")} value={<span dir="ltr">{details.licence_expiry}</span>} />
              <ListRow title={t("licenceFrom")} value={details.licence_foreign ? t("abroad") : t("malaysia")} />
            </>
          ) : (
            <ListRow title={t("noDetails")} />
          )}
        </ListGroup>

        <section className="flex flex-col gap-1.5">
          <h2 className="px-4 text-(length:--t-footnote) text-ink-2">{t("documents")}</h2>
          {photos.length ? (
            <ul className="grid grid-cols-2 gap-2">
              {photos.map((p) => (
                <li key={p.kind}>
                  <a href={p.url!} target="_blank" rel="noreferrer" className="ui-press ui-focus flex flex-col gap-1.5 rounded-(--r-cell) bg-surface-1 p-2">
                    {p.pdf ? (
                      <span className="grid aspect-[4/3] place-items-center rounded-(--r-control) bg-surface-3 text-(length:--t-subhead) text-ink-2">PDF</span>
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element -- signed storage URL, expires in 5 minutes
                      <img src={p.url!} alt={t(`docs.${p.kind}`)} className="aspect-[4/3] w-full rounded-(--r-control) object-cover" />
                    )}
                    <span className="px-1 text-(length:--t-footnote) font-medium">{t(`docs.${p.kind}`)}</span>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-(--r-group) bg-surface-1 px-4 py-3 text-(length:--t-body) text-ink-2">{t("noDocuments")}</p>
          )}
        </section>

        <BookingActions bookingId={b.id} status={b.status} started={hasStarted(b.pickup_at)} swap={swap ?? undefined} />
      </main>
    </>
  );
}
