"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { formatRM } from "@sb/core";
import { Button, ListGroup, ListRow, Notice, TextField, useToast } from "@sb/ui";
import { CloseUps, FUEL, Gauge, PhotoSlot, REQUIRED_SIDES as REQUIRED, SIDES, toPhoto, uploadInspectionPhotos, type Fuel, type Photo, type Side } from "@/components/inspection";
import { Choices, ConfirmRow, NumberField, WizardFrame } from "@/components/wizard";
import { createClient } from "@/lib/supabase/client";

export type HandoverBooking = {
  id: string;
  ref: string;
  customerName: string;
  passportNumber: string | null;
  car: string;
  lastOdometer: number | null;
  dueSen: number;
  depositSen: number;
  documents: { kind: "passport" | "licence_front" | "idp"; url: string | null; pdf: boolean }[];
};

const STEPS = ["documents", "photos", "odometer", "fuel", "notes", "deposit", "cash", "review"] as const;
type Step = (typeof STEPS)[number];

/**
 * Hand over a car at the counter, one thing per screen: the documents match the person, photos of the car from
 * every side, odometer, fuel, any marks already there, the deposit (cash or bank transfer), the rental in cash,
 * then one confirm. The photos go to the private `inspections` bucket and everything else is saved by the
 * database's `hand_over` in one transaction, so a handover is either fully recorded or not at all.
 */
