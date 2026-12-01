import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { tokens } from "@sb/ui/tokens";
import { SiteFooter } from "./_components/site-footer";
import { SiteHeader } from "./_components/site-header";
import "./globals.css";

// Apple devices render their own system font; everyone else gets self-hosted Inter (OFL). Never SF Pro.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "SB Car Rental: 24-hour car rental in Malaysia", template: "%s · SB Car Rental" },
  description: "Pick your dates online, show your passport at the counter and pay in cash when you collect the car.",
  icons: { icon: { url: "/favicon.svg", type: "image/svg+xml" } },
  openGraph: {
    type: "website",
    title: "SB Car Rental: 24-hour car rental in Malaysia",
    description: "Cars by the day, with pick-up and return at any hour.",
  },
  // canonical: added once the domain is known.
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: tokens.color.light["bg-base"] },
    { media: "(prefers-color-scheme: dark)", color: tokens.color.dark["bg-base"] },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="flex min-h-dvh flex-col bg-bg text-ink">
        <SiteHeader />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
