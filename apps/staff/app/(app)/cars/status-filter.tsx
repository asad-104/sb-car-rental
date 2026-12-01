"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { SegmentedControl } from "@sb/ui";

/** Status filter: one tap, the choice is kept in the URL (?status=) so back and refresh keep it. */
export function StatusFilter({ value, options, label }: { value: string; options: { value: string; label: string }[]; label: string }) {
  const router = useRouter();
  const [, start] = useTransition();
  return (
    <SegmentedControl
      label={label}
      value={value}
      options={options}
      onChange={(v) => start(() => router.replace(v === "all" ? "/cars" : `/cars?status=${v}`, { scroll: false }))}
    />
  );
}
