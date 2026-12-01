/*
  Landing page in apple.com language (apple-grade-ui section 6): a large confident headline, generous space, the real
  product as the hero (the search and the cars free tomorrow, from the live database), a bento grid of facts
  from the brief and the database, how it works revealed once, then questions. No stock photos: cars show the
  photos staff upload, or a neutral car shape until they do.
*/
import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, Banknote, CalendarCheck, Car, Clock, IdCard, KeyRound } from "lucide-react";
import { formatMYT, formatRMShort, fromMYTParts } from "@sb/core";
import { Skeleton } from "@sb/ui";
import { getFleetModels, photoFor, searchAvailableCars } from "@/lib/catalogue";
import { Reveal } from "./_components/reveal";
import { SearchPanel } from "./_components/search-panel";

export default function Home() {
  return (
    <main id="top" className="flex flex-col">
      <Hero />
      <ProductShot />
      <Bento />
      <How />
      <Questions />
    </main>
  );
}

function Hero() {
  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col items-center gap-5 px-(--margin) pt-14 pb-10 text-center md:px-6 md:pt-24">
      <p className="text-(length:--td-sm) font-semibold text-brand-ink">SB Car Rental · open 24 hours</p>
      <h1 className="max-w-3xl text-[clamp(var(--t-large-title),6vw,var(--td-4xl))] leading-[1.05] font-semibold tracking-(--tracking-display) text-balance">
        Rent a car in Malaysia. At any hour.
      </h1>
      <p className="max-w-xl text-(length:--td-lg) text-ink-2 md:text-(length:--td-xl) md:leading-snug">
        Book your dates online, show your passport at the counter and pay in cash.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link href="#book" className="ui-press ui-focus inline-flex min-h-11 items-center rounded-full bg-accent px-6 text-(length:--td-base) font-semibold text-on-accent">
          Find a car
        </Link>
        <Link href="#cars" className="ui-focus group inline-flex min-h-11 items-center gap-1 rounded-full px-4 text-(length:--td-base) font-semibold text-accent-ink">
          See the cars and prices
          <ArrowRight className="size-4 transition-transform duration-(--dur-fast) group-hover:translate-x-0.5" />
        </Link>
      </div>
      <Suspense fallback={<Skeleton className="h-5 w-64" />}>
        <LiveStatus />
      </Suspense>
    </section>
  );
}

/** One line from real data: how many cars are free for tomorrow, and the lowest daily rate. */
async function LiveStatus() {
  await connection();
  const { data } = await freeTomorrow();
  const cars = data ?? [];
  if (cars.length === 0) return null;
  const from = Math.min(...cars.map((c) => c.daily_rate_sen));
  return (
    <p className="ui-num inline-flex items-center gap-2 text-(length:--td-sm) text-ink-2">
      <span aria-hidden className="size-2 rounded-full bg-st-green" />
      {cars.length} {cars.length === 1 ? "car" : "cars"} free tomorrow, from {formatRMShort(from)} a day
    </p>
  );
}

/** Tomorrow 10:00 to the day after, Malaysia time. */
function tomorrowWindow() {
  const [y, m, d] = formatMYT(Date.now() + 24 * 3600 * 1000, "yyyy-MM-dd").split("-").map(Number) as [number, number, number];
  const pickup = fromMYTParts(y, m, d, 10, 0);
  return { pickup, ret: new Date(pickup.getTime() + 24 * 3600 * 1000) };
}

async function freeTomorrow() {
  const { pickup, ret } = tomorrowWindow();
  return searchAvailableCars(pickup.toISOString(), ret.toISOString());
}

/** The product shot is the product: the working search beside the cars that are free tomorrow. */
function ProductShot() {
  return (
    <section id="book" className="mx-auto w-full max-w-5xl scroll-mt-20 px-(--margin) pb-16 md:px-6 md:pb-24">
      <div className="grid overflow-hidden rounded-(--r-tile) bg-raised shadow-(--shadow-2) md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="flex flex-col gap-4 p-6 md:p-8">
          <h2 className="text-(length:--td-xl) font-semibold tracking-(--tracking-title)">Find a free car</h2>
          <Suspense fallback={<FormSkeleton />}>
            <SearchWithDates />
          </Suspense>
        </div>
        <div className="flex flex-col gap-3 bg-surface-2 p-6 md:p-8">
          <Suspense fallback={<PreviewSkeleton />}>
            <TomorrowPreview />
          </Suspense>
        </div>
      </div>
    </section>
  );
}

/** The form starts on tomorrow 10:00 to the day after, worked out per request in Malaysia time. */
async function SearchWithDates() {
  await connection();
  const { pickup, ret } = tomorrowWindow();
  return <SearchPanel pickupDate={formatMYT(pickup, "yyyy-MM-dd")} returnDate={formatMYT(ret, "yyyy-MM-dd")} />;
}

function FormSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-16 w-full" />
      ))}
      <Skeleton className="col-span-2 h-13 w-full" />
    </div>
  );
}

async function TomorrowPreview() {
  await connection();
  const { pickup, ret } = tomorrowWindow();
  const { data } = await freeTomorrow();
  const cars = (data ?? []).slice(0, 4);
  const query = new URLSearchParams({
    pickup_date: formatMYT(pickup, "yyyy-MM-dd"),
    pickup_time: "10:00",
    return_date: formatMYT(ret, "yyyy-MM-dd"),
    return_time: "10:00",
  });
  return (
    <>
      <p className="text-(length:--td-sm) text-ink-2">
        Free tomorrow, {formatMYT(pickup, "EEE d MMM")} 10:00 to {formatMYT(ret, "EEE d MMM")} 10:00
      </p>
      {cars.length === 0 ? (
        <p className="py-8 text-center text-(length:--td-base) text-ink-2">Every car is booked for tomorrow. Try other dates.</p>
      ) : (
        <ul className="ui-list overflow-hidden rounded-(--r-group) bg-surface-1">
          {cars.map((c) => (
            <li key={c.id}>
              <Link href={`/cars/${c.id}?${query}`} className="ui-focus flex min-h-16 items-center gap-3 ps-3 transition-colors duration-(--dur-fast) active:bg-pressed">
                <CarThumb photo={photoFor(c)} />
                <span className="ui-row-sep flex min-h-16 flex-1 items-center gap-3 py-2 pe-4">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="line-clamp-2 text-(length:--td-base) leading-snug font-medium">
                      {c.make} {c.model}
                    </span>
                    <span className="truncate text-(length:--td-sm) text-ink-2">
                      {c.seats} seats · {c.transmission === "auto" ? "automatic" : "manual"}
                    </span>
                  </span>
                  <span className="ui-num shrink-0 text-end">
                    <span className="block text-(length:--td-base) font-semibold">{formatRMShort(c.rental_sen)}</span>
                    <span className="block text-(length:--td-xs) text-ink-2">+ {formatRMShort(c.security_deposit_sen)} deposit</span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href={`/cars?${query}`} className="ui-focus group inline-flex items-center gap-1 self-start rounded-(--r-control) text-(length:--td-sm) font-semibold text-accent-ink">
        See every free car <ArrowRight className="size-4 transition-transform duration-(--dur-fast) group-hover:translate-x-0.5" />
      </Link>
    </>
  );
}

function PreviewSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-label="Loading the free cars">
      <Skeleton className="h-4 w-56" />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-3 rounded-(--r-cell) bg-surface-1 p-3">
          <Skeleton className="h-10 w-14" />
          <span className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
          </span>
        </div>
      ))}
    </div>
  );
}

function CarThumb({ photo }: { photo: { src: string; alt: string } | null }) {
  return (
    <span className="grid h-11 w-15 shrink-0 place-items-center overflow-hidden rounded-(--r-control) bg-surface-3 text-ink-3">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- storage URL, already sized on upload
        <img src={photo.src} alt="" className="size-full object-cover" loading="lazy" />
      ) : (
        <Car aria-hidden className="size-5" strokeWidth={1.5} />
      )}
    </span>
  );
}

/** Bento: one idea per tile, real numbers from the database, facts from the owner's rules. */
function Bento() {
  return (
    <section id="cars" className="mx-auto w-full max-w-5xl scroll-mt-20 px-(--margin) pb-16 md:px-6 md:pb-24">
      <h2 className="pb-6 text-[clamp(var(--t-title1),4vw,var(--td-3xl))] leading-tight font-semibold tracking-(--tracking-display)">Everything you need to know.</h2>
      <div className="grid gap-3 md:grid-cols-6 md:gap-4">
        <Suspense fallback={<Tile className="md:col-span-4 md:row-span-2"><Skeleton className="h-40 w-full" /></Tile>}>
          <FleetTile />
        </Suspense>
        <Tile className="md:col-span-2" icon={<Clock />} title="Open 24 hours">
          Pick up and return at any time of day or night, every day.
        </Tile>
        <Tile className="md:col-span-2" icon={<Banknote />} title="Pay in cash at pick-up">
          The rental and the car&apos;s deposit. Nothing is paid online.
        </Tile>
        <Tile className="md:col-span-3" icon={<IdCard />} title="Passport, licence, 18 or over">
          Everyone shows a passport, Malaysians too. A licence from abroad needs an International Driving Permit.
        </Tile>
        <Tile className="md:col-span-3" icon={<CalendarCheck />} title="Cancel free before pick-up">
          No fee until you collect the car. If nobody comes, the booking is cancelled 2 hours after the pick-up time.
        </Tile>
      </div>
    </section>
  );
}

