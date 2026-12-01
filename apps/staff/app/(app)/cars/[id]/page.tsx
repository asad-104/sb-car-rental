/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BOOKING_STATUS_TONE, CAR_STATUS_TONE, formatMYT, formatRM } from "@sb/core";
import { StatusChip } from "@sb/ui";
import { carPhotoUrl } from "@/lib/cars";
import { createClient } from "@/lib/supabase/server";

export default async function CarPage({ params }: PageProps<"/cars/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTranslations("cars");
  const ts = await getTranslations("status");
  const tb = await getTranslations("bookingStatus");

  const supabase = await createClient();
  const [{ data: car }, { data: photos }, { data: bookings }] = await Promise.all([
    supabase.from("cars").select("*").eq("id", id).maybeSingle(),
    supabase.from("car_photos").select("path").eq("car_id", id).order("sort"),
    supabase
      .from("bookings")
      .select("id, ref, pickup_at, return_at, status")
      .eq("car_id", id)
      .in("status", ["flagged", "confirmed", "on_rent", "overdue"])
      .order("pickup_at")
      .limit(5),
  ]);
  if (!car) notFound();

  const paths = photos?.length ? photos.map((p) => p.path) : car.cover_photo_path ? [car.cover_photo_path] : [];
  const rows: [string, string][] = [
    [t("detail.year"), String(car.year)],
    [t("detail.seats"), String(car.seats)],
    [t("detail.gearbox"), car.transmission === "auto" ? t("detail.auto") : t("detail.manual")],
    [t("detail.dailyRate"), formatRM(car.daily_rate_sen)],
    [t("detail.deposit"), formatRM(car.security_deposit_sen)],
    [t("detail.lateFee"), formatRM(car.late_fee_per_hour_sen)],
    ...(car.odometer_km != null ? ([[t("detail.odometer"), t("detail.km", { km: car.odometer_km.toLocaleString("en-MY") })]] as [string, string][]) : []),
  ];

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-5 px-4 py-6">
      <Link href="/cars" className="flex min-h-11 items-center gap-2 self-start font-medium text-muted">
        <svg viewBox="0 0 24 24" className="size-5 rtl:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d="m15 18-6-6 6-6" />
        </svg>
        {t("detail.back")}
      </Link>

      {paths.length > 0 ? (
        <div className="-mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4">
          {paths.map((p, i) => (
            <img key={p} src={carPhotoUrl(p)} alt={i === 0 ? `${car.make} ${car.model}` : ""} className="aspect-[4/3] w-[88%] shrink-0 snap-start rounded-xl object-cover" />
          ))}
        </div>
      ) : (
        <p className="grid aspect-[4/3] place-items-center rounded-xl bg-surface text-muted">{t("detail.noPhoto")}</p>
      )}

      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-wide" dir="ltr">
          {car.plate}
        </h1>
        <p className="text-lg">
          {car.make} {car.model}
          {car.colour ? `, ${car.colour}` : ""}
        </p>
        <span>
          {car.is_active ? (
            <StatusChip tone={CAR_STATUS_TONE[car.status]} label={ts(car.status)} />
          ) : (
            <StatusChip tone="grey" label={t("retired")} />
          )}
        </span>
      </header>

      <dl className="divide-y divide-line rounded-xl bg-card ring-1 ring-line">
        {rows.map(([k, v]) => (
          <div key={k} className="flex min-h-12 items-center justify-between gap-4 px-4 py-2">
            <dt className="text-muted">{k}</dt>
            <dd className="font-medium" dir="ltr">
              {v}
            </dd>
          </div>
        ))}
      </dl>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">{t("detail.upcoming")}</h2>
        {bookings?.length ? (
          <ul className="flex flex-col gap-2">
            {bookings.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 rounded-xl bg-card p-3 ring-1 ring-line">
                <span className="flex flex-col">
                  <span className="font-semibold" dir="ltr">{b.ref}</span>
                  <span className="text-sm text-muted" dir="ltr">
                    {formatMYT(b.pickup_at, "d MMM, HH:mm")} – {formatMYT(b.return_at, "d MMM, HH:mm")}
                  </span>
                </span>
                <StatusChip tone={BOOKING_STATUS_TONE[b.status]} label={tb(b.status)} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">{t("detail.noUpcoming")}</p>
        )}
      </section>
    </main>
  );
}
