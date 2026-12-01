// Stand-in photographs (Wikimedia Commons, credited in the footer) until SB Car Rental's own photos exist.
// Each one shows the same model as the car it stands in for. Replace by uploading the car's own photos
// in the staff app: a car with a cover photo never uses these.

export type Photo = {
  src: string;
  srcSet?: string;
  width: number;
  height: number;
  alt: string;
  source: "client" | "stand-in";
};

const IMG = "/assets/img";

function standIn(id: string, sizes: number[], width: number, height: number, alt: string): Photo {
  const largest = sizes[sizes.length - 1];
  const file = (w: number) => (w === largest && largest > 960 ? `${IMG}/photo-${id}.jpg` : `${IMG}/photo-${id}-${w}.jpg`);
  return {
    src: file(largest),
    srcSet: sizes.map((w) => `${file(w)} ${w}w`).join(", "),
    width,
    height,
    alt,
    source: "stand-in",
  };
}

const BY_MODEL: Record<string, Photo> = {
  "perodua myvi": standIn("f187793451", [500, 960], 960, 565, "A silver Perodua Myvi parked by a white wall"),
  "perodua axia": standIn("f36455199", [500, 960], 960, 536, "A yellow Perodua Axia parked in front of trees"),
  "proton saga": standIn("f142811126", [500, 960], 960, 722, "A white Proton Saga parked under trees"),
  "proton x50": standIn("f162803769", [500, 960, 1280], 1280, 696, "A white Proton X50 parked on a street"),
  "honda city": standIn("f34328429", [500, 960], 960, 542, "A grey Honda City sedan seen from behind"),
  "perodua alza": standIn("f30215617", [500, 960, 1280], 1280, 731, "A white Perodua Alza parked by a kerb"),
  "toyota veloz": standIn("f126956731", [500, 960, 1280], 1280, 859, "A red Toyota Veloz parked on a street"),
};

export function standInFor(make: string | null, model: string | null): Photo | null {
  if (!make || !model) return null;
  return BY_MODEL[`${make} ${model}`.toLowerCase()] ?? null;
}

// Page photographs (not of a specific car).
export const PAGE_PHOTOS = {
  hero: standIn("f146121649", [500, 960, 1280, 1920], 1920, 1444, "An open expressway under a wide blue sky"),
  stepBook: standIn("f136287159", [500, 960], 960, 539, "Cars parked at a roadside stop under a blue sky"),
  stepPickup: standIn("f50841318", [500, 960, 1280], 1280, 719, "A hill road under tall white clouds"),
  stepReturn: standIn("f174518073", [500, 960, 1280], 1280, 719, "A red sedan seen from behind on a city road"),
  passport: standIn("f10580310", [500, 960, 1280], 1280, 1829, "The red cover of a Malaysian passport"),
  book: standIn("f60144112", [500, 960], 960, 644, "A quiet road between rows of oil palms"),
  close: standIn("f126956731", [500, 960, 1280], 1280, 859, "A red Toyota Veloz parked on a street"),
} satisfies Record<string, Photo>;
