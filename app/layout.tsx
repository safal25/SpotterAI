import type { Metadata, Viewport } from "next";
import { Mukta, Teko } from "next/font/google";
import "./globals.css";

// Both families cover Latin and Devanagari, so Hinglish reads as one voice.
const mukta = Mukta({ variable: "--font-mukta", subsets: ["latin", "devanagari"], weight: ["400", "700"] });
const teko = Teko({ variable: "--font-teko", subsets: ["latin", "devanagari"], weight: ["500", "600"] });

export const metadata: Metadata = {
  title: { default: "SpotterAI", template: "%s | SpotterAI" },
  description: "A gym coach that plans your week, logs your sets by voice, and sets your next targets.",
};
export const viewport: Viewport = { themeColor: "#e8ebee", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${mukta.variable} ${teko.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
