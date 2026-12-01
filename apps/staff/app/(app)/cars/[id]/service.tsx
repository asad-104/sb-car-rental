"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CircleCheck, Wrench } from "lucide-react";
import { Button, Notice, Sheet, TextField, useToast } from "@sb/ui";
import { Choices } from "@/components/wizard";
import { createClient } from "@/lib/supabase/client";

const HOW_LONG = ["1", "3", "7", "unknown"] as const;
type HowLong = (typeof HOW_LONG)[number];

export type OpenService = { since: string; until: string | null; reason: string | null };

/**
 * Send to service (how long + what it needs) or Back in service. Sending a car to service flags the bookings it
 * would have served; the database says how many, and they appear on Today under "Needs another car".
 */
export function ServiceActions({ carId, status, upcoming }: {
  carId: string;
  status: "available" | "on_rent" | "maintenance";
  upcoming: { pickup_at: string; return_at: string }[];
}) {
  const t = useTranslations("cars.service");
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [howLong, setHowLong] = useState<HowLong | null>(null);
  const [until, setUntil] = useState<number | null>(null);
  const [from, setFrom] = useState<number>(0);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function choose(h: HowLong) {
    const now = Date.now();
    setHowLong(h);
    setFrom(now);
    setUntil(h === "unknown" ? null : now + Number(h) * 86_400_000);
    setError(null);
  }

  // Bookings the service time would hit (the database works out the exact list).
  const hit = howLong ? upcoming.filter((b) => Date.parse(b.return_at) > from && (until == null || Date.parse(b.pickup_at) < until)).length : 0;

  async function send() {
    if (!howLong) return setError(t("pickHowLong"));
    if (reason.trim().length < 3) return setError(t("needReason"));
    setBusy(true);
    setError(null);
    const { data, error } = await createClient().rpc("send_to_service", {
      p_car_id: carId,
      p_reason: reason.trim(),
      ...(until ? { p_expected_end_at: new Date(until).toISOString() } : {}),
    });
    setBusy(false);
    if (error) return setError(error.code === "22023" || error.code === "42501" ? error.message : t("failed"));
    setOpen(false);
    toast("success", data ? t("sentWithBookings", { n: data }) : t("sent"));
    router.refresh();
  }

  async function back() {
    setBusy(true);
    setError(null);
    const { error } = await createClient().rpc("back_in_service", { p_car_id: carId });
    setBusy(false);
    if (error) return setError(error.code === "22023" || error.code === "42501" ? error.message : t("failed"));
    toast("success", t("backDone"));
    router.refresh();
  }

  if (status === "maintenance") {
    return (
      <div className="flex flex-col gap-2 pb-2">
        {error && <Notice>{error}</Notice>}
        <Button size="lg" icon={<CircleCheck className="size-5" strokeWidth={2.25} />} loading={busy} onClick={back}>
          {t("back")}
        </Button>
      </div>
    );
  }
  if (status !== "available") return null;

  return (
    <div className="flex flex-col gap-2 pb-2">
      <Button size="lg" variant="secondary" icon={<Wrench className="size-5" strokeWidth={2.25} />} onClick={() => setOpen(true)}>
        {t("send")}
      </Button>
      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
          setError(null);
        }}
        title={t("sendTitle")}
        detents={["large"]}
      >
        <div className="flex flex-col gap-4 pt-2">
          <p className="text-(length:--t-subhead) text-ink-2">{t("howLong")}</p>
          <Choices onSheet options={[...HOW_LONG]} label={(o) => t(`lengths.${o}`)} selected={howLong} onChoose={(o) => choose(o as HowLong)} />
          <TextField label={t("reason")} value={reason} onChange={(e) => { setReason(e.target.value); setError(null); }} maxLength={500} hint={t("reasonHint")} />
          {hit > 0 && <Notice tone="warning">{t("willFlag", { n: hit })}</Notice>}
          {error && <Notice>{error}</Notice>}
          <Button size="lg" loading={busy} onClick={send}>
            {t("sendConfirm")}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
