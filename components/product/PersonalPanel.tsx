"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLang, useT } from "@/components/i18n/DictionaryProvider";
import { GRADE_STYLE, gradeOf } from "@/components/ui/grade";
import { PetSwitchPills } from "@/components/pet/PetSwitchPills";
import { IconAlert, IconCheck, IconPaw, IconX } from "@/components/ui/Icons";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { loadIndex } from "@/lib/data/client";
import type { IndexEntry } from "@/lib/data/types";
import { localePath } from "@/lib/i18n/config";
import { scoreAria, speciesLabel } from "@/lib/labels";
import { dailyEnergy, gramsPerDay, packGrams } from "@/lib/pets/energy";
import { usePets } from "@/lib/pets/store";
import { personalFit } from "@/lib/scoring/personalize";
import type { Species } from "@/lib/scoring/types";

/** Everything specific to the visitor's own pet: allergies, fit, portion size and cost. */
export function PersonalPanel({ entry, species, ingredientsText, price }: { entry: IndexEntry; species: Species; ingredientsText: string; price?: number }) {
  const t = useT();
  const lang = useLang();
  const { pets, active, setActive } = usePets();
  // the food this pet eats now (from the profile), to say "12 points higher than what Bella eats now"
  const currentId = active && active.species === species && active.currentFoodId !== entry.i ? active.currentFoodId : undefined;
  const [current, setCurrent] = useState<IndexEntry | null>(null);
  useEffect(() => {
    if (!currentId) return;
    let alive = true;
    loadIndex(species)
      .then((data) => alive && setCurrent(data.find((e) => e.i === currentId) ?? null))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [currentId, species]);

  if (!active) {
    const avgKcal = species === "dog" ? Math.round(95 * Math.pow(15, 0.75)) : Math.round(75 * Math.pow(4, 0.67));
    const avgGrams = entry.k ? gramsPerDay(avgKcal, entry.k) : null;
    const avgPack = packGrams(entry.pk);
    const avgPerDay = price && avgPack && avgGrams ? (price / avgPack) * avgGrams : null;
    return (
      <section className="rounded-2xl border border-brand/25 bg-brand-soft/50 p-6">
        <div className="flex items-start gap-4">
          <IconPaw className="mt-1 h-5 w-5 shrink-0 text-brand" />
          <div className="flex-1">
            <h2 className="font-display text-xl font-semibold tracking-tight text-ink">{t("personal.ctaTitle")}</h2>
            <p className="mt-1 text-sm text-ink-soft">{t("personal.ctaText")}</p>
            {avgGrams !== null && (
              <div className="mt-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-line bg-paper px-4 py-3">
                    <p className="font-sans text-xs font-medium text-ink-soft">{t("personal.portionStatLabel")}</p>
                    <p className="mt-0.5 font-display text-xl font-semibold tabular-nums text-ink">{t("personal.gramsPerDayUnit", { grams: avgGrams })}</p>
                  </div>
                  {avgPerDay !== null && (
                    <div className="rounded-xl border border-brand/30 bg-paper px-4 py-3">
                      <p className="font-sans text-xs font-medium text-brand-deep">{t("personal.costStatLabel")}</p>
                      <p className="mt-0.5 font-display text-xl font-semibold tabular-nums text-brand-deep">
                        {t("personal.euroPerDayUnit", { cost: avgPerDay.toFixed(2).replace(".", lang === "en" ? "." : ",") })}
                      </p>
                    </div>
                  )}
                </div>
                <p className="mt-2 font-sans text-xs tabular-nums text-ink-faint">
                  {t(species === "dog" ? "personal.avgDogBasis" : "personal.avgCatBasis", { kcal: avgKcal })}
                </p>
              </div>
            )}
            <Link href={localePath(lang, "/my-pet")} className="mt-4 inline-block rounded-full bg-brand px-5 py-2.5 font-sans text-sm font-semibold text-white transition hover:bg-brand-deep">
              {t("personal.ctaButton")}
            </Link>
          </div>
        </div>
      </section>
    );
  }

  if (active.species !== species) {
    return (
      <section className="rounded-2xl border border-line bg-paper p-5 text-sm text-ink-soft">
        <div>
          <IconPaw className="mr-2 inline h-4 w-4 text-brand" />
          {t("personal.wrongSpecies", { name: active.name, food: speciesLabel(t, species, true), pet: speciesLabel(t, active.species, true) })}{" "}
          <Link href={localePath(lang, "/my-pet")} className="font-sans font-semibold text-brand hover:underline">{t("personal.switchPet")}</Link>
        </div>
        <PetSwitchPills pets={pets} activeId={active.id} onSelect={setActive} className="mt-3" />
      </section>
    );
  }

  const fit = personalFit({ ...entry, ingredientsText }, active);
  const { allergy } = fit;
  const grade = gradeOf(fit.score);
  const petAllergens = [...active.allergens.map((a) => t(`allergen.${a}`)), ...active.customAllergens];
  const energy = dailyEnergy(active);
  const wetGrams = entry.t === "dry" ? (active.wetGramsPerDay ?? 0) : 0;
  const typicalWetKcalPer100g = species === "cat" ? 85 : 95;
  const wetKcal = wetGrams > 0 ? Math.min(Math.round(energy.kcal * 0.85), Math.round((wetGrams * typicalWetKcalPer100g) / 100)) : 0;
  const effectiveKcal = Math.max(0, energy.kcal - wetKcal);
  const grams = entry.k ? gramsPerDay(effectiveKcal, entry.k) : null;
  const pack = packGrams(entry.pk);
  const perDay = price && pack && grams ? (price / pack) * grams : null;
  const currentFit = current && currentId === current.i ? personalFit(current, active) : null;
  const listNames = (ids: string[]) => ids.map((a) => (t(`allergen.${a}`).startsWith("allergen.") ? a : t(`allergen.${a}`))).join(", ");

  return (
    <section aria-labelledby="personal-h" className="rounded-2xl border border-brand/30 bg-paper p-6 shadow-card sm:p-8">
      <div className="flex items-center gap-2">
        <IconPaw className="h-5 w-5 text-brand" />
        <h2 id="personal-h" className="font-display text-xl font-semibold tracking-tight text-ink">{t("personal.title", { name: active.name })}</h2>
      </div>
      <PetSwitchPills pets={pets} activeId={active.id} onSelect={setActive} showManageLink className="mt-3" />

      {/* allergies */}
      {allergy.excluded ? (
        <div className="mt-4 flex gap-3 rounded-xl border border-danger/30 bg-danger-soft p-4" role="alert">
          <IconAlert className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
          <div className="text-sm text-ink">
            <p className="font-semibold text-danger">{t("personal.allergyBad", { name: active.name })}</p>
            {allergy.definite.length > 0 && <p className="mt-1">{t("personal.allergyDefinite", { list: listNames(allergy.definite) })}</p>}
            {allergy.possible.length > 0 && <p className="mt-1">{t("personal.allergyPossible", { list: listNames(allergy.possible) })}</p>}
          </div>
        </div>
      ) : petAllergens.length > 0 ? (
        <div className="mt-4 flex gap-3 rounded-xl border border-grade-a/30 bg-grade-a-soft p-4 text-sm text-ink">
          <IconCheck className="mt-0.5 h-5 w-5 shrink-0 text-grade-a" />
          <div>
            <p className="font-semibold text-grade-a">{t("personal.allergyOk", { name: active.name })}</p>
            <p className="mt-1">{t("personal.allergyChecked", { list: petAllergens.join(", ") })}</p>
            {allergy.possible.length > 0 && <p className="mt-1 text-warn">{t("personal.allergyPossible", { list: listNames(allergy.possible) })}</p>}
          </div>
        </div>
      ) : (
        <p className="mt-4 text-sm text-ink-soft">{t("personal.noAllergies", { name: active.name })}</p>
      )}

      {fit.disliked.length > 0 && !allergy.excluded && (
        <p className="mt-4 flex gap-3 rounded-xl border border-warn/30 bg-warn-soft p-4 text-sm text-ink">
          <IconAlert className="mt-0.5 h-5 w-5 shrink-0 text-warn" />
          {t("personal.disliked", { list: listNames(fit.disliked), name: active.name })}
        </p>
      )}

      {/* personal fit */}
      {fit.score !== null && !allergy.excluded && (
        <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="flex items-center gap-4">
            <ScoreRing score={fit.score} grade={grade} size={88} label={scoreAria(t, fit.score, grade)} />
            <div>
              <p className="font-sans text-xs font-semibold text-ink-faint">{t("personal.matchFor", { name: active.name })}</p>
              <p className={`font-display text-lg font-semibold ${grade ? GRADE_STYLE[grade].text : ""}`}>
                {fit.delta === 0 ? t("personal.sameAsBase") : t(fit.delta > 0 ? "personal.deltaUp" : "personal.deltaDown", { delta: Math.abs(fit.delta), name: active.name })}
              </p>
            </div>
          </div>
          {fit.notes.length > 0 && (
            <ul className="flex-1 space-y-2 text-[0.95rem]">
              {fit.notes.map((n, i) => (
                <li key={i} className="flex gap-2.5 leading-snug">
                  {n.good ? <IconCheck className="mt-0.5 h-5 w-5 shrink-0 text-grade-a" /> : <IconX className="mt-0.5 h-5 w-5 shrink-0 text-grade-e" />}
                  <span>{t(`personal.notes.${n.code}`, { ...(n.params ?? {}), name: active.name })}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* compared with what the pet eats now */}
      {active.currentFoodId === entry.i ? (
        <p className="mt-5 font-sans text-sm font-semibold text-brand-deep">{t("personal.isCurrent", { name: active.name })}</p>
      ) : (
        currentId && current && currentFit?.score !== null && currentFit?.score !== undefined && fit.score !== null && !allergy.excluded && (
          <p className="mt-5 text-sm text-ink">
            <strong>
              {fit.score === currentFit.score
                ? t("personal.vsCurrentSame", { name: active.name, food: current.n })
                : t(fit.score > currentFit.score ? "personal.vsCurrentUp" : "personal.vsCurrentDown", { diff: Math.abs(fit.score - currentFit.score), name: active.name, food: current.n })}
            </strong>{" "}
            <Link href={`${localePath(lang, "/compare")}?species=${species}&f=${encodeURIComponent(current.i)},${encodeURIComponent(entry.i)}`} prefetch={false} className="font-sans font-semibold text-brand hover:underline">
              {t("personal.compareCurrent")} →
            </Link>
          </p>
        )
      )}

      {/* portion + cost */}
      {grams !== null && !allergy.excluded && (
        <div className="mt-6 rounded-xl border border-line bg-cream p-4">
          <p className="font-sans text-xs font-semibold text-ink-soft">{t("personal.portionTitle", { name: active.name })}</p>
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-paper px-4 py-3">
              <p className="font-sans text-xs font-medium text-ink-soft">{t("personal.portionStatLabel")}</p>
              <p className="mt-0.5 font-display text-xl font-semibold tabular-nums text-ink">{t("personal.gramsPerDayUnit", { grams })}</p>
            </div>
            {perDay !== null && (
              <div className="rounded-xl border border-brand/30 bg-brand-soft/60 px-4 py-3">
                <p className="font-sans text-xs font-medium text-brand-deep">{t("personal.costStatLabel")}</p>
                <p className="mt-0.5 font-display text-xl font-semibold tabular-nums text-brand-deep">
                  {t("personal.euroPerDayUnit", { cost: perDay.toFixed(2).replace(".", lang === "en" ? "." : ",") })}
                </p>
              </div>
            )}
          </div>
          <p className="mt-3 text-sm">
            {t("personal.portionText", { kcal: effectiveKcal, grams })}
            {perDay !== null && <> {t("personal.costText", { cost: perDay.toFixed(2).replace(".", lang === "en" ? "." : ",") })}</>}
          </p>
          {wetGrams > 0 && wetKcal > 0 && (
            <p className="mt-1.5 font-sans text-xs font-medium text-brand-deep">
              {t("personal.mixedNote", { wetGrams, name: active.name, wetKcal })}
            </p>
          )}
          {active.reproduction && <p className="mt-2 text-sm font-medium text-ink">{t("personal.reproNote", { name: active.name })}</p>}
          <p className="mt-2 font-sans text-xs text-ink-faint">{t(`personal.energyBasis.${energy.basis}`, { factor: energy.factor })} {t("personal.portionNote")}</p>
        </div>
      )}
    </section>
  );
}
