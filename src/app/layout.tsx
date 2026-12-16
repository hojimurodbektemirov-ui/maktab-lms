import type { Metadata, Viewport } from "next";
import "./globals.css";
import { APPEARANCE_INIT } from "@/lib/appearance";

const school = process.env.NEXT_PUBLIC_SCHOOL_NAME ?? "Maktab";

export const metadata: Metadata = {
  title: { default: school, template: `%s · ${school}` },
  description: "Xususiy maktab uchun LMS va boshqaruv tizimi: darslar, baholar, davomat, to'lovlar, jadval va qabul.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#eef5f1",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="uz" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: APPEARANCE_INIT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Krub:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="font-sans">
        <div className="aurora" aria-hidden><span /><span /><span /></div>
        <div className="grain" aria-hidden />
        <div className="relative z-[1]">{children}</div>
      </body>
    </html>
  );
}
