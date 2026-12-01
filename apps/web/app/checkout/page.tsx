import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { formatMYT } from "@sb/core";
import { Skeleton } from "@sb/ui";
import { getCatalogueCar, searchAvailableCars } from "@/lib/catalogue";
import { readTrip } from "@/lib/search-params";
import { createClient } from "@/lib/supabase/server";
import { Checkout, type CheckoutData } from "./checkout";

export const metadata: Metadata = { title: "Book a car", robots: { index: false } };

export default function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  return (
    <main className="mx-auto w-full max-w-xl px-(--margin) pt-8 pb-20">
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-(--r-tile)" />}>
        <Load searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Load({ searchParams }: { searchParams: PageProps<"/checkout">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const carId = typeof sp.car === "string" ? sp.car : "";
  const trip = readTrip(sp);
  if (!/^[0-9a-f-]{36}$/i.test(carId) || !trip || "error" in trip) return <Problem message="Choose a car and your dates first." />;

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) redirect(`/login?next=${encodeURIComponent(`/checkout?car=${carId}&${trip.query}`)}`);

  const [{ data: car }, { data: free }, { data: profile }, { data: details }, { data: docs }] = await Promise.all([
    getCatalogueCar(carId),
    searchAvailableCars(trip.pickup.toISOString(), trip.return.toISOString()),
    supabase.from("profiles").select("full_name, phone, email").eq("id", uid).single(),
    supabase.from("customer_profiles").select("*").eq("user_id", uid).maybeSingle(),
    supabase.from("customer_documents").select("id, kind, storage_path, created_at").is("deleted_at", null).order("created_at", { ascending: false }),
  ]);

  const quote = free?.find((c) => c.id === carId);
  if (!car || !quote) {
    return <Problem message="This car is no longer free for those times." link={{ href: `/cars?${trip.query}`, label: "See the free cars" }} />;
  }

  // The newest document of each kind, with a short-lived link so the customer can see what they sent.
  const latest = new Map<string, { kind: string; path: string }>();
  for (const d of docs ?? []) if (!latest.has(d.kind)) latest.set(d.kind, { kind: d.kind, path: d.storage_path });
  const signed = await Promise.all(
    [...latest.values()].map(async (d) => {
      const { data } = await supabase.storage.from("kyc").createSignedUrl(d.path, 300);
      return { kind: d.kind, url: data?.signedUrl ?? null };
    }),
  );

  const data: CheckoutData = {
    userId: uid,
    car: { id: carId, name: `${car.make} ${car.model}`, seats: car.seats ?? 5, transmission: car.transmission ?? "auto" },
    trip: {
      pickupIso: trip.pickup.toISOString(),
      returnIso: trip.return.toISOString(),
      label: `${formatMYT(trip.pickup, "EEE d MMM, HH:mm")} to ${formatMYT(trip.return, "EEE d MMM, HH:mm")}`,
    },
    price: { days: quote.days, rentalSen: quote.rental_sen, depositSen: quote.security_deposit_sen, dueSen: quote.due_at_pickup_sen, lateFeeSen: quote.late_fee_per_hour_sen },
    person: { fullName: profile?.full_name ?? "", phone: profile?.phone ?? "", email: profile?.email ?? "" },
    details: details
      ? {
          passportNumber: details.passport_number,
          nationality: details.nationality,
          dateOfBirth: details.date_of_birth,
          passportExpiry: details.passport_expiry,
          licenceExpiry: details.licence_expiry,
          licenceForeign: details.licence_foreign,
        }
      : null,
    documents: Object.fromEntries(signed.map((d) => [d.kind, d.url ?? ""])),
  };
  return <Checkout data={data} />;
}

function Problem({ message, link = { href: "/#book", label: "Find a car" } }: { message: string; link?: { href: string; label: string } }) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-(length:--t-large-title) leading-tight font-bold tracking-(--tracking-title)">Book a car</h1>
      <p className="text-(length:--t-body) text-ink-2">{message}</p>
      <Link href={link.href} className="ui-press ui-focus inline-flex min-h-11 items-center self-start rounded-full bg-accent px-6 font-semibold text-on-accent">
        {link.label}
      </Link>
    </div>
  );
}
