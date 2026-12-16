export const ROLES = {
  DIRECTOR: "Direktor",
  ADMIN: "Administrator",
  ACCOUNTANT: "Buxgalter",
  TEACHER: "O'qituvchi",
  PARENT: "Ota-ona",
  STUDENT: "O'quvchi",
} as const;

export type Role = keyof typeof ROLES;

export const STAFF: Role[] = ["DIRECTOR", "ADMIN", "ACCOUNTANT", "TEACHER"];
export const MANAGERS: Role[] = ["DIRECTOR", "ADMIN"];
export const FINANCE: Role[] = ["DIRECTOR", "ADMIN", "ACCOUNTANT"];

export const ATTENDANCE_STATUS = {
  PRESENT: { label: "Keldi", short: "✓", cls: "bg-emerald-100 text-emerald-800", on: "peer-checked:bg-emerald-600 peer-checked:text-white" },
  LATE: { label: "Kechikdi", short: "K", cls: "bg-amber-100 text-amber-800", on: "peer-checked:bg-amber-500 peer-checked:text-white" },
  EXCUSED: { label: "Sababli", short: "S", cls: "bg-sky-100 text-sky-800", on: "peer-checked:bg-sky-600 peer-checked:text-white" },
  ABSENT: { label: "Kelmadi", short: "✗", cls: "bg-rose-100 text-rose-800", on: "peer-checked:bg-rose-600 peer-checked:text-white" },
} as const;

export const PAYMENT_METHODS = {
  CASH: "Naqd",
  CARD: "Terminal (karta)",
  TRANSFER: "Bank o'tkazmasi",
  CLICK: "Click",
  PAYME: "Payme",
} as const;

export const ADMISSION_STAGES = [
  { key: "NEW", label: "Yangi ariza", color: "bg-slate-100" },
  { key: "CONTACTED", label: "Bog'lanildi", color: "bg-sky-50" },
  { key: "TEST_SCHEDULED", label: "Testga yozildi", color: "bg-indigo-50" },
  { key: "TESTED", label: "Test topshirdi", color: "bg-violet-50" },
  { key: "ACCEPTED", label: "Qabul qilindi", color: "bg-emerald-50" },
  { key: "CONTRACT", label: "Shartnoma", color: "bg-teal-50" },
  { key: "ENROLLED", label: "O'qishga keldi", color: "bg-green-100" },
  { key: "REJECTED", label: "Rad etildi", color: "bg-rose-50" },
] as const;

export const ASSIGNMENT_TYPES = {
  HOMEWORK: "Uy vazifasi",
  QUIZ: "Test (avtomatik)",
  PROJECT: "Loyiha",
  EXAM: "Nazorat ishi",
} as const;

export const GRADE_KINDS = {
  DAILY: "Kundalik",
  HOMEWORK: "Uy vazifasi",
  TEST: "Test",
  EXAM: "Nazorat",
  QUARTER: "Chorak",
} as const;

export const AUDIENCES = {
  ALL: "Hammaga",
  PARENTS: "Ota-onalarga",
  TEACHERS: "O'qituvchilarga",
  STUDENTS: "O'quvchilarga",
  CLASS: "Bitta sinfga",
} as const;
