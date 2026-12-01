import Link from "next/link";

/** Quiet footer: facts only, small grey type. */
export function SiteFooter() {
  return (
    <footer className="ui-hairline-t mt-auto bg-bg">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-(--margin) py-10 text-(length:--td-xs) text-ink-2 md:px-6">
        <p className="max-w-xl">
          SB Car Rental rents cars by the day from one counter, open 24 hours. Rentals are paid in cash at pick-up; every
          driver shows a passport and a driving licence.
        </p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6">
          <Link className="ui-focus inline-flex min-h-11 items-center hover:text-ink" href="/#cars">Cars and prices</Link>
          <Link className="ui-focus inline-flex min-h-11 items-center hover:text-ink" href="/#how">How it works</Link>
          <Link className="ui-focus inline-flex min-h-11 items-center hover:text-ink" href="/#questions">Questions</Link>
          <Link className="ui-focus inline-flex min-h-11 items-center hover:text-ink" href="/bookings">My bookings</Link>
          <Link className="ui-focus inline-flex min-h-11 items-center hover:text-ink" href="/privacy">Privacy</Link>
        </nav>
        <p>© 2026 SB Car Rental</p>
      </div>
    </footer>
  );
}
