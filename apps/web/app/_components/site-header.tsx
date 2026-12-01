/* eslint-disable @next/next/no-img-element */
import { PAGE_PHOTOS } from "@/lib/stand-ins";

const CHEV = (
  <svg className="chev" viewBox="0 0 12 12" aria-hidden="true">
    <path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** nav-mega (tasteskill): fixed opaque bar; the "Cars" word opens a panel. Links point at the home page's sections. */
export function SiteHeader({ base = "" }: { base?: "" | "/" }) {
  const to = (id: string) => `${base}#${id}`;
  const photo = PAGE_PHOTOS.stepPickup;
  return (
    <header className="nav">
      <div className="wrap nav__bar">
        <a className="skip-link" href="#top">
          Skip to content
        </a>
        <a className="nav__logo" href={base || "#top"}>
          SB Car Rental
        </a>
        <nav className="nav__links" aria-label="Main">
          <div className="nav__item">
            <a className="nav__link" href={to("cars")}>
              Cars {CHEV}
            </a>
            <div className="nav__menu">
              <div className="wrap grid">
                <div className="menu-col span-3">
                  <p className="t-label">Cars</p>
                  <a href={to("cars")}>
                    Daily prices<span>Every model, per 24 hours</span>
                  </a>
                  <a href={to("book")}>
                    Free cars for your dates<span>Search by pick-up time</span>
                  </a>
                </div>
                <div className="menu-col span-3">
                  <p className="t-label">Renting</p>
                  <a href={to("steps")}>
                    Rent a car in 3 steps<span>Book, pick up, return</span>
                  </a>
                  <a href={to("rules")}>
                    Passport, licence and cash<span>What we check before you drive</span>
                  </a>
                  <a href={to("questions")}>
                    Questions<span>Deposits, late returns, cancelling</span>
                  </a>
                </div>
                <a className="menu-card span-3 start-10" href={to("book")}>
                  <div className="panel">
                    <img className="frame__img" src={photo.src} alt={photo.alt} data-source="stand-in" data-subject="road" />
                  </div>
                  <span className="t-card">Free cars for your dates</span>
                  <span className="t-small muted">The counter is open 24 hours</span>
                </a>
              </div>
            </div>
          </div>
          <div className="nav__item">
            <a className="nav__link" href={to("steps")}>
              Steps
            </a>
          </div>
          <div className="nav__item">
            <a className="nav__link" href={to("rules")}>
              Rules
            </a>
          </div>
          <div className="nav__item">
            <a className="nav__link" href={to("questions")}>
              Questions
            </a>
          </div>
        </nav>
        <div className="nav__actions">
          <a className="nav__link" href="/account">
            Sign in
          </a>
          <a className="btn btn--primary" href={to("book")}>
            Find a car
          </a>
        </div>
        <button className="nav__toggle" type="button" aria-expanded="false" aria-label="Menu">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path d="M2 5h14M2 13h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </header>
  );
}
