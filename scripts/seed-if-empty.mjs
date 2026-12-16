// Baza bo'sh bo'lsa (birinchi deploy) demo ma'lumotlarni yuklaydi. Mavjud ma'lumotga tegmaydi.
import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

if (process.env.SEED_DEMO === "false") process.exit(0);
const db = new PrismaClient();
const users = await db.user.count();
await db.$disconnect();
if (users > 0) {
  console.log(`[seed] Bazada ${users} foydalanuvchi bor, demo yuklanmaydi.`);
} else {
  console.log("[seed] Baza bo'sh, demo ma'lumotlar yuklanmoqda...");
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit" });
}
