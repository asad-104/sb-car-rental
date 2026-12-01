import { describe, expect, it } from "vitest";
import {
  BOOKING_STATUSES,
  BOOKING_STATUS_TONE,
  CAR_STATUSES,
  CAR_STATUS_TONE,
  formatMYT,
  formatRM,
  formatRMShort,
  fromMYTParts,
  isStaffRole,
  ringgitToSen,
} from "./index";

describe("money", () => {
  it("formats sen as ringgit", () => {
    expect(formatRM(0)).toBe("RM 0.00");
    expect(formatRM(5)).toBe("RM 0.05");
    expect(formatRM(45000)).toBe("RM 450.00");
    expect(formatRM(123450)).toBe("RM 1,234.50");
    expect(formatRM(-2000)).toBe("-RM 20.00");
  });

  it("rejects fractional sen", () => {
    expect(() => formatRM(1.5)).toThrow(RangeError);
  });

  it("converts ringgit to sen without float drift", () => {
    expect(ringgitToSen(0.1 + 0.2)).toBe(30);
    expect(ringgitToSen(19.99)).toBe(1999);
  });
});

describe("time", () => {
  it("builds instants from Malaysia wall-clock time (UTC+8)", () => {
    expect(fromMYTParts(2026, 12, 1, 9, 0).toISOString()).toBe("2026-12-01T01:00:00.000Z");
  });

  it("handles midnight and year boundaries", () => {
    expect(fromMYTParts(2027, 1, 1, 0, 0).toISOString()).toBe("2026-12-31T16:00:00.000Z");
    expect(formatMYT("2026-12-31T16:00:00Z", "yyyy-MM-dd HH:mm")).toBe("2027-01-01 00:00");
  });
});

describe("status maps", () => {
  it("gives every status a colour", () => {
    for (const s of CAR_STATUSES) expect(CAR_STATUS_TONE[s]).toBeDefined();
    for (const s of BOOKING_STATUSES) expect(BOOKING_STATUS_TONE[s]).toBeDefined();
  });

  it("recognises staff roles", () => {
    expect(isStaffRole("staff")).toBe(true);
    expect(isStaffRole("admin")).toBe(true);
    expect(isStaffRole("customer")).toBe(false);
    expect(isStaffRole(undefined)).toBe(false);
  });
});

describe("formatRMShort", () => {
  it("drops .00 on whole ringgit and keeps sen otherwise", () => {
    expect(formatRMShort(12000)).toBe("RM 120");
    expect(formatRMShort(8550)).toBe("RM 85.50");
    expect(formatRMShort(123400)).toBe("RM 1,234");
  });
});
