import { NextResponse } from "next/server";
import { discoverFlagsmithWorkspace } from "@/lib/flagsmith-workspace";
import { assertLocalRequest } from "@/lib/local-only";

export async function GET(request: Request) {
  try { assertLocalRequest(request); return NextResponse.json(await discoverFlagsmithWorkspace()); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Flagsmith is unavailable." }, { status: error instanceof Error && error.message === "LOCAL_ONLY" ? 403 : 502 }); }
}
