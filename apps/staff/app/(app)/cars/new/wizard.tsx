/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { formatRM, ringgitToSen } from "@sb/core";
import { BigButton } from "@sb/ui";
import { MAKES } from "@/lib/cars";
import { createClient } from "@/lib/supabase/client";
import { shrinkPhoto } from "./shrink-photo";

export type PriceHint = { rate: number; deposit: number; lateFee: number };

type Photo = { id: string; blob: Blob; url: string };
type Draft = {
  photos: Photo[];
  make: string;
  otherMake: boolean;
  model: string;
  otherModel: boolean;
  year: number | null;
  plate: string;
  transmission: "auto" | "manual" | null;
  seats: number | null;
  rate: string;
  deposit: string;
  lateFee: string;
};

const STEPS = ["photos", "make", "model", "year", "plate", "gearbox", "seats", "rate", "deposit", "lateFee", "review"] as const;
type Step = (typeof STEPS)[number];

const PLATE = /^[A-Z0-9 ]{2,12}$/;
const tidyPlate = (v: string) => v.toUpperCase().replace(/[^A-Z0-9 ]/g, "").replace(/\s+/g, " ").trimStart();
const thisYear = new Date().getFullYear();
const YEARS = Array.from({ length: 15 }, (_, i) => thisYear + 1 - i);

function toSen(v: string): number | null {
  const n = Number(v.replace(/,/g, "").trim());
  if (!v.trim() || !Number.isFinite(n) || n < 0 || n > 100000) return null;
  return ringgitToSen(n);
}
const ringgit = (sen: number) => (sen / 100).toFixed(sen % 100 ? 2 : 0);

/**
 * Add car: one question per screen, taps over typing, prices on the number pad.
 * On "Add car" it uploads the photos to car-photos/{carId}/, then inserts the car and its photo rows.
 * RLS allows staff to insert cars and photos; prices can be changed later only by an admin with MFA.
 */
