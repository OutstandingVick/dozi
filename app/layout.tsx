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

const TITLE = "Dozi — settle your local suppliers locally in minutes";
const DESCRIPTION =
  "Dozi is an AI payout agent on Celo for Nigerian businesses that sell abroad. When a customer pays in dollars, Dozi converts on Textile FX and pays each supplier (tailor, fabric vendor, dispatch rider) in naira stablecoin, automatically.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.PUBLIC_URL ?? "https://dozi-navy.vercel.app"),
  title: TITLE,
  description: DESCRIPTION,
  icons: { icon: "/logo.svg", apple: "/dozi.png" },
  openGraph: { type: "website", siteName: "Dozi", title: TITLE, description: DESCRIPTION, url: "/", images: [{ url: "/dozi.png", alt: "Dozi" }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/dozi.png"] },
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
