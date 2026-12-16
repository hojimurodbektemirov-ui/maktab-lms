// Har oy 1-sanada: oylik kontrakt summalarini hisoblash.
import { NextRequest, NextResponse } from "next/server";
import { cronAuthorized } from "@/lib/cron";
import { generateMonthlyCharges } from "@/lib/finance";

export async function GET(req: NextRequest) {
  if (!cronAuthorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const created = await generateMonthlyCharges();
  return NextResponse.json({ created });
}
