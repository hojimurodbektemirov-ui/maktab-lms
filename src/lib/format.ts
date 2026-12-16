// Formatlash yordamchilari. Maktab vaqti: Asia/Tashkent (UTC+5, yozgi vaqt yo'q).

const TZ_OFFSET_MS = 5 * 60 * 60 * 1000;

export const DAYS = ["", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"];
export const DAYS_SHORT = ["", "Du", "Se", "Ch", "Pa", "Ju", "Sh"];
export const MONTHS = [
  "yanvar", "fevral", "mart", "aprel", "may", "iyun",
  "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr",
];

/** Toshkent vaqti bo'yicha sanani UTC yarim tunda saqlanadigan "kun" ga aylantiradi. */
export function dayStart(d: Date = new Date()): Date {
  const local = new Date(d.getTime() + TZ_OFFSET_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
}

/** "2026-12-16" ko'rinishidagi satrdan kun. */
export function parseDay(s: string | undefined | null): Date {
  if (s && /^\d{4}-\d{2}-\d{2}$/.test(s)) return new Date(`${s}T00:00:00.000Z`);
  return dayStart();
}

export function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** 1 = Dushanba ... 7 = Yakshanba */
export function weekday(day: Date): number {
  const w = day.getUTCDay();
  return w === 0 ? 7 : w;
}

export function addDays(day: Date, n: number): Date {
  return new Date(day.getTime() + n * 86400000);
}

export function currentPeriod(d: Date = new Date()): string {
  const local = new Date(d.getTime() + TZ_OFFSET_MS);
  return `${local.getUTCFullYear()}-${String(local.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function periodLabel(p: string): string {
  const [y, m] = p.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export function money(n: number): string {
  const s = Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${n < 0 ? "−" : ""}${s} so'm`;
}

export function fmtDate(d: Date | string): string {
  const x = new Date(new Date(d).getTime() + TZ_OFFSET_MS);
  return `${x.getUTCDate()}-${MONTHS[x.getUTCMonth()]}`;
}

export function fmtDateFull(d: Date | string): string {
  const x = new Date(new Date(d).getTime() + TZ_OFFSET_MS);
  return `${x.getUTCDate()}-${MONTHS[x.getUTCMonth()]}, ${x.getUTCFullYear()}`;
}

export function fmtDateTime(d: Date | string): string {
  const x = new Date(new Date(d).getTime() + TZ_OFFSET_MS);
  const hh = String(x.getUTCHours()).padStart(2, "0");
  const mm = String(x.getUTCMinutes()).padStart(2, "0");
  return `${x.getUTCDate()}-${MONTHS[x.getUTCMonth()]}, ${hh}:${mm}`;
}

/** datetime-local input qiymatini (Toshkent vaqti) Date ga. */
export function parseLocalDateTime(s: string): Date {
  return new Date(new Date(`${s}:00.000Z`).getTime() - TZ_OFFSET_MS);
}

export function toLocalInput(d: Date): string {
  return new Date(d.getTime() + TZ_OFFSET_MS).toISOString().slice(0, 16);
}

export function fullName(s: { firstName: string; lastName: string }): string {
  return `${s.lastName} ${s.firstName}`;
}

export function pct(a: number, b: number): number {
  return b === 0 ? 0 : Math.round((a / b) * 100);
}

export function avg(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
}

// Ish vaqtlari (45 daqiqalik darslar)
export const PERIOD_TIMES = [
  "",
  "08:30–09:15",
  "09:25–10:10",
  "10:20–11:05",
  "11:20–12:05",
  "12:15–13:00",
  "13:10–13:55",
  "14:05–14:50",
  "15:00–15:45",
];

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 9) return `+998${digits}`;
  return `+${digits}`;
}
