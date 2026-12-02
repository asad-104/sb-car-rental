import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Arabic } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { dirFor, isLocale } from "@/i18n/locales";
import { tokens } from "@sb/ui/tokens";
import { RegisterServiceWorker } from "@/components/register-sw";
import "./globals.css";

// Apple devices render their own system font; everyone else gets self-hosted Inter (OFL). Never SF Pro.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const notoArabic = Noto_Sans_Arabic({ variable: "--font-arabic", subsets: ["arabic"], preload: false });

export const metadata: Metadata = {
  title: "SB Staff",
  applicationName: "SB Staff",
  robots: { index: false, follow: false },
  // iPhone "Add to Home Screen": open full-screen like an app, with this name under the icon.
  appleWebApp: { capable: true, title: "SB Staff", statusBarStyle: "default" },
  formatDetection: { telephone: false },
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

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const raw = await getLocale();
  const locale = isLocale(raw) ? raw : "en";

  return (
    <html
      lang={locale}
      dir={dirFor(locale)}
      className={`${inter.variable} ${notoArabic.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-bg text-ink">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
