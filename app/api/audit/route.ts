import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const [proposals, executions, findings] = await Promise.all([
    db.changeProposal.findMany({
      orderBy: { updatedAt: "desc" },
      take: 50,
      include: { analysisRun: true, approval: true },
    }),
    db.executionLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { proposal: true },
    }),
    db.riskFinding.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  return NextResponse.json({ proposals, executions, findings });
}
