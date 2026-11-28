import { Project, SyntaxKind } from "ts-morph";
import type { PullRequestFile } from "@/lib/github";

export type RiskFinding = {
  severity: "HIGH" | "MEDIUM" | "LOW";
  title: string;
  evidence: string;
  filePath?: string;
  lineStart?: number;
  lineEnd?: number;
};

export function findFlagReferences(source: string) {
  return [
    ...source.matchAll(
      /(?:hasFeature|isFeatureEnabled|flagsmith|featureFlag|feature_flag)\s*\(?[\s"'`]*([a-zA-Z0-9_-]+)?/gi
    ),
  ]
    .map(match => match[0])
    .slice(0, 20);
}

export function inspectTypeScriptSource(file: PullRequestFile): RiskFinding[] {
  if (!file.content || !/\.(ts|tsx)$/.test(file.filename)) return [];
  const findings: RiskFinding[] = [];
  const project = new Project({
    useInMemoryFileSystem: true,
    skipAddingFilesFromTsConfig: true,
  });
  const source = project.createSourceFile(file.filename, file.content);
  const functions = [
    ...source.getFunctions(),
    ...source
      .getVariableDeclarations()
      .filter(declaration =>
        declaration.getInitializerIfKind(SyntaxKind.ArrowFunction)
      ),
  ];
  const flagReferences = findFlagReferences(file.content);
  if (
    file.patch &&
    file.additions > 0 &&
    file.deletions > 0 &&
    functions.length > 0 &&
    flagReferences.length === 0
  ) {
    const first = functions[0];
    const line = first.getStartLineNumber();
    findings.push({
      severity: "HIGH",
      title: "Changed TypeScript behavior is not flag-protected",
      evidence: `${file.filename} changes an exported or top-level function (${first.getName() ?? "anonymous function"}) but the inspected file contains no recognizable Flagsmith or feature-flag reference. Review the proposed change before release.`,
      filePath: file.filename,
      lineStart: line,
      lineEnd: first.getEndLineNumber(),
    });
  }
  if (
    file.patch?.split("\n").some(line => /^\+.*return\s+/.test(line)) &&
    file.deletions > 0 &&
    flagReferences.length === 0
  ) {
    findings.push({
      severity: "MEDIUM",
      title: "Return behavior changed without a detected fallback guard",
      evidence: `${file.filename} adds a return path while removing lines, and no feature guard was found in the file. The analyzer cannot prove whether a legacy fallback remains available.`,
      filePath: file.filename,
    });
  }
  return findings;
}

export function analyzePullRequest(files: PullRequestFile[]) {
  const findings = files.flatMap(inspectTypeScriptSource);
  const tsFiles = files.filter(file => /\.(ts|tsx)$/.test(file.filename));
  const suggestedName = suggestFlagName(files, findings);
  return {
    findings,
    tsFilesInspected: tsFiles.length,
    suggestedName,
    confidence: findings.some(finding => finding.severity === "HIGH")
      ? "medium"
      : "low",
  };
}

function suggestFlagName(files: PullRequestFile[], findings: RiskFinding[]) {
  const candidate =
    findings[0]?.filePath
      ?.split("/")
      .pop()
      ?.replace(/\.(tsx?|jsx?)$/, "") ??
    files
      .find(file => /\.(ts|tsx)$/.test(file.filename))
      ?.filename.split("/")
      .pop()
      ?.replace(/\.(tsx?|jsx?)$/, "");
  const normalized = (candidate ?? "release_change")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .toLowerCase();
  return normalized.endsWith("_enabled") ? normalized : `${normalized}_enabled`;
}
