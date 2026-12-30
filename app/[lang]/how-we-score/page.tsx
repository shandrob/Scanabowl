import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GRADE_STYLE } from "@/components/ui/grade";
import { Rich } from "@/components/ui/Rich";
import { Sections } from "@/components/ui/LongPage";
import { isLocale, localePath } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createRaw, createT } from "@/lib/i18n/t";
import { pageMeta } from "@/lib/meta";
import { GRADE_LIMITS } from "@/lib/scoring/score";
import type { Grade } from "@/lib/scoring/types";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = createT(await getDictionary(lang));
  return pageMeta(lang, "/how-we-score", t("method.metaTitle"), t("method.metaDescription"));
}

const PILLARS = [
  { key: "nutrition", pts: 35, color: "#2D6A4F" },
  { key: "ingredients", pts: 50, color: "#1F4E3D" },
  { key: "formulation", pts: 15, color: "#3F6212" },
] as const;

export default async function MethodPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const t = createT(dict);
  const raw = createRaw(dict);
  const refs = raw<string[]>("method.refs");
  const ranges: Array<[Grade, string]> = [];
  const limits = [...GRADE_LIMITS];
  limits.forEach(([g, min], i) => ranges.push([g, `${min}${i === 0 ? "–100" : `–${limits[i - 1][1] - 1}`}`]));
  ranges.push(["E", `0–${limits[limits.length - 1][1] - 1}`]);

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-12 pt-10 sm:px-6 lg:px-14 lg:pt-14">
      <header className="border-b border-line pb-8">
        <h1 className="font-display text-4xl font-bold leading-[1.04] tracking-[-0.03em] text-ink sm:text-5xl lg:text-6xl">{t("method.title")}</h1>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-ink-soft"><Rich text={t("method.intro")} /></p>
      </header>

      <section className="mt-10 grid grid-cols-1 gap-8 border-b border-line pb-10 md:grid-cols-3" aria-label={t("method.glance")}>
        {PILLARS.map((p, idx) => (
          <div key={p.key} className={idx > 0 ? "md:border-l md:border-line md:pl-8" : ""}>
            <p className="font-display text-5xl font-bold tabular-nums" style={{ color: p.color }}>{p.pts}<span className="text-lg font-normal text-ink-faint"> / 100</span></p>
            <h2 className="mt-2 font-display text-xl font-bold tracking-tight text-ink">{t(`score.pillars.${p.key}`)}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{t(`method.pillar.${p.key}`)}</p>
            <div className="mt-4 h-[3px] w-full bg-line"><div className="h-full" style={{ width: `${p.pts}%`, background: p.color }} /></div>
          </div>
        ))}
      </section>

      <section className="mt-10 max-w-3xl border-b border-line pb-10" aria-labelledby="grades-h">
        <h2 id="grades-h" className="border-b-[1.5px] border-rule pb-3 font-display text-2xl font-bold tracking-tight text-ink">{t("method.gradesTitle")}</h2>
        <ul className="divide-y divide-line">
          {ranges.map(([g, range]) => (
            <li key={g} className="flex items-center gap-4 py-3.5">
              <span className={`inline-flex h-10 w-12 items-center justify-center rounded font-display text-lg font-bold text-white ${GRADE_STYLE[g].solid}`}>{g}</span>
              <span className="w-20 font-sans text-sm font-semibold tabular-nums text-ink">{range}</span>
              <span className="flex-1 text-sm"><strong>{t(`grade.${g}`)}</strong> <span className="text-ink-soft">– {t(`grade.desc.${g}`)}</span></span>
            </li>
          ))}
        </ul>
      </section>

      <div className="prose-scan mt-10">
        <Sections sections={raw("method.sections")} />
        <section>
          <h2>{t("method.refsTitle")}</h2>
          <ol className="text-sm">
            {refs.map((r, i) => (
              <li key={i}><Rich text={r} /></li>
            ))}
          </ol>
        </section>
        <section>
          <h2>{t("method.versionTitle")}</h2>
          <p>{t("method.version")}</p>
          <p>
            <Link href={localePath(lang, "/suggest")}>{t("method.feedback")}</Link>
          </p>
        </section>
      </div>
    </div>
  );
}
