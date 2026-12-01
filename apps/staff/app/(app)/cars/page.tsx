/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CAR_STATUSES, CAR_STATUS_TONE, type CarStatus } from "@sb/core";
import { StatusChip } from "@sb/ui";
import { carPhotoUrl } from "@/lib/cars";
import { createClient } from "@/lib/supabase/server";

export default async function CarsPage({ searchParams }: PageProps<"/cars">) {
  const t = await getTranslations("cars");
  const ts = await getTranslations("status");
  const { status } = await searchParams;
  const filter = CAR_STATUSES.includes(status as CarStatus) ? (status as CarStatus) : null;

  const supabase = await createClient();
  let query = supabase
    .from("cars")
    .select("id, plate, make, model, status, is_active, cover_photo_path")
    .order("is_active", { ascending: false })
    .order("plate");
  if (filter) query = query.eq("status", filter).eq("is_active", true);
  const { data: cars, error } = await query;
  if (error) throw error;

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-5 px-4 py-6">
      <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>

      <Link
        href="/cars/new"
        className="flex min-h-16 items-center justify-center gap-3 rounded-xl bg-action px-6 text-lg font-semibold text-action-ink active:bg-action-press"
      >
        <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d="M12 5v14M5 12h14" />
        </svg>
        {t("add")}
      </Link>

      {/* Filter chips: one tap, the choice stays in the URL. */}
      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label={t("title")}>
        {[null, ...CAR_STATUSES].map((s) => {
          const on = s === filter;
          return (
            <Link
              key={s ?? "all"}
              href={s ? `/cars?status=${s}` : "/cars"}
              aria-current={on ? "true" : undefined}
              className={`min-h-11 shrink-0 rounded-full px-4 py-2.5 text-base font-medium ring-1 ${
                on ? "bg-ink text-bg ring-ink" : "bg-card ring-line"
              }`}
            >
              {s ? ts(s) : t("all")}
            </Link>
          );
        })}
      </nav>

      {cars.length === 0 ? (
        <p className="rounded-xl bg-card p-4 ring-1 ring-line">{filter ? t("emptyFilter") : t("empty")}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3">
          {cars.map((car) => (
            <li key={car.id}>
              <Link
                href={`/cars/${car.id}`}
                className={`flex h-full flex-col overflow-hidden rounded-xl bg-card ring-1 ring-line active:bg-surface ${car.is_active ? "" : "opacity-60"}`}
              >
                <div className="aspect-[4/3] bg-surface">
                  {car.cover_photo_path ? (
                    <img src={carPhotoUrl(car.cover_photo_path)} alt="" className="size-full object-cover" loading="lazy" />
                  ) : (
                    <CarGlyph />
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-1.5 p-3">
                  <span className="text-lg font-semibold tracking-wide" dir="ltr">
                    {car.plate}
                  </span>
                  <span className="text-sm text-muted">
                    {car.make} {car.model}
                  </span>
                  <span className="mt-auto pt-1">
                    {car.is_active ? (
                      <StatusChip tone={CAR_STATUS_TONE[car.status]} label={ts(car.status)} />
                    ) : (
                      <StatusChip tone="grey" label={t("retired")} />
                    )}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function CarGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="m-auto h-full w-1/3 text-muted/60" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 16v2M19 16v2M3 13l2-6a2 2 0 0 1 2-1.4h10A2 2 0 0 1 19 7l2 6M3 13h18v3H3zM7 13.5h.01M17 13.5h.01" />
    </svg>
  );
}
