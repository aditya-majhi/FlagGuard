import { NextResponse } from "next/server";
import { deleteCredential } from "@/lib/credentials";
import { assertLocalRequest } from "@/lib/local-only";
import { z } from "zod";
export async function DELETE(request: Request, context: { params: Promise<{ provider: string }> }) { try { assertLocalRequest(request); const provider = z.enum(["github", "flagsmith"]).parse((await context.params).provider); await deleteCredential(provider); return NextResponse.json({ disconnected: true }); } catch (error) { return NextResponse.json({ error: error instanceof Error && error.message === "LOCAL_ONLY" ? "Integration settings are available only from local development." : error instanceof Error ? error.message : "Could not disconnect integration." }, { status: error instanceof Error && error.message === "LOCAL_ONLY" ? 403 : 400 }); } }
