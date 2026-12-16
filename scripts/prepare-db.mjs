// Bulutda (Vercel va h.k.) PostgreSQL ishlatish uchun schema provider'ini almashtiradi.
// Lokal SQLite ishlab chiqishga ta'sir qilmaydi: faqat postgres URL topilsa ishlaydi.
// Neon, Prisma Postgres, Supabase va boshqa Vercel integratsiyalarining nomlari qo'llab-quvvatlanadi.
import { readFileSync, writeFileSync } from "node:fs";

const isPg = (v) => /^postgres(ql)?:\/\//.test(v ?? "");
const POOLED = ["DATABASE_URL", "POSTGRES_PRISMA_URL", "POSTGRES_URL", "DATABASE_POSTGRES_URL"];
const DIRECT = ["DATABASE_URL_UNPOOLED", "POSTGRES_URL_NON_POOLING", "DIRECT_URL", "DATABASE_POSTGRES_URL_NON_POOLING"];

const urlVar = POOLED.find((k) => isPg(process.env[k]));
if (!urlVar) {
  console.log("[prepare-db] PostgreSQL URL topilmadi, SQLite rejimi.");
  if (process.env.VERCEL) {
    console.error("\n[prepare-db] Vercel'da baza ulanmagan. Storage → Create Database → Neon yoki Prisma Postgres, so'ng Redeploy.\n");
    process.exit(1);
  }
  process.exit(0);
}
const directVar = DIRECT.find((k) => isPg(process.env[k]));
const path = "prisma/schema.prisma";
let schema = readFileSync(path, "utf8");
schema = schema
  .replace('provider = "sqlite"', 'provider = "postgresql"')
  .replace('url      = env("DATABASE_URL")', `url      = env("${urlVar}")${directVar ? `\n  directUrl = env("${directVar}")` : ""}`);
writeFileSync(path, schema);
// Ilova (sessiya kaliti va h.k.) DATABASE_URL ga tayanadi
if (urlVar !== "DATABASE_URL") console.log(`[prepare-db] Eslatma: URL ${urlVar} dan olinadi.`);
console.log(`[prepare-db] PostgreSQL rejimi: url=${urlVar}${directVar ? `, directUrl=${directVar}` : ""}.`);
