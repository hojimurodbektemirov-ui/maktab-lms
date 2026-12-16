import { NextResponse } from "next/server";
import { clickComplete, readClickParams } from "@/lib/click";

export async function POST(req: Request) {
  return NextResponse.json(await clickComplete(await readClickParams(req)));
}
