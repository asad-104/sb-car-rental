"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { formatRM, ringgitToSen } from "@sb/core";
import { Camera, Check, X } from "lucide-react";
import { Button, ListGroup, ListRow, Notice, TextField } from "@sb/ui";
import { MAKES } from "@/lib/cars";
import { createClient } from "@/lib/supabase/client";
import { shrinkPhoto } from "@sb/ui/shrink-photo";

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
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-5 px-(--margin) pt-[calc(env(safe-area-inset-top)+1rem)]">
      {/* Progress: a bar of segments that fills in reading order (mirrored in Arabic). */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <button type="button" onClick={back} disabled={busy} className="ui-focus -ms-2 min-h-11 rounded-(--r-control) px-2 text-(length:--t-body) text-accent disabled:opacity-40">
            {i === 0 ? t("cancel") : t("back")}
          </button>
          <p className="ui-num text-(length:--t-footnote) text-ink-2">{t("step", { n: i + 1, total: STEPS.length })}</p>
        </div>
        <ol className="flex gap-1" aria-hidden>
          {STEPS.map((s, n) => (
            <li key={s} className={`h-1 flex-1 rounded-full transition-colors duration-(--dur-base) ${n <= i ? "bg-accent" : "bg-ink-10"}`} />
          ))}
        </ol>
        <h1 className="pt-2 text-(length:--t-title1) leading-tight font-bold tracking-(--tracking-title)">{title}</h1>
      </div>

      <div className="flex flex-1 flex-col gap-4">
        {step === "photos" && (
          <>
            <p className="text-(length:--t-body) text-ink-2">{t("photos.help")}</p>
            <label className="ui-press ui-focus flex min-h-[3.25rem] cursor-pointer items-center justify-center gap-2 rounded-(--r-cell) bg-contrast px-6 text-(length:--t-body) font-semibold text-on-contrast focus-within:outline-2 focus-within:outline-accent">
              <Camera aria-hidden className="size-5" strokeWidth={2} />
              {t("photos.take")}
              <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} />
            </label>
            {d.photos.length > 0 && (
              <ul className="grid grid-cols-3 gap-2">
                {d.photos.map((p, n) => (
                  <li key={p.id} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a local preview (blob URL) */}
                    <img src={p.url} alt="" className="aspect-square w-full rounded-(--r-cell) object-cover" />
                    {n === 0 && (
                      <span className="ui-material absolute start-1.5 top-1.5 rounded-full px-2 py-0.5 text-(length:--t-caption) font-semibold">{t("photos.cover")}</span>
                    )}
                    <button
                      type="button"
                      onClick={() => removePhoto(p.id)}
                      aria-label={t("photos.remove")}
                      className="ui-material ui-focus absolute end-0.5 bottom-0.5 grid size-11 place-items-center rounded-full"
                    >
                      <X aria-hidden className="size-4" strokeWidth={2.25} />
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
            {d.otherMake && <TextField label={t("make.other")} value={d.make} autoFocus maxLength={40} onChange={(e) => set({ make: e.target.value })} />}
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
              <TextField label={t("model.typeIt")} value={d.model} autoFocus maxLength={60} onChange={(e) => set({ model: e.target.value })} />
            )}
          </>
        )}

        {step === "year" && (
          <Choices options={YEARS.map(String)} label={(o) => o} selected={d.year ? String(d.year) : null} onChoose={(o) => choose({ year: Number(o) })} cols={3} />
        )}

        {step === "plate" && (
          <>
            <p className="text-(length:--t-body) text-ink-2">{t("plate.help")}</p>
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
              className="ui-focus ui-hairline min-h-20 w-full rounded-(--r-cell) bg-surface-1 px-4 text-center text-(length:--t-large-title) font-bold tracking-widest uppercase"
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
            <p className="text-(length:--t-body) text-ink-2">{t(`${step}.help`)}</p>
            <MoneyField label={title} value={d[step]} onChange={(v) => set({ [step]: v } as Partial<Draft>)} />
            {step === "rate" && hint && <p className="text-(length:--t-footnote) text-ink-2">{t("rate.suggested", { model: d.model })}</p>}
          </>
        )}

        {step === "review" && (
          <>
            {d.photos[0] && (
              // eslint-disable-next-line @next/next/no-img-element -- a local preview (blob URL)
              <img src={d.photos[0].url} alt="" className="aspect-[4/3] w-full rounded-(--r-group) object-cover" />
            )}
            <ListGroup>
              <ListRow title={t("review.car")} value={`${d.make.trim()} ${d.model.trim()}, ${d.year}`} />
              <ListRow title={t("plate.title")} value={<span dir="ltr">{d.plate.trim()}</span>} />
              <ListRow title={tc("detail.gearbox")} value={d.transmission === "auto" ? tc("detail.auto") : tc("detail.manual")} />
              <ListRow title={tc("detail.seats")} value={d.seats} />
            </ListGroup>
            <ListGroup>
              <ListRow title={tc("detail.dailyRate")} value={<span dir="ltr">{formatRM(toSen(d.rate) ?? 0)}</span>} />
              <ListRow title={tc("detail.deposit")} value={<span dir="ltr">{formatRM(toSen(d.deposit) ?? 0)}</span>} />
              <ListRow title={tc("detail.lateFee")} value={<span dir="ltr">{formatRM(toSen(d.lateFee) ?? 0)}</span>} />
            </ListGroup>
          </>
        )}

        {error && <Notice>{error}</Notice>}
      </div>

      {/* The one main action, pinned above the tab bar within thumb reach. */}
      <div className="sticky bottom-[calc(3.25rem+env(safe-area-inset-bottom)+0.75rem)] bg-bg pt-2 pb-1">
        {step === "review" ? (
          <Button size="lg" onClick={save} loading={busy}>
            {busy ? t("review.adding") : t("review.add")}
          </Button>
        ) : (
          <Button size="lg" onClick={next}>
            {t("next")}
          </Button>
        )}
      </div>
    </main>
  );
}

/** Big single-choice buttons: one tap answers the question and moves on; the chosen one carries a tick. */
function Choices({ options, label, selected, onChoose, cols = 2 }: {
  options: string[]; label: (o: string) => string; selected: string | null; onChoose: (o: string) => void; cols?: 1 | 2 | 3;
}) {
  const grid = cols === 1 ? "grid-cols-1" : cols === 3 ? "grid-cols-3" : "grid-cols-2";
  return (
    <div className={`grid gap-2 ${grid}`} role="radiogroup">
      {options.map((o) => {
        const on = o === selected;
        return (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChoose(o)}
            className={`ui-press ui-focus relative flex min-h-14 items-center justify-center gap-2 rounded-(--r-cell) px-3 text-(length:--t-body) font-semibold ${
              on ? "bg-accent-soft text-accent-ink shadow-[inset_0_0_0_2px_var(--c-accent)]" : "bg-surface-1 text-ink"
            }`}
          >
            {on && <Check aria-hidden className="size-4" strokeWidth={2.5} />}
            {label(o)}
          </button>
        );
      })}
    </div>
  );
}

function MoneyField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label dir="ltr" className="ui-hairline flex items-center gap-3 rounded-(--r-cell) bg-surface-1 px-4 focus-within:shadow-[inset_0_0_0_2px_var(--c-accent)]">
      <span className="text-(length:--t-title2) font-semibold text-ink-3">RM</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ""))}
        inputMode="decimal"
        autoFocus
        aria-label={label}
        className="ui-num min-h-20 w-full bg-transparent text-(length:--t-large-title) font-bold outline-none"
      />
    </label>
  );
}
