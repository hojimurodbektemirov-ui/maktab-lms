import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "maktab_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 kun

export type SessionPayload = { uid: string; role: string; name: string };

function key() {
  // AUTH_SECRET berilmagan bo'lsa (masalan, bir bosishda deploy), maxfiy DATABASE_URL'dan kalit olinadi.
  const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL || process.env.POSTGRES_URL;
  const secret = process.env.AUTH_SECRET || (dbUrl ? `derived:${dbUrl}` : undefined);
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET kamida 32 belgidan iborat bo'lishi kerak (.env)");
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(p: SessionPayload): Promise<string> {
  return new SignJWT(p)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    return { uid: String(payload.uid), role: String(payload.role), name: String(payload.name) };
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: MAX_AGE,
};
