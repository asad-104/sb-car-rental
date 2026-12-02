import { afterEach, describe, expect, it, vi } from "vitest";
import { newId } from "./id";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("newId", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete (globalThis.crypto as { randomUUID?: unknown }).randomUUID; // drop the own property, back to the prototype's
  });

  it("gives a v4 UUID", () => {
    expect(newId()).toMatch(UUID_V4);
  });

  it("still works where crypto.randomUUID is missing (a phone on http://192.168.x.x)", () => {
    Object.defineProperty(globalThis.crypto, "randomUUID", { value: undefined, configurable: true });
    const spy = vi.spyOn(globalThis.crypto, "getRandomValues");
    const ids = new Set(Array.from({ length: 200 }, () => newId()));
    expect(spy).toHaveBeenCalledTimes(200);
    expect(ids.size).toBe(200);
    for (const id of ids) expect(id).toMatch(UUID_V4);
  });
});
