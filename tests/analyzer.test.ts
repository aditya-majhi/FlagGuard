import { describe, expect, it } from "vitest";
import { analyzePullRequest, findFlagReferences } from "@/lib/analyzer";

describe("TypeScript analyzer", () => {
  it("finds recognizable flag references", () => expect(findFlagReferences('return flagsmith.hasFeature("checkout_v2_enabled");').length).toBeGreaterThan(0));
  it("reports an unguarded changed function", () => {
    const result = analyzePullRequest([{ filename: "checkout.ts", status: "modified", additions: 1, deletions: 1, sha: "abc", patch: "@@ -1 +1 @@\n-return legacy(cart);\n+return next(cart);", content: "export function process(cart) {\n return next(cart);\n}" }]);
    expect(result.findings.some(finding => finding.severity === "HIGH")).toBe(true);
  });
});