export function AddCarWizard({ hints }: { hints: Record<string, PriceHint> }) {
  const t = useTranslations("cars.wizard");
  const tc = useTranslations("cars");
  const router = useRouter();
  const [i, setI] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [d, setD] = useState<Draft>({
    photos: [], make: "", otherMake: false, model: "", otherModel: false, year: null, plate: "",
    transmission: null, seats: null, rate: "", deposit: "", lateFee: "",
  });
  const step: Step = STEPS[i];
  const set = (patch: Partial<Draft>) => setD((prev) => ({ ...prev, ...patch }));

  // Free the photo previews when leaving the page.
  const photosRef = useRef<Photo[]>([]);
  useEffect(() => {
    photosRef.current = d.photos;
  }, [d.photos]);
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const hint = hints[`${d.make} ${d.model}`.toLowerCase()];

  const valid: Record<Step, boolean> = {
    photos: d.photos.length > 0,
    make: d.make.trim().length > 0,
    model: d.model.trim().length > 0,
    year: d.year != null,
    plate: PLATE.test(d.plate.trim()),
    gearbox: d.transmission != null,
    seats: d.seats != null,
    rate: (toSen(d.rate) ?? 0) > 0,
    deposit: toSen(d.deposit) != null,
    lateFee: toSen(d.lateFee) != null,
    review: true,
  };

  function next() {
    setError(null);
    if (!valid[step]) {
      setError(
        step === "photos" ? t("photos.need")
        : step === "plate" ? t("plate.invalid")
        : step === "rate" || step === "deposit" || step === "lateFee" ? t("money.invalid")
        : null,
      );
      return;
    }
    // Prefill the prices from the same model already in the fleet, once.
    if (step === "seats" && hint && !d.rate && !d.deposit && !d.lateFee) {
      set({ rate: ringgit(hint.rate), deposit: ringgit(hint.deposit), lateFee: ringgit(hint.lateFee) });
    }
    setI((n) => Math.min(n + 1, STEPS.length - 1));
  }
  function back() {
    setError(null);
    if (i === 0) router.push("/cars");
    else setI((n) => n - 1);
  }
  // Single-choice screens move on as soon as a choice is tapped.
  function choose(patch: Partial<Draft>) {
    set(patch);
    setError(null);
    setI((n) => Math.min(n + 1, STEPS.length - 1));
  }

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const added: Photo[] = [];
    for (const file of Array.from(files)) {
      const blob = await shrinkPhoto(file);
      added.push({ id: crypto.randomUUID(), blob, url: URL.createObjectURL(blob) });
    }
    set({ photos: [...d.photos, ...added] });
  }
  function removePhoto(id: string) {
    const p = d.photos.find((x) => x.id === id);
    if (p) URL.revokeObjectURL(p.url);
    set({ photos: d.photos.filter((x) => x.id !== id) });
  }

  async function save() {
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const carId = crypto.randomUUID();
    try {
      const paths: string[] = [];
      for (const [n, p] of d.photos.entries()) {
        const path = `${carId}/${n + 1}-${p.id.slice(0, 8)}.jpg`;
        const { error: upErr } = await supabase.storage.from("car-photos").upload(path, p.blob, { contentType: "image/jpeg" });
        if (upErr) throw upErr;
        paths.push(path);
      }
      const { error: carErr } = await supabase.from("cars").insert({
        id: carId,
        plate: d.plate.trim(),
        make: d.make.trim(),
        model: d.model.trim(),
        year: d.year!,
        transmission: d.transmission!,
        seats: d.seats!,
        daily_rate_sen: toSen(d.rate)!,
        security_deposit_sen: toSen(d.deposit)!,
        late_fee_per_hour_sen: toSen(d.lateFee)!,
        cover_photo_path: paths[0],
      });
      if (carErr) {
        // Photos already uploaded for a car that was not saved: remove them again.
        await supabase.storage.from("car-photos").remove(paths);
        throw carErr;
      }
      const { error: photoErr } = await supabase.from("car_photos").insert(paths.map((path, sort) => ({ car_id: carId, path, sort })));
      if (photoErr) throw photoErr;
      router.push(`/cars/${carId}`);
      router.refresh();
    } catch (e) {
      const code = (e as { code?: string }).code;
      setError(code === "23505" ? t("review.plateTaken") : t("review.failed"));
      setBusy(false);
    }
  }

  const title = t(`${step}.title` as `${Step}.title`);
  const models = useMemo(() => MAKES[d.make] ?? [], [d.make]);

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-5 px-4 py-6">
      {/* Progress: dots, mirrored in Arabic by the logical flow. */}
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium text-muted">{t("step", { n: i + 1, total: STEPS.length })}</p>
        <ol className="flex gap-1.5" aria-hidden>
          {STEPS.map((s, n) => (
            <li key={s} className={`h-1.5 flex-1 rounded-full ${n <= i ? "bg-ink" : "bg-line"}`} />
          ))}
        </ol>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      </div>

      <div className="flex flex-1 flex-col gap-4">
        {step === "photos" && (
          <>
            <p className="text-muted">{t("photos.help")}</p>
            <label className="flex min-h-16 cursor-pointer items-center justify-center gap-3 rounded-xl bg-ink px-6 text-lg font-semibold text-bg active:opacity-90">
              <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
                <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                <circle cx="12" cy="13" r="3.5" />
              </svg>
              {t("photos.take")}
              <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} />
            </label>
            {d.photos.length > 0 && (
              <ul className="grid grid-cols-3 gap-2">
                {d.photos.map((p, n) => (
                  <li key={p.id} className="relative">
                    <img src={p.url} alt="" className="aspect-square w-full rounded-lg object-cover" />
                    {n === 0 && (
                      <span className="absolute start-1.5 top-1.5 rounded-full bg-ink px-2 py-0.5 text-xs font-medium text-bg">{t("photos.cover")}</span>
                    )}
                    <button
                      type="button"
                      onClick={() => removePhoto(p.id)}
                      aria-label={t("photos.remove")}
                      className="absolute end-1 bottom-1 grid size-11 place-items-center rounded-full bg-card/90 ring-1 ring-line"
                    >
                      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                        <path d="M6 6l12 12M18 6 6 18" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {step === "make" && (
          <>
            <Choices
              options={[...Object.keys(MAKES), "__other"]}
              label={(o) => (o === "__other" ? t("make.other") : o)}
              selected={d.otherMake ? "__other" : d.make || null}
              onChoose={(o) =>
                o === "__other"
                  ? set({ otherMake: true, make: "", model: "", otherModel: true })
                  : choose({ make: o, otherMake: false, model: "", otherModel: false })
              }
            />
            {d.otherMake && <TextField label={t("make.other")} value={d.make} autoFocus onChange={(v) => set({ make: v })} />}
          </>
        )}

        {step === "model" && (
          <>
            {models.length > 0 && (
              <Choices
                options={[...models, "__other"]}
                label={(o) => (o === "__other" ? t("model.other") : o)}
                selected={d.otherModel ? "__other" : d.model || null}
                onChoose={(o) => (o === "__other" ? set({ otherModel: true, model: "" }) : choose({ model: o, otherModel: false }))}
              />
            )}
            {(d.otherModel || models.length === 0) && (
              <TextField label={t("model.typeIt")} value={d.model} autoFocus onChange={(v) => set({ model: v })} />
            )}
          </>
        )}

        {step === "year" && (
          <Choices options={YEARS.map(String)} label={(o) => o} selected={d.year ? String(d.year) : null} onChoose={(o) => choose({ year: Number(o) })} cols={3} />
        )}

        {step === "plate" && (
          <>
            <p className="text-muted">{t("plate.help")}</p>
            <input
              value={d.plate}
              onChange={(e) => set({ plate: tidyPlate(e.target.value) })}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
              maxLength={12}
              dir="ltr"
              aria-label={t("plate.title")}
              className="min-h-20 w-full rounded-xl border-2 border-line bg-card px-4 text-center text-4xl font-semibold tracking-widest uppercase focus:border-action focus:outline-none"
            />
          </>
        )}

        {step === "gearbox" && (
          <Choices
            options={["auto", "manual"]}
            label={(o) => (o === "auto" ? tc("detail.auto") : tc("detail.manual"))}
            selected={d.transmission}
            onChoose={(o) => choose({ transmission: o as "auto" | "manual" })}
            cols={1}
          />
        )}

        {step === "seats" && (
          <Choices options={["4", "5", "7", "8"]} label={(o) => o} selected={d.seats ? String(d.seats) : null} onChoose={(o) => choose({ seats: Number(o) })} />
        )}

        {(step === "rate" || step === "deposit" || step === "lateFee") && (
          <>
            <p className="text-muted">{t(`${step}.help`)}</p>
            <MoneyField
              label={title}
              value={d[step]}
              onChange={(v) => set({ [step]: v } as Partial<Draft>)}
            />
            {step === "rate" && hint && <p className="text-sm text-muted">{t("rate.suggested", { model: d.model })}</p>}
          </>
        )}

        {step === "review" && (
          <dl className="divide-y divide-line rounded-xl bg-card ring-1 ring-line">
            {d.photos[0] && <img src={d.photos[0].url} alt="" className="aspect-[4/3] w-full rounded-t-xl object-cover" />}
            {([
              [t("review.car"), `${d.make.trim()} ${d.model.trim()}, ${d.year}`],
              [t("plate.title"), d.plate.trim()],
              [tc("detail.gearbox"), d.transmission === "auto" ? tc("detail.auto") : tc("detail.manual")],
              [tc("detail.seats"), String(d.seats)],
              [tc("detail.dailyRate"), formatRM(toSen(d.rate) ?? 0)],
              [tc("detail.deposit"), formatRM(toSen(d.deposit) ?? 0)],
              [tc("detail.lateFee"), formatRM(toSen(d.lateFee) ?? 0)],
            ] as [string, string][]).map(([k, v], n) => (
              <div key={k + n} className="flex min-h-12 items-center justify-between gap-4 px-4 py-2">
                <dt className="text-muted">{k}</dt>
                <dd className="text-end font-medium" dir="ltr">{v}</dd>
              </div>
            ))}
          </dl>
        )}

        {error && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-900 ring-1 ring-red-200">
            {error}
          </p>
        )}
      </div>

      {/* Back and the one main action, always at the same place above the tab bar. */}
      <div className="sticky bottom-24 grid grid-cols-[auto_1fr] gap-3 bg-bg pt-2">
        <button type="button" onClick={back} disabled={busy} className="min-h-16 rounded-xl bg-card px-5 text-lg font-semibold ring-2 ring-line active:bg-surface">
          {i === 0 ? t("cancel") : t("back")}
        </button>
        {step === "review" ? (
          <BigButton variant="primary" onClick={save} disabled={busy}>
            {busy ? t("review.adding") : t("review.add")}
          </BigButton>
        ) : (
          <BigButton variant="primary" onClick={next}>
            {t("next")}
          </BigButton>
        )}
      </div>
    </main>
  );
}

function Choices({ options, label, selected, onChoose, cols = 2 }: {
  options: string[]; label: (o: string) => string; selected: string | null; onChoose: (o: string) => void; cols?: 1 | 2 | 3;
}) {
  const grid = cols === 1 ? "grid-cols-1" : cols === 3 ? "grid-cols-3" : "grid-cols-2";
  return (
    <div className={`grid gap-3 ${grid}`} role="radiogroup">
      {options.map((o) => {
        const on = o === selected;
        return (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChoose(o)}
            className={`min-h-16 rounded-xl px-3 text-lg font-semibold ring-2 ${on ? "bg-ink text-bg ring-ink" : "bg-card ring-line active:bg-surface"}`}
          >
            {label(o)}
          </button>
        );
      })}
    </div>
  );
}

function TextField({ label, value, onChange, autoFocus }: { label: string; value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="font-medium">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoFocus={autoFocus}
        maxLength={60}
        className="min-h-14 w-full rounded-xl border-2 border-line bg-card px-4 text-lg focus:border-action focus:outline-none"
      />
    </label>
  );
}

function MoneyField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center gap-3 rounded-xl border-2 border-line bg-card px-4 focus-within:border-action" dir="ltr">
      <span className="text-2xl font-semibold text-muted">RM</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ""))}
        inputMode="decimal"
        autoFocus
        aria-label={label}
        className="min-h-20 w-full bg-transparent text-4xl font-semibold focus:outline-none"
      />
    </label>
  );
}
