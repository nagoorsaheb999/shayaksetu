import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Devanagari, Noto_Sans_Telugu } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { AppShell } from "@/components/shared/AppShell";
import type { AppLocale } from "@/i18n/request";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const notoDevanagari = Noto_Sans_Devanagari({
  variable: "--font-noto-devanagari",
  subsets: ["devanagari"],
  display: "swap",
});

const notoTelugu = Noto_Sans_Telugu({
  variable: "--font-noto-telugu",
  subsets: ["telugu"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Sahayak Setu — AI Emergency Bridge",
  description:
    "Turn messy emergency messages, photos, and voice notes into clear safety steps, verified Indian helplines, and shareable reports.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f766e",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = (await getLocale()) as AppLocale;
  const messages = await getMessages();
  const t = await getTranslations();

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${inter.variable} ${notoDevanagari.variable} ${notoTelugu.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <AppShell
            locale={locale}
            messages={{
              brandName: t("brand.name"),
              disclaimer: t("brand.disclaimer"),
              navHome: t("nav.home"),
              navReport: t("nav.report"),
              navAbout: t("nav.about"),
              navDashboard: t("nav.dashboard"),
              call112: t("nav.call112"),
              language: t("nav.language"),
              switchLanguageLabel: t("nav.switchLanguageLabel"),
              toggleTheme: t("nav.toggleTheme"),
              offlineBanner: t("common.offlineBanner"),
            }}
          >
            {children}
          </AppShell>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
