import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Car, ChevronLeft } from "lucide-react";
import { BOOKING_STATUS_TONE, CAR_STATUS_TONE, formatMYT, formatRM } from "@sb/core";
import { ListGroup, ListRow, NavBar, Notice, StatusBadge } from "@sb/ui";
import { carPhotoUrl } from "@/lib/cars";
import { createClient } from "@/lib/supabase/server";
import { ServiceActions } from "./service";

export default async function CarPage({ params }: PageProps<"/cars/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTranslations("cars");
  const ts = await getTranslations("status");
  const tb = await getTranslations("bookingStatus");

  const supabase = await createClient();
  const [{ data: car }, { data: photos }, { data: bookings }, { data: service }] = await Promise.all([
    supabase.from("cars").select("*").eq("id", id).maybeSingle(),
    supabase.from("car_photos").select("path").eq("car_id", id).order("sort"),
    supabase
      .from("bookings")
      .select("id, ref, pickup_at, return_at, status, flag_reasons")
      .eq("car_id", id)
      .in("status", ["flagged", "confirmed", "on_rent", "overdue"])
      .order("pickup_at")
      .limit(50),
    supabase.from("maintenance_windows").select("starts_at, expected_end_at, reason").eq("car_id", id).is("closed_at", null).maybeSingle(),
  ]);
  if (!car) notFound();

  const tsv = await getTranslations("cars.service");
  const paths = photos?.length ? photos.map((p) => p.path) : car.cover_photo_path ? [car.cover_photo_path] : [];

  return (
    <>
      <NavBar
        title={car.plate}
        leading={
          <Link href="/cars" className="ui-focus -ms-1 flex min-h-11 items-center gap-0.5 rounded-(--r-control) pe-2 text-(length:--t-body) text-accent">
            <ChevronLeft aria-hidden className="size-6 rtl:rotate-180" strokeWidth={2} />
            {t("detail.back")}
          </Link>
        }
      />
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-(--margin)">
        {paths.length > 0 ? (
          <div className="-mx-(--margin) flex snap-x snap-mandatory gap-2 overflow-x-auto px-(--margin) [scrollbar-width:none]">
            {paths.map((p, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- storage URL, shrunk on upload
              <img key={p} src={carPhotoUrl(p)} alt={i === 0 ? `${car.make} ${car.model}` : ""} className="aspect-[4/3] w-[88%] shrink-0 snap-start rounded-(--r-group) object-cover" />
            ))}
          </div>
        ) : (
          <div className="grid aspect-[4/3] place-items-center rounded-(--r-group) bg-surface-3 text-ink-3">
            <span className="flex flex-col items-center gap-2 text-(length:--t-subhead)">
              <Car aria-hidden className="size-10" strokeWidth={1.25} />
              {t("detail.noPhoto")}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <p className="text-(length:--t-title3) font-semibold">
            {car.make} {car.model}
          </p>
          {car.is_active ? (
            <StatusBadge tone={CAR_STATUS_TONE[car.status]} label={ts(car.status)} />
          ) : (
            <StatusBadge tone="grey" label={t("retired")} />
          )}
        </div>

        {car.status === "maintenance" && (
          <Notice tone="warning">
            <span className="block font-semibold">
              {service ? tsv("inSince", { date: formatMYT(service.starts_at, "EEE d MMM") }) : tsv("inService")}
            </span>
            {service && (service.expected_end_at ? tsv("expected", { date: formatMYT(service.expected_end_at, "EEE d MMM") }) : tsv("notSure"))}
            {service?.reason && <span className="mt-1 block">{service.reason}</span>}
          </Notice>
        )}

        <ListGroup>
          <ListRow title={t("detail.year")} value={car.year} />
          <ListRow title={t("detail.seats")} value={car.seats} />
          <ListRow title={t("detail.gearbox")} value={car.transmission === "auto" ? t("detail.auto") : t("detail.manual")} />
          {car.colour && <ListRow title={t("detail.colour")} value={car.colour} />}
          {car.odometer_km != null && <ListRow title={t("detail.odometer")} value={t("detail.km", { km: car.odometer_km.toLocaleString("en-MY") })} />}
        </ListGroup>

        <ListGroup header={t("detail.prices")}>
          <ListRow title={t("detail.dailyRate")} value={<span dir="ltr">{formatRM(car.daily_rate_sen)}</span>} />
          <ListRow title={t("detail.deposit")} value={<span dir="ltr">{formatRM(car.security_deposit_sen)}</span>} />
          <ListRow title={t("detail.lateFee")} value={<span dir="ltr">{formatRM(car.late_fee_per_hour_sen)}</span>} />
        </ListGroup>

        {bookings?.length ? (
          <ListGroup header={t("detail.upcoming")}>
            {bookings.slice(0, 5).map((b) => (
              <ListRow
                key={b.id}
                href={`/bookings/${b.id}`}
                as={Link}
                title={<span dir="ltr">{b.ref}</span>}
                subtitle={
                  <span dir="ltr" className="ui-num">
                    {formatMYT(b.pickup_at, "d MMM, HH:mm")} – {formatMYT(b.return_at, "d MMM, HH:mm")}
                  </span>
                }
                value={
                  <StatusBadge
                    tone={BOOKING_STATUS_TONE[b.status]}
                    label={b.flag_reasons.includes("car_unavailable") ? tsv("needsCar") : tb(b.status)}
                  />
                }
              />
            ))}
          </ListGroup>
        ) : (
          <section className="flex flex-col gap-1.5">
            <h2 className="px-4 text-(length:--t-footnote) text-ink-2">{t("detail.upcoming")}</h2>
            <p className="rounded-(--r-group) bg-surface-1 px-4 py-3 text-(length:--t-body) text-ink-2">{t("detail.noUpcoming")}</p>
          </section>
        )}

        {car.is_active && (
          <ServiceActions carId={car.id} status={car.status} upcoming={(bookings ?? []).filter((b) => b.status !== "on_rent" && b.status !== "overdue")} />
        )}
      </main>
    </>
  );
}
