/**
 * Status values mirror the Postgres enums (see supabase/migrations).
 * Colours are the single source of truth for both apps: the same status is
 * always the same colour, and a text label is always shown alongside it.
 */

export const CAR_STATUSES = ["available", "on_rent", "maintenance"] as const;
export type CarStatus = (typeof CAR_STATUSES)[number];

export const BOOKING_STATUSES = [
  "pending_payment",
  "flagged",
  "confirmed",
  "on_rent",
  "overdue",
  "returned",
  "closed",
  "cancelled",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export type StatusTone = "green" | "blue" | "orange" | "red" | "amber" | "grey";

export const CAR_STATUS_TONE: Record<CarStatus, StatusTone> = {
  available: "green",
  on_rent: "blue",
  maintenance: "orange",
};

export const BOOKING_STATUS_TONE: Record<BookingStatus, StatusTone> = {
  pending_payment: "amber",
  flagged: "amber",
  confirmed: "green",
  on_rent: "blue",
  overdue: "red",
  returned: "grey",
  closed: "grey",
  cancelled: "grey",
};

export const APP_ROLES = ["customer", "staff", "admin"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export function isStaffRole(role: string | null | undefined): role is "staff" | "admin" {
  return role === "staff" || role === "admin";
}
