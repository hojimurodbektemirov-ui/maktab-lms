import { NextRequest } from "next/server";

/** Cron so'rovlari: Authorization: Bearer <CRON_SECRET> (Vercel Cron shu formatda yuboradi). */
export function cronAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  return Boolean(secret) && req.headers.get("authorization") === `Bearer ${secret}`;
}
