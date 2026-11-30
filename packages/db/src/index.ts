import type { Database } from "./database.types";

export type { Database, Json } from "./database.types";

type PublicSchema = Database["public"];
export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T];

/** Claims our Custom Access Token Auth Hook adds to every JWT. */
export type AppClaims = {
  user_role?: Enums<"app_role">;
};

/** Reads the role from a decoded JWT payload (as returned by supabase.auth.getClaims()). */
export function roleFromClaims(claims: Record<string, unknown> | null | undefined): Enums<"app_role"> | null {
  const role = claims?.["user_role"];
  return role === "customer" || role === "staff" || role === "admin" ? role : null;
}
