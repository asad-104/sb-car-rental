import { notFound, redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { nowISO } from "@/lib/today";
import { sideOf, type Fuel, type Side } from "@/lib/inspection";
import { ReturnWizard, type ReturnBooking } from "./wizard";

type Row = {
  id: string;
  ref: string;
  status: string;
  return_at: string;
  car: { plate: string; make: string; model: string } | null;
  customer: { full_name: string | null; email: string | null } | null;
};

/**
 * Take a car back: only while it is out (on rent or overdue). The return time is now, when the staff member
 * starts checking the car; the database accepts it for 30 minutes, so the late fee shown is the fee saved.
 */
export default async function ReturnPage({ params }: PageProps<"/bookings/[id]/return">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requireStaff();

  const supabase = await createClient();
  const { data: b } = await supabase
    .from("bookings")
    .select("id, ref, status, return_at, car:cars(plate, make, model), customer:profiles!bookings_customer_id_fkey(full_name, email)")
    .eq("id", id)
    .returns<Row[]>()
    .maybeSingle();
  if (!b || !b.car) notFound();
  if (b.status !== "on_rent" && b.status !== "overdue") redirect(`/bookings/${b.id}`);

  const returnedAt = nowISO();
  const [{ data: quote }, { data: handover }] = await Promise.all([
    supabase.rpc("return_quote", { p_booking_id: b.id, p_returned_at: returnedAt }).single(),
    supabase.from("inspections").select("odometer_km, fuel, photo_paths").eq("booking_id", b.id).eq("kind", "handover").maybeSingle(),
  ]);
  if (!quote) notFound();

  // The pick-up photo of each side, shown faded in the empty slot (links expire after 30 minutes).
  const before: Partial<Record<Side, string>> = {};
  await Promise.all(
    (handover?.photo_paths ?? []).map(async (path) => {
      const side = sideOf(path);
      if (!side || before[side]) return;
      const { data } = await supabase.storage.from("inspections").createSignedUrl(path, 1800);
      if (data?.signedUrl) before[side] = data.signedUrl;
    }),
  );

  const booking: ReturnBooking = {
    id: b.id,
    ref: b.ref,
    customerName: b.customer?.full_name || b.customer?.email || "",
    car: `${b.car.plate} · ${b.car.make} ${b.car.model}`,
    returnedAt,
    lateMinutes: quote.late_minutes,
    lateFeeSen: quote.late_fee_sen,
    depositSen: quote.deposit_sen,
    depositMethod: quote.deposit_method ?? "cash",
    handoverOdometer: quote.handover_odometer_km,
    handoverFuel: (handover?.fuel as Fuel | undefined) ?? null,
    before,
    canWaive: me.role === "admin" && me.mfa,
  };
  return <ReturnWizard booking={booking} />;
}
