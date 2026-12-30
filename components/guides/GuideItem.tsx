import Link from "next/link";
import { gradeOf } from "@/components/ui/grade";
import { IconExternal } from "@/components/ui/Icons";
import { ProductImage } from "@/components/ui/ProductImage";
import { ScoreBlock, ScoreRuler } from "@/components/ui/ScoreBlock";
import type { ProductDetail } from "@/lib/data/types";
import type { GuideDef } from "@/lib/guides/defs";
import { localePath, type Locale } from "@/lib/i18n/config";
import type { TFunction } from "@/lib/i18n/t";
import { foodTypeLabel, scoreAria, stageLabel } from "@/lib/labels";
import { shopLinks } from "@/lib/shops";

const num = (v: number, lang: Locale, digits = 0) => v.toLocaleString(lang, { maximumFractionDigits: digits, minimumFractionDigits: digits });

/** Ranked editorial ledger row for "best food for ..." buying guides. */
export function GuideItem({ p, rank, def, lang, t }: { p: ProductDetail; rank: number; def: GuideDef; lang: Locale; t: TFunction }) {
  const grade = p.grade ?? gradeOf(p.score);
  const n = p.nutrition;
  const href = localePath(lang, `/foods/${p.slug}`);
  const facts: string[] = [];
  if (n) {
    facts.push(t("guides.factProtein", { value: num(n.dm.protein, lang) }));
    facts.push(t("guides.factFat", { value: num(n.dm.fat, lang) }));
    facts.push(t("guides.factKcal", { value: num(n.kcalPer100g, lang) }));
    if (def.facts?.includes("moisture")) facts.push(t("guides.factMoisture", { value: num(n.asFed.moisture, lang) }));
    if (def.facts?.includes("calcium")) {
      facts.push(n.dm.calcium ? t("guides.factCalcium", { value: num(n.dm.calcium, lang, 1) }) : t("guides.factCalciumUnknown"));
    }
  }
  if (p.animalProteinShare !== null) facts.push(t("guides.factAnimal", { pct: Math.round(p.animalProteinShare * 100) }));
  const primaryShop = shopLinks({ ean: p.ean, name: p.name, brand: p.brand, bolUrl: p.bolUrl, zooplusUrl: p.zooplusUrl }, lang, `scanabowl-${lang}-guide-${def.slug}`)[0];

  return (
    <article className="grid grid-cols-[40px_76px_minmax(0,1fr)_auto] items-center gap-4 border-b border-line px-2 py-5 transition-colors hover:bg-stone/60 sm:grid-cols-[48px_88px_minmax(0,1.6fr)_150px_64px] sm:gap-5">
      <span
        className="font-display text-2xl font-bold tabular-nums text-ink-faint sm:text-3xl"
        aria-label={t("guides.rank", { n: rank })}
      >
        {String(rank).padStart(2, "0")}
      </span>

      <Link href={href} prefetch={false} className="flex h-24 w-[76px] shrink-0 items-center justify-center rounded-md bg-paper p-1.5 sm:w-[88px]" tabIndex={-1} aria-hidden>
        <ProductImage ean={p.ean} image={p.image} hasImage={!!p.image} alt="" size={88} />
      </Link>

      <div className="min-w-0">
        <p className="truncate font-sans text-xs text-ink-faint sm:text-sm">
          {p.brand} · {foodTypeLabel(t, p.foodType)} · {stageLabel(t, p.lifeStage, p.species)}
          {p.grainFree ? ` · ${t("common.grainFree")}` : ""}
        </p>
        <h3 className="mt-0.5 font-display text-lg font-semibold leading-snug tracking-[-0.015em] text-ink sm:text-xl">
          <Link href={href} prefetch={false} className="hover:text-brand hover:underline">{p.name}</Link>
        </h3>
        {facts.length > 0 && <p className="mt-1.5 font-sans text-xs tabular-nums text-ink-soft sm:text-sm">{facts.join(" · ")}</p>}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <Link href={href} prefetch={false} className="border-b border-ink pb-0.5 font-sans text-xs font-semibold text-ink hover:border-brand hover:text-brand sm:text-sm">
            {t("guides.view")} →
          </Link>
          {primaryShop && (
            <a
              href={primaryShop.url}
              target="_blank"
              rel="sponsored nofollow noopener noreferrer"
              className="inline-flex items-center gap-1 font-sans text-xs font-semibold text-brand hover:underline"
            >
              {primaryShop.exact ? t("order.zooplusExact") : t("order.zooplusButton")}
              <IconExternal className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>

      <div className="hidden sm:block">
        {p.score !== null && <ScoreRuler score={p.score} />}
      </div>

      <div className="justify-self-end">
        {p.score !== null && <ScoreBlock score={p.score} ariaLabel={scoreAria(t, p.score, grade)} />}
      </div>
    </article>
  );
}
