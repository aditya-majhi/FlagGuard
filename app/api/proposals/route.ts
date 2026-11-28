import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  buildDeveloperProposal,
  developerRequestSchema,
} from "@/lib/proposals";
import { resolveFlagsmithTarget } from "@/lib/flagsmith-workspace";

export async function GET() {
  const proposals = await db.changeProposal.findMany({
    orderBy: { createdAt: "desc" },
    take: 25,
    include: {
      analysisRun: true,
      approval: true,
      executions: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  return NextResponse.json(proposals);
}

export async function POST(request: Request) {
  const parsed = developerRequestSchema.safeParse(await request.json());
  if (!parsed.success)
    return NextResponse.json(
      { error: "Enter a request of at least 8 characters." },
      { status: 400 }
    );
  let projectId = parsed.data.projectId ?? process.env.FLAGSMITH_PROJECT_ID;
  let environmentKey = parsed.data.environmentKey ?? process.env.FLAGSMITH_ENVIRONMENT_KEY;
  if (parsed.data.projectName) {
    const target = await resolveFlagsmithTarget(parsed.data.projectName, parsed.data.environmentName);
    projectId = target.projectId;
    environmentKey = target.environmentKey;
  }
  if (!projectId)
    return NextResponse.json(
      {
        error:
          "Set FLAGSMITH_PROJECT_ID or provide a projectId before creating proposals.",
      },
      { status: 400 }
    );
  const proposal = buildDeveloperProposal({ ...parsed.data, projectId, environmentKey });
  if (!proposal.operation.projectId)
    return NextResponse.json(
      {
        error:
          "Set FLAGSMITH_PROJECT_ID or provide a projectId before creating proposals.",
      },
      { status: 400 }
    );
  const existing = await db.changeProposal.findUnique({
    where: { hash: proposal.hash },
  });
  if (existing)
    return NextResponse.json({ proposal: existing, duplicate: true });
  const created = await db.analysisRun.create({
    data: {
      mode: "DEVELOPER",
      instruction: parsed.data.instruction,
      proposals: {
        create: {
          hash: proposal.hash,
          flagName: proposal.name,
          description: proposal.description,
          targetProject: proposal.operation.projectId,
          targetEnvironment: proposal.operation.environmentKey,
          initialEnabled: false,
          operationsJson: JSON.stringify(proposal.operation),
        },
      },
    },
    include: { proposals: true },
  });
  return NextResponse.json(
    { proposal: created.proposals[0], analysis: proposal },
    { status: 201 }
  );
}
