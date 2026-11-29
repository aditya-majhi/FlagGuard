import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@octokit/rest", () => ({ Octokit: class { rest = { users: { getAuthenticated: async () => { if ((this as any).token === "invalid") throw new Error("401"); return { data: { login: "demo-user" } }; } } }; token: string; constructor(options: { auth: string }) { this.token = options.auth; } } }));
import { validateFlagsmithBaseUrl } from "@/lib/integration-validation";
import { flagsmithRequest, validateGitHubToken } from "@/lib/integration-validation";

afterEach(() => vi.unstubAllGlobals());

describe("Flagsmith integration validation", () => {
  it("normalizes a local Flagsmith root to the management API", async () => {
    await expect(validateFlagsmithBaseUrl("http://localhost:8000")).resolves.toBe("http://localhost:8000/api/v1");
  });

  it("rejects unsupported schemes and embedded credentials", async () => {
    await expect(validateFlagsmithBaseUrl("ftp://localhost:8000")).rejects.toThrow("http or https");
    await expect(validateFlagsmithBaseUrl("http://user:pass@localhost:8000")).rejects.toThrow("credentials");
  });

  it("accepts a valid GitHub PAT and rejects an invalid one", async () => {
    await expect(validateGitHubToken("valid")).resolves.toEqual({ login: "demo-user" });
    await expect(validateGitHubToken("invalid")).rejects.toThrow("401");
  });

  it("accepts a valid Flagsmith key response and rejects an invalid key", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response('{"results":[]}', { status: 200, headers: { "content-type": "application/json" } })));
    await expect(flagsmithRequest("http://localhost:8000", "valid", "/organisations/")).resolves.toEqual({ results: [] });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response("unauthorized", { status: 401 })));
    await expect(flagsmithRequest("http://localhost:8000", "invalid", "/organisations/")).rejects.toThrow("401");
  });
});
