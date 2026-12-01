"use client";

import type { ElementType, ReactNode } from "react";

export type TabItem = { href: string; label: string; icon: ReactNode; active: boolean };

/**
 * Bottom tab bar for 3 to 5 sections: icon and label, the selected one in the accent, a translucent material
 * the content scrolls under, clear of the home indicator. Pass the app's Link as `as` for client navigation.
 */
export function TabBar({ items, as: Link = "a", label }: { items: TabItem[]; as?: ElementType; label: string }) {
  return (
    <nav aria-label={label} className="ui-material ui-hairline-t fixed inset-x-0 bottom-0 z-20 pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((t) => (
          <li key={t.href}>
            <Link
              href={t.href}
              aria-current={t.active ? "page" : undefined}
              className={`ui-focus flex min-h-[3.25rem] flex-col items-center justify-center gap-0.5 pt-1.5 text-(length:--t-caption2) font-medium transition-colors duration-(--dur-fast) ${
                t.active ? "text-accent" : "text-ink-3"
              }`}
            >
              <span className="[&>svg]:size-6 [&>svg]:stroke-[1.75]">{t.icon}</span>
              {t.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
