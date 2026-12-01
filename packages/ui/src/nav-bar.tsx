"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * iOS-style navigation: a 34pt large title under a bar. Once the large title scrolls under the bar, the bar
 * gains its material and hairline and shows the title inline. Leading (back) and trailing (actions) slots.
 */
export function NavBar({ title, leading, trailing, large = true }: { title: string; leading?: ReactNode; trailing?: ReactNode; large?: boolean }) {
  const sentinel = useRef<HTMLDivElement>(null);
  const [collapsed, setCollapsed] = useState(!large);

  useEffect(() => {
    if (!large || !sentinel.current) return;
    const io = new IntersectionObserver(([e]) => setCollapsed(!(e?.isIntersecting ?? true)), { rootMargin: "-52px 0px 0px 0px" });
    io.observe(sentinel.current);
    return () => io.disconnect();
  }, [large]);

  return (
    <>
      <header
        className={`sticky top-0 z-20 pt-[env(safe-area-inset-top)] transition-[background-color,box-shadow] duration-(--dur-base) ease-(--ease-standard) ${
          collapsed ? "ui-material ui-hairline-b" : "bg-transparent"
        }`}
      >
        <div className="relative mx-auto flex h-11 max-w-2xl items-center justify-between px-2">
          <div className="flex min-w-11 items-center">{leading}</div>
          <h1
            aria-hidden={large && !collapsed}
            className={`pointer-events-none absolute inset-x-16 truncate text-center text-(length:--t-body) font-semibold transition-[opacity,transform] duration-(--dur-base) ease-(--ease-spring) ${
              collapsed ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"
            }`}
          >
            {title}
          </h1>
          <div className="flex min-w-11 items-center justify-end gap-1">{trailing}</div>
        </div>
      </header>
      {large && (
        <div ref={sentinel} className="mx-auto w-full max-w-2xl px-(--margin) pt-1 pb-2">
          <p role="heading" aria-level={1} className="text-(length:--t-large-title) leading-tight font-bold tracking-(--tracking-title)">
            {title}
          </p>
        </div>
      )}
    </>
  );
}
