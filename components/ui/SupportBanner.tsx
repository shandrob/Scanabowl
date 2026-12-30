import Link from "next/link";
import { IconHeart } from "@/components/ui/Icons";
import { localePath, type Locale } from "@/lib/i18n/config";
import type { TFunction } from "@/lib/i18n/t";
import { SITE } from "@/lib/site";

/**
 * Voluntary supporter banner ("100% Free for Every Pet Owner") in v2 deep-forest editorial style.
 */
export function SupportBanner({ lang, t }: { lang: Locale; t: TFunction }) {
  const hasExternal = Boolean(SITE.supportUrl);
  const href = hasExternal ? SITE.supportUrl : `${localePath(lang, "/about")}#support`;

  return (
    <section
      id="support"
      aria-labelledby="support-h"
      className="mt-12 rounded-[10px] bg-brand-deep p-7 text-[#F7F4EA] sm:p-10"
    >
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-2xl">
          <p className="font-sans text-xs font-semibold uppercase tracking-wider text-[#B8CEBF]">
            {t("support.badge")}
          </p>
          <h2 id="support-h" className="mt-2 font-display text-2xl font-bold tracking-[-0.025em] sm:text-3xl">
            {t("support.title")}
          </h2>
          <p className="mt-2 font-sans text-sm leading-relaxed text-[#D4E3D8] sm:text-base">
            {t("support.text")}
          </p>
        </div>

        <div className="shrink-0">
          {hasExternal ? (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#F7F4EA] px-6 py-3.5 font-display text-sm font-bold text-brand-deep transition hover:bg-cream"
            >
              <IconHeart className="h-4 w-4" />
              {t("support.cta")}
            </a>
          ) : (
            <Link
              href={localePath(lang, "/contact")}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#F7F4EA] px-6 py-3.5 font-display text-sm font-bold text-brand-deep transition hover:bg-cream"
            >
              <IconHeart className="h-4 w-4" />
              {t("support.cta")}
            </Link>
          )}
          <p className="mt-2 text-center font-sans text-xs text-[#B8CEBF]">{t("support.note")}</p>
        </div>
      </div>
    </section>
  );
}
