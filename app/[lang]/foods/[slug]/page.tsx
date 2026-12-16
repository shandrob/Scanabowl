import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CompareButton } from "@/components/compare/CompareButton";
import { Alternatives } from "@/components/product/Alternatives";
import { AnalysisTable } from "@/components/product/AnalysisTable";
import { IngredientsBlock } from "@/components/product/IngredientsBlock";
import { NutritionVisual } from "@/components/product/NutritionVisual";
import { OrderCard } from "@/components/product/OrderCard";
import { PersonalPanel } from "@/components/product/PersonalPanel";
import { ScorePanel } from "@/components/product/ScorePanel";
import { ShareFoodButton } from "@/components/product/ShareFoodButton";
import { ProductImage } from "@/components/ui/ProductImage";
import { detailToIndex } from "@/lib/data/index-entry";
import type { ImageCredit } from "@/lib/data/types";
import { brandPageSlug } from "@/lib/data/brands";
import { alternativesFor, benchmarks, getProduct, packVariantsFor, typeRank } from "@/lib/data/products";
import { guidesFor } from "@/lib/guides/defs";
import { GUIDE_TEXT } from "@/lib/guides/content";
import { alternateLanguages, isLocale, localePath, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createT, type TFunction } from "@/lib/i18n/t";
import { foodTypeLabel, speciesLabel, stageLabel } from "@/lib/labels";
import { clampDescription } from "@/lib/meta";
import { safeJsonLd } from "@/lib/security";
import { SITE } from "@/lib/site";

/**
 * Food data only changes when the site is deployed, so a rendered page is kept until the next deployment.
 * (A timed refresh re-stores ~12,000 pages again and again and burns through Vercel's ISR-write allowance.)
 */
export const revalidate = false;
/** Pages that were not pre-built are rendered on the first visit (and then cached). */
export const dynamicParams = true;

/** Pages are rendered on first visit and cached - no need to pre-build thousands of pages. */
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ lang: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLocale(lang)) return {};
  const p = await getProduct(slug);
  if (!p) return {};
  const t = createT(await getDictionary(lang));
  const title = p.score !== null ? t("product.metaTitle", { name: p.name, score: p.score }) : p.name;
  const description = clampDescription(
    t(p.score !== null ? "product.metaDescription" : "product.metaDescriptionNoScore", {
      name: p.name,
      brand: p.brand,
      score: p.score ?? 0,
      species: speciesLabel(t, p.species),
    }),
  );
  const path = `/foods/${slug}`;
  return {
    title,
    description,
    alternates: { canonical: localePath(lang, path), languages: alternateLanguages(path) },
    openGraph: { title, description },
  };
}

