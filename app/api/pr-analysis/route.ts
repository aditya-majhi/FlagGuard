import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { analyzePullRequest } from "@/lib/analyzer";
import { getPullRequestForAnalysis, pullRequestUrlSchema } from "@/lib/github";
import { createHash } from "node:crypto";
import { z } from "zod";
import { generateSafeTypeScriptPatches } from "@/lib/patches";

const inputSchema = z.object({
  url: pullRequestUrlSchema,
  projectId: z.string().trim().min(1).max(120).optional(),
  environmentKey: z.string().trim().min(1).max(240).optional(),
});

export async function POST(request: Request) {
  const parsed = inputSchema.safeParse(await request.json());
  if (!parsed.success)
    return NextResponse.json(
      { error: "Enter a valid GitHub PR URL and optional Flagsmith target." },
      { status: 400 }
    );
  try {
    const result = await getPullRequestForAnalysis(parsed.data.url);
    const analysis = analyzePullRequest(result.files);
    const projectId = parsed.data.projectId ?? process.env.FLAGSMITH_PROJECT_ID;
    if (!projectId)
      return NextResponse.json(
        {
          error:
            "PR inspected, but a Flagsmith project ID is required to create a proposal.",
          pull: result.pull,
          files: result.files,
          analysis,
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
      environmentKey:
        parsed.data.environmentKey ?? process.env.FLAGSMITH_ENVIRONMENT_KEY,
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
        repository: `${result.ref.owner}/${result.ref.repo}`,
        commitSha: result.pull.headSha,
        instruction: result.ref.url,
        findings: {
          create: analysis.findings.map(finding => ({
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
        analysis,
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
