"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeftRight, Check } from "lucide-react";
import { formatRM } from "@sb/core";
import { Button, Notice, Sheet, useToast } from "@sb/ui";
import { createClient } from "@/lib/supabase/client";

export type SwapOption = {
  id: string;
  plate: string;
  make: string;
  model: string;
  transmission: "auto" | "manual";
  seats: number;
  daily_rate_sen: number;
  same_model: boolean;
};

/**
 * The booking's car is in the workshop: pick another car that is free for the same dates (the same model first).
 * The customer keeps the price they booked at. The database's double-booking guard still checks the swap.
 */
export function SwapCar({ bookingId, options }: { bookingId: string; options: SwapOption[] }) {
  const t = useTranslations("booking.swap");
  const tc = useTranslations("cars.detail");
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chosen = options.find((o) => o.id === pick);

  async function swap() {
    if (!chosen) return setError(t("pick"));
    setBusy(true);
    setError(null);
    const { error } = await createClient().rpc("reassign_car", { p_booking_id: bookingId, p_car_id: chosen.id });
    setBusy(false);
    if (error) return setError(error.code === "22023" || error.code === "42501" ? error.message : t("failed"));
    setOpen(false);
    toast("success", t("done", { plate: chosen.plate }));
    router.refresh();
  }

  return (
    <>
      <Button size="lg" icon={<ArrowLeftRight className="size-5" strokeWidth={2.25} />} onClick={() => setOpen(true)}>
        {t("button")}
      </Button>
      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
          setError(null);
        }}
        title={t("title")}
        detents={["large"]}
      >
        <div className="flex flex-col gap-4 pt-2">
          {options.length === 0 ? (
            <Notice tone="warning">{t("none")}</Notice>
          ) : (
            <>
              <p className="text-(length:--t-subhead) text-ink-2">{t("help")}</p>
              <div role="radiogroup" aria-label={t("title")} className="flex flex-col gap-2">
                {options.map((o) => {
                  const on = o.id === pick;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        setPick(o.id);
                        setError(null);
                      }}
                      className={`ui-press ui-focus flex min-h-16 items-center gap-3 rounded-(--r-cell) px-4 py-2.5 text-start ${
                        on ? "bg-accent-soft text-accent-ink shadow-[inset_0_0_0_2px_var(--c-accent)]" : "bg-surface-3"
                      }`}
                    >
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-(length:--t-body) font-semibold" dir="ltr">
                          {o.plate} · {o.make} {o.model}
                        </span>
                        <span className={`text-(length:--t-footnote) ${on ? "" : "text-ink-2"}`}>
                          {o.transmission === "auto" ? tc("auto") : tc("manual")} · {t("seats", { n: o.seats })} ·{" "}
                          <span dir="ltr" className="ui-num">{formatRM(o.daily_rate_sen)}</span> {t("perDay")}
                        </span>
                      </span>
                      {o.same_model && !on && <span className="shrink-0 rounded-full bg-surface-1 px-2 py-0.5 text-(length:--t-caption) font-semibold text-ink-2">{t("sameModel")}</span>}
                      {on && <Check aria-hidden className="size-5 shrink-0" strokeWidth={2.5} />}
                    </button>
                  );
                })}
              </div>
              <p className="text-(length:--t-footnote) text-ink-2">{t("price")}</p>
            </>
          )}
          {error && <Notice>{error}</Notice>}
          {options.length > 0 && (
            <Button size="lg" loading={busy} onClick={swap}>
              {chosen ? t("confirm", { plate: chosen.plate }) : t("confirmEmpty")}
            </Button>
          )}
        </div>
      </Sheet>
    </>
  );
}
