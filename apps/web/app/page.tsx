/* eslint-disable @next/next/no-img-element */
/*
  type: service (car rental; page-type service, site-kind other)
  deal: hero photo (re-dealt: film needs a real film), nav nav-mega, close close-photo, footer footer-dark,
        rhythm surface-pairs, buttons block, mark wordmark, palette steel-orange (a stone ground like a forecourt's
        concrete and the orange of an indicator lamp), type work-sans, radius soft
  moments: picture-develops on the booking section's photograph (photo-chapters re-dealt: it needs a photographed
        story of the counter, which no stand-in can show)
  voice: facts only (copy-registers.md 1); one admission: a passport from everyone, Malaysians included
*/
import { Suspense } from "react";
import { connection } from "next/server";
import { formatRMShort } from "@sb/core";
import { getFleetModels } from "@/lib/catalogue";
import { PAGE_PHOTOS, type Photo } from "@/lib/stand-ins";
import { SiteHeader } from "./_components/site-header";
import { SiteFooter } from "./_components/site-footer";

const ARROW = (
  <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
    <path className="m-arrow__stem" d="M1 6h8" />
    <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
  </svg>
);

function Img({ photo, sizes, subject, lazy = true, className = "frame__img", hidden, peekFor }: {
  photo: Photo; sizes: string; subject: string; lazy?: boolean; className?: string; hidden?: boolean; peekFor?: string;
}) {
  return (
    <img
      className={className}
      src={photo.src}
      srcSet={photo.srcSet}
      sizes={sizes}
      width={photo.width}
      height={photo.height}
      alt={photo.alt}
      loading={lazy ? "lazy" : undefined}
      decoding="async"
      hidden={hidden}
      data-peek-for={peekFor}
      data-source={photo.source}
      data-subject={subject}
    />
  );
}