export default async function ProductPage({ params }: Props) {
  const { lang: l, slug } = await params;
  if (!isLocale(l)) notFound();
  const lang: Locale = l;
  const p = await getProduct(slug);
  if (!p) notFound();
  const t = createT(await getDictionary(lang));
  const [alternatives, brandSlug, rank, bench, variants] = await Promise.all([
    alternativesFor(p),
    brandPageSlug(p.brand),
    typeRank(p),
    benchmarks(p),
    packVariantsFor(p),
  ]);
  const entry = detailToIndex(p);
  const guides = guidesFor(p);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        name: p.name,
        brand: { "@type": "Brand", name: p.brand },
        ...(p.ean && p.ean.length === 13 ? { gtin13: p.ean } : {}),
        ...(p.image ? { image: `${SITE.url}${p.image}` } : {}),
        category: speciesLabel(t, p.species, true),
        description: t("product.jsonLdDescription", { name: p.name, brand: p.brand }),
        url: `${SITE.url}${localePath(lang, `/foods/${slug}`)}`,
        ...(p.price !== undefined && p.price > 0
          ? {
              offers: {
                "@type": "Offer",
                priceCurrency: "EUR",
                price: p.price.toFixed(2),
                availability: "https://schema.org/InStock",
                url: `${SITE.url}${localePath(lang, `/foods/${slug}`)}`,
              },
            }
          : {}),
        ...(p.score !== null
          ? {
              review: {
                "@type": "Review",
                author: { "@type": "Organization", name: "ScanABowl", url: SITE.url },
                reviewRating: { "@type": "Rating", ratingValue: p.score, bestRating: 100, worstRating: 0 },
              },
            }
          : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: t("nav.foods"), item: `${SITE.url}${localePath(lang, "/foods")}` },
          ...(brandSlug
            ? [{ "@type": "ListItem", position: 2, name: p.brand, item: `${SITE.url}${localePath(lang, `/foods/brand/${brandSlug}`)}` }]
            : []),
          { "@type": "ListItem", position: brandSlug ? 3 : 2, name: p.name, item: `${SITE.url}${localePath(lang, `/foods/${slug}`)}` },
        ],
      },
    ],
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-8 pt-8 sm:px-6">
      <nav aria-label={t("common.breadcrumb")} className="font-sans text-xs text-ink-faint">
        <ol className="flex flex-wrap items-center gap-2">
          <li><Link href={localePath(lang)} className="hover:text-ink hover:underline">{t("nav.home")}</Link></li>
          <li aria-hidden>/</li>
          <li><Link href={`${localePath(lang, "/foods")}?species=${p.species}`} className="hover:text-ink hover:underline">{speciesLabel(t, p.species, true)}</Link></li>
          <li aria-hidden>/</li>
          {brandSlug && (
            <>
              <li><Link href={localePath(lang, `/foods/brand/${brandSlug}`)} className="hover:text-ink hover:underline">{p.brand}</Link></li>
              <li aria-hidden>/</li>
            </>
          )}
          <li className="max-w-[16rem] truncate text-ink-soft" aria-current="page">{p.name}</li>
        </ol>
      </nav>

      {/* Product Header */}
      <header className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-center">
        <div className="h-40 w-40 shrink-0 overflow-hidden rounded-2xl border border-line bg-paper p-2 shadow-card">
          <ProductImage ean={p.ean} image={p.image} hasImage={!!p.image} alt={p.name} size={200} priority />
        </div>
        {p.imageCredit && (
          <p className="-mt-3 font-sans text-xs text-ink-faint sm:hidden">
            <PhotoCredit credit={p.imageCredit} t={t} />
          </p>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-sans text-xs font-semibold text-brand">
            {brandSlug ? (
              <Link href={localePath(lang, `/foods/brand/${brandSlug}`)} prefetch={false} title={t("brandPages.moreFromBrand", { brand: p.brand })} className="hover:underline">
                {p.brand}
              </Link>
            ) : (
              p.brand
            )}
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">{p.name}</h1>
          <ul className="mt-3 flex flex-wrap gap-2 font-sans text-xs text-ink-soft">
            <li className="rounded-full border border-line bg-paper px-3 py-1">{speciesLabel(t, p.species)}</li>
            <li className="rounded-full border border-line bg-paper px-3 py-1">{foodTypeLabel(t, p.foodType)}</li>
            <li className="rounded-full border border-line bg-paper px-3 py-1">{stageLabel(t, p.lifeStage, p.species)}</li>
            {p.grainFree && <li className="rounded-full bg-brand-soft px-3 py-1 font-medium text-brand-deep">{t("common.grainFree")}</li>}
            {p.pack && <li className="rounded-full border border-line bg-paper px-3 py-1">{p.pack}</li>}
            {p.ean && <li className="rounded-full border border-line bg-paper px-3 py-1 tabular-nums text-ink-faint">EAN {p.ean}</li>}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <CompareButton id={p.id} species={p.species} />
            <ShareFoodButton name={p.name} score={p.score} url={`${SITE.url}${localePath(lang, `/foods/${slug}`)}`} />
          </div>
          {variants.length > 1 && (
            <div className="mt-4">
              <p className="font-sans text-xs font-semibold text-ink-soft">{t("product.packSizesTitle")}</p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {variants.map((v) => {
                  const perKgStr = v.perKg !== null ? v.perKg.toFixed(2).replace(".", lang === "en" ? "." : ",") : null;
                  return (
                    <Link
                      key={v.id}
                      href={localePath(lang, `/foods/${v.slug}`)}
                      prefetch={false}
                      aria-current={v.current ? "page" : undefined}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-sans text-xs font-semibold tabular-nums transition ${
                        v.current
                          ? "border-brand bg-brand text-white shadow-sm"
                          : "border-[#E2DDD5] bg-paper text-ink hover:border-brand-mid hover:bg-brand-soft hover:text-brand-deep"
                      }`}
                    >
                      <span>{v.pack}</span>
                      {perKgStr && (
                        <span className={v.current ? "text-white/90" : "text-ink-faint"}>
                          · {t("order.perKg", { price: perKgStr })}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
          {p.imageCredit && (
            <p className="mt-2 hidden font-sans text-xs text-ink-faint sm:block">
              <PhotoCredit credit={p.imageCredit} t={t} />
            </p>
          )}
        </div>
      </header>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-8">
          {p.score !== null && <PersonalPanel entry={entry} species={p.species} ingredientsText={p.ingredientsText} price={p.price} />}
          <ScorePanel p={p} t={t} lang={lang} rank={rank} />

          {/* Mobile Quick Jump to Portions, Shop Prices & Alternatives */}
          <div className="grid grid-cols-2 gap-2.5 lg:hidden">
            <a
              href="#order-section"
              className="flex items-center justify-center rounded-xl border border-brand/25 bg-brand-soft/60 px-3 py-2.5 text-center font-sans text-xs font-semibold text-brand-deep transition hover:bg-brand-soft"
            >
              {t("product.mobileJumpOrder")} ↓
            </a>
            {alternatives.length > 0 && (
              <a
                href="#alternatives"
                className="flex items-center justify-center rounded-xl border border-[#E2DDD5] bg-paper px-3 py-2.5 text-center font-sans text-xs font-semibold text-ink shadow-sm transition hover:border-brand-mid"
              >
                {t("product.mobileJumpAlt")} ↓
              </a>
            )}
          </div>

          {/* Ingredient Transparency Card */}
          <section aria-labelledby="ingr-h" className="rounded-2xl border border-line bg-paper p-6 shadow-card sm:p-8">
            <h2 id="ingr-h" className="font-display text-2xl font-semibold tracking-tight text-ink">{t("product.ingredientsTitle")}</h2>
            <div className="mt-4"><IngredientsBlock p={p} t={t} lang={lang} /></div>
          </section>

          {/* Guaranteed Analysis & Dry Matter Card */}
          <section aria-labelledby="an-h" className="rounded-2xl border border-line bg-paper p-6 shadow-card sm:p-8">
            <h2 id="an-h" className="font-display text-2xl font-semibold tracking-tight text-ink">{t("product.analysisTitle")}</h2>
            {p.nutrition && <div className="mt-4"><NutritionVisual p={p} bench={bench} lang={lang} t={t} /></div>}
            <div className="mt-6"><AnalysisTable p={p} t={t} /></div>
          </section>
        </div>

        <aside className="space-y-6 lg:self-start">
          <div id="order-section" className="scroll-mt-24">
            <OrderCard
              ean={p.ean}
              name={p.name}
              brand={p.brand}
              pack={p.pack}
              price={p.price}
              bolUrl={p.bolUrl}
              zooplusUrl={p.zooplusUrl}
              species={p.species}
              foodType={p.foodType}
              kcalPer100g={p.nutrition?.kcalPer100g ?? null}
            />
          </div>
          <Alternatives candidates={alternatives} species={p.species} currentScore={p.score} currentId={p.id} />
          <section className="rounded-2xl border border-line bg-paper p-5 text-sm text-ink-soft shadow-card">
            <h2 className="font-sans text-xs font-semibold text-ink">{t("product.dataTitle")}</h2>
            <p className="mt-2 leading-relaxed">{t(p.source === "brand" ? "product.dataBrand" : p.source === "scraped" ? "product.dataScraped" : "product.dataPack")}</p>
            <p className="mt-2">
              <Link href={`${localePath(lang, "/suggest")}?report=${encodeURIComponent(p.ean || p.id)}&name=${encodeURIComponent(p.name)}`} className="font-sans font-semibold text-brand hover:underline">
                {t("product.reportError")} →
              </Link>
            </p>
          </section>
          {guides.length > 0 && (
            <section className="rounded-2xl border border-line bg-paper p-5 text-sm shadow-card">
              <h2 className="font-sans text-xs font-semibold text-ink">{t("guides.onFoodPage")}</h2>
              <ul className="mt-2 space-y-1.5">
                {guides.map((g) => (
                  <li key={g.slug}>
                    <Link href={localePath(lang, `/best/${g.slug}`)} className="font-semibold text-brand hover:underline">{GUIDE_TEXT[lang][g.slug]?.h1}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <p className="font-sans text-xs leading-relaxed text-ink-faint">{t("product.disclaimer")}</p>
        </aside>
      </div>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
    </div>
  );
}

/** Credit required by the licence of photos from open sources (e.g. Open Pet Food Facts, CC BY-SA 3.0). */
function PhotoCredit({ credit, t }: { credit: ImageCredit; t: TFunction }) {
  const [before, after] = t("product.photoCredit", { license: credit.license }).split("{source}");
  const safeCreditUrl = credit.url && /^https:\/\//i.test(credit.url) ? credit.url : null;
  return (
    <>
      {before}
      {safeCreditUrl ? (
        <a href={safeCreditUrl} rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">{credit.source}</a>
      ) : (
        credit.source
      )}
      {after}
    </>
  );
}
