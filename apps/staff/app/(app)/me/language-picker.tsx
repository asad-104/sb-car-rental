"use client";

import { useTransition } from "react";
import { SegmentedControl } from "@sb/ui";
import { changeLanguage } from "../../actions";

/** Language switch: applies at once, and is saved to the profile so it follows the staff member to a new phone. */
export function LanguagePicker({ value, label, names }: { value: "en" | "ar"; label: string; names: { en: string; ar: string } }) {
  const [, start] = useTransition();
  return (
    <SegmentedControl
      label={label}
      value={value}
      onChange={(v) => start(() => changeLanguage(v))}
      options={[
        { value: "en", label: names.en },
        { value: "ar", label: names.ar },
      ]}
    />
  );
}
