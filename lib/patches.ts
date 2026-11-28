import type { PullRequestFile } from "@/lib/github";

export type GeneratedPatch = { filePath: string; functionName: string; diff: string; limitation: string };

/**
 * Generates a patch only for the conservative replacement pattern we can prove:
 * the base and head versions expose the same function, and each has one direct
 * return call with different callees. The artifact is never executed or applied.
 */
export function generateSafeTypeScriptPatches(files: PullRequestFile[], flagName: string): GeneratedPatch[] {
  return files.flatMap(file => {
    if (!file.content || !file.baseContent || !/\.(ts|tsx)$/.test(file.filename)) return [];
    const baseFunction = findFunction(file.baseContent);
    const headFunction = findFunction(file.content);
    if (!baseFunction || !headFunction || baseFunction.name !== headFunction.name) return [];
    const baseReturn = baseFunction.body.match(/return\s+([A-Za-z_$][\w$]*)\(([^;\n]*)\);/);
    const headReturn = headFunction.body.match(/return\s+([A-Za-z_$][\w$]*)\(([^;\n]*)\);/);
    if (!baseReturn || !headReturn || baseReturn[1] === headReturn[1] || baseReturn[2].trim() !== headReturn[2].trim()) return [];
    const args = headReturn[2].trim();
    const replacement = `const enabled = await isFeatureEnabled("${flagName}");\n\n  if (enabled) {\n    return ${headReturn[1]}(${args});\n  }\n\n  return ${baseReturn[1]}(${args});`;
    const diff = [
      `--- a/${file.filename}`,
      `+++ b/${file.filename}`,
      `@@ ${headFunction.name} @@`,
      `-  return ${headReturn[1]}(${args});`,
      ...replacement.split("\n").map(line => `+  ${line}`),
    ].join("\n");
    return [{ filePath: file.filename, functionName: headFunction.name, diff, limitation: "Review the application’s isFeatureEnabled adapter and async behavior before applying this patch." }];
  });
}

function findFunction(source: string) {
  const match = source.match(/export\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{([\s\S]*?)\n\}/);
  return match ? { name: match[1], body: match[2] } : null;
}