export function HandoverWizard({ booking }: { booking: HandoverBooking }) {
  const t = useTranslations("handover");
  const router = useRouter();
  const toast = useToast();
  const [i, setI] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [docsOk, setDocsOk] = useState(false);
  const [sides, setSides] = useState<Partial<Record<Side, Photo>>>({});
  const [extras, setExtras] = useState<Photo[]>([]);
  const [odometer, setOdometer] = useState(booking.lastOdometer != null ? String(booking.lastOdometer) : "");
  const [fuel, setFuel] = useState<Fuel | null>(null);
  const [notes, setNotes] = useState("");
  const [method, setMethod] = useState<"cash" | "transfer" | null>(booking.depositSen > 0 ? null : "cash");
  const [cashOk, setCashOk] = useState(false);
  const [transferOk, setTransferOk] = useState(false);

  const step: Step = STEPS[i];

  // Free the photo previews when leaving the page.
  const all = useRef<Photo[]>([]);
  useEffect(() => {
    all.current = [...Object.values(sides), ...extras].filter(Boolean) as Photo[];
  }, [sides, extras]);
  useEffect(() => () => all.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const cashNow = booking.dueSen + (method === "cash" ? booking.depositSen : 0);
  const transferSen = method === "transfer" ? booking.depositSen : 0;

  const km = /^\d{1,7}$/.test(odometer) ? Number(odometer) : null;
  const kmOk = km != null && km <= 2_000_000 && (booking.lastOdometer == null || km >= booking.lastOdometer);

  const valid: Record<Step, boolean> = {
    documents: docsOk,
    photos: REQUIRED.every((s) => sides[s]),
    odometer: kmOk,
    fuel: fuel != null,
    notes: true,
    deposit: method != null,
    cash: (cashNow === 0 || cashOk) && (transferSen === 0 || transferOk),
    review: true,
  };
  const needs: Partial<Record<Step, string>> = {
    documents: t("documents.need"),
    photos: t("photos.need"),
    odometer: km != null && booking.lastOdometer != null && km < booking.lastOdometer ? t("odometer.lower", { km: booking.lastOdometer.toLocaleString("en-MY") }) : t("odometer.invalid"),
    fuel: t("fuel.need"),
    deposit: t("deposit.need"),
    cash: t("cash.need"),
  };

  function go(n: number) {
    setError(null);
    setI(Math.max(0, Math.min(n, STEPS.length - 1)));
  }
  function next() {
    if (!valid[step]) return setError(needs[step] ?? null);
    go(i + 1);
  }
  function back() {
    if (i === 0) router.push(`/bookings/${booking.id}`);
    else go(i - 1);
  }

  async function takeSide(side: Side, files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    let photo: Photo;
    try {
      photo = await toPhoto(file);
    } catch {
      return setError(t("photos.unreadable"));
    }
    setSides((prev) => {
      if (prev[side]) URL.revokeObjectURL(prev[side].url);
      return { ...prev, [side]: photo };
    });
    setError(null);
  }
  async function addExtras(files: FileList | null) {
    if (!files?.length) return;
    const results = await Promise.allSettled(Array.from(files).map(toPhoto));
    const added = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    if (added.length < results.length) setError(t("photos.unreadable"));
    if (added.length) setExtras((prev) => [...prev, ...added]);
  }
  function removeExtra(id: string) {
    setExtras((prev) => {
      const p = prev.find((x) => x.id === id);
      if (p) URL.revokeObjectURL(p.url);
      return prev.filter((x) => x.id !== id);
    });
  }

  async function save() {
    setBusy(true);
    setError(null);
    const supabase = createClient();
    try {
      const paths = await uploadInspectionPhotos(supabase, booking.id, "handover", sides, extras);
      const { error: rpcErr } = await supabase.rpc("hand_over", {
        p_booking_id: booking.id,
        p_documents_checked: docsOk,
        p_odometer_km: km!,
        p_fuel: fuel!,
        p_photo_paths: paths,
        p_deposit_method: method!,
        p_cash_received_sen: booking.dueSen,
        p_notes: notes.trim() || undefined,
      });
      if (rpcErr) throw rpcErr;
      toast("success", t("done", { ref: booking.ref }));
      router.push(`/bookings/${booking.id}`);
      router.refresh();
    } catch (e) {
      const { code, message } = e as { code?: string; message?: string };
      setError((code === "22023" || code === "42501") && message ? message : t("failed"));
      setBusy(false);
    }
  }

  return (
    <WizardFrame
      backLabel={i === 0 ? t("cancel") : t("back")}
      onBack={back}
      busy={busy}
      stepLabel={t("step", { n: i + 1, total: STEPS.length })}
      index={i}
      total={STEPS.length}
      title={t(`${step}.title`)}
      action={
        step === "review" ? (
          <Button size="lg" onClick={save} loading={busy}>
            {busy ? t("review.saving") : t("review.confirm")}
          </Button>
        ) : (
          <Button size="lg" onClick={next}>
            {t("next")}
          </Button>
        )
      }
    >
      {step === "documents" && (
        <>
          <p className="text-(length:--t-body) text-ink-2">{t("documents.help")}</p>
          <ListGroup>
            <ListRow title={t("documents.name")} value={booking.customerName} />
            {booking.passportNumber && <ListRow title={t("documents.passportNo")} value={<span dir="ltr">{booking.passportNumber}</span>} />}
          </ListGroup>
          <ul className="grid grid-cols-2 gap-2">
            {booking.documents.map((d) => (
              <li key={d.kind}>
                {d.url ? (
                  <a href={d.url} target="_blank" rel="noreferrer" className="ui-press ui-focus flex flex-col gap-1.5 rounded-(--r-cell) bg-surface-1 p-2">
                    {d.pdf ? (
                      <span className="grid aspect-[4/3] place-items-center rounded-(--r-control) bg-surface-3 text-(length:--t-subhead) text-ink-2">PDF</span>
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element -- signed storage URL, expires in 10 minutes
                      <img src={d.url} alt={t(`documents.kinds.${d.kind}`)} className="aspect-[4/3] w-full rounded-(--r-control) object-cover" />
                    )}
                    <span className="px-1 text-(length:--t-footnote) font-medium">{t(`documents.kinds.${d.kind}`)}</span>
                  </a>
                ) : (
                  <div className="flex flex-col gap-1.5 rounded-(--r-cell) bg-surface-1 p-2">
                    <span className="grid aspect-[4/3] place-items-center rounded-(--r-control) bg-surface-3 px-2 text-center text-(length:--t-footnote) text-ink-2">
                      {t("documents.missing")}
                    </span>
                    <span className="px-1 text-(length:--t-footnote) font-medium">{t(`documents.kinds.${d.kind}`)}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <ConfirmRow
            label={t("documents.match")}
            checked={docsOk}
            onChange={(v) => {
              setDocsOk(v);
              setError(null);
            }}
          />
        </>
      )}

      {step === "photos" && (
        <>
          <p className="text-(length:--t-body) text-ink-2">{t("photos.help")}</p>
          <ul className="grid grid-cols-2 gap-2">
            {SIDES.map((s) => (
              <li key={s}>
                <PhotoSlot
                  label={t(`photos.sides.${s}`)}
                  optional={!REQUIRED.includes(s) ? t("photos.optional") : undefined}
                  retake={t("photos.retake")}
                  photo={sides[s]}
                  onPick={(f) => takeSide(s, f)}
                />
              </li>
            ))}
            <CloseUps photos={extras} onAdd={addExtras} onRemove={removeExtra} addLabel={t("photos.closeup")} removeLabel={t("photos.remove")} />
          </ul>
        </>
      )}

      {step === "odometer" && (
        <>
          <p className="text-(length:--t-body) text-ink-2">
            {booking.lastOdometer != null ? t("odometer.help", { km: booking.lastOdometer.toLocaleString("en-MY") }) : t("odometer.helpFirst")}
          </p>
          <NumberField
            label={t("odometer.title")}
            unit="km"
            unitAfter
            decimals={false}
            value={odometer}
            onChange={(v) => {
              setOdometer(v);
              setError(null);
            }}
          />
        </>
      )}

      {step === "fuel" && (
        <Choices
          cols={1}
          options={[...FUEL].reverse()}
          label={(o) => (
            <span className="flex w-full items-center justify-between gap-3">
              <span>{t(`fuel.levels.${o}`)}</span>
              <Gauge level={o as Fuel} />
            </span>
          )}
          selected={fuel}
          onChoose={(o) => {
            setFuel(o as Fuel);
            go(i + 1);
          }}
        />
      )}

      {step === "notes" && (
        <>
          <p className="text-(length:--t-body) text-ink-2">{t("notes.help")}</p>
          <TextField label={t("notes.label")} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
        </>
      )}

      {step === "deposit" && (
        <>
          <p className="ui-num text-(length:--t-large-title) font-bold">
            <span dir="ltr">{formatRM(booking.depositSen)}</span>
          </p>
          {booking.depositSen > 0 ? (
            <>
              <p className="text-(length:--t-body) text-ink-2">{t("deposit.help")}</p>
              <Choices
                cols={1}
                options={["cash", "transfer"]}
                label={(o) => t(`deposit.${o}`)}
                selected={method}
                onChoose={(o) => {
                  // A different method changes what is collected, so the money is confirmed again.
                  if (o !== method) {
                    setCashOk(false);
                    setTransferOk(false);
                  }
                  setMethod(o as "cash" | "transfer");
                  go(i + 1);
                }}
              />
            </>
          ) : (
            <p className="text-(length:--t-body) text-ink-2">{t("deposit.none")}</p>
          )}
        </>
      )}

      {step === "cash" && (
        <>
          <p className="ui-num text-(length:--t-large-title) font-bold">
            <span dir="ltr">{formatRM(cashNow)}</span>
          </p>
          <ListGroup>
            <ListRow title={t("cash.rental")} value={<span dir="ltr" className="ui-num">{formatRM(booking.dueSen)}</span>} />
            {booking.depositSen > 0 && (
              <ListRow
                title={t("cash.deposit", { method: method ? t(`deposit.${method}`) : "" })}
                value={<span dir="ltr" className="ui-num">{formatRM(booking.depositSen)}</span>}
              />
            )}
          </ListGroup>
          {cashNow > 0 ? (
            <>
              <p className="text-(length:--t-body) text-ink-2">{t("cash.help")}</p>
              <ConfirmRow
                label={t("cash.received", { amount: formatRM(cashNow) })}
                checked={cashOk}
                onChange={(v) => {
                  setCashOk(v);
                  setError(null);
                }}
              />
            </>
          ) : (
            <p className="text-(length:--t-body) text-ink-2">{t("cash.paid")}</p>
          )}
          {transferSen > 0 && (
            <ConfirmRow
              label={t("cash.transfer", { amount: formatRM(transferSen) })}
              checked={transferOk}
              onChange={(v) => {
                setTransferOk(v);
                setError(null);
              }}
            />
          )}
        </>
      )}

      {step === "review" && (
        <>
          <ListGroup>
            <ListRow title={t("review.booking")} value={<span dir="ltr">{booking.ref}</span>} />
            <ListRow title={t("review.customer")} value={booking.customerName} />
            <ListRow title={t("review.car")} value={<span dir="ltr">{booking.car}</span>} />
          </ListGroup>
          <ListGroup>
            <ListRow title={t("review.photos")} value={<span className="ui-num">{Object.keys(sides).length + extras.length}</span>} onClick={() => go(1)} />
            <ListRow title={t("odometer.title")} value={<span dir="ltr" className="ui-num">{km?.toLocaleString("en-MY")} km</span>} onClick={() => go(2)} />
            <ListRow title={t("fuel.title")} value={fuel ? t(`fuel.levels.${fuel}`) : ""} onClick={() => go(3)} />
            {notes.trim() && <ListRow title={t("review.notes")} subtitle={notes.trim()} onClick={() => go(4)} />}
          </ListGroup>
          <ListGroup>
            <ListRow title={t("review.rental")} value={<span dir="ltr" className="ui-num">{formatRM(booking.dueSen)}</span>} />
            <ListRow
              title={t("review.deposit", { method: method ? t(`deposit.${method}`) : "" })}
              value={<span dir="ltr" className="ui-num">{formatRM(booking.depositSen)}</span>}
              onClick={booking.depositSen > 0 ? () => go(5) : undefined}
            />
            <ListRow title={t("review.cashNow")} value={<span dir="ltr" className="ui-num font-semibold text-ink">{formatRM(cashNow)}</span>} />
          </ListGroup>
          <p className="px-4 text-(length:--t-footnote) text-ink-2">{t("review.help")}</p>
        </>
      )}

      {error && <Notice>{error}</Notice>}
    </WizardFrame>
  );
}
