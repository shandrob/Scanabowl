import type { Metadata } from "next";
import { alternateLanguages, localePath, type Locale } from "./i18n/config";

/** Clamp a meta description cleanly at a word boundary so search engines do not truncate it mid-word. */
export function clampDescription(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const slice = clean.slice(0, max - 1);
  const boundary = slice.lastIndexOf(" ");
  const cut = boundary >= Math.floor(max * 0.6) ? slice.slice(0, boundary) : slice;
  return `${cut.replace(/[,;:\-–—\s]+$/, "")}…`;
}

/** Consistent title / description / canonical / hreflang for a page. */
export function pageMeta(lang: Locale, path: string, title: string, description: string, extra: Partial<Metadata> = {}): Metadata {
  const clamped = clampDescription(description);
  return {
    title,
    description: clamped,
    alternates: { canonical: localePath(lang, path), languages: alternateLanguages(path) },
    openGraph: { title, description: clamped, url: localePath(lang, path) },
    ...extra,
  };
}
