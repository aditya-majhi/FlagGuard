import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { analyzePullRequest } from "@/lib/analyzer";
import { getPullRequestForAnalysis, pullRequestUrlSchema } from "@/lib/github";
import { createHash } from "node:crypto";
import { z } from "zod";
import { generateSafeTypeScriptPatches } from "@/lib/patches";
import { resolveFlagsmithTarget } from "@/lib/flagsmith-workspace";
import { reviewPullRequestWithAI } from "@/lib/ai-review";
import { readCredential } from "@/lib/credentials";

const inputSchema = z.object({
  url: pullRequestUrlSchema,
  projectId: z.string().trim().min(1).max(120).optional(),
  environmentKey: z.string().trim().min(1).max(240).optional(),
  projectName: z.string().trim().min(1).max(200).optional(),
  environmentName: z.string().trim().min(1).max(200).optional(),
});

export async function POST(request: Request) {
  const parsed = inputSchema.safeParse(await request.json());
  if (!parsed.success)
    return NextResponse.json(
      { error: "Enter a valid GitHub PR URL and optional Flagsmith target." },
      { status: 400 }
    );
  try {
    const githubCredential = await readCredential("github");
    const result = await getPullRequestForAnalysis(parsed.data.url, githubCredential?.secret);
    const analysis = analyzePullRequest(result.files);
    const ai = await reviewPullRequestWithAI({ title: result.pull.title, body: result.pull.body, files: result.files, deterministicSummary: JSON.stringify(analysis) });
    const aiFindings = ai.review?.findings.map(finding => ({ severity: finding.severity, title: `${finding.category}: ${finding.title}`, evidence: `${finding.explanation} Evidence: ${finding.evidence} Uncertainty: ${finding.uncertainty} Mitigation: ${finding.mitigation}`, filePath: finding.filePath, lineStart: finding.lineStart ?? undefined, lineEnd: finding.lineEnd ?? undefined })) ?? [];
    const findings = [...analysis.findings, ...aiFindings];
    const repository = `${result.ref.owner}/${result.ref.repo}`;
    const mapping = await db.repositoryMapping.findUnique({ where: { repository } });
    let projectId = parsed.data.projectId ?? process.env.FLAGSMITH_PROJECT_ID ?? mapping?.flagsmithProjectId;
    let environmentKey = parsed.data.environmentKey ?? process.env.FLAGSMITH_ENVIRONMENT_KEY ?? mapping?.environmentKey;
    if (parsed.data.projectName) {
      const target = await resolveFlagsmithTarget(parsed.data.projectName, parsed.data.environmentName);
      projectId = target.projectId;
      environmentKey = target.environmentKey;
      await db.repositoryMapping.upsert({ where: { repository }, update: { flagsmithProjectId: target.projectId, flagsmithProjectName: target.projectName, environmentKey: target.environmentKey, environmentName: target.environmentName }, create: { repository, flagsmithProjectId: target.projectId, flagsmithProjectName: target.projectName, environmentKey: target.environmentKey, environmentName: target.environmentName } });
    }
    if (!projectId)
      return NextResponse.json(
        {
          error:
            "PR inspected, but a Flagsmith project ID is required to create a proposal.",
          pull: result.pull,
          files: result.files,
          analysis: { ...analysis, aiConfigured: ai.configured, aiModel: ai.model, aiSummary: ai.review?.summary },
        },
        { status: 400 }
      );
    const description =
      `Protect the behavior changed by PR #${result.ref.number}: ${result.pull.title}`.slice(
        0,
        500
      );
    const operation = {
      type: "create_feature",
      projectId,
      environmentKey,
      name: analysis.suggestedName,
      description,
      defaultEnabled: false,
      initialValue: null,
    };
    const generatedPatches = generateSafeTypeScriptPatches(
      result.files,
      analysis.suggestedName
    );
    const diff = generatedPatches.map(patch => patch.diff).join("\n\n");
    const hash = createHash("sha256")
      .update(
        JSON.stringify({
          url: result.ref.url,
          sha: result.pull.headSha,
          operation,
        })
      )
      .digest("hex");
    const existing = await db.changeProposal.findUnique({ where: { hash } });
    if (existing)
      return NextResponse.json({
        proposal: existing,
        pull: result.pull,
        files: result.files,
        analysis,
        duplicate: true,
      });
    const created = await db.analysisRun.create({
      data: {
        mode: "PR",
        repository,
        commitSha: result.pull.headSha,
        instruction: result.ref.url,
        findings: {
          create: findings.map(finding => ({
            severity: finding.severity,
            title: finding.title,
            evidence: finding.evidence,
            filePath: finding.filePath,
            lineStart: finding.lineStart,
            lineEnd: finding.lineEnd,
          })),
        },
        proposals: {
          create: {
            hash,
            flagName: operation.name,
            description,
            targetProject: projectId,
            targetEnvironment: operation.environmentKey,
            initialEnabled: false,
            operationsJson: JSON.stringify(operation),
            diff: diff || null,
          },
        },
      },
      include: { findings: true, proposals: true },
    });
    return NextResponse.json(
      {
        proposal: created.proposals[0],
        findings: created.findings,
        pull: result.pull,
        files: result.files,
        analysis: { ...analysis, aiConfigured: ai.configured, aiModel: ai.model, aiSummary: ai.review?.summary },
        generatedPatches,
      },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "GitHub analysis failed.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
