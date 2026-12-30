import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CompareTool } from "@/components/compare/CompareTool";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createT } from "@/lib/i18n/t";
import { pageMeta } from "@/lib/meta";

/** One static page: the foods to compare are read from the address (?f=...) in the browser, so no page per combination. */
export const revalidate = false;

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = createT(await getDictionary(lang));
  return pageMeta(lang, "/compare", t("compare.metaTitle"), t("compare.metaDescription"));
}

export default async function ComparePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = createT(await getDictionary(lang));
  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-12 pt-12 sm:px-6 lg:px-14 lg:pt-16">
      <header className="border-b border-line pb-8">
        <h1 className="font-display text-4xl font-bold leading-[1.04] tracking-[-0.03em] text-ink sm:text-5xl lg:text-6xl">
          {t("compare.title")}
        </h1>
        <p className="mt-3 max-w-3xl text-lg leading-relaxed text-ink-soft">{t("compare.intro")}</p>
      </header>
      <div className="mt-8">
        <Suspense fallback={<div className="h-40 animate-pulse border-y border-line bg-stone/40" aria-hidden />}>
          <CompareTool />
        </Suspense>
      </div>
    </div>
  );
}
