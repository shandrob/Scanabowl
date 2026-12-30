import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrandForm } from "@/components/forms/BrandForm";
import { IconAward, IconCheck, IconShield } from "@/components/ui/Icons";
import { Rich } from "@/components/ui/Rich";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createRaw, createT } from "@/lib/i18n/t";
import { pageMeta } from "@/lib/meta";
import { SITE } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = createT(await getDictionary(lang));
  return pageMeta(lang, "/brands", t("brands.metaTitle"), t("brands.metaDescription"));
}

export default async function BrandsPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const t = createT(dict);
  const raw = createRaw(dict);
  const steps = raw<string[]>("brands.steps");
  const promises = raw<string[]>("brands.promises");
  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-12 pt-10 sm:px-6 lg:px-14 lg:pt-14">
      <header className="border-b border-line pb-8">
        <h1 className="font-display text-4xl font-bold leading-[1.04] tracking-[-0.03em] text-ink sm:text-5xl lg:text-6xl">{t("brands.title")}</h1>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-ink-soft">{t("brands.intro")}</p>
      </header>

      <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="order-2 lg:order-1"><BrandForm /></div>
        <aside className="order-1 space-y-8 lg:order-2 lg:sticky lg:top-24 lg:self-start lg:border-l lg:border-line lg:pl-8">
          <section className="border-b border-line pb-6">
            <h2 className="font-display text-xl font-bold tracking-tight text-ink">{t("brands.howTitle")}</h2>
            <ol className="mt-4 space-y-3">
              {steps.map((s, i) => (
                <li key={i} className="flex gap-3 text-sm text-ink-soft">
                  <span className="font-display text-sm font-bold tabular-nums text-brand">{String(i + 1).padStart(2, "0")}</span>
                  <Rich text={s} />
                </li>
              ))}
            </ol>
          </section>
          <section className="border-b border-line pb-6">
            <h2 className="font-display text-xl font-bold tracking-tight text-ink">{t("brands.csvTitle")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft"><Rich text={t("brands.csvText")} /></p>
            <a
              href="/scanabowl-brand-template.csv"
              download="scanabowl-brand-template.csv"
              className="mt-4 inline-flex w-full items-center justify-center rounded-md border border-rule bg-transparent px-4 py-2.5 font-sans text-sm font-semibold text-ink transition hover:bg-stone"
            >
              {t("brands.csvButton")}
            </a>
          </section>
          <section className="rounded-md bg-stone/70 p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold tracking-tight text-ink"><IconShield className="h-5 w-5 text-brand" />{t("brands.promiseTitle")}</h2>
            <ul className="mt-4 space-y-3">
              {promises.map((s, i) => (
                <li key={i} className="flex gap-2.5 text-sm text-ink"><IconCheck className="mt-0.5 h-5 w-5 shrink-0 text-grade-a" /><Rich text={s} /></li>
              ))}
            </ul>
          </section>
          <section id="b2b" className="rounded-2xl border border-line bg-paper p-6 shadow-card">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold tracking-tight text-brand-deep">
              <IconAward className="h-5 w-5 text-brand" />
              {t("brands.b2bTitle")}
            </h2>
            <p className="mt-2 font-sans text-sm leading-relaxed text-ink-soft">{t("brands.b2bIntro")}</p>
            <ul className="mt-4 space-y-3 font-sans text-sm text-ink">
              <li className="rounded-xl border border-line bg-cream/70 p-3.5">
                <p className="font-semibold text-brand-deep">{t("brands.badgeLicenseTitle")}</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">{t("brands.badgeLicenseText")}</p>
              </li>
              <li className="rounded-xl border border-line bg-cream/70 p-3.5">
                <p className="font-semibold text-brand-deep">{t("brands.verifiedPageTitle")}</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">{t("brands.verifiedPageText")}</p>
              </li>
            </ul>
            <a
              href={`mailto:${SITE.email}?subject=${encodeURIComponent("ScanABowl Brand Partnership / Score Badge")}`}
              className="mt-4 inline-flex w-full items-center justify-center rounded-full bg-brand px-4 py-2.5 font-sans text-sm font-semibold text-white transition hover:bg-brand-deep"
            >
              {t("brands.b2bCta")}
            </a>
          </section>
        </aside>
      </div>
    </div>
  );
}
