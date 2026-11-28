import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const [analyses, findings, pending, approved, successful, failed, recent] = await Promise.all([
    db.analysisRun.count(), db.riskFinding.count(), db.changeProposal.count({ where: { status: "PENDING_APPROVAL" } }), db.changeProposal.count({ where: { status: "APPROVED" } }), db.executionLog.count({ where: { status: "SUCCEEDED" } }), db.executionLog.count({ where: { status: "FAILED" } }), db.changeProposal.findMany({ orderBy: { updatedAt: "desc" }, take: 6, select: { flagName: true, status: true, updatedAt: true, analysisRun: { select: { mode: true } } } }),
  ]);
  return NextResponse.json({ analyses, findings, pendingApprovals: pending, approvedProposals: approved, successfulExecutions: successful, failedExecutions: failed, flagsCreated: successful, recent });
}
