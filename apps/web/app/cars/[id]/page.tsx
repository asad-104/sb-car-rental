/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { formatMYT, formatRMShort } from "@sb/core";
import { getCatalogueCar, photoFor, searchAvailableCars } from "@/lib/catalogue";
import { readTrip } from "@/lib/search-params";
import { SiteHeader } from "../../_components/site-header";

export const metadata: Metadata = { title: "Car details" };

export default function CarPage(props: PageProps<"/cars/[id]">) {
  return (
    <>
      <SiteHeader base="/" />
      <main id="top" className="page-plain">
        <div className="wrap">
          <Suspense fallback={<p className="muted">Loading the car…</p>}>
            <Car {...props} />
          </Suspense>
        </div>
      </main>
    </>
  );
}

async function Car({ params, searchParams }: PageProps<"/cars/[id]">) {
  await connection(); // prices and availability are per request
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: car } = await getCatalogueCar(id);
  if (!car || !car.make || !car.model) notFound();

  const trip = readTrip(await searchParams);
  const valid = trip && !("error" in trip) ? trip : null;
  // Price and availability for the chosen dates come from the same search the results page used.
  const quote = valid
    ? (await searchAvailableCars(valid.pickup.toISOString(), valid.return.toISOString())).data?.find((c) => c.id === id) ?? null
    : null;
  const photo = photoFor(car);

  return (
    <div className="grid grid--top">
      <div className="span-6 stack-4">
        {photo && (
          <figure className="frame frame--photo" style={{ ["--ratio" as string]: "62%" }}>
            <img className="frame__img" src={photo.src} srcSet={photo.srcSet} sizes="(max-width: 1023px) 100vw, 628px" alt={photo.alt} data-source={photo.source} data-subject="car" />
          </figure>
        )}
      </div>
      <div className="span-5 start-8 stack-4">
        <h1>
          {car.make} {car.model}
        </h1>
        <p className="muted">
          {car.year}, {car.seats} seats, {car.transmission === "auto" ? "automatic" : "manual"}, {car.fuel_type}
          {car.colour ? `, ${car.colour.toLowerCase()}` : ""}
        </p>
        <ul className="rows">
          <li>
            <span className="rows__name">Daily rate</span>
            <span className="rows__value">{formatRMShort(car.daily_rate_sen!)}</span>
          </li>
          <li>
            <span className="rows__name">Deposit, paid at pick-up</span>
            <span className="rows__value">{formatRMShort(car.security_deposit_sen!)}</span>
          </li>
          <li>
            <span className="rows__name">Late return, after the first free hour</span>
            <span className="rows__value">{formatRMShort(car.late_fee_per_hour_sen!)} an hour</span>
          </li>
        </ul>
        {valid && quote && (
          <div className="stack-4">
            <p>
              {formatMYT(valid.pickup)} to {formatMYT(valid.return)}: <strong>{formatRMShort(quote.rental_sen)}</strong> for{" "}
              {quote.days} {quote.days === 1 ? "day" : "days"}. You pay {formatRMShort(quote.due_at_pickup_sen)} in cash at pick-up,
              deposit included.
            </p>
            <p>
              <a className="btn btn--primary" href={`/checkout?car=${id}&${valid.query}`}>Book this car</a>
            </p>
          </div>
        )}
        {valid && !quote && <p>This car is booked for those times. <a className="link" href={`/cars?${valid.query}`}>See the free cars</a></p>}
        {!valid && (
          <p>
            <a className="btn btn--primary" href="/#book">Find a car</a>
          </p>
        )}
      </div>
    </div>
  );
}
