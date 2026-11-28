import { describe, expect, it } from "vitest";
import { generateSafeTypeScriptPatches } from "@/lib/patches";

describe("safe patch generation", () => {
  it("creates a review diff for a direct return replacement", () => {
    const result = generateSafeTypeScriptPatches([{ filename: "checkout.ts", status: "modified", additions: 1, deletions: 1, sha: "abc", baseContent: "export function process(cart) {\n  return legacy(cart);\n}\n", content: "export function process(cart) {\n  return next(cart);\n}\n" }], "checkout_enabled");
    expect(result[0]?.diff).toContain("isFeatureEnabled");
  });
  it("refuses files without a base version", () => expect(generateSafeTypeScriptPatches([], "x_enabled")).toEqual([]));
});