export default function Home() {
  const hero = PAGE_PHOTOS.hero;
  return (
    <>
      <SiteHeader />
      <main id="top">
        <section className="hero hero--photo" data-enter="" data-calm="left" aria-labelledby="hero-h">
          <img
            className="hero__bg"
            src={hero.src}
            srcSet={hero.srcSet}
            sizes="(max-width: 639px) 167vw, 100vw"
            width={hero.width}
            height={hero.height}
            alt={hero.alt}
            style={{ ["--ly-pos" as string]: "50% 60%", ["--ly-pos-phone" as string]: "30% 60%" }}
            fetchPriority="high"
            decoding="async"
            data-phone-fill=""
            data-source="stand-in"
            data-subject="road"
          />
          <div className="wrap">
            <div className="hero-text">
              <div className="hero__text">
                <h1 id="hero-h">24‑hour car rental in Malaysia</h1>
                <p className="hero__lead">
                  Book your dates online, then show your passport at the counter and pay in cash.
                </p>
                <div className="btn-row">
                  <a className="btn btn--primary" href="#book">
                    Find a car{ARROW}
                  </a>
                  <a className="btn btn--secondary" href="#cars">
                    See the cars
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="cars" aria-labelledby="cars-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="cars-h">
                Cars and daily prices. <span className="muted">One day is 24 hours from pick-up.</span>
              </h2>
            </div>
            <Suspense fallback={<FleetGrid rows={[]} />}>
              <Fleet />
            </Suspense>
          </div>
        </section>

        <section className="section" id="steps" aria-labelledby="steps-h" style={{ ["--hm" as string]: 2 }}>
          <div className="wrap">
            <div className="section-head">
              <h2 id="steps-h">Rent a car in 3 steps</h2>
            </div>
            <div className="grid">
              {[
                { n: 1, title: "Book your rental dates", body: "Pick the pick-up and return times. You see the full price before you book.", photo: PAGE_PHOTOS.stepBook },
                { n: 2, title: "Collect the car at the counter", body: "Show your passport and licence, then pay the rental and the deposit in cash.", photo: PAGE_PHOTOS.stepPickup },
                { n: 3, title: "Return the car", body: "Return it by the time you booked. We check the car and hand back your deposit.", photo: PAGE_PHOTOS.stepReturn },
              ].map((s) => (
                <article className="card card--row span-4" key={s.n}>
                  <span className="step-num">{s.n}</span>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                  <div className="panel">
                    <Img photo={s.photo} sizes="(max-width: 1023px) 100vw, 640px" subject="step" />
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section ground-surface" id="rules" aria-labelledby="rules-h">
          <div className="wrap">
            <div className="grid grid--top">
              <div className="span-6 stack-4">
                <div className="section-head">
                  <h2 id="rules-h">Passport, licence and cash to rent a car</h2>
                  <p>We check each of these before you get the keys.</p>
                </div>
                <ul className="rows">
                  <li>
                    <span className="rows__name">Passport</span>
                    <p>From everyone, Malaysians too. A MyKad alone is not enough.</p>
                  </li>
                  <li>
                    <span className="rows__name">Driving licence</span>
                    <p>Valid until your return date. Licences from abroad need an International Driving Permit.</p>
                  </li>
                  <li>
                    <span className="rows__name">Age</span>
                    <p>18 or over on the day you collect the car.</p>
                  </li>
                  <li>
                    <span className="rows__name">Cash</span>
                    <p>For the rental and the car&apos;s deposit. Each car lists its deposit beside its price.</p>
                  </li>
                </ul>
              </div>
              <figure className="frame frame--photo frame--fill span-6 start-7">
                <Img photo={PAGE_PHOTOS.passport} sizes="(max-width: 1023px) 100vw, 628px" subject="passport" />
              </figure>
            </div>
          </div>
        </section>

        <section className="section" id="questions" aria-labelledby="questions-h">
          <div className="wrap">
            <div className="grid grid--top">
              <div className="section-head span-5">
                <h2 id="questions-h">Questions</h2>
                <p>About paying, deposits, late returns and cancelling.</p>
              </div>
              <div className="faq span-6 start-7">
                <div className="faq__item">
                  <h3>Can I pay by card or online?</h3>
                  <p>Not yet. The rental and the deposit are paid in cash when you collect the car.</p>
                </div>
                <div className="faq__item">
                  <h3>When is the car deposit returned?</h3>
                  <p>When you return the car and we have checked it. A late fee or damage is taken from it first.</p>
                </div>
                <div className="faq__item">
                  <h3>What does a late return cost?</h3>
                  <p>The first hour is free. After that, each started hour costs the car&apos;s hourly late fee.</p>
                </div>
                <div className="faq__item">
                  <h3>Can I rent a car on a foreign licence?</h3>
                  <p>Yes, with an International Driving Permit. Without one, staff look at your licence before the booking is confirmed.</p>
                </div>
                <div className="faq__item">
                  <h3>Can I cancel a booking?</h3>
                  <p>Yes, free, any time before pick-up. If nobody comes, the booking is cancelled 2 hours after the pick-up time.</p>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className="section" id="book" aria-labelledby="book-h">
          <div className="wrap">
            <div className="grid grid--top">
              <div className="span-6 stack-4">
                <div className="section-head">
                  <h2 id="book-h">Free cars for your dates</h2>
                  <p>The counter is open 24 hours, so any time of day works.</p>
                </div>
                <figure className="frame frame--photo" data-moment="picture-develops" style={{ ["--ratio" as string]: "62%" }}>
                  <Img photo={PAGE_PHOTOS.book} sizes="(max-width: 1023px) 100vw, 628px" subject="road" />
                </figure>
              </div>
              <form className="form card search-form span-6 start-7" action="/cars" method="get" noValidate>
                <div className="field">
                  <label htmlFor="f-pickup-date">Pick-up date</label>
                  <input id="f-pickup-date" name="pickup_date" type="date" required aria-describedby="f-pickup-date-err" />
                  <p className="field__error" id="f-pickup-date-err" hidden>
                    Choose the day you collect the car.
                  </p>
                </div>
                <div className="field">
                  <label htmlFor="f-pickup-time">Pick-up time</label>
                  <input id="f-pickup-time" name="pickup_time" type="time" step={900} required defaultValue="10:00" aria-describedby="f-pickup-time-err" />
                  <p className="field__error" id="f-pickup-time-err" hidden>
                    Choose the time you collect the car.
                  </p>
                </div>
                <div className="field">
                  <label htmlFor="f-return-date">Return date</label>
                  <input id="f-return-date" name="return_date" type="date" required aria-describedby="f-return-date-err" />
                  <p className="field__error" id="f-return-date-err" hidden>
                    Choose the day you bring the car back.
                  </p>
                </div>
                <div className="field">
                  <label htmlFor="f-return-time">Return time</label>
                  <input id="f-return-time" name="return_time" type="time" step={900} required defaultValue="10:00" aria-describedby="f-return-time-err" />
                  <p className="field__error" id="f-return-time-err" hidden>
                    Choose the time you bring the car back.
                  </p>
                </div>
                <div className="btn-row">
                  <button className="btn btn--primary" type="submit">
                    Find a car
                  </button>
                </div>
                <p className="form__status" role="status" data-form-status=""></p>
                <p className="t-small muted">Times are Malaysia time. Nothing is booked until you choose a car.</p>
              </form>
            </div>
          </div>
        </section>

      </main>
      <SiteFooter />
    </>
  );
}

async function Fleet() {
  await connection();
  const rows = await getFleetModels(5).catch(() => []);
  return <FleetGrid rows={rows} />;
}

function FleetGrid({ rows }: { rows: Awaited<ReturnType<typeof getFleetModels>> }) {
  return (
    <div className="grid grid--top fill" data-peek="">
      <ul className="rows span-5">
        {rows.map((r, i) => (
          // the kit marks the row on show with is-on; the first is on show from the start
          <li key={r.key} data-peek-to={r.key} tabIndex={0} className={i === 0 ? "is-on" : undefined}>
            <span className="rows__name">{r.name}</span>
            <p>
              {r.seats} seats, {r.transmission === "auto" ? "automatic" : "manual"}, {formatRMShort(r.depositSen)} deposit
            </p>
            <span className="rows__value">{formatRMShort(r.dailyRateSen)} a day</span>
          </li>
        ))}
      </ul>
      <div className="frame frame--photo frame--fill span-6 start-7">
        {rows.map((r, i) => (
          <Img key={r.key} photo={r.photo} sizes="(max-width: 1023px) 100vw, 628px" subject="car" lazy={false} hidden={i > 0} peekFor={r.key} />
        ))}
      </div>
    </div>
  );
}
