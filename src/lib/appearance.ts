// Ko'rinish sozlamalari: mavzu, palitra, shisha va menyu joylashuvi.
// Brauzerda (localStorage) saqlanadi — har bir foydalanuvchi o'z qurilmasida o'zi tanlaydi.

export type ThemeMode = "light" | "dark" | "system";
export type Glass = "frost" | "milk" | "clear";
export type Layout = "top" | "side" | "dock";
export type Appearance = { theme: ThemeMode; palette: string; glass: Glass; layout: Layout; collapsed: boolean };

export const APPEARANCE_KEY = "maktab-lms:appearance";
export const DEFAULT_APPEARANCE: Appearance = { theme: "light", palette: "zafar", glass: "frost", layout: "top", collapsed: false };

export const PALETTES = [
  { key: "zafar", label: "Zafar", hint: "Yashil · sariq (brend)", p: "#2eb43f", s: "#f6cb16" },
  { key: "gold", label: "Oltin", hint: "Sariq · yashil", p: "#ca9a04", s: "#2eb43f" },
  { key: "lagoon", label: "Laguna", hint: "Firuza · havorang", p: "#14b8a6", s: "#38bdf8" },
  { key: "sapphire", label: "Safir", hint: "Chuqur ko'k", p: "#3b6cf6", s: "#22d3ee" },
  { key: "reef", label: "Marjon", hint: "Firuza · pushti", p: "#0fb5a0", s: "#fb7185" },
  { key: "ruby", label: "Yoqut", hint: "Qizil · to'q sariq", p: "#e11d48", s: "#fb923c" },
  { key: "ember", label: "Olov", hint: "To'q sariq", p: "#ea580c", s: "#facc15" },
  { key: "amethyst", label: "Ametist", hint: "Binafsha", p: "#9333ea", s: "#f472b6" },
  { key: "peridot", label: "Peridot", hint: "Laym yashil", p: "#65a30d", s: "#2dd4bf" },
  { key: "onyx", label: "Oniks", hint: "Qora · fil suyagi", p: "#57534e", s: "#d6d3d1" },
] as const;

export const GLASSES: { key: Glass; label: string }[] = [
  { key: "frost", label: "Ayoz" },
  { key: "milk", label: "Sut" },
  { key: "clear", label: "Tiniq" },
];

/** <head> ichida sahifa chizilishidan oldin ishlaydi — "miltillash" bo'lmasligi uchun */
export const APPEARANCE_INIT = `(function(){try{var a=JSON.parse(localStorage.getItem(${JSON.stringify(APPEARANCE_KEY)})||"{}");var P=${JSON.stringify(Object.fromEntries(PALETTES.map((p) => [p.key, [p.p, p.s]])))};var t=a.theme||"light";if(t==="system")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";var d=document.documentElement;d.dataset.theme=t;d.dataset.glass=a.glass||"frost";var c=P[a.palette]||P.zafar;d.style.setProperty("--p",c[0]);d.style.setProperty("--s",c[1]);}catch(e){}})();`;

export function resolveTheme(t: ThemeMode): "light" | "dark" {
  if (t !== "system") return t;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyAppearance(a: Appearance) {
  const d = document.documentElement;
  const p = PALETTES.find((x) => x.key === a.palette) ?? PALETTES[0];
  d.dataset.theme = resolveTheme(a.theme);
  d.dataset.glass = a.glass;
  d.style.setProperty("--p", p.p);
  d.style.setProperty("--s", p.s);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", d.dataset.theme === "dark" ? "#04110e" : "#eef5f1");
}

export function loadAppearance(): Appearance {
  try {
    return { ...DEFAULT_APPEARANCE, ...JSON.parse(localStorage.getItem(APPEARANCE_KEY) || "{}") };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}
