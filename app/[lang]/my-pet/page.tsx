import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CurrentFoodAdvice } from "@/components/pet/CurrentFoodAdvice";
import { PetManager } from "@/components/pet/PetManager";
import { SupportBanner } from "@/components/ui/SupportBanner";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createT } from "@/lib/i18n/t";
import { pageMeta } from "@/lib/meta";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = createT(await getDictionary(lang));
  return pageMeta(lang, "/my-pet", t("pet.metaTitle"), t("pet.metaDescription"));
}

export default async function MyPetPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = createT(await getDictionary(lang));
  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-12 pt-10 sm:px-6 lg:px-14 lg:pt-14">
      <header className="border-b border-line pb-8">
        <h1 className="font-display text-4xl font-bold leading-[1.04] tracking-[-0.03em] text-ink sm:text-5xl lg:text-6xl">{t("pet.title")}</h1>
        <p className="mt-3 max-w-2xl text-lg text-ink-soft">{t("pet.subtitle")}</p>
      </header>
      <div className="mt-8">
        <Suspense fallback={<div className="h-64 animate-pulse border-y border-line bg-stone/40" aria-hidden />}>
          <PetManager />
        </Suspense>
      </div>
      <CurrentFoodAdvice />
      <SupportBanner lang={lang} t={t} />
    </div>
  );
}
