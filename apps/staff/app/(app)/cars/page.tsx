import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Car, Plus } from "lucide-react";
import { CAR_STATUSES, CAR_STATUS_TONE, type CarStatus } from "@sb/core";
import { EmptyState, ListGroup, ListRow, NavBar, StatusBadge } from "@sb/ui";
import { carPhotoUrl } from "@/lib/cars";
import { createClient } from "@/lib/supabase/server";
import { StatusFilter } from "./status-filter";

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
    <>
      <NavBar
        title={t("title")}
        trailing={
          <Link href="/cars/new" aria-label={t("add")} className="ui-focus grid size-11 place-items-center rounded-full text-accent">
            <Plus className="size-6" strokeWidth={2} />
          </Link>
        }
      />
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-(--margin)">
        <Link
          href="/cars/new"
          className="ui-press ui-focus flex min-h-[3.25rem] items-center justify-center gap-2 rounded-(--r-cell) bg-accent px-6 text-(length:--t-body) font-semibold text-on-accent"
        >
          <Plus aria-hidden className="size-5" strokeWidth={2.25} />
          {t("add")}
        </Link>

        <StatusFilter
          label={t("title")}
          value={filter ?? "all"}
          options={[{ value: "all", label: t("all") }, ...CAR_STATUSES.map((s) => ({ value: s, label: ts(s) }))]}
        />

        {cars.length === 0 ? (
          <div className="rounded-(--r-group) bg-surface-1">
            <EmptyState icon={<Car />} title={filter ? t("emptyFilter") : t("empty")} />
          </div>
        ) : (
          <ListGroup>
            {cars.map((car) => (
              <ListRow
                key={car.id}
                href={`/cars/${car.id}`}
                as={Link}
                leading={<Thumb path={car.cover_photo_path} />}
                title={
                  <span dir="ltr" className="font-semibold tracking-wide">
                    {car.plate}
                  </span>
                }
                subtitle={`${car.make} ${car.model}`}
                value={
                  car.is_active ? (
                    <StatusBadge tone={CAR_STATUS_TONE[car.status]} label={ts(car.status)} />
                  ) : (
                    <StatusBadge tone="grey" label={t("retired")} />
                  )
                }
              />
            ))}
          </ListGroup>
        )}
      </main>
    </>
  );
}

function Thumb({ path }: { path: string | null }) {
  return (
    <span className="grid h-11 w-14 place-items-center overflow-hidden rounded-(--r-control) bg-surface-3 text-ink-3">
      {path ? (
        // eslint-disable-next-line @next/next/no-img-element -- storage URL, shrunk on upload
        <img src={carPhotoUrl(path)} alt="" className="size-full object-cover" loading="lazy" />
      ) : (
        <Car aria-hidden className="size-5" strokeWidth={1.5} />
      )}
    </span>
  );
}
