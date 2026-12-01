"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Check, KeyRound, Undo2, X } from "lucide-react";
import { Button, Notice, Sheet, TextField, useToast } from "@sb/ui";
import { createClient } from "@/lib/supabase/client";
import { SwapCar, type SwapOption } from "./swap";

const REJECT_REASONS = ["docs", "licence", "age", "other"] as const;

/**
 * The one decision a flagged booking needs: Approve (primary), or Swap car when its car is in the workshop, or Reject (asks for a reason the customer can be
 * told). A confirmed booking is handed over through the handover wizard, and can be cancelled until pick-up time. A car that is out is taken back through the return wizard. Every action goes through the database's own
 * rules; the result is confirmed with a toast and the screen refreshes.
 */
export function BookingActions({ bookingId, status, started, swap }: { bookingId: string; status: string; started: boolean; swap?: SwapOption[] }) {
  const t = useTranslations("booking.actions");
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<"approve" | "reject" | "cancel" | null>(null);
  const [sheet, setSheet] = useState<"reject" | "cancel" | null>(null);
  const [reason, setReason] = useState<(typeof REJECT_REASONS)[number] | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function run(kind: "approve" | "reject" | "cancel") {
    setBusy(kind);
    setError(null);
    const supabase = createClient();
    const text = [reason && reason !== "other" ? t(`reasons.${reason}`) : null, note.trim() || null].filter(Boolean).join(". ");
    const { error } =
      kind === "approve"
        ? await supabase.rpc("approve_booking", { p_booking_id: bookingId })
        : kind === "reject"
          ? await supabase.rpc("reject_booking", { p_booking_id: bookingId, p_note: text })
          : await supabase.rpc("cancel_booking", { p_booking_id: bookingId, p_note: text || undefined });
    setBusy(null);
    if (error) return setError(error.code === "22023" || error.code === "42501" ? error.message : t("failed"));
    setSheet(null);
    toast("success", t(`done.${kind}`));
    router.refresh();
  }

  if (status === "flagged") {
    return (
      <div className="flex flex-col gap-2 pb-2">
        {error && !sheet && <Notice>{error}</Notice>}
        {/* A booking whose car is in the workshop needs another car before it can be approved. */}
        {swap ? (
          <SwapCar bookingId={bookingId} options={swap} />
        ) : (
          <Button size="lg" icon={<Check className="size-5" strokeWidth={2.5} />} loading={busy === "approve"} onClick={() => run("approve")}>
            {t("approve")}
          </Button>
        )}
        <Button size="lg" variant="destructive" icon={<X className="size-5" strokeWidth={2.5} />} onClick={() => setSheet("reject")}>
          {t("reject")}
        </Button>
        <ReasonSheet
          open={sheet === "reject"}
          title={t("rejectTitle")}
          confirm={t("rejectConfirm")}
          reason={reason}
          setReason={setReason}
          note={note}
          setNote={setNote}
          busy={busy === "reject"}
          error={error}
          onClose={() => {
            setSheet(null);
            setError(null);
          }}
          onConfirm={() => {
            if (!reason) return setError(t("pickReason"));
            if (reason === "other" && note.trim().length < 3) return setError(t("writeReason"));
            void run("reject");
          }}
        />
      </div>
    );
  }

  if (status === "confirmed") {
    return (
      <div className="flex flex-col gap-2 pb-2">
        <Button size="lg" icon={<KeyRound className="size-5" strokeWidth={2.25} />} onClick={() => router.push(`/bookings/${bookingId}/handover`)}>
          {t("handOver")}
        </Button>
        {!started && (
          <Button size="lg" variant="destructive" onClick={() => setSheet("cancel")}>
            {t("cancel")}
          </Button>
        )}
        <Sheet
          open={sheet === "cancel"}
          onClose={() => {
            setSheet(null);
            setError(null);
          }} title={t("cancelTitle")} detents={["medium"]}>
          <div className="flex flex-col gap-4 pt-2">
            <TextField label={t("note")} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
            {error && <Notice>{error}</Notice>}
            <Button size="lg" variant="destructive" loading={busy === "cancel"} onClick={() => run("cancel")}>
              {t("cancelConfirm")}
            </Button>
          </div>
        </Sheet>
      </div>
    );
  }
  if (status === "on_rent" || status === "overdue") {
    return (
      <div className="flex flex-col gap-2 pb-2">
        <Button size="lg" icon={<Undo2 className="size-5" strokeWidth={2.25} />} onClick={() => router.push(`/bookings/${bookingId}/return`)}>
          {t("takeBack")}
        </Button>
      </div>
    );
  }
  return null;
}

function ReasonSheet(props: {
  open: boolean; title: string; confirm: string; busy: boolean; error: string | null;
  reason: (typeof REJECT_REASONS)[number] | null; setReason: (r: (typeof REJECT_REASONS)[number]) => void;
  note: string; setNote: (n: string) => void; onClose: () => void; onConfirm: () => void;
}) {
  const t = useTranslations("booking.actions");
  return (
    <Sheet open={props.open} onClose={props.onClose} title={props.title} detents={["large"]}>
      <div className="flex flex-col gap-4 pt-2">
        <div role="radiogroup" aria-label={props.title} className="grid grid-cols-1 gap-2">
          {REJECT_REASONS.map((r) => {
            const on = props.reason === r;
            return (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => props.setReason(r)}
                className={`ui-press ui-focus flex min-h-14 items-center justify-between rounded-(--r-cell) px-4 text-start text-(length:--t-body) font-medium ${
                  on ? "bg-accent-soft text-accent-ink shadow-[inset_0_0_0_2px_var(--c-accent)]" : "bg-surface-3"
                }`}
              >
                {t(`reasons.${r}`)}
                {on && <Check aria-hidden className="size-5" strokeWidth={2.5} />}
              </button>
            );
          })}
        </div>
        <TextField label={t("note")} value={props.note} onChange={(e) => props.setNote(e.target.value)} maxLength={300} hint={t("noteHint")} />
        {props.error && <Notice>{props.error}</Notice>}
        <Button size="lg" variant="destructive" loading={props.busy} onClick={props.onConfirm}>
          {props.confirm}
        </Button>
      </div>
    </Sheet>
  );
}
