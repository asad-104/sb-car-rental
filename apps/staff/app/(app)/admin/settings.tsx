"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ListGroup, ListRow, Toggle, useToast } from "@sb/ui";
import { Choices } from "@/components/wizard";
import { createClient } from "@/lib/supabase/client";

export type Settings = {
  force_manual_approval: boolean;
  min_age: number;
  turnaround_min: number;
  late_grace_min: number;
  no_show_grace_min: number;
};

type Key = keyof Settings;

// Taps, not typing: a few sensible choices per setting (the current value is always one of them).
const CHOICES: Record<Exclude<Key, "force_manual_approval">, number[]> = {
  min_age: [18, 21, 23, 25],
  turnaround_min: [0, 30, 60, 120, 180],
  late_grace_min: [0, 30, 60, 120],
  no_show_grace_min: [60, 120, 180, 240],
};

/**
 * The business rules, each saved the moment it is tapped (iOS Settings style) with a confirmation. The database
 * checks the admin's two-step sign-in and the allowed range; a refused change snaps back.
 */
export function SettingsForm({ initial, changed }: { initial: Settings; changed: string | null }) {
  const t = useTranslations("admin.settings");
  const router = useRouter();
  const toast = useToast();
  const [s, setS] = useState(initial);
  const [saving, setSaving] = useState<Key | null>(null);

  async function save<K extends Key>(key: K, value: Settings[K]) {
    const before = s[key];
    setS((prev) => ({ ...prev, [key]: value }));
    setSaving(key);
    const { error } = await createClient().rpc("update_settings", { p_changes: { [key]: value } });
    setSaving(null);
    if (error) {
      setS((prev) => ({ ...prev, [key]: before }));
      toast("error", error.code === "42501" ? t("noRights") : t("failed"));
      return;
    }
    toast("success", t("saved"));
    router.refresh();
  }

  const minutes = (n: number) => (n === 0 ? t("none") : n % 60 === 0 ? t("hours", { n: n / 60 }) : t("minutes", { n }));
  const options = (key: keyof typeof CHOICES) => [...new Set([...CHOICES[key], s[key]])].sort((a, b) => a - b).map(String);

  const group = (key: keyof typeof CHOICES, label: (n: number) => string, cols: 2 | 3 = 2) => (
    <section className="flex flex-col gap-1.5">
      <h2 className="px-4 text-(length:--t-footnote) text-ink-2">{t(`${key}.title`)}</h2>
      <Choices
        cols={cols}
        options={options(key)}
        label={(o) => <span className="ui-num">{label(Number(o))}</span>}
        selected={String(s[key])}
        onChoose={(o) => Number(o) !== s[key] && saving == null && void save(key, Number(o))}
      />
      <p className="px-4 text-(length:--t-footnote) text-ink-2">{t(`${key}.help`)}</p>
    </section>
  );

  return (
    <>
      <ListGroup header={t("bookings")} footer={s.force_manual_approval ? t("manual.on") : t("manual.off")}>
        <ListRow
          title={t("manual.title")}
          value={
            <Toggle
              checked={s.force_manual_approval}
              label={t("manual.title")}
              disabled={saving != null}
              onChange={(v) => void save("force_manual_approval", v)}
            />
          }
        />
      </ListGroup>

      {group("min_age", (n) => t("years", { n }))}
      {group("turnaround_min", minutes, 3)}
      {group("late_grace_min", minutes)}
      {group("no_show_grace_min", minutes)}

      {changed && <p className="px-4 pb-2 text-center text-(length:--t-footnote) text-ink-3">{changed}</p>}
    </>
  );
}
