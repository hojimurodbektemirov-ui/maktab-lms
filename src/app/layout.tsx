import type { Metadata, Viewport } from "next";
import "./globals.css";

const school = process.env.NEXT_PUBLIC_SCHOOL_NAME ?? "Maktab";

export const metadata: Metadata = {
  title: { default: school, template: `%s · ${school}` },
  description: "Xususiy maktab uchun LMS va boshqaruv tizimi: darslar, baholar, davomat, to'lovlar, jadval va qabul.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#2753e3",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="uz">
      <body className="font-sans">{children}</body>
    </html>
  );
}
