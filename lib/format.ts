import type { Locale } from "./i18n/config";

/** An amount without the euro sign, with the decimal mark of the language: 12.5 -> "12,50" (nl, de, fr) or "12.50" (en). */
export function formatAmount(value: number, lang: Locale): string {
  return value.toFixed(2).replace(".", lang === "en" ? "." : ",");
}
