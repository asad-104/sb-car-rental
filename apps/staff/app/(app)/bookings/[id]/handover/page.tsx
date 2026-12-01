import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { Notice } from "@sb/ui";
import { HandoverWizard, type HandoverBooking } from "./wizard";

type Row = {
  id: string;
  ref: string;
  status: string;
  rental_sen: number;
  amount_paid_sen: number;
  security_deposit_sen: number;
  customer_id: string;
  car: { plate: string; make: string; model: string; status: string; odometer_km: number | null } | null;
  customer: { full_name: string | null; email: string | null } | null;
};

/** Hand over: only for a confirmed booking whose car is in the yard. Anything else goes back to the booking. */
export default async function HandoverPage({ params }: PageProps<"/bookings/[id]/handover">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTranslations("handover");

  const supabase = await createClient();
  const { data: b } = await supabase
    .from("bookings")
    .select(
      "id, ref, status, rental_sen, amount_paid_sen, security_deposit_sen, customer_id, car:cars(plate, make, model, status, odometer_km), customer:profiles!bookings_customer_id_fkey(full_name, email)",
    )
    .eq("id", id)
    .returns<Row[]>()
    .maybeSingle();
  if (!b || !b.car) notFound();
  if (b.status !== "confirmed") redirect(`/bookings/${b.id}`);

  if (b.car.status !== "available") {
    return (
      <main className="mx-auto flex w-full max-w-lg flex-col gap-4 px-(--margin) pt-[calc(env(safe-area-inset-top)+1rem)]">
        <h1 className="text-(length:--t-title1) font-bold">{t("title")}</h1>
        <Notice tone="warning">{t("carNotReady")}</Notice>
        <Link href={`/bookings/${b.id}`} className="ui-focus text-(length:--t-body) text-accent">
          {t("backToBooking")}
        </Link>
      </main>
    );
  }

  const [{ data: details }, { data: docs }] = await Promise.all([
    supabase.from("customer_profiles").select("passport_number, licence_foreign").eq("user_id", b.customer_id).maybeSingle(),
    supabase.from("customer_documents").select("kind, storage_path, created_at").eq("user_id", b.customer_id).is("deleted_at", null).order("created_at", { ascending: false }),
  ]);

  // The newest passport and licence photos, to hold up against the real ones (links expire after 10 minutes).
  const newest = new Map<string, string>();
  for (const d of docs ?? []) if (!newest.has(d.kind)) newest.set(d.kind, d.storage_path);
  const wanted: HandoverBooking["documents"][number]["kind"][] = ["passport", "licence_front", ...(details?.licence_foreign ? (["idp"] as const) : [])];
  const documents = (
    await Promise.all(
      wanted.map(async (kind) => {
        const path = newest.get(kind);
        if (!path) return { kind, url: null, pdf: false };
        const { data } = await supabase.storage.from("kyc").createSignedUrl(path, 600);
        return { kind, url: data?.signedUrl ?? null, pdf: path.endsWith(".pdf") };
      }),
    )
  );

  const booking: HandoverBooking = {
    id: b.id,
    ref: b.ref,
    customerName: b.customer?.full_name || b.customer?.email || "",
    passportNumber: details?.passport_number ?? null,
    car: `${b.car.plate} · ${b.car.make} ${b.car.model}`,
    lastOdometer: b.car.odometer_km,
    dueSen: Math.max(0, b.rental_sen - b.amount_paid_sen),
    depositSen: b.security_deposit_sen,
    documents,
  };
  return <HandoverWizard booking={booking} />;
}
