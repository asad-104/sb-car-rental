"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { formatRM, ringgitToSen } from "@sb/core";
import { Button, ListGroup, ListRow, Notice, TextField, Toggle, useToast } from "@sb/ui";
import { CloseUps, FUEL, Gauge, PhotoSlot, REQUIRED_SIDES, SIDES, toPhoto, uploadInspectionPhotos, type Fuel, type Photo, type Side } from "@/components/inspection";
import { Choices, ConfirmRow, NumberField, WizardFrame } from "@/components/wizard";
import { createClient } from "@/lib/supabase/client";

export type ReturnBooking = {
  id: string;
  ref: string;
  customerName: string;
  car: string;
  returnedAt: string;
  lateMinutes: number;
  lateFeeSen: number;
  depositSen: number;
  depositMethod: "cash" | "transfer";
  handoverOdometer: number | null;
  handoverFuel: Fuel | null;
  before: Partial<Record<Side, string>>;
  canWaive: boolean;
};

const STEPS = ["photos", "odometer", "fuel", "damage", "money", "review"] as const;
type Step = (typeof STEPS)[number];

const GRACE_MIN = 60;

function toSen(v: string): number | null {
  const n = Number(v.replace(/,/g, "").trim());
  if (!v.trim() || !Number.isFinite(n) || n < 0 || n > 100000) return null;
  return ringgitToSen(n);
}

/**
 * Take a car back, one thing per screen: photos from every side (the pick-up photo shows faded in each slot),
 * odometer, fuel, any new damage and what it costs, then the money: the late fee and damage come out of the
 * deposit first, the rest goes back, and any shortfall is paid in cash. The database's `mark_returned` checks the
 * same sums and saves everything in one transaction.
 */
