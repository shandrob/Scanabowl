import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Schibsted_Grotesk, Source_Sans_3 } from "next/font/google";
import { notFound } from "next/navigation";
import "../globals.css";
import { SiteAnalytics } from "@/components/analytics/SiteAnalytics";
import { CompareTray } from "@/components/compare/CompareTray";
import { LocaleProvider } from "@/components/i18n/LocaleProvider";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { LOCALES, LOCALE_TAGS, alternateLanguages, isLocale, localePath } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createT } from "@/lib/i18n/t";
import { clampDescription } from "@/lib/meta";
import { SITE } from "@/lib/site";

const schibsted = Schibsted_Grotesk({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-schibsted", display: "swap" });
const sourceSans = Source_Sans_3({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-source-sans", display: "swap" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex-mono", display: "swap" });

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export const viewport: Viewport = { themeColor: "#1D5130", width: "device-width", initialScale: 1 };

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = createT(await getDictionary(lang));
  const description = clampDescription(t("meta.description"));
  return {
    metadataBase: new URL(SITE.url),
    title: { default: t("meta.title"), template: `%s | ScanABowl` },
    description,
    applicationName: "ScanABowl",
    alternates: { canonical: localePath(lang), languages: alternateLanguages() },
    openGraph: {
      type: "website",
      siteName: "ScanABowl",
      locale: LOCALE_TAGS[lang].replace("-", "_"),
      title: t("meta.title"),
      description,
      images: [{ url: "/og.png", width: 1200, height: 630, alt: "ScanABowl" }],
    },
    twitter: { card: "summary_large_image" },
    robots: { index: true, follow: true },
  };
}

export default async function RootLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const t = createT(dict);

  return (
    <html lang={LOCALE_TAGS[lang]} className={`${schibsted.variable} ${sourceSans.variable} ${plexMono.variable}`}>
      <body className="min-h-dvh">
        <LocaleProvider lang={lang}>
          <a href="#main" className="skip-link">
            {t("nav.skip")}
          </a>
          <Header />
          <main id="main">{children}</main>
          <Footer lang={lang} t={t} />
          <CompareTray />
        </LocaleProvider>
        <SiteAnalytics />
      </body>
    </html>
  );
}
