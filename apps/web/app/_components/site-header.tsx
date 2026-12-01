"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu } from "lucide-react";
import { ListGroup, ListRow, Sheet } from "@sb/ui";

const LINKS = [
  { href: "/#cars", label: "Cars" },
  { href: "/#how", label: "How it works" },
  { href: "/#questions", label: "Questions" },
];

/** Global nav: a slim translucent bar the page scrolls under. On phones the links move into a sheet. */
export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="ui-material ui-hairline-b sticky top-0 z-30 pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-13 max-w-5xl items-center gap-6 px-(--margin) md:px-6">
        <Link href="/" className="ui-focus me-auto rounded-(--r-control) text-(length:--td-lg) font-semibold tracking-(--tracking-title)">
          SB Car Rental
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-6 md:flex">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="ui-focus rounded-(--r-control) text-(length:--td-chrome) text-ink-2 transition-colors duration-(--dur-fast) hover:text-ink">
              {l.label}
            </Link>
          ))}
          <Link href="/bookings" className="ui-focus rounded-(--r-control) text-(length:--td-chrome) text-ink-2 transition-colors duration-(--dur-fast) hover:text-ink">
            My bookings
          </Link>
        </nav>
        <Link
          href="/#book"
          className="ui-press ui-focus inline-flex min-h-9 items-center rounded-full bg-accent px-4 text-(length:--td-chrome) font-semibold text-on-accent"
        >
          Find a car
        </Link>
        <button type="button" onClick={() => setOpen(true)} aria-label="Menu" className="ui-focus -me-2 grid size-11 place-items-center rounded-full md:hidden">
          <Menu className="size-5" strokeWidth={1.75} />
        </button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Menu" detents={["medium"]}>
        <ListGroup>
          {[...LINKS, { href: "/bookings", label: "My bookings" }, { href: "/account", label: "Account" }].map((l) => (
            <ListRow key={l.href} title={l.label} href={l.href} as={Link} />
          ))}
        </ListGroup>
      </Sheet>
    </header>
  );
}
