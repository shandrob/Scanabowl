import Link from "next/link";
import { ProductImage } from "@/components/ui/ProductImage";
import { ScoreBlock, ScoreRuler } from "@/components/ui/ScoreBlock";
import type { IndexEntry } from "@/lib/data/types";
import { formatAmount } from "@/lib/format";
import { localePath, type Locale } from "@/lib/i18n/config";
import type { TFunction } from "@/lib/i18n/t";
import { foodTypeLabel, scoreAria, stageLabel } from "@/lib/labels";
import { packGrams } from "@/lib/pets/energy";
import type { Species } from "@/lib/scoring/types";
import { gradeOf } from "@/components/ui/grade";

/** Pure editorial ledger row — used across Food Finder, Brand pages, and Guides. */
export function ProductCard({
  entry,
  species,
  lang,
  t,
  personalScore,
  petName,
}: {
  entry: IndexEntry;
  species: Species;
  lang: Locale;
  t: TFunction;
  personalScore?: number | null;
  petName?: string;
}) {
  const grade = entry.g ?? gradeOf(entry.sc);
  const showPersonal = personalScore !== undefined && personalScore !== null && entry.sc !== null && personalScore !== entry.sc;
  const grams = entry.pk ? packGrams(entry.pk) : null;
  const perKgNum = entry.pc && grams && grams > 0 ? entry.pc / (grams / 1000) : null;
  const perKg = perKgNum !== null ? formatAmount(perKgNum, lang) : null;
  const proteinDm = entry.nu && entry.nu[0] > 0 ? entry.nu[0] : null;

  return (
    <Link
      href={localePath(lang, `/foods/${entry.s}`)}
      prefetch={false}
      className="group grid grid-cols-[68px_minmax(0,1fr)_auto] items-center gap-4 border-b border-line px-2 py-4 transition-colors hover:bg-stone/70 focus-visible:outline-offset-4 sm:grid-cols-[80px_minmax(0,1.8fr)_90px_96px_130px_68px] sm:gap-5"
    >
      <div className="flex h-[84px] w-[68px] shrink-0 items-center justify-center rounded-md bg-paper p-1.5 sm:h-[92px] sm:w-[80px]">
        <ProductImage ean={entry.img ?? entry.e} hasImage={entry.im === 1} alt="" size={80} />
      </div>

      <div className="min-w-0">
        <p className="truncate font-sans text-xs text-ink-faint sm:text-sm">
          {entry.b} · {foodTypeLabel(t, entry.t)} · {stageLabel(t, entry.l, species)}
          {entry.gf === 1 ? ` · ${t("common.grainFree")}` : ""}
        </p>
        <h3 className="mt-0.5 line-clamp-2 font-display text-base font-semibold leading-snug tracking-[-0.015em] text-ink group-hover:text-brand sm:text-[20px]">
          {entry.n}
        </h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-sans text-xs tabular-nums text-ink-soft sm:hidden">
          {proteinDm !== null && <span>{proteinDm.toFixed(1)}% DM</span>}
          {perKg ? (
            <span>{t("order.perKg", { price: perKg })}</span>
          ) : entry.pc ? (
            <span>€{formatAmount(entry.pc, lang)}</span>
          ) : null}
          {showPersonal && (
            <span className="font-semibold text-brand">
              {t("finder.forPet", { name: petName ?? "", score: personalScore! })}
            </span>
          )}
        </div>
      </div>

      <div className="hidden font-sans text-sm font-semibold tabular-nums text-ink sm:block">
        {proteinDm !== null ? `${proteinDm.toFixed(1)}%` : "—"}
      </div>

      <div className="hidden font-sans text-sm tabular-nums text-ink-soft sm:block">
        {perKg ? t("order.perKg", { price: perKg }) : entry.pc ? `€${formatAmount(entry.pc, lang)}` : "—"}
      </div>

      <div className="hidden sm:block">
        {entry.sc !== null ? (
          <ScoreRuler score={entry.sc} />
        ) : (
          <span className="font-sans text-xs text-ink-faint">{t("score.notScoredShort")}</span>
        )}
      </div>

      <div className="flex flex-col items-end justify-center gap-1 pr-7 sm:pr-8">
        {entry.sc !== null ? (
          <ScoreBlock score={entry.sc} size="md" ariaLabel={scoreAria(t, entry.sc, grade)} />
        ) : (
          <span className="font-sans text-xs font-medium text-ink-faint sm:hidden">{t("score.notScoredShort")}</span>
        )}
        {showPersonal && (
          <span className="hidden whitespace-nowrap font-sans text-xs font-semibold tabular-nums text-brand sm:inline">
            {t("finder.forPet", { name: petName ?? "", score: personalScore! })}
          </span>
        )}
      </div>
    </Link>
  );
}
