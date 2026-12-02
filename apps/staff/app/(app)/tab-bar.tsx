"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Banknote, CalendarDays, Car, CircleUser, SlidersHorizontal } from "lucide-react";
import { TabBar } from "@sb/ui";

const ICONS = { today: <CalendarDays />, cars: <Car />, cash: <Banknote />, admin: <SlidersHorizontal />, me: <CircleUser /> };

/** The app's tab bar: the design system's TabBar with Next's Link and the current section marked. Admins get a fifth tab. */
export function AppTabBar({ labels, navLabel, admin }: { labels: Record<keyof typeof ICONS, string>; navLabel: string; admin: boolean }) {
  const path = usePathname();
  const items = (
    [
      ["today", "/"],
      ["cars", "/cars"],
      ["cash", "/cash"],
      ["admin", "/admin"],
      ["me", "/me"],
    ] as const
  )
    .filter(([key]) => admin || key !== "admin")
    .map(([key, href]) => ({
    href,
    label: labels[key],
    icon: ICONS[key],
    active: href === "/" ? path === "/" : path.startsWith(href),
  }));
  return <TabBar items={items} as={Link} label={navLabel} />;
}
