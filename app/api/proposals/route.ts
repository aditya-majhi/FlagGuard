import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  buildDeveloperProposal,
  developerRequestSchema,
} from "@/lib/proposals";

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
  if (!(parsed.data.projectId ?? process.env.FLAGSMITH_PROJECT_ID))
    return NextResponse.json(
      {
        error:
          "Set FLAGSMITH_PROJECT_ID or provide a projectId before creating proposals.",
      },
      { status: 400 }
    );
  const proposal = buildDeveloperProposal(parsed.data);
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
