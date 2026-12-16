// Har oy 10-sanada (yoki istalgan vaqtda): qarzdorlarga eslatma.
import { NextRequest, NextResponse } from "next/server";
import { cronAuthorized } from "@/lib/cron";
import { sendDebtReminders } from "@/lib/finance";

export async function GET(req: NextRequest) {
  if (!cronAuthorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sent = await sendDebtReminders();
  return NextResponse.json({ sent });
}
