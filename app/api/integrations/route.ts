import { NextResponse } from "next/server";
import { z } from "zod";
import { credentialStatus, saveCredential } from "@/lib/credentials";
import { flagsmithRequest, validateFlagsmithBaseUrl, validateGitHubToken } from "@/lib/integration-validation";
import { discoverFlagsmithWorkspace } from "@/lib/flagsmith-workspace";
import { assertLocalRequest } from "@/lib/local-only";
const schema = z.object({ provider: z.enum(["github", "flagsmith"]), secret: z.string().trim().min(1).max(10000), baseUrl: z.string().url().optional() });

export async function GET(request: Request) { try { assertLocalRequest(request); return NextResponse.json({ integrations: await credentialStatus() }); } catch { return NextResponse.json({ error: "Integration settings are available only from local development." }, { status: 403 }); } }
export async function POST(request: Request) {
  try {
    assertLocalRequest(request); const parsed = schema.safeParse(await request.json()); if (!parsed.success) return NextResponse.json({ error: "Invalid integration input." }, { status: 400 });
    if (parsed.data.provider === "github") { const account = await validateGitHubToken(parsed.data.secret); await saveCredential("github", parsed.data.secret); return NextResponse.json({ connected: true, provider: "github", account: account.login }); }
    const baseUrl = await validateFlagsmithBaseUrl(parsed.data.baseUrl ?? "http://localhost:8000"); await flagsmithRequest(baseUrl, parsed.data.secret, "/organisations/"); await saveCredential("flagsmith", parsed.data.secret, baseUrl); const workspace = await discoverFlagsmithWorkspace(); return NextResponse.json({ connected: true, provider: "flagsmith", baseUrl, discovered: { organisations: workspace.organisations, projects: workspace.projects, environments: workspace.projects.reduce((total, project) => total + project.environments.length, 0) } });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Integration validation failed." }, { status: 400 }); }
}
