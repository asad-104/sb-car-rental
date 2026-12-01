/* eslint-disable @next/next/no-img-element */
import { PAGE_PHOTOS } from "@/lib/stand-ins";

const ARROW = (
  <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
    <path className="m-arrow__stem" d="M1 6h8" />
    <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
  </svg>
);

/** footer.closing: row 1 close-photo, row 2 footer-dark (tasteskill). */
export function SiteFooter({ base = "" }: { base?: "" | "/" }) {
  const to = (id: string) => `${base}#${id}`;
  const photo = PAGE_PHOTOS.close;
  return (
    <footer className="footer closing footer--dark ground-inverse g2m" id="contact" aria-labelledby="close-h">
      <div className="wrap">
        <div className="closing__cta close--photo">
          <div className="section-head--split">
            <div>
              <h2 id="close-h">Pick-up and return at any hour</h2>
              <p className="t-lead">You pay in cash when you collect the car.</p>
            </div>
            <a className="btn btn--primary" href={to("book")}>
              Find a car{ARROW}
            </a>
          </div>
          <div className="close__media">
            <img
              src={photo.src}
              srcSet={photo.srcSet}
              sizes="(max-width: 639px) 200vw, (max-width: 1023px) 100vw, 1280px"
              width={photo.width}
              height={photo.height}
              alt={photo.alt}
              loading="lazy"
              decoding="async"
              data-source="stand-in"
              data-subject="car"
            />
          </div>
        </div>
        <div className="closing__links">
          <div className="grid">
            <div className="span-4 stack-4">
              <a className="nav__logo" href={base || "#top"}>
                SB Car Rental
              </a>
              <p className="footer__lede">Cars by the day, rented and returned at one counter, open 24 hours.</p>
            </div>
            <div className="span-2 footer__col">
              <h3>Cars</h3>
              <ul>
                <li><a href={to("cars")}>Daily prices</a></li>
                <li><a href={to("book")}>Free cars for your dates</a></li>
              </ul>
            </div>
            <div className="span-2 footer__col">
              <h3>Renting</h3>
              <ul>
                <li><a href={to("steps")}>Rent a car in 3 steps</a></li>
                <li><a href={to("rules")}>Passport, licence and cash</a></li>
              </ul>
            </div>
            <div className="span-2 footer__col">
              <h3>Help</h3>
              <ul>
                <li><a href={to("questions")}>Questions</a></li>
              </ul>
            </div>
            <div className="span-2 footer__col">
              <h3>Account</h3>
              <ul>
                <li><a href="/account">Sign in</a></li>
              </ul>
            </div>
          </div>
          <div className="footer__legal">
            <span>&copy; 2026 SB Car Rental</span>
            <a className="credits" href="/credits">
              Photographs via Wikimedia Commons
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
