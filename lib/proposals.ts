import { createHash } from "node:crypto";
import { z } from "zod";

export const developerRequestSchema = z.object({
  instruction: z.string().trim().min(8).max(4000),
  projectId: z.string().trim().min(1).max(120).optional(),
  environmentKey: z.string().trim().min(1).max(240).optional(),
  projectName: z.string().trim().min(1).max(200).optional(),
  environmentName: z.string().trim().min(1).max(200).optional(),
});

export const flagOperationSchema = z.object({
  type: z.literal("create_feature"),
  projectId: z.string().min(1),
  environmentKey: z.string().min(1).optional(),
  name: z.string().regex(/^[a-z][a-z0-9_]*$/),
  description: z.string().min(1).max(500),
  defaultEnabled: z.literal(false),
  initialValue: z.null(),
});
export type FlagOperation = z.infer<typeof flagOperationSchema>;

function toFlagName(instruction: string) {
  const explicit = instruction.match(
    /(?:\b(?:named|called)\s+|\bflag\s+(?:(?:named|called)\s+)?)[`"']?([a-z][a-z0-9_-]*)/i
  )?.[1];
  const phrase = instruction.match(
    /(?:for|flag for)\s+(?:our\s+)?(?:new\s+)?([a-z][a-z0-9 _-]{2,50}?)(?:\.|,|\s+keep\b|\s+and\b|$)/i
  )?.[1];
  const source = explicit ?? phrase ?? "release_change";
  const normalized = source
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  return normalized.endsWith("_enabled")
    ? normalized
    : `${normalized || "release_change"}_enabled`;
}

export function buildDeveloperProposal(
  input: z.infer<typeof developerRequestSchema>
) {
  const name = toFlagName(input.instruction);
  const operation: FlagOperation = {
    type: "create_feature",
    projectId: input.projectId ?? process.env.FLAGSMITH_PROJECT_ID ?? "",
    environmentKey:
      input.environmentKey ?? process.env.FLAGSMITH_ENVIRONMENT_KEY,
    name,
    description: `FlagGuard proposal: ${input.instruction}`.slice(0, 500),
    defaultEnabled: false,
    initialValue: null,
  };
  const canonical = JSON.stringify({
    mode: "DEVELOPER",
    instruction: input.instruction,
    operation,
  });
  return {
    name,
    description: operation.description,
    operation: flagOperationSchema.parse(operation),
    hash: createHash("sha256").update(canonical).digest("hex"),
    summary: `Create ${name} disabled by default${operation.environmentKey ? " in the selected environment" : ""}.`,
    validationSteps: [
      "Confirm the feature name is not already in the target project.",
      "Create the feature with default_enabled=false.",
      "Read the feature back from Flagsmith and verify it remains disabled.",
    ],
    limitations: [
      "This Phase 2 workflow covers configuration-only requests; it does not modify repository code.",
      "The request is interpreted deterministically. Code-aware analysis is part of Phase 3/4.",
    ],
  };
}
