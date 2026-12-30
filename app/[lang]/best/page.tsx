import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IconArrow } from "@/components/ui/Icons";
import { ProductImage } from "@/components/ui/ProductImage";
import { ALLERGEN_SLUGS } from "@/lib/data/allergens";
import { allGuides, dataYear, type GuideData } from "@/lib/data/guides";
import { guideText } from "@/lib/guides/content";
import { isLocale, localePath, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createT, type TFunction } from "@/lib/i18n/t";
import { pageMeta } from "@/lib/meta";
import type { Species } from "@/lib/scoring/types";

export const revalidate = false;

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = createT(await getDictionary(lang));
  const year = dataYear();
  return pageMeta(lang, "/best", t("guides.indexMetaTitle", { year }), t("guides.indexMetaDescription"));
}

function GuideCard({ g, lang, t, year }: { g: GuideData; lang: Locale; t: TFunction; year: number }) {
  const text = guideText(lang, g.def.slug, { year, count: g.candidates });
  if (!text) return null;
  const first = g.top[0];
  return (
    <Link
      href={localePath(lang, `/best/${g.def.slug}`)}
      className="group flex h-full items-center gap-5 border-b border-line px-2 py-5 transition-colors hover:bg-stone/70"
    >
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-xl font-semibold leading-snug tracking-[-0.015em] text-ink group-hover:text-brand">{text.h1}</h3>
        <p className="mt-1 text-sm text-ink-soft">{text.card}</p>
        {first && (
          <p className="mt-2.5 font-sans text-xs tabular-nums text-ink-faint">
            {t("guides.topPick")} <span className="font-semibold text-ink">{first.brand}</span> · <span className="font-bold text-brand">{first.score}/100</span>
          </p>
        )}
        <span className="mt-2.5 inline-flex items-center gap-1.5 border-b border-ink pb-0.5 font-sans text-xs font-semibold text-ink group-hover:border-brand group-hover:text-brand">
          {t("guides.openList", { count: g.top.length })} <IconArrow className="h-3.5 w-3.5" />
        </span>
      </div>
      {first && (
        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-md bg-paper p-1.5" aria-hidden>
          <ProductImage ean={first.ean} image={first.image} hasImage={!!first.image} alt="" size={76} />
        </div>
      )}
    </Link>
  );
}

export default async function GuidesIndex({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  if (!isLocale(l)) notFound();
  const lang: Locale = l;
  const t = createT(await getDictionary(lang));
  const year = dataYear();
  const guides = (await allGuides()).filter((g) => g.top.length > 0);
  const section = (sp: Species, title: string) => (
    <section aria-labelledby={`${sp}-h`} className="mt-14">
      <h2 id={`${sp}-h`} className="border-b-[1.5px] border-rule pb-3 font-display text-2xl font-bold tracking-[-0.02em] text-ink">{title}</h2>
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-x-8 md:grid-cols-2">
        {guides
          .filter((g) => g.def.species === sp)
          .map((g) => (
            <li key={g.def.slug}><GuideCard g={g} lang={lang} t={t} year={year} /></li>
          ))}
      </ul>
    </section>
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-12 pt-12 sm:px-6 lg:px-14 lg:pt-16">
      <header className="border-b border-line pb-8">
        <h1 className="font-display text-4xl font-bold leading-[1.04] tracking-[-0.03em] text-ink sm:text-5xl lg:text-6xl">{t("guides.indexTitle")}</h1>
        <p className="mt-3 max-w-3xl text-lg leading-relaxed text-ink-soft">{t("guides.indexIntro")}</p>
      </header>
      {section("cat", t("guides.forCats"))}
      {section("dog", t("guides.forDogs"))}

      <section aria-labelledby="allergen-guides-h" className="mt-16 border-t border-line pt-10">
        <h2 id="allergen-guides-h" className="font-display text-2xl font-bold tracking-[-0.02em] text-ink">
          {t("allergenPages.indexTitle")}
        </h2>
        <p className="mt-1.5 max-w-3xl font-sans text-sm leading-relaxed text-ink-soft">
          {t("allergenPages.indexSubtitle")}
        </p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          {ALLERGEN_SLUGS.map((slug) => (
            <Link
              key={slug}
              href={localePath(lang, `/foods/without/${slug}`)}
              prefetch={false}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-cream px-4 py-2 font-sans text-sm font-semibold text-ink transition hover:border-brand hover:bg-brand-soft/60 hover:text-brand-deep"
            >
              <span>{t("finder.without")} {t(`allergen.${slug}`).toLowerCase()}</span>
              <IconArrow className="h-3.5 w-3.5 text-brand" />
            </Link>
          ))}
        </div>
      </section>

      <p className="mt-12 max-w-3xl font-sans text-xs leading-relaxed text-ink-faint">
        {t("guides.indexNote")}{" "}
        <Link href={localePath(lang, "/how-we-score")} className="underline hover:text-ink">{t("home.howScore")}</Link>
      </p>
    </div>
  );
}
