import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HeroPetsIllustration } from "@/components/home/HeroPetsIllustration";
import { HomeFourAnswers, type FourAnswerItem } from "@/components/home/HomeFourAnswers";
import { SearchBox } from "@/components/foods/SearchBox";
import { Rich } from "@/components/ui/Rich";
import { ScoreBlock, ScoreRuler } from "@/components/ui/ScoreBlock";
import { listPosts } from "@/lib/blog";
import { HERO_EXAMPLES, popularBrands } from "@/lib/data/popular";
import { allProducts, getProduct, productCounts, topProducts } from "@/lib/data/products";
import { LOCALE_TAGS, alternateLanguages, isLocale, localePath } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createRaw, createT } from "@/lib/i18n/t";
import { foodTypeLabel, speciesLabel } from "@/lib/labels";
import { safeJsonLd } from "@/lib/security";
import { SITE } from "@/lib/site";

export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = createT(await getDictionary(lang));
  return {
    title: { absolute: t("meta.title") },
    description: t("meta.description"),
    alternates: { canonical: localePath(lang), languages: alternateLanguages() },
  };
}

export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const t = createT(dict);
  const raw = createRaw(dict);

  const [counts, all, topDogs, topCats, popBrands, exHigh, exMid, exLow] = await Promise.all([
    productCounts(),
    allProducts(),
    topProducts("dog", 4),
    topProducts("cat", 8),
    popularBrands(14),
    getProduct(HERO_EXAMPLES[2].slug),
    getProduct(HERO_EXAMPLES[1].slug),
    getProduct(HERO_EXAMPLES[0].slug),
  ]);

  const allList = [...all.dog, ...all.cat];
  const totalCount = allList.length;
  const scoredCount = allList.filter((p) => p.score !== null).length;

  const ledgerProducts = [exHigh, exMid, exLow].filter((p): p is NonNullable<typeof p> => Boolean(p && p.score !== null));
  const wetFeature = topCats.find((p) => p.foodType === "wet" && p.image) ?? topCats.find((p) => p.foodType === "wet") ?? topCats[0];
  const dryFeature =
    topCats.find((p) => p.foodType === "dry" && p.image && p.score !== null) ??
    topDogs.find((p) => p.foodType === "dry" && p.image && p.score !== null) ??
    topCats[0];

  const posts = listPosts(lang).slice(0, 4);
  const leadPost = posts[0];
  const sidePosts = posts.slice(1, 4);
  const faq = raw<Array<{ q: string; a: string }>>("home.faq");

  const dryProteinDm = dryFeature?.nutrition?.dm.protein;
  const dryFatDm = dryFeature?.nutrition?.dm.fat;
  const dryKcal = dryFeature?.nutrition?.kcalPer100g;
  const dryScore = dryFeature?.score ?? 84;
  const fmtDate = (d: Date) =>
    d.toLocaleDateString(LOCALE_TAGS[lang], { year: "numeric", month: "short", day: "numeric" });

  const fourAnswers: FourAnswerItem[] = [
    {
      id: "nutrition",
      label: t("home.v2.tabNutrition"),
      bigValue: dryProteinDm ? `${dryProteinDm.toFixed(1)}%` : `${dryScore}/100`,
      headline: t("home.v2.ansNutritionHead", { score: dryScore }),
      detail: t("home.v2.ansNutritionBody", {
        fat: dryFatDm ? `${dryFatDm.toFixed(1)}%` : "—",
        kcal: dryKcal ? `${Math.round(dryKcal)}` : "—",
      }),
    },
    {
      id: "ingredients",
      label: t("home.v2.tabIngredients"),
      bigValue: `${dryScore}/100`,
      headline: t("home.v2.ansIngredientsHead"),
      detail: t("home.v2.ansIngredientsBody"),
    },
    {
      id: "portion",
      label: t("home.v2.tabPortion"),
      bigValue: "46 g",
      headline: t("home.v2.ansPortionHead"),
      detail: t("home.v2.ansPortionBody"),
    },
    {
      id: "cost",
      label: t("home.v2.tabCost"),
      bigValue: "€0,52",
      headline: t("home.v2.ansCostHead"),
      detail: t("home.v2.ansCostBody"),
    },
  ];

  const faqLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", name: "ScanABowl", url: SITE.url, logo: `${SITE.url}/logo.png`, email: SITE.email },
      {
        "@type": "WebSite",
        name: "ScanABowl",
        url: `${SITE.url}${localePath(lang)}`,
        inLanguage: LOCALE_TAGS[lang],
        potentialAction: {
          "@type": "SearchAction",
          target: `${SITE.url}${localePath(lang, "/foods")}?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: faq.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a.replace(/\*\*|\[([^\]]+)\]\([^)]+\)/g, "$1") },
        })),
      },
    ],
  };

  return (
    <>
      {/* 1. Full-Bleed Forest Poster Hero */}
      <section className="w-full bg-brand text-[#F7F4EA]">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center px-4 py-14 sm:px-6 lg:min-h-[640px] lg:justify-center lg:px-14 lg:py-16">
          <h1 className="flex flex-col items-center justify-center gap-4 text-center lg:flex-row lg:items-end lg:gap-6">
            <span className="font-display text-5xl font-extrabold uppercase leading-[0.9] tracking-[-0.035em] text-[#F7F4EA] sm:text-6xl lg:pb-4 lg:text-right lg:text-[96px] xl:text-[112px]">
              {t("home.v2.heroLeft1")}
              <br />
              {t("home.v2.heroLeft2")}
            </span>
            <HeroPetsIllustration className="h-auto w-[230px] shrink-0 sm:w-[290px] lg:w-[360px]" />
            <span className="font-display text-5xl font-extrabold uppercase leading-[0.9] tracking-[-0.035em] text-[#F7F4EA] sm:text-6xl lg:pb-4 lg:text-left lg:text-[96px] xl:text-[112px]">
              {t("home.v2.heroRight1")}
              <br />
              {t("home.v2.heroRight2")}
            </span>
          </h1>

          <div className="mt-9 w-full max-w-[720px] text-ink">
            <SearchBox />
          </div>

          <p className="mt-4 text-center font-sans text-sm text-[#C7DBCE] tabular-nums sm:text-[15px]">
            {t("home.v2.heroCount", {
              total: totalCount.toLocaleString(lang),
              scored: scoredCount.toLocaleString(lang),
            })}
          </p>
        </div>
      </section>

      {/* 2. Live Score Ledger */}
      {ledgerProducts.length > 0 && (
        <section className="mx-auto max-w-[1440px] px-4 pt-14 sm:px-6 lg:px-14 lg:pt-20" aria-labelledby="ledger-h">
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-b-[1.5px] border-rule pb-4">
            <h2 id="ledger-h" className="font-display text-sm font-bold text-ink sm:text-[15px]">
              {t("home.v2.ledgerTitle")}
            </h2>
            <Link
              href={localePath(lang, "/foods")}
              className="border-b-[1.5px] border-ink pb-0.5 text-sm font-semibold text-ink transition hover:border-brand hover:text-brand"
            >
              {t("home.v2.ledgerAll", { scored: scoredCount.toLocaleString(lang) })} →
            </Link>
          </div>

          <ul className="divide-y divide-line">
            {ledgerProducts.map((p) => {
              const sc = p.score ?? 0;
              const dmProt = p.nutrition?.dm.protein;
              const kcal = p.nutrition?.kcalPer100g;
              return (
                <li key={p.slug}>
                  <Link
                    href={localePath(lang, `/foods/${p.slug}`)}
                    prefetch={false}
                    className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-4 py-4 transition-colors hover:bg-stone/70 sm:px-2 lg:grid-cols-[64px_minmax(0,1.7fr)_minmax(0,1fr)_200px_64px] lg:gap-6"
                  >
                    <div className="flex h-16 w-14 items-center justify-center rounded bg-paper p-1">
                      {p.image ? (
                        <Image src={p.image} alt={p.name} width={48} height={56} className="max-h-14 w-auto object-contain" />
                      ) : (
                        <span className="text-xs font-semibold text-ink-faint">{p.brand.slice(0, 2)}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-ink-faint sm:text-sm">
                        {p.brand} · {foodTypeLabel(t, p.foodType)} · {speciesLabel(t, p.species)}
                      </p>
                      <p className="truncate font-display text-lg font-semibold tracking-[-0.015em] text-ink sm:text-[21px]">
                        {p.name}
                      </p>
                    </div>
                    <div className="hidden text-sm tabular-nums text-ink-soft lg:block">
                      {dmProt ? `${dmProt.toFixed(1)}% ${t("compare.protein").toLowerCase()} DM` : ""}
                      {dmProt && kcal ? " · " : ""}
                      {kcal ? `${Math.round(kcal)} kcal` : ""}
                    </div>
                    <div className="hidden lg:block">
                      <ScoreRuler score={sc} />
                    </div>
                    <div className="justify-self-end">
                      <ScoreBlock score={sc} ariaLabel={`${sc} / 100`} />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* 3. The Dry-Matter Story (Armonia 12-col Asymmetric Grid — zero founder photo) */}
      <section className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-14 lg:pt-32" aria-labelledby="dm-h">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start lg:gap-6">
          <div className="flex h-[320px] flex-col items-center justify-center rounded-[10px] bg-stone p-8 lg:col-span-4 lg:h-[380px]">
            {wetFeature?.image ? (
              <Image
                src={wetFeature.image}
                alt={wetFeature.name}
                width={220}
                height={250}
                className="max-h-[240px] w-auto object-contain"
              />
            ) : (
              <span className="font-display text-3xl font-bold text-brand-deep">~80% H₂O</span>
            )}
            <p className="mt-4 text-sm text-ink-faint">{t("home.v2.dmWetCaption")}</p>
          </div>

          <div className="lg:col-span-4 lg:px-2 lg:pt-2">
            <h2 id="dm-h" className="font-display text-3xl font-semibold leading-[1.06] tracking-[-0.028em] text-ink sm:text-4xl lg:text-[44px]">
              {t("home.v2.dmTitle")}
            </h2>
            <p className="mt-5 text-base leading-relaxed text-ink-soft sm:text-lg">{t("home.v2.dmBody")}</p>
            <div className="mt-6">
              <Link
                href={localePath(lang, "/how-we-score")}
                className="inline-flex items-center gap-1.5 border-b-[1.5px] border-ink pb-0.5 text-base font-semibold text-ink transition hover:border-brand hover:text-brand"
              >
                {t("home.v2.dmLink")} →
              </Link>
            </div>
          </div>

          <div className="flex h-[360px] flex-col items-center justify-center rounded-[10px] bg-stone p-8 lg:col-span-4 lg:h-[520px]">
            {dryFeature?.image ? (
              <Image
                src={dryFeature.image}
                alt={dryFeature.name}
                width={260}
                height={360}
                className="max-h-[360px] w-auto object-contain"
              />
            ) : (
              <span className="font-display text-3xl font-bold text-brand-deep">~8% H₂O</span>
            )}
            <p className="mt-4 text-sm text-ink-faint">{t("home.v2.dmDryCaption")}</p>
          </div>

          <div className="grid grid-cols-1 gap-6 border-t border-line pt-6 sm:grid-cols-2 lg:col-span-8 lg:-mt-28">
            <div>
              <p className="font-display text-sm font-bold text-ink">{t("type.wet")}</p>
              <p className="mt-1 text-base tabular-nums text-ink-soft">
                <Rich text={t("home.v2.dmWetFact")} />
              </p>
            </div>
            <div>
              <p className="font-display text-sm font-bold text-ink">{t("type.dry")}</p>
              <p className="mt-1 text-base tabular-nums text-ink-soft">
                <Rich text={t("home.v2.dmDryFact")} />
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. One Food, Four Answers */}
      {dryFeature && (
        <section className="mx-auto max-w-[1440px] px-4 py-20 sm:px-6 lg:px-14 lg:py-32" aria-labelledby="answers-h">
          <h2 id="answers-h" className="mb-10 font-display text-3xl font-semibold tracking-[-0.028em] text-ink sm:text-4xl lg:text-[48px]">
            {t("home.v2.answersTitle")}
          </h2>
          <HomeFourAnswers
            productName={dryFeature.name}
            productBrand={dryFeature.brand}
            productSlug={dryFeature.slug}
            imageSrc={dryFeature.image}
            items={fourAnswers}
          />
        </section>
      )}

      {/* 5. Pet Profile Band — Full-Bleed Forest-Deep with Hobbe-style Organic CTA */}
      <section className="w-full bg-brand-deep text-[#F7F4EA]" aria-labelledby="pet-band-h">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 lg:min-h-[420px] lg:grid-cols-12 lg:gap-6 lg:px-14 lg:py-20">
          <div className="lg:col-span-6">
            <h2 id="pet-band-h" className="max-w-lg font-display text-3xl font-bold leading-[1.04] tracking-[-0.03em] sm:text-4xl lg:text-[48px]">
              {t("home.v2.petBandTitle")}
            </h2>
            <div className="mt-7">
              <Link
                href={localePath(lang, "/my-pet")}
                className="inline-flex items-center gap-2.5 bg-[#F7F4EA] px-7 py-4 font-display text-base font-extrabold text-brand-deep transition hover:bg-cream"
                style={{ borderRadius: "26px 22px 28px 20px / 22px 28px 20px 26px" }}
              >
                {t("home.v2.petBandCta")} →
              </Link>
            </div>
          </div>

          <div className="border-t border-[#F7F4EA]/25 lg:col-span-5 lg:col-start-8">
            <div className="flex items-baseline justify-between gap-4 border-b border-[#F7F4EA]/25 py-6">
              <div>
                <p className="font-display text-xl font-bold">Dashi</p>
                <p className="text-sm text-[#B8CEBF]">{t("home.v2.petEx1Sub")}</p>
              </div>
              <div className="text-right tabular-nums">
                <p className="font-display text-2xl font-bold">46 g / {t("home.v2.day")}</p>
                <p className="text-sm text-[#B8CEBF]">196 kcal</p>
              </div>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-b border-[#F7F4EA]/25 py-6">
              <div>
                <p className="font-display text-xl font-bold">Milo</p>
                <p className="text-sm text-[#B8CEBF]">{t("home.v2.petEx2Sub")}</p>
              </div>
              <div className="text-right tabular-nums">
                <p className="font-display text-2xl font-bold">50 g / {t("home.v2.day")}</p>
                <p className="text-sm text-[#B8CEBF]">214 kcal</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Journal (AgriNova Rhythm, Zero Cards) */}
      {leadPost && (
        <section className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-14 lg:pt-28" aria-labelledby="journal-h">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="journal-h" className="font-display text-3xl font-semibold tracking-[-0.028em] text-ink sm:text-4xl lg:text-[48px]">
              {t("nav.blog")}
            </h2>
            <Link
              href={localePath(lang, "/blog")}
              className="border-b-[1.5px] border-ink pb-0.5 text-base font-semibold text-ink transition hover:border-brand hover:text-brand"
            >
              {t("home.allPosts")} →
            </Link>
          </div>

          <div className="mt-9 grid grid-cols-1 gap-10 lg:grid-cols-12">
            <article className="lg:col-span-7">
              <Link href={localePath(lang, `/blog/${leadPost.slug}`)} className="group block">
                <div className="overflow-hidden rounded-[10px] bg-stone">
                  {leadPost.cover ? (
                    <Image
                      src={leadPost.cover}
                      alt={leadPost.title}
                      width={820}
                      height={460}
                      className="aspect-[16/9] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="flex aspect-[16/9] items-center justify-center bg-stone text-ink-faint">ScanABowl</div>
                  )}
                </div>
                <p className="mt-4 text-sm text-ink-faint">{fmtDate(leadPost.date)}</p>
                <h3 className="mt-1.5 font-display text-2xl font-semibold leading-tight tracking-[-0.02em] text-ink group-hover:text-brand sm:text-3xl">
                  {leadPost.title}
                </h3>
                <p className="mt-2.5 max-w-2xl text-base leading-relaxed text-ink-soft">{leadPost.description}</p>
              </Link>
            </article>

            <div className="border-t border-line lg:col-span-5">
              {sidePosts.map((post) => (
                <article key={post.slug} className="border-b border-line py-6">
                  <Link href={localePath(lang, `/blog/${post.slug}`)} className="group block">
                    <p className="text-sm text-ink-faint">{fmtDate(post.date)}</p>
                    <h3 className="mt-1.5 font-display text-xl font-semibold leading-snug tracking-[-0.015em] text-ink group-hover:text-brand sm:text-2xl">
                      {post.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-[15px] text-ink-soft">{post.description}</p>
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 7. FAQ & Quick Brand Index (Hairline Editorial) */}
      <section className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-14 lg:pt-28" aria-labelledby="faq-h">
        <div className="grid grid-cols-1 gap-10 border-t border-line pt-14 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 id="faq-h" className="font-display text-3xl font-semibold tracking-[-0.025em] text-ink">
              {t("home.faqTitle")}
            </h2>
            <p className="mt-3 text-base text-ink-soft">{t("home.popularSubtitle")}</p>
            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
              <Link href={localePath(lang, "/label-decoder")} className="border-b border-ink pb-0.5 text-ink hover:border-brand hover:text-brand">
                {t("nav.labelDecoder")} →
              </Link>
              <Link href={localePath(lang, "/brands")} className="border-b border-ink pb-0.5 text-ink hover:border-brand hover:text-brand">
                {t("nav.brands")} →
              </Link>
            </div>
          </div>

          <div className="divide-y divide-line border-t border-line lg:col-span-8">
            {faq.map((item) => (
              <details key={item.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-lg font-semibold text-ink">
                  <span>{item.q}</span>
                  <span aria-hidden="true" className="text-xl text-ink-faint transition-transform group-open:rotate-45">+</span>
                </summary>
                <div className="mt-3 max-w-2xl text-base leading-relaxed text-ink-soft">
                  <Rich text={item.a} />
                </div>
              </details>
            ))}
          </div>
        </div>

        <div className="mt-14 border-t border-line pt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h3 className="font-display text-sm font-bold text-ink">{t("home.popularBrandsHeading")}</h3>
            <Link href={localePath(lang, "/foods/brand")} className="text-sm font-semibold text-brand hover:underline">
              {t("nav.allBrands")} ({counts.brands}) →
            </Link>
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-soft">
            {popBrands.map((b) => (
              <li key={b.slug}>
                <Link href={localePath(lang, `/foods/brand/${b.slug}`)} prefetch={false} className="hover:text-ink hover:underline">
                  {b.name}
                  {b.avg !== null && <span className="ml-1 tabular-nums text-ink-faint">({b.avg})</span>}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(faqLd) }} />
      <span className="hidden">{SITE.name}</span>
    </>
  );
}
