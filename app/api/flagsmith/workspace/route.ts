import { NextResponse } from "next/server";
import { discoverFlagsmithWorkspace } from "@/lib/flagsmith-workspace";

export async function GET() {
  try { return NextResponse.json(await discoverFlagsmithWorkspace()); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Flagsmith is unavailable." }, { status: 502 }); }
}
