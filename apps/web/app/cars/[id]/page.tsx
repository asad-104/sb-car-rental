import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Car } from "lucide-react";
import { formatMYT, formatRMShort } from "@sb/core";
import { ListGroup, ListRow, Skeleton } from "@sb/ui";
import { getCatalogueCar, photoFor, searchAvailableCars } from "@/lib/catalogue";
import { readTrip } from "@/lib/search-params";

export const metadata: Metadata = { title: "Car details" };

export default function CarPage(props: PageProps<"/cars/[id]">) {
  return (
    <main id="top" className="mx-auto w-full max-w-3xl px-(--margin) pt-10 pb-20 md:px-6">
      <Suspense fallback={<Skeleton className="aspect-[16/10] w-full rounded-(--r-tile)" />}>
        <CarDetail {...props} />
      </Suspense>
    </main>
  );
}

async function CarDetail({ params, searchParams }: PageProps<"/cars/[id]">) {
  await connection(); // prices and availability are per request
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: car } = await getCatalogueCar(id);
  if (!car || !car.make || !car.model) notFound();

  const trip = readTrip(await searchParams);
  const valid = trip && !("error" in trip) ? trip : null;
  const quote = valid
    ? ((await searchAvailableCars(valid.pickup.toISOString(), valid.return.toISOString())).data?.find((c) => c.id === id) ?? null)
    : null;
  const photo = photoFor(car);

  return (
    <div className="flex flex-col gap-8">
      <div className="grid aspect-[16/10] place-items-center overflow-hidden rounded-(--r-tile) bg-surface-3 text-ink-3">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- storage URL, sized on upload
          <img src={photo.src} alt={photo.alt} className="size-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-2 text-(length:--t-subhead)">
            <Car aria-hidden className="size-12" strokeWidth={1.25} />
            No photo yet
          </span>
        )}
      </div>

      <header className="flex flex-col gap-1">
        <h1 className="text-(length:--t-large-title) leading-tight font-bold tracking-(--tracking-title)">
          {car.make} {car.model}
        </h1>
        <p className="text-(length:--t-body) text-ink-2">
          {car.year} · {car.seats} seats · {car.transmission === "auto" ? "automatic" : "manual"} · {car.fuel_type}
        </p>
      </header>

      {valid && quote && (
        <section className="flex flex-col gap-4 rounded-(--r-tile) bg-raised p-6 shadow-(--shadow-1)">
          <p className="ui-num text-(length:--t-subhead) text-ink-2">
            {formatMYT(valid.pickup, "EEE d MMM, HH:mm")} to {formatMYT(valid.return, "EEE d MMM, HH:mm")}
          </p>
          <p className="ui-num text-(length:--t-title1) font-semibold tracking-(--tracking-title)">
            {formatRMShort(quote.rental_sen)}{" "}
            <span className="text-(length:--t-body) font-normal text-ink-2">
              for {quote.days} {quote.days === 1 ? "day" : "days"}
            </span>
          </p>
          <p className="text-(length:--t-body) text-ink-2">
            You pay {formatRMShort(quote.due_at_pickup_sen)} in cash at pick-up, the {formatRMShort(quote.security_deposit_sen)} deposit included.
          </p>
          <Link href={`/checkout?car=${id}&${valid.query}`} className="ui-press ui-focus inline-flex min-h-[3.25rem] items-center justify-center rounded-(--r-cell) bg-accent px-6 text-(length:--t-body) font-semibold text-on-accent">
            Book this car
          </Link>
        </section>
      )}
      {valid && !quote && (
        <p className="rounded-(--r-group) bg-st-amber-soft p-4 text-(length:--t-body) text-st-amber">
          This car is booked for those times.{" "}
          <Link href={`/cars?${valid.query}`} className="ui-focus font-semibold underline underline-offset-2">
            See the free cars
          </Link>
        </p>
      )}

      <ListGroup header="Prices">
        <ListRow title="Daily rate" value={formatRMShort(car.daily_rate_sen!)} />
        <ListRow title="Deposit, paid at pick-up" value={formatRMShort(car.security_deposit_sen!)} />
        <ListRow title="Late return, after the first free hour" value={`${formatRMShort(car.late_fee_per_hour_sen!)} an hour`} />
      </ListGroup>

      {!valid && (
        <Link href="/#book" className="ui-press ui-focus inline-flex min-h-[3.25rem] items-center justify-center rounded-(--r-cell) bg-accent px-6 text-(length:--t-body) font-semibold text-on-accent">
          Find a car
        </Link>
      )}
    </div>
  );
}
