import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createDisabledFeature } from "@/lib/flagsmith";
import { flagOperationSchema } from "@/lib/proposals";
import { createHash } from "node:crypto";
import { getPullRequestHeadSha } from "@/lib/github";
import { readCredential } from "@/lib/credentials";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const proposal = await db.changeProposal.findUnique({ where: { id }, include: { analysisRun: true, approval: true } });
  if (!proposal)
    return NextResponse.json({ error: "Proposal not found." }, { status: 404 });
  if (proposal.status !== "APPROVED")
    return NextResponse.json(
      { error: "Only approved proposals can execute." },
      { status: 409 }
    );
  const priorExecution = await db.executionLog.findFirst({
    where: { proposalId: id, status: "SUCCEEDED" },
  });
  if (priorExecution)
    return NextResponse.json(
      {
        error: "This proposal has already executed.",
        execution: priorExecution,
      },
      { status: 409 }
    );
  const operation = flagOperationSchema.parse(
    JSON.parse(proposal.operationsJson)
  );
  const expectedHash = proposal.analysisRun.mode === "PR"
    ? createHash("sha256").update(JSON.stringify({ url: proposal.analysisRun.instruction, sha: proposal.analysisRun.commitSha, operation })).digest("hex")
    : createHash("sha256").update(JSON.stringify({ mode: "DEVELOPER", instruction: proposal.analysisRun.instruction, operation })).digest("hex");
  if (expectedHash !== proposal.hash)
    return NextResponse.json({ error: "Proposal integrity check failed. Re-analyze before execution." }, { status: 409 });
  if (proposal.analysisRun.mode === "PR" && proposal.analysisRun.instruction && proposal.analysisRun.commitSha) {
    const githubCredential = await readCredential("github");
    const currentSha = await getPullRequestHeadSha(proposal.analysisRun.instruction, githubCredential?.secret);
    if (currentSha !== proposal.analysisRun.commitSha) {
      await db.changeProposal.update({ where: { id }, data: { status: "STALE" } });
      return NextResponse.json({ error: "The pull request changed after analysis. Re-analyze before execution.", expectedSha: proposal.analysisRun.commitSha, currentSha }, { status: 409 });
    }
  }
  await db.changeProposal.update({
    where: { id },
    data: { status: "EXECUTING" },
  });
  try {
    const result = await createDisabledFeature(operation);
    const execution = await db.executionLog.create({
      data: {
        proposalId: id,
        status: "SUCCEEDED",
        operation: operation.type,
        resultJson: JSON.stringify(result),
      },
    });
    const updated = await db.changeProposal.update({
      where: { id },
      data: { status: "EXECUTED" },
    });
    return NextResponse.json({ proposal: updated, execution, result });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown Flagsmith error";
    const execution = await db.executionLog.create({
      data: {
        proposalId: id,
        status: "FAILED",
        operation: operation.type,
        error: message,
      },
    });
    await db.changeProposal.update({
      where: { id },
      data: { status: "FAILED" },
    });
    return NextResponse.json({ error: message, execution }, { status: 502 });
  }
}
