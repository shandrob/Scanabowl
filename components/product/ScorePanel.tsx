import Link from "next/link";
import { GRADE_STYLE } from "@/components/ui/grade";
import { IconAlert, IconCheck, IconInfo, IconX } from "@/components/ui/Icons";
import { ScoreRuler, scoreColorHex } from "@/components/ui/ScoreBlock";
import type { ProductDetail } from "@/lib/data/types";
import { localePath, type Locale } from "@/lib/i18n/config";
import type { TFunction } from "@/lib/i18n/t";
import { foodTypeLabel, gradeLabel, scoreAria, speciesLabel } from "@/lib/labels";
import { translateIngredient } from "@/lib/scoring/translate-ingredient";
import type { Reason } from "@/lib/scoring/types";

function reasonText(t: TFunction, r: Reason, lang: Locale, prefix = "reasons"): string {
  const params = { ...(r.params ?? {}) };
  if (typeof params.name === "string") {
    params.name = translateIngredient(params.name, lang);
  }
  return t(`${prefix}.${r.code}`, params);
}

function Bar({ label, points, max, color }: { label: string; points: number; max: number; color: string }) {
  const pct = Math.round((points / max) * 100);
  return (
    <div>
      <div className="flex items-baseline justify-between font-sans text-sm">
        <span className="font-semibold text-ink">{label}</span>
        <span className="tabular-nums text-ink-soft">
          <strong className="text-ink">{points.toFixed(1).replace(/\.0$/, "")}</strong>
          <span className="text-ink-faint"> / {max}</span>
        </span>
      </div>
      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-stone" role="presentation">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

export function ScorePanel({ p, t, lang, rank }: { p: ProductDetail; t: TFunction; lang: Locale; rank?: { rank: number; total: number } | null }) {
  if (p.score === null || !p.grade || !p.pillars) {
    return (
      <section aria-labelledby="score-h" className="rounded-2xl border border-line bg-paper p-6 shadow-card">
        <h2 id="score-h" className="font-display text-xl font-semibold text-ink">{t("product.noScoreTitle")}</h2>
        <p className="mt-2 flex gap-3 text-ink-soft">
          <IconInfo className="mt-1 h-5 w-5 shrink-0 text-brand" />
          <span>{t(`product.notScored.${p.notScored ?? "no_ingredients"}`)}</span>
        </p>
      </section>
    );
  }
  const g = GRADE_STYLE[p.grade];
  const hazards = p.flags.filter((f) => f.severity === "hazard");
  const concerns = p.flags.filter((f) => f.severity === "concern");
  // advice that does not change the score (e.g. "give a dry-fed cat enough to drink")
  const tips = p.flags.filter((f) => f.severity === "info" && f.code !== "values_estimated");
  return (
    <section aria-labelledby="score-h" className="border-t-[1.5px] border-rule pt-7">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-baseline gap-4">
          <span
            role="img"
            aria-label={scoreAria(t, p.score, p.grade)}
            style={{ color: scoreColorHex(p.score) }}
            className="font-display text-[88px] font-bold leading-[0.86] tracking-[-0.05em] tabular-nums sm:text-[116px]"
          >
            {p.score}
          </span>
          <div>
            <h2 id="score-h" className="font-sans text-xs font-semibold uppercase tracking-wider text-ink-faint">{t("product.scoreTitle")}</h2>
            <p className={`mt-0.5 font-display text-2xl font-bold tracking-tight ${g.text}`}>{gradeLabel(t, p.grade)}</p>
            <p className="mt-0.5 text-sm text-ink-soft">{t(`grade.desc.${p.grade}`)}</p>
          </div>
        </div>

        <div className="text-sm sm:text-right">
          {rank && (
            <p className="font-sans text-xs font-semibold text-brand-deep">
              <Link href={`${localePath(lang, "/foods")}?species=${p.species}&type=${p.foodType}`} prefetch={false} className="hover:underline">
                {t("product.rankInType", { rank: rank.rank, total: rank.total.toLocaleString(lang), type: foodTypeLabel(t, p.foodType), species: speciesLabel(t, p.species, true) })}
              </Link>
            </p>
          )}
          <p className="mt-1 inline-flex items-center gap-1.5 font-sans text-xs text-ink-faint">
            <IconInfo className="h-3.5 w-3.5" />
            {t(`confidence.${p.confidence}`)} ·{" "}
            <Link href={localePath(lang, "/how-we-score")} className="underline hover:text-ink">{t("product.howCalculated")}</Link>
          </p>
        </div>
      </div>

      <div className="mt-5">
        <ScoreRuler score={p.score} />
      </div>

      {hazards.length > 0 && (
        <div className="mt-6 flex gap-3 rounded-xl border border-danger/30 bg-danger-soft p-4 text-danger" role="alert">
          <IconAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-sans font-semibold">{t("product.hazardTitle")}</p>
            <ul className="mt-1 list-disc pl-5 text-sm text-ink">{hazards.map((f) => <li key={f.code}>{t(`flags.${f.code}`)}</li>)}</ul>
          </div>
        </div>
      )}
      {concerns.length > 0 && (
        <div className="mt-4 flex gap-3 rounded-xl border border-warn/30 bg-warn-soft p-4 text-warn">
          <IconAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <ul className="list-disc pl-5 text-sm text-ink">{concerns.map((f) => <li key={f.code}>{t(`flags.${f.code}`)}</li>)}</ul>
        </div>
      )}

      {tips.map((f) => (
        <p key={f.code} className="mt-4 flex gap-3 rounded-xl border border-line bg-cream p-4 text-sm text-ink">
          <IconInfo className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
          <span>{t(`flags.${f.code}`)}</span>
        </p>
      ))}

      {/* Three Pillar Breakdown */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Bar label={t("score.pillars.nutrition")} points={p.pillars.nutrition.points} max={p.pillars.nutrition.max} color="#1E4D3B" />
        <Bar label={t("score.pillars.ingredients")} points={p.pillars.ingredients.points} max={p.pillars.ingredients.max} color="#163A2C" />
        <Bar label={t("score.pillars.formulation")} points={p.pillars.formulation.points} max={p.pillars.formulation.max} color="#16A34A" />
      </div>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-6 border-t border-line pt-6 md:grid-cols-2">
        <div>
          <h3 className="font-sans text-xs font-semibold text-grade-a">{t("product.goodTitle")}</h3>
          {p.positives.length ? (
            <ul className="mt-3 space-y-2.5">
              {p.positives.map((r) => (
                <li key={r.code} className="flex gap-2.5 text-[0.95rem] leading-snug">
                  <IconCheck className="mt-0.5 h-5 w-5 shrink-0 text-grade-a" />
                  <span>{reasonText(t, r, lang)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-ink-faint">{t("product.nothingGood")}</p>
          )}
        </div>
        <div>
          <h3 className="font-sans text-xs font-semibold text-grade-e">{t("product.badTitle")}</h3>
          {p.negatives.length ? (
            <ul className="mt-3 space-y-2.5">
              {p.negatives.map((r) => (
                <li key={r.code} className="flex gap-2.5 text-[0.95rem] leading-snug">
                  <IconX className="mt-0.5 h-5 w-5 shrink-0 text-grade-e" />
                  <span>{reasonText(t, r, lang)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-ink-faint">{t("product.nothingBad")}</p>
          )}
        </div>
      </div>
    </section>
  );
}
