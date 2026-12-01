import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Car, ChevronRight } from "lucide-react";
import { formatMYT, formatRMShort } from "@sb/core";
import { EmptyState, Skeleton } from "@sb/ui";
import { photoFor, searchAvailableCars } from "@/lib/catalogue";
import { readTrip } from "@/lib/search-params";

export const metadata: Metadata = { title: "Free cars for your dates" };

export default function CarsPage({ searchParams }: PageProps<"/cars">) {
  return (
    <main id="top" className="mx-auto w-full max-w-3xl px-(--margin) pt-10 pb-20 md:px-6">
      <Suspense fallback={<ResultsSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/cars">["searchParams"] }) {
  await connection(); // prices and free cars are per request
  const trip = readTrip(await searchParams);
  if (!trip || "error" in trip) return <NoTrip message={trip ? trip.error : "Choose your pick-up and return times first."} />;

  const { data, error } = await searchAvailableCars(trip.pickup.toISOString(), trip.return.toISOString());
  if (error) return <NoTrip message={friendly(error.message)} />;
  const cars = data ?? [];
  const days = cars[0]?.days;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-(length:--t-large-title) leading-tight font-bold tracking-(--tracking-title)">Free cars</h1>
        <p className="ui-num text-(length:--t-body) text-ink-2">
          {formatMYT(trip.pickup, "EEE d MMM, HH:mm")} to {formatMYT(trip.return, "EEE d MMM, HH:mm")}
          {days ? ` · ${days} ${days === 1 ? "day" : "days"}` : ""}
        </p>
        <Link href="/#book" className="ui-focus self-start rounded-(--r-control) text-(length:--t-body) font-medium text-accent-ink">
          Change dates
        </Link>
      </header>

      {cars.length === 0 ? (
        <div className="rounded-(--r-group) bg-surface-1">
          <EmptyState icon={<Car />} title="Every car is booked" message="Try a later pick-up or a shorter trip." />
        </div>
      ) : (
        <ul className="ui-list overflow-hidden rounded-(--r-group) bg-surface-1">
          {cars.map((car) => {
            const photo = photoFor(car);
            return (
              <li key={car.id}>
                <Link href={`/cars/${car.id}?${trip.query}`} className="ui-focus flex items-center gap-4 ps-4 transition-colors duration-(--dur-fast) active:bg-pressed">
                  <span className="grid h-12 w-16 shrink-0 place-items-center overflow-hidden rounded-(--r-control) bg-surface-3 text-ink-3 sm:h-16 sm:w-22">
                    {photo ? (
                      // eslint-disable-next-line @next/next/no-img-element -- storage URL, sized on upload
                      <img src={photo.src} alt="" className="size-full object-cover" loading="lazy" />
                    ) : (
                      <Car aria-hidden className="size-6" strokeWidth={1.5} />
                    )}
                  </span>
                  <span className="ui-row-sep flex min-h-22 flex-1 items-center gap-3 py-3 pe-4">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="line-clamp-2 text-(length:--t-body) leading-snug font-semibold">
                        {car.make} {car.model}
                      </span>
                      <span className="text-(length:--t-subhead) text-ink-2">
                        {car.seats} seats · {car.transmission === "auto" ? "automatic" : "manual"} · {car.year}
                      </span>
                      <span className="ui-num text-(length:--t-footnote) text-ink-2">+ {formatRMShort(car.security_deposit_sen)} deposit</span>
                    </span>
                    <span className="ui-num shrink-0 text-(length:--t-body) font-semibold">{formatRMShort(car.rental_sen)}</span>
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-3" strokeWidth={2} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {cars.length > 0 && <p className="px-1 text-(length:--t-footnote) text-ink-2">Prices are for the whole trip. The deposit is paid in cash at pick-up and returned when the car is back.</p>}
    </div>
  );
}

function NoTrip({ message }: { message: string }) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-(length:--t-large-title) leading-tight font-bold tracking-(--tracking-title)">Free cars</h1>
      <p className="text-(length:--t-body) text-ink-2">{message}</p>
      <Link href="/#book" className="ui-press ui-focus inline-flex min-h-11 items-center self-start rounded-full bg-accent px-6 font-semibold text-on-accent">
        Find a car
      </Link>
    </div>
  );
}

function ResultsSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-label="Looking for free cars">
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-5 w-72" />
      <div className="flex flex-col gap-3 rounded-(--r-group) bg-surface-1 p-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-4">
            <Skeleton className="h-12 w-16" />
            <span className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-3 w-3/5" />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// search_available_cars raises plain-English messages for bad dates (22023); anything else is our fault.
function friendly(message: string) {
  return /past|after|required|90 days/i.test(message) ? message : "The search did not work. Please try again in a minute.";
}
