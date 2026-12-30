"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useLang, useT } from "@/components/i18n/DictionaryProvider";
import { localePath } from "@/lib/i18n/config";

export interface FourAnswerItem {
  id: "nutrition" | "ingredients" | "portion" | "cost";
  label: string;
  bigValue: string;
  headline: string;
  detail: string;
}

export function HomeFourAnswers({
  productName,
  productBrand,
  productSlug,
  imageSrc,
  items,
}: {
  productName: string;
  productBrand: string;
  productSlug: string;
  imageSrc?: string;
  items: FourAnswerItem[];
}) {
  const t = useT();
  const lang = useLang();
  const [activeId, setActiveId] = useState<FourAnswerItem["id"]>("nutrition");
  const current = items.find((i) => i.id === activeId) ?? items[0];

  return (
    <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-6">
      <div role="tablist" aria-label={t("home.v2.answersTitle")} className="border-t border-line lg:col-span-3">
        {items.map((item) => {
          const isActive = item.id === current.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveId(item.id)}
              className={`flex w-full items-center justify-between border-b px-4 py-4 text-left font-display text-lg font-semibold transition-colors ${
                isActive
                  ? "border-brand bg-brand text-[#F7F4EA]"
                  : "border-line bg-transparent text-ink-soft hover:bg-stone/60 hover:text-ink"
              }`}
            >
              <span>{item.label}</span>
              <span aria-hidden="true">{isActive ? "→" : ""}</span>
            </button>
          );
        })}
      </div>

      <div className="flex h-[320px] items-center justify-center bg-stone p-8 sm:h-[420px] lg:col-span-5">
        {imageSrc ? (
          <Image
            src={imageSrc}
            alt={productName}
            width={340}
            height={360}
            className="max-h-[340px] w-auto object-contain"
          />
        ) : (
          <span className="font-display text-2xl font-bold text-ink-soft">{productBrand}</span>
        )}
      </div>

      <div role="tabpanel" className="lg:col-span-4 lg:pl-4">
        <p className="text-sm font-semibold text-ink-faint">
          {productBrand} · {productName}
        </p>
        <p className="mt-2 font-display text-6xl font-bold leading-none tracking-[-0.04em] tabular-nums text-ink sm:text-[72px]">
          {current.bigValue}
        </p>
        <p className="mt-3 text-base font-semibold text-ink">{current.headline}</p>
        <p className="mt-2 text-base leading-relaxed text-ink-soft">{current.detail}</p>
        <div className="mt-6">
          <Link
            href={localePath(lang, `/foods/${productSlug}`)}
            className="inline-flex items-center gap-1.5 border-b-[1.5px] border-ink pb-0.5 text-base font-semibold text-ink transition hover:border-brand hover:text-brand"
          >
            {t("home.v2.openBreakdown")} →
          </Link>
        </div>
      </div>
    </div>
  );
}
