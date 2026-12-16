import { NextResponse } from "next/server";
import { clickPrepare, readClickParams } from "@/lib/click";

export async function POST(req: Request) {
  return NextResponse.json(await clickPrepare(await readClickParams(req)));
}
