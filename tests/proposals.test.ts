import { describe, expect, it } from "vitest";
import { buildDeveloperProposal, developerRequestSchema } from "@/lib/proposals";

describe("developer proposals", () => {
  it("requires a meaningful instruction", () => expect(developerRequestSchema.safeParse({ instruction: "no" }).success).toBe(false));
  it("normalizes explicit names and defaults them off", () => {
    const proposal = buildDeveloperProposal({ instruction: "Create a disabled feature flag named holiday_banner.", projectId: "42" });
    expect(proposal.name).toBe("holiday_banner_enabled");
    expect(proposal.operation.defaultEnabled).toBe(false);
  });
});
