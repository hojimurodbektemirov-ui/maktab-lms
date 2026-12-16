// Bulutda (Vercel va h.k.) PostgreSQL ishlatish uchun schema provider'ini almashtiradi.
// Lokal SQLite ishlab chiqishga ta'sir qilmaydi: faqat DATABASE_URL postgres bo'lsa ishlaydi.
import { readFileSync, writeFileSync } from "node:fs";

const url = process.env.DATABASE_URL ?? "";
if (!/^postgres(ql)?:\/\//.test(url)) {
  console.log("[prepare-db] SQLite rejimi, o'zgarish yo'q.");
  process.exit(0);
}
const path = "prisma/schema.prisma";
let schema = readFileSync(path, "utf8");
schema = schema.replace('provider = "sqlite"', 'provider = "postgresql"');
// Neon/Supabase pooler orqali migratsiya uchun to'g'ridan-to'g'ri ulanish
const direct = ["DATABASE_URL_UNPOOLED", "POSTGRES_URL_NON_POOLING", "DIRECT_URL"].find((k) => process.env[k]);
if (direct && !schema.includes("directUrl")) {
  schema = schema.replace('url      = env("DATABASE_URL")', `url      = env("DATABASE_URL")\n  directUrl = env("${direct}")`);
}
writeFileSync(path, schema);
console.log(`[prepare-db] PostgreSQL rejimi${direct ? `, directUrl=${direct}` : ""}.`);
