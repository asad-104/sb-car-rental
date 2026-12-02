"use client";

import { Camera, Plus, X } from "lucide-react";
import { newId } from "@sb/core";
import { shrinkPhoto } from "@sb/ui/shrink-photo";
import { FUEL, SIDES, type Fuel, type Side } from "@/lib/inspection";
import type { createClient } from "@/lib/supabase/client";

export { FUEL, REQUIRED_SIDES, SIDES, sideOf, type Fuel, type Side } from "@/lib/inspection";

export type Photo = { id: string; blob: Blob; url: string };

export async function toPhoto(file: File): Promise<Photo> {
  const blob = await shrinkPhoto(file);
  return { id: newId(), blob, url: URL.createObjectURL(blob) };
}

/**
 * Upload to the private `inspections` bucket as {bookingId}/{kind}-{side}-{id}.jpg. Photos are evidence: every
 * attempt uses new names, and nothing is overwritten or deleted.
 */
export async function uploadInspectionPhotos(
  supabase: ReturnType<typeof createClient>,
  bookingId: string,
  kind: "handover" | "return",
  sides: Partial<Record<Side, Photo>>,
  extras: Photo[],
): Promise<string[]> {
  const items: [string, Photo][] = [
    ...SIDES.flatMap((s) => (sides[s] ? [[s, sides[s]] as [string, Photo]] : [])),
    ...extras.map((p, n) => [`closeup-${n + 1}`, p] as [string, Photo]),
  ];
  const paths: string[] = [];
  for (const [name, p] of items) {
    const path = `${bookingId}/${kind}-${name}-${p.id.slice(0, 8)}.jpg`;
    const { error } = await supabase.storage
      .from("inspections")
      .upload(path, p.blob, { contentType: "image/jpeg" });
    if (error) throw error;
    paths.push(path);
  }
  return paths;
}

/**
 * One side of the car: tap to take the photo with the rear camera, tap again to retake. On a return, the empty
 * slot shows the same side at pick-up, faded, so it is easy to frame the same shot and spot what changed.
 */
export function PhotoSlot({
  label,
  optional,
  retake,
  photo,
  before,
  onPick,
}: {
  label: string;
  optional?: string;
  retake: string;
  photo?: Photo;
  before?: string | null;
  onPick: (f: FileList | null) => void;
}) {
  return (
    <label className="ui-press ui-focus relative flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-(--r-cell) bg-surface-1 text-(length:--t-footnote) font-medium focus-within:outline-2 focus-within:outline-accent">
      {photo ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- a local preview (blob URL) */}
          <img src={photo.url} alt={label} className="absolute inset-0 size-full object-cover" />
          <span className="ui-material absolute start-1.5 top-1.5 rounded-full px-2 py-0.5 text-(length:--t-caption) font-semibold">
            {label}
          </span>
          <span className="ui-material absolute end-1.5 bottom-1.5 rounded-full px-2 py-0.5 text-(length:--t-caption) font-semibold">
            {retake}
          </span>
        </>
      ) : (
        <>
          {before && (
            // eslint-disable-next-line @next/next/no-img-element -- signed storage URL of the pick-up photo
            <img
              src={before}
              alt=""
              className="absolute inset-0 size-full object-cover opacity-30"
            />
          )}
          <span
            className={`relative flex flex-col items-center gap-1.5 ${before ? "ui-material rounded-(--r-control) px-3 py-2" : ""}`}
          >
            <Camera aria-hidden className="size-6 text-accent-ink" strokeWidth={2} />
            <span>{label}</span>
            {optional && <span className="text-(length:--t-caption) text-ink-3">{optional}</span>}
          </span>
        </>
      )}
      <input
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        aria-label={label}
        onChange={(e) => {
          onPick(e.target.files);
          e.target.value = "";
        }}
      />
    </label>
  );
}

/** "Close-up" tile and the close-ups taken so far, each removable. Renders list items for the photo grid. */
export function CloseUps({
  photos,
  onAdd,
  onRemove,
  addLabel,
  removeLabel,
}: {
  photos: Photo[];
  onAdd: (f: FileList | null) => void;
  onRemove: (id: string) => void;
  addLabel: string;
  removeLabel: string;
}) {
  return (
    <>
      <li>
        <label className="ui-press ui-focus flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-(--r-cell) bg-surface-1 text-(length:--t-footnote) font-medium text-accent-ink focus-within:outline-2 focus-within:outline-accent">
          <Plus aria-hidden className="size-6" strokeWidth={2} />
          {addLabel}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            className="sr-only"
            onChange={(e) => {
              onAdd(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
      </li>
      {photos.length > 0 && (
        <li className="col-span-2">
          <ul className="grid grid-cols-3 gap-2">
            {photos.map((p) => (
              <li key={p.id} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- a local preview (blob URL) */}
                <img
                  src={p.url}
                  alt=""
                  className="aspect-square w-full rounded-(--r-cell) object-cover"
                />
                <button
                  type="button"
                  onClick={() => onRemove(p.id)}
                  aria-label={removeLabel}
                  className="ui-material ui-focus absolute end-0.5 bottom-0.5 grid size-11 place-items-center rounded-full"
                >
                  <X aria-hidden className="size-4" strokeWidth={2.25} />
                </button>
              </li>
            ))}
          </ul>
        </li>
      )}
    </>
  );
}

/** Fuel shown as four bars, like the gauge on the dashboard. */
export function Gauge({ level }: { level: Fuel }) {
  const filled = FUEL.indexOf(level);
  return (
    <span aria-hidden className="flex gap-0.5" dir="ltr">
      {[0, 1, 2, 3].map((n) => (
        <span
          key={n}
          className={`h-3.5 w-2 rounded-[2px] ${n < filled ? "bg-current" : "bg-ink-10"}`}
        />
      ))}
    </span>
  );
}
