import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    service: "flagguard-web",
    flagsmithConfigured: Boolean(
      process.env.FLAGSMITH_API_URL && process.env.FLAGSMITH_MANAGEMENT_API_KEY
    ),
    databaseConfigured: Boolean(process.env.DATABASE_URL),
  });
}