async function FleetTile() {
  await connection();
  const models = await getFleetModels(6).catch(() => []);
  const from = models.length ? Math.min(...models.map((m) => m.dailyRateSen)) : null;
  return (
    <Tile className="md:col-span-4 md:row-span-2" icon={<Car />} title={from ? `Cars from ${formatRMShort(from)} a day` : "Cars by the day"}>
      <span className="block pb-3">One day is 24 hours from pick-up; the first hour after that is free.</span>
      {models.length > 0 && (
        <ul className="ui-list overflow-hidden rounded-(--r-group) bg-surface-2">
          {models.map((m) => (
            <li key={m.key} className="flex min-h-11 items-center gap-3 ps-3">
              <CarThumb photo={m.photo} />
              <span className="ui-row-sep ui-num flex min-h-11 flex-1 items-center justify-between gap-3 py-2 pe-3 text-(length:--td-sm)">
                <span className="text-ink">
                  {m.name} <span className="text-ink-2">· {m.seats} seats</span>
                </span>
                <span className="font-semibold text-ink">{formatRMShort(m.dailyRateSen)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Tile>
  );
}

function Tile({ className = "", icon, title, children }: { className?: string; icon?: ReactNode; title?: string; children: ReactNode }) {
  return (
    <div className={`flex flex-col gap-2 rounded-(--r-tile) bg-raised p-6 shadow-(--shadow-1) ${className}`}>
      {icon && <span className="text-accent [&>svg]:size-7 [&>svg]:stroke-[1.5]">{icon}</span>}
      {title && <h3 className="text-(length:--td-xl) leading-tight font-semibold tracking-(--tracking-title)">{title}</h3>}
      <div className="text-(length:--td-base) text-ink-2">{children}</div>
    </div>
  );
}

const STEPS = [
  { icon: <CalendarCheck />, title: "Book your dates", body: "Choose the pick-up and return times. You see the full price before you book." },
  { icon: <KeyRound />, title: "Collect the car", body: "Show your passport and licence at the counter, then pay the rental and the deposit in cash." },
  { icon: <Car />, title: "Bring it back", body: "Return it by the time you booked. We check the car and hand back your deposit." },
];

function How() {
  return (
    <section id="how" className="mx-auto w-full max-w-5xl scroll-mt-20 px-(--margin) pb-16 md:px-6 md:pb-24">
      <h2 className="pb-6 text-[clamp(var(--t-title1),4vw,var(--td-3xl))] leading-tight font-semibold tracking-(--tracking-display)">How it works.</h2>
      <ol className="grid gap-3 md:grid-cols-3 md:gap-4">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <Reveal delay={i * 30}>
              <div className="flex h-full flex-col gap-2 rounded-(--r-tile) bg-raised p-6 shadow-(--shadow-1)">
                <span className="ui-num text-(length:--td-sm) font-semibold text-ink-3">{i + 1}</span>
                <span className="text-accent [&>svg]:size-7 [&>svg]:stroke-[1.5]">{s.icon}</span>
                <h3 className="text-(length:--td-xl) font-semibold tracking-(--tracking-title)">{s.title}</h3>
                <p className="text-(length:--td-base) text-ink-2">{s.body}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  );
}

const FAQ = [
  ["Can I pay by card or online?", "Not yet. The rental and the deposit are paid in cash when you collect the car."],
  ["When is the deposit returned?", "When you return the car and we have checked it. A late fee or damage is taken from it first."],
  ["What does a late return cost?", "The first hour is free. After that, each started hour costs the car's hourly late fee."],
  ["Can I rent with a licence from abroad?", "Yes, with an International Driving Permit. Without one, staff check your licence before the booking is confirmed."],
  ["Can I cancel a booking?", "Yes, free, any time before pick-up."],
] as const;

function Questions() {
  return (
    <section id="questions" className="mx-auto w-full max-w-3xl scroll-mt-20 px-(--margin) pb-20 md:px-6 md:pb-28">
      <h2 className="pb-6 text-[clamp(var(--t-title1),4vw,var(--td-3xl))] leading-tight font-semibold tracking-(--tracking-display)">Questions.</h2>
      <dl className="ui-list overflow-hidden rounded-(--r-tile) bg-raised shadow-(--shadow-1)">
        {FAQ.map(([q, a]) => (
          <div key={q} className="ui-row-sep flex flex-col gap-1 px-6 py-5 last:shadow-none">
            <dt className="text-(length:--td-lg) font-semibold">{q}</dt>
            <dd className="text-(length:--td-base) text-ink-2">{a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
