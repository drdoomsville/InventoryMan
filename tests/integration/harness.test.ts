import { describe, it, expect, beforeAll } from "vitest";
import { resetDb, createTestUser } from "./setup";

describe("integration harness", () => {
  beforeAll(async () => {
    await resetDb();
  });

  it("createTestUser inserts an auth user and a profile row", async () => {
    const user = await createTestUser("owner", "Test Owner");
    expect(user.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(user.email).toContain("owner-");
  });
});
