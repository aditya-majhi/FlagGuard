import { beforeEach, describe, expect, it, vi } from "vitest";

const findMany = vi.fn();
const upsert = vi.fn().mockResolvedValue({ id: "local-owner" });
vi.mock("@/lib/db", () => ({ db: { user: { upsert }, integrationCredential: { findMany } } }));

describe("credential isolation", () => {
  beforeEach(() => { findMany.mockReset(); process.env.CREDENTIAL_ENCRYPTION_KEY = "00".repeat(32); });

  it("only returns status rows belonging to the requested user", async () => {
    findMany.mockResolvedValue([{ provider: "github", baseUrl: null, updatedAt: new Date("2026-01-01") }]);
    const { credentialStatus } = await import("@/lib/credentials");
    await credentialStatus();
    expect(findMany).toHaveBeenCalledWith({ where: { userId: "local-owner" }, select: { provider: true, baseUrl: true, updatedAt: true } });
  });
});
