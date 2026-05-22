import { describe, it, expect } from "vitest";
import { hashPin } from "@/infra/auth/pin-auth";

describe("hashPin", () => {
  it("rejects PINs that aren't exactly 6 digits", async () => {
    await expect(hashPin("")).rejects.toThrow(/6 digits/);
    await expect(hashPin("12345")).rejects.toThrow(/6 digits/);
    await expect(hashPin("1234567")).rejects.toThrow(/6 digits/);
    await expect(hashPin("abcdef")).rejects.toThrow(/6 digits/);
    await expect(hashPin("12345a")).rejects.toThrow(/6 digits/);
  });

  it("returns a non-empty argon2 hash for a valid PIN", async () => {
    const h = await hashPin("123456");
    expect(h).toMatch(/^\$argon2id\$/);
  });

  it("produces different hashes for the same PIN (random salt)", async () => {
    const a = await hashPin("987654");
    const b = await hashPin("987654");
    expect(a).not.toBe(b);
  });
});
