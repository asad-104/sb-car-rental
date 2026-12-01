/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { formatMYT, formatRMShort } from "@sb/core";
import { photoFor, searchAvailableCars } from "@/lib/catalogue";
import { readTrip } from "@/lib/search-params";
import { SiteHeader } from "../_components/site-header";

export const metadata: Metadata = { title: "Free cars for your dates" };

export default function CarsPage({ searchParams }: PageProps<"/cars">) {
  return (
    <>
      <SiteHeader base="/" />
      <main id="top" className="page-plain">
        <div className="wrap">
          <Suspense fallback={<p className="muted">Looking for free cars…</p>}>
            <Results searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
    </>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/cars">["searchParams"] }) {
  await connection(); // prices and free cars are per request
  const trip = readTrip(await searchParams);
  if (!trip) return <NoTrip message="Choose your pick-up and return times first." />;
  if ("error" in trip) return <NoTrip message={trip.error} />;

  const { data, error } = await searchAvailableCars(trip.pickup.toISOString(), trip.return.toISOString());
  if (error) return <NoTrip message={friendly(error.message)} />;
  const cars = data ?? [];
  const days = cars[0]?.days;

  return (
    <div className="stack-6">
      <div className="section-head">
        <h1>Free cars for your dates</h1>
        <p>
          {formatMYT(trip.pickup)} to {formatMYT(trip.return)}
          {days ? `, ${days} ${days === 1 ? "day" : "days"}` : ""}. <a className="link" href="/#book">Change dates</a>
        </p>
      </div>
      {cars.length === 0 ? (
        <p>Every car is booked for these times. Try a later pick-up or a shorter trip.</p>
      ) : (
        <div className="grid">
          {cars.map((car) => {
            const photo = photoFor(car);
            return (
              <a className="card card--row card--link span-4" href={`/cars/${car.id}?${trip.query}`} key={car.id}>
                <h2 className="t-card">
                  {car.make} {car.model}
                </h2>
                <p className="muted">
                  {car.seats} seats, {car.transmission === "auto" ? "automatic" : "manual"}, {car.year}
                </p>
                <p>
                  <strong>{formatRMShort(car.rental_sen)}</strong> for {car.days} {car.days === 1 ? "day" : "days"}, plus{" "}
                  {formatRMShort(car.security_deposit_sen)} deposit
                </p>
                {photo && (
                  <div className="panel">
                    <img className="frame__img" src={photo.src} srcSet={photo.srcSet} sizes="(max-width: 1023px) 100vw, 640px" alt={photo.alt} data-source={photo.source} data-subject="car" />
                  </div>
                )}
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}

function NoTrip({ message }: { message: string }) {
  return (
    <div className="section-head stack-4">
      <h1>Free cars for your dates</h1>
      <p>{message}</p>
      <p>
        <a className="btn btn--primary" href="/#book">Find a car</a>
      </p>
    </div>
  );
}

// search_available_cars raises plain-English messages for bad dates (22023); anything else is our fault.
function friendly(message: string) {
  return /past|after|required|90 days/i.test(message) ? message : "The search did not work. Please try again in a minute.";
}
