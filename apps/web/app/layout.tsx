import { isLanguage, LANGUAGES } from "@vakta/core";
import type { Metadata, Viewport } from "next";
import { Figtree, Mukta, Tiro_Devanagari_Hindi } from "next/font/google";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { ApiProvider } from "@/components/api";
import { LanguageProvider } from "@/components/language";
import { isRehearsal } from "@/lib/rehearse";
import "./globals.css";

// One serif for headings in both scripts. Body text uses Figtree, and Mukta for Hindi letters.
const display = Tiro_Devanagari_Hindi({ subsets: ["latin", "devanagari"], weight: "400", variable: "--display" });
const latin = Figtree({ subsets: ["latin"], variable: "--latin" });
const hindi = Mukta({ subsets: ["devanagari"], weight: ["400", "500", "600"], variable: "--hindi" });

export const metadata: Metadata = {
  title: { default: "Vakta: the phone call you keep putting off", template: "%s | Vakta" },
  description: "Say what you need in Hindi or English. Vakta phones the person, talks in their language, and tells you what they said.",
  applicationName: "Vakta",
  openGraph: { siteName: "Vakta", type: "website" },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#FAFAF9" };

export default async function Layout({ children }: { children: ReactNode }) {
  const saved = (await cookies()).get("language")?.value;
  const language = isLanguage(saved) ? saved : "en";
  return (
    <html lang={LANGUAGES[language].tag} className={`${display.variable} ${latin.variable} ${hindi.variable}`}>
      <body><ApiProvider rehearsal={isRehearsal()}><LanguageProvider initial={language}>{children}</LanguageProvider></ApiProvider></body>
    </html>
  );
}
