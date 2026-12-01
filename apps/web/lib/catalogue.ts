import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@sb/db";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./supabase/env";
import { standInFor, type Photo } from "./stand-ins";

export type CatalogueCar = Database["public"]["Views"]["car_catalogue"]["Row"];
export type AvailableCar = Database["public"]["Functions"]["search_available_cars"]["Returns"][number];

// Public data only (the catalogue view and the search RPC), so no user session is needed.
function publicClient() {
  return createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function carPhotoUrl(path: string): string {
  return `${SUPABASE_URL}/storage/v1/object/public/car-photos/${path}`;
}

/** The car's own cover photo, else a stand-in of the same model, else null. */
export function photoFor(car: { make: string | null; model: string | null; cover_photo_path: string | null }): Photo | null {
  if (car.cover_photo_path) {
    const src = carPhotoUrl(car.cover_photo_path);
    return { src, srcSet: undefined, width: 1280, height: 853, alt: `${car.make} ${car.model}`, source: "client" };
  }
  return standInFor(car.make, car.model);
}

/** One row per model: the cheapest daily rate and deposit, seats and gearbox. */
export type ModelRow = {
  key: string;
  name: string;
  seats: number;
  transmission: "auto" | "manual";
  dailyRateSen: number;
  depositSen: number;
  photo: Photo;
};

export async function getFleetModels(limit = 6): Promise<ModelRow[]> {
  const { data, error } = await publicClient()
    .from("car_catalogue")
    .select("make, model, seats, transmission, daily_rate_sen, security_deposit_sen, cover_photo_path")
    .order("daily_rate_sen", { ascending: true });
  if (error) throw error;

  const byModel = new Map<string, ModelRow>();
  for (const car of data ?? []) {
    if (!car.make || !car.model || car.daily_rate_sen == null) continue;
    const key = `${car.make} ${car.model}`.toLowerCase();
    if (byModel.has(key)) continue; // already have the cheapest of this model
    const photo = photoFor(car);
    if (!photo) continue; // a model with no photo of any kind is searchable but not shown here
    byModel.set(key, {
      key: key.replace(/[^a-z0-9]+/g, "-"),
      name: `${car.make} ${car.model}`,
      seats: car.seats ?? 5,
      transmission: car.transmission ?? "auto",
      dailyRateSen: car.daily_rate_sen,
      depositSen: car.security_deposit_sen ?? 0,
      photo,
    });
  }
  return [...byModel.values()].slice(0, limit);
}

export async function searchAvailableCars(pickupIso: string, returnIso: string) {
  return publicClient().rpc("search_available_cars", { p_pickup: pickupIso, p_return: returnIso });
}

export async function getCatalogueCar(id: string) {
  return publicClient().from("car_catalogue").select("*").eq("id", id).maybeSingle();
}
