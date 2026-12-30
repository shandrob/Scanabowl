"use client";

import { useLang, useT } from "@/components/i18n/DictionaryProvider";
import type { PortionBreakdown } from "@/lib/pets/energy";
import type { FoodType, Species } from "@/lib/scoring/types";

/**
 * Transparent, verifiable portion readout & step-by-step calculation ledger.
 * Shows BOTH wet and dry portions side-by-side whenever mixed feeding is active,
 * so a wet-food portion can never be mistaken for the pet's entire daily ration.
 */
export function PortionBreakdownPanel({
  portion,
  species,
  foodType,
  weightKg,
  compact = false,
}: {
  portion: PortionBreakdown;
  species: Species;
  foodType: FoodType;
  weightKg: number;
  compact?: boolean;
}) {
  const t = useT();
  const lang = useLang();
  const fmtNum = (n: number) => String(n).replace(".", lang === "en" ? "." : ",");
  const exp = species === "cat" ? "0,67" : "0,75";
  const expDisplay = lang === "en" ? exp.replace(",", ".") : exp;
  const bcNote =
    portion.bodyConditionFactor === 1.2
      ? " × 1,2"
      : portion.bodyConditionFactor === 0.8
        ? " × 0,8"
        : "";
  const bcDisplay = lang === "en" ? bcNote.replace(",", ".") : bcNote;

  const isWetPage = foodType === "wet";
  const primaryLabel = portion.mixed
    ? isWetPage
      ? t("portion.thisWetLabel")
      : t("portion.thisDryLabel")
    : t("portion.soleFoodLabel");
  const companionLabel = isWetPage ? t("portion.plusDryLabel") : t("portion.plusWetLabel");

  return (
    <div className="space-y-3">
      {/* Unmistakable Portion Cards: always shows BOTH wet + dry when mixed */}
      <div className={`grid gap-2.5 ${portion.mixed ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}>
        <div className="rounded-md border border-line bg-paper px-3.5 py-3">
          <p className="font-sans text-xs font-semibold text-ink-soft">{primaryLabel}</p>
          <p className={`mt-0.5 font-display font-bold tabular-nums text-brand-deep ${compact ? "text-xl" : "text-2xl"}`}>
            {t("personal.gramsPerDayUnit", { grams: portion.thisFoodGrams })}
          </p>
          <p className="font-sans text-xs tabular-nums text-ink-faint">
            {portion.thisFoodKcal} kcal ({portion.thisFoodKcalPer100g} kcal/100 g)
          </p>
        </div>

        {portion.mixed && (
          <div className="rounded-md border border-brand/30 bg-brand-soft/65 px-3.5 py-3">
            <p className="font-sans text-xs font-semibold text-brand-deep">{companionLabel}</p>
            <p className={`mt-0.5 font-display font-bold tabular-nums text-brand-deep ${compact ? "text-xl" : "text-2xl"}`}>
              ~{t("personal.gramsPerDayUnit", { grams: portion.companionGrams })}
            </p>
            <p className="font-sans text-xs tabular-nums text-ink-soft">
              ~{portion.companionKcal} kcal ({portion.companionKcalPer100g} kcal/100 g)
            </p>
          </div>
        )}
      </div>

      {/* Verifiable step-by-step calculation ledger */}
      <div className="rounded-md border border-line bg-cream/80 px-3.5 py-2.5 font-sans text-xs">
        <p className="font-semibold text-ink">{t("portion.calcCheckTitle")}</p>
        <dl className="mt-1.5 divide-y divide-line/80 tabular-nums">
          <div className="flex items-baseline justify-between gap-2 py-1">
            <dt className="text-ink-soft">
              {t("portion.stepNeed")} ({fmtNum(portion.energy.factor)} × {fmtNum(weightKg)}^{expDisplay}
              {bcDisplay})
            </dt>
            <dd className="shrink-0 font-semibold text-ink">{portion.totalKcal} kcal</dd>
          </div>

          {portion.mixed ? (
            <>
              <div className="flex items-baseline justify-between gap-2 py-1">
                <dt className="text-ink-soft">
                  {isWetPage ? t("portion.stepThisWet") : t("portion.stepWet")} (
                  {isWetPage ? portion.thisFoodGrams : portion.companionGrams} g ×{" "}
                  {isWetPage ? portion.thisFoodKcalPer100g : portion.companionKcalPer100g} kcal/100 g)
                </dt>
                <dd className="shrink-0 font-semibold text-ink">
                  −{isWetPage ? portion.thisFoodKcal : portion.companionKcal} kcal
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2 py-1">
                <dt className="text-ink-soft">
                  {isWetPage ? t("portion.stepDryRemain") : t("portion.stepThisDry")} (
                  {isWetPage ? portion.companionKcal : portion.thisFoodKcal} kcal ÷{" "}
                  {isWetPage ? portion.companionKcalPer100g : portion.thisFoodKcalPer100g} kcal/100 g)
                </dt>
                <dd className="shrink-0 font-bold text-brand-deep">
                  {isWetPage ? `~${portion.companionGrams}` : portion.thisFoodGrams} g / {t("home.v2.day")}
                </dd>
              </div>
            </>
          ) : (
            <div className="flex items-baseline justify-between gap-2 py-1">
              <dt className="text-ink-soft">
                {t("portion.stepSole")} ({portion.totalKcal} kcal ÷ {portion.thisFoodKcalPer100g} kcal/100 g)
              </dt>
              <dd className="shrink-0 font-bold text-brand-deep">
                {portion.thisFoodGrams} g / {t("home.v2.day")}
              </dd>
            </div>
          )}
        </dl>
      </div>
    </div>
  );
}
