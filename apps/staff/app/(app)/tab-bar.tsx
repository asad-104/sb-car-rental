"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Banknote, CalendarDays, Car, CircleUser } from "lucide-react";
import { TabBar } from "@sb/ui";

const ICONS = { today: <CalendarDays />, cars: <Car />, cash: <Banknote />, me: <CircleUser /> };

/** The app's tab bar: the design system's TabBar with Next's Link and the current section marked. */
export function AppTabBar({ labels, navLabel }: { labels: Record<keyof typeof ICONS, string>; navLabel: string }) {
  const path = usePathname();
  const items = (
    [
      ["today", "/"],
      ["cars", "/cars"],
      ["cash", "/cash"],
      ["me", "/me"],
    ] as const
  ).map(([key, href]) => ({
    href,
    label: labels[key],
    icon: ICONS[key],
    active: href === "/" ? path === "/" : path.startsWith(href),
  }));
  return <TabBar items={items} as={Link} label={navLabel} />;
}
