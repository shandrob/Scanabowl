import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Sections } from "@/components/ui/LongPage";
import { Rich } from "@/components/ui/Rich";
import { SupportBanner } from "@/components/ui/SupportBanner";
import { aboutStory } from "@/lib/about";
import { isLocale, localePath } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createRaw, createT } from "@/lib/i18n/t";
import { pageMeta } from "@/lib/meta";
import { safeJsonLd } from "@/lib/security";
import { SITE } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = createT(await getDictionary(lang));
  return pageMeta(lang, "/about", t("about.metaTitle"), t("about.metaDescription"));
}

export default async function AboutPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const t = createT(dict);
  const story = aboutStory(lang);
  const sections = createRaw(dict)("about.sections");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: t("about.title"),
    url: `${SITE.url}${localePath(lang, "/about")}`,
    mainEntity: { "@type": "Organization", name: "ScanABowl", url: SITE.url, logo: `${SITE.url}/logo.png`, email: SITE.email },
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-12 pt-10 sm:px-6 lg:px-14 lg:pt-14">
      <header className="border-b border-line pb-8">
        <h1 className="font-display text-4xl font-bold leading-[1.04] tracking-[-0.03em] text-ink sm:text-5xl lg:text-6xl">{t("about.title")}</h1>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-ink-soft"><Rich text={t("about.intro")} /></p>
      </header>

      {story && (
        <section aria-labelledby="story-h" className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-10 border-b border-line pb-12 md:grid-cols-[280px_minmax(0,1fr)] lg:gap-14">
          {story.photo ? (
            <Image src={story.photo} alt={story.photoAlt} width={480} height={600} unoptimized priority className="h-auto w-full max-w-[280px] rounded-[10px] object-cover" />
          ) : (
            <div className="hidden md:block">
              <Image src="/logo.png" alt="" width={240} height={240} className="rounded-[10px]" />
            </div>
          )}
          <div>
            <h2 id="story-h" className="font-display text-3xl font-bold tracking-[-0.02em] text-ink">{story.title}</h2>
            <div className="prose-scan mt-4" dangerouslySetInnerHTML={{ __html: story.html }} />
          </div>
        </section>
      )}

      <div className="prose-scan mt-12">
        <Sections sections={sections} />
      </div>

      <SupportBanner lang={lang} t={t} />

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
    </div>
  );
}
