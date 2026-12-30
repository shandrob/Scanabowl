import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LabelDecoder } from "@/components/tools/LabelDecoder";
import { IconShield } from "@/components/ui/Icons";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createT } from "@/lib/i18n/t";
import { pageMeta } from "@/lib/meta";

export const revalidate = false;

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = createT(await getDictionary(lang));
  return pageMeta(lang, "/label-decoder", t("decoder.metaTitle"), t("decoder.metaDescription"));
}

export default async function LabelDecoderPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = createT(await getDictionary(lang));

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-12 pt-10 sm:px-6 lg:px-14 lg:pt-14">
      <header className="border-b border-line pb-8">
        <p className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold uppercase tracking-wider text-brand">
          <IconShield className="h-3.5 w-3.5" /> {t("decoder.badge")}
        </p>
        <h1 className="mt-2 font-display text-4xl font-bold leading-[1.04] tracking-[-0.03em] text-ink sm:text-5xl lg:text-6xl">
          {t("decoder.title")}
        </h1>
        <p className="mt-3 max-w-3xl font-sans text-lg leading-relaxed text-ink-soft">{t("decoder.intro")}</p>
      </header>

      <div className="mt-8">
        <LabelDecoder />
      </div>
    </div>
  );
}
