import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { z } from "zod";
const decisionSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  reason: z.string().trim().max(500).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const parsed = decisionSchema.safeParse(await request.json());
  if (!parsed.success)
    return NextResponse.json({ error: "Invalid decision." }, { status: 400 });
  const proposal = await db.changeProposal.findUnique({
    where: { id },
    include: { approval: true },
  });
  if (!proposal)
    return NextResponse.json({ error: "Proposal not found." }, { status: 404 });
  if (proposal.status !== "PENDING_APPROVAL")
    return NextResponse.json(
      { error: `Proposal is already ${proposal.status.toLowerCase()}.` },
      { status: 409 }
    );
  const status = parsed.data.decision === "approve" ? "APPROVED" : "REJECTED";
  const updated = await db.$transaction(async tx => {
    await tx.approval.create({
      data: {
        proposalId: id,
        decision: parsed.data.decision,
        reason: parsed.data.reason,
      },
    });
    return tx.changeProposal.update({ where: { id }, data: { status } });
  });
  return NextResponse.json({ proposal: updated });
}
