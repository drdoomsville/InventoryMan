import { describe, it, expect } from "vitest";
import { ok, err, isOk, isErr } from "@/lib/result";

describe("Result", () => {
  it("ok wraps a value and isOk is true", () => {
    const r = ok(42);
    expect(isOk(r)).toBe(true);
    if (isOk(r)) expect(r.value).toBe(42);
  });
  it("err wraps an error and isErr is true", () => {
    const r = err("boom");
    expect(isErr(r)).toBe(true);
    if (isErr(r)) expect(r.error).toBe("boom");
  });
});
