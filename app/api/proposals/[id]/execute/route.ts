import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createDisabledFeature } from "@/lib/flagsmith";
import { flagOperationSchema } from "@/lib/proposals";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const proposal = await db.changeProposal.findUnique({ where: { id } });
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
