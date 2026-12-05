import type { Metadata } from "next";
import { Gasoek_One, Geist_Mono, Nunito, Special_Gothic_Expanded_One } from "next/font/google";
import "./globals.css";

const accent = Gasoek_One({
  variable: "--font-gasoek",
  subsets: ["latin"],
  weight: "400",
});

const body = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
});

const display = Special_Gothic_Expanded_One({
  variable: "--font-gothic",
  subsets: ["latin"],
  weight: "400",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Dozi · Pay your suppliers in naira",
  description: "AI payout agent for Nigerian exporters: international USD₮ payments become naira for every supplier, within guardrails you control.",
  icons: { icon: "/logo.svg", apple: "/dozi.png" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${body.variable} ${accent.variable} ${geistMono.variable} ${display.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