export function ReturnWizard({ booking }: { booking: ReturnBooking }) {
  const t = useTranslations("return");
  const th = useTranslations("handover");
  const router = useRouter();
  const toast = useToast();
  const [i, setI] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [sides, setSides] = useState<Partial<Record<Side, Photo>>>({});
  const [extras, setExtras] = useState<Photo[]>([]);
  const [odometer, setOdometer] = useState("");
  const [fuel, setFuel] = useState<Fuel | null>(null);
  const [damage, setDamage] = useState<"none" | "damage" | null>(null);
  const [charge, setCharge] = useState("");
  const [notes, setNotes] = useState("");
  const [waive, setWaive] = useState(false);
  // Each tick remembers the amounts it confirmed; if they change (waiver, damage), it has to be ticked again.
  const [backOk, setBackOk] = useState<string | null>(null);
  const [cashOk, setCashOk] = useState<string | null>(null);

  const step: Step = STEPS[i];

  const all = useRef<Photo[]>([]);
  useEffect(() => {
    all.current = [...Object.values(sides), ...extras].filter(Boolean) as Photo[];
  }, [sides, extras]);
  useEffect(() => () => all.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const km = /^\d{1,7}$/.test(odometer) ? Number(odometer) : null;
  const minKm = booking.handoverOdometer ?? 0;
  const kmOk = km != null && km <= 2_000_000 && km >= minKm;

  const damaged = damage === "damage";
  const chargeSen = damaged ? toSen(charge || "0") : 0;
  const late = waive ? 0 : booking.lateFeeSen;
  const owed = late + (chargeSen ?? 0);
  const fromDeposit = Math.min(owed, booking.depositSen);
  const giveBack = booking.depositSen - fromDeposit;
  const collect = owed - fromDeposit;
  const sums = `${giveBack}/${collect}`;

  const valid: Record<Step, boolean> = {
    photos: REQUIRED_SIDES.every((s) => sides[s]),
    odometer: kmOk,
    fuel: fuel != null,
    damage: damage != null && (!damaged || (chargeSen != null && notes.trim().length >= 3)),
    money: (giveBack === 0 || backOk === sums) && (collect === 0 || cashOk === sums),
    review: true,
  };
  const needs: Partial<Record<Step, string>> = {
    photos: th("photos.need"),
    odometer: km != null && km < minKm ? t("odometer.lower", { km: minKm.toLocaleString("en-MY") }) : th("odometer.invalid"),
    fuel: th("fuel.need"),
    damage: damage == null ? t("damage.need") : chargeSen == null ? t("damage.chargeInvalid") : t("damage.describe"),
    money: t("money.need"),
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
      return setError(th("photos.unreadable"));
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
    if (added.length < results.length) setError(th("photos.unreadable"));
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
      const paths = await uploadInspectionPhotos(supabase, booking.id, "return", sides, extras);
      const { error: rpcErr } = await supabase.rpc("mark_returned", {
        p_booking_id: booking.id,
        p_returned_at: booking.returnedAt,
        p_odometer_km: km!,
        p_fuel: fuel!,
        p_photo_paths: paths,
        p_has_damage: damaged,
        p_damage_fee_sen: chargeSen ?? 0,
        p_waive_late_fee: waive,
        p_deposit_returned_sen: giveBack,
        p_cash_collected_sen: collect,
        p_notes: notes.trim() || undefined,
      });
      if (rpcErr) throw rpcErr;
      toast("success", t("done", { ref: booking.ref }));
      router.push(`/bookings/${booking.id}`);
      router.refresh();
    } catch (e) {
      const { code, message } = e as { code?: string; message?: string };
      setError((code === "22023" || code === "42501") && message ? message : th("failed"));
      setBusy(false);
    }
  }

  const h = Math.floor(booking.lateMinutes / 60);
  const m = booking.lateMinutes % 60;
  const lateText =
    booking.lateMinutes === 0 ? t("money.onTime")
    : booking.lateMinutes <= GRACE_MIN ? t("money.inGrace", { h, m })
    : t("money.late", { h, m });
  const rm = (sen: number) => <span dir="ltr" className="ui-num">{formatRM(sen)}</span>;
  const driven = km != null && booking.handoverOdometer != null ? km - booking.handoverOdometer : null;

  return (
    <WizardFrame
      backLabel={i === 0 ? th("cancel") : th("back")}
      onBack={back}
      busy={busy}
      stepLabel={th("step", { n: i + 1, total: STEPS.length })}
      index={i}
      total={STEPS.length}
      title={t(`${step}.title`)}
      action={
        step === "review" ? (
          <Button size="lg" onClick={save} loading={busy}>
            {busy ? th("review.saving") : t("review.confirm")}
          </Button>
        ) : (
          <Button size="lg" onClick={next}>
            {th("next")}
          </Button>
        )
      }
    >
      {step === "photos" && (
        <>
          <p className="text-(length:--t-body) text-ink-2">{t("photos.help")}</p>
          <ul className="grid grid-cols-2 gap-2">
            {SIDES.map((s) => (
              <li key={s}>
                <PhotoSlot
                  label={th(`photos.sides.${s}`)}
                  optional={!REQUIRED_SIDES.includes(s) ? th("photos.optional") : undefined}
                  retake={th("photos.retake")}
                  photo={sides[s]}
                  before={booking.before[s]}
                  onPick={(f) => takeSide(s, f)}
                />
              </li>
            ))}
            <CloseUps photos={extras} onAdd={addExtras} onRemove={removeExtra} addLabel={th("photos.closeup")} removeLabel={th("photos.remove")} />
          </ul>
        </>
      )}

      {step === "odometer" && (
        <>
          <p className="text-(length:--t-body) text-ink-2">
            {booking.handoverOdometer != null ? t("odometer.help", { km: booking.handoverOdometer.toLocaleString("en-MY") }) : th("odometer.helpFirst")}
          </p>
          <NumberField
            label={th("odometer.title")}
            unit="km"
            unitAfter
            decimals={false}
            value={odometer}
            onChange={(v) => {
              setOdometer(v);
              setError(null);
            }}
          />
          {driven != null && driven >= 0 && <p className="ui-num text-(length:--t-footnote) text-ink-2">{t("odometer.driven", { km: driven.toLocaleString("en-MY") })}</p>}
        </>
      )}

      {step === "fuel" && (
        <>
          {booking.handoverFuel && <p className="text-(length:--t-body) text-ink-2">{t("fuel.help", { level: th(`fuel.levels.${booking.handoverFuel}`) })}</p>}
          <Choices
            cols={1}
            options={[...FUEL].reverse()}
            label={(o) => (
              <span className="flex w-full items-center justify-between gap-3">
                <span>{th(`fuel.levels.${o}`)}</span>
                <Gauge level={o as Fuel} />
              </span>
            )}
            selected={fuel}
            onChoose={(o) => {
              setFuel(o as Fuel);
              go(i + 1);
            }}
          />
        </>
      )}

      {step === "damage" && (
        <>
          <Choices
            cols={1}
            options={["none", "damage"]}
            label={(o) => t(`damage.${o}`)}
            selected={damage}
            onChoose={(o) => {
              setDamage(o as "none" | "damage");
              setError(null);
            }}
          />
          {damaged && (
            <>
              <p className="text-(length:--t-body) text-ink-2">{t("damage.chargeHelp")}</p>
              <NumberField label={t("damage.charge")} unit="RM" value={charge} onChange={setCharge} />
            </>
          )}
          {damage != null && (
            <TextField
              label={damaged ? t("damage.what") : th("notes.label")}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                setError(null);
              }}
              maxLength={1000}
            />
          )}
        </>
      )}

      {step === "money" && (
        <>
          <div className="flex flex-col gap-1">
            <p className="text-(length:--t-subhead) text-ink-2">{collect > 0 ? t("money.collect") : t("money.giveBack")}</p>
            <p className="text-(length:--t-large-title) font-bold">{rm(collect > 0 ? collect : giveBack)}</p>
          </div>
          <ListGroup>
            <ListRow title={t("money.lateFee")} subtitle={lateText} value={rm(late)} />
            {damaged && <ListRow title={t("money.damage")} value={rm(chargeSen ?? 0)} />}
            <ListRow title={t("money.depositHeld", { method: th(`deposit.${booking.depositMethod}`) })} value={rm(booking.depositSen)} />
            {fromDeposit > 0 && <ListRow title={t("money.fromDeposit")} value={rm(fromDeposit)} />}
          </ListGroup>
          {booking.canWaive && booking.lateFeeSen > 0 && (
            <ListGroup footer={t("money.waiveHelp")}>
              <ListRow title={t("money.waive")} value={<Toggle checked={waive} onChange={setWaive} label={t("money.waive")} />} />
            </ListGroup>
          )}
          {giveBack > 0 && (
            <ConfirmRow
              label={t(booking.depositMethod === "transfer" ? "money.sentBack" : "money.gaveBack", { amount: formatRM(giveBack) })}
              checked={backOk === sums}
              onChange={(v) => {
                setBackOk(v ? sums : null);
                setError(null);
              }}
            />
          )}
          {collect > 0 && (
            <ConfirmRow
              label={t("money.received", { amount: formatRM(collect) })}
              checked={cashOk === sums}
              onChange={(v) => {
                setCashOk(v ? sums : null);
                setError(null);
              }}
            />
          )}
        </>
      )}

      {step === "review" && (
        <>
          <ListGroup>
            <ListRow title={th("review.booking")} value={<span dir="ltr">{booking.ref}</span>} />
            <ListRow title={th("review.customer")} value={booking.customerName} />
            <ListRow title={th("review.car")} value={<span dir="ltr">{booking.car}</span>} />
          </ListGroup>
          <ListGroup>
            <ListRow title={th("review.photos")} value={<span className="ui-num">{Object.keys(sides).length + extras.length}</span>} onClick={() => go(0)} />
            <ListRow title={th("odometer.title")} value={<span dir="ltr" className="ui-num">{km?.toLocaleString("en-MY")} km</span>} onClick={() => go(1)} />
            <ListRow title={th("fuel.title")} value={fuel ? th(`fuel.levels.${fuel}`) : ""} onClick={() => go(2)} />
            <ListRow title={t("money.damage")} value={damaged ? t("damage.damage") : t("damage.none")} subtitle={notes.trim() || undefined} onClick={() => go(3)} />
          </ListGroup>
          <ListGroup>
            <ListRow title={t("money.lateFee")} subtitle={waive ? t("money.waived") : lateText} value={rm(late)} />
            {damaged && <ListRow title={t("money.damage")} value={rm(chargeSen ?? 0)} />}
            {giveBack > 0 && <ListRow title={t("money.backTo", { method: th(`deposit.${booking.depositMethod}`) })} value={rm(giveBack)} />}
            {collect > 0 && <ListRow title={t("money.collected")} value={<span className="font-semibold text-ink">{rm(collect)}</span>} />}
          </ListGroup>
          <p className="px-4 text-(length:--t-footnote) text-ink-2">{damaged ? t("review.helpDamaged") : t("review.help")}</p>
        </>
      )}

      {error && <Notice>{error}</Notice>}
    </WizardFrame>
  );
}
