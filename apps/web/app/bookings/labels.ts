import type { BookingStatus } from "@sb/core";

/** Booking states in the customer's words. */
export const BOOKING_LABEL: Record<BookingStatus, string> = {
  pending_payment: "Waiting for payment",
  flagged: "Being checked",
  confirmed: "Confirmed",
  on_rent: "On rent",
  overdue: "Late",
  returned: "Returned",
  closed: "Done",
  cancelled: "Cancelled",
};
