import { SUPABASE_URL } from "./supabase/env";

/** Public URL of a photo in the car-photos bucket. */
export function carPhotoUrl(path: string): string {
  return `${SUPABASE_URL}/storage/v1/object/public/car-photos/${path}`;
}

/** Makes and models offered as big choices in the Add-car wizard (any other can be typed). */
export const MAKES: Record<string, string[]> = {
  Perodua: ["Axia", "Bezza", "Myvi", "Alza", "Aruz", "Ativa"],
  Proton: ["Saga", "Persona", "Iriz", "X50", "X70", "X90", "S70"],
  Honda: ["City", "Civic", "HR-V", "BR-V", "CR-V", "WR-V"],
  Toyota: ["Vios", "Yaris", "Veloz", "Avanza", "Innova", "Corolla Cross", "Hilux"],
  Nissan: ["Almera", "Serena", "X-Trail", "Navara"],
  Mitsubishi: ["Xpander", "ASX", "Triton"],
  Mazda: ["Mazda2", "Mazda3", "CX-3", "CX-5"],
  Hyundai: ["Elantra", "Kona", "Tucson"],
  Kia: ["Picanto", "Seltos", "Carnival"],
  Suzuki: ["Swift", "Ertiga"],
};
