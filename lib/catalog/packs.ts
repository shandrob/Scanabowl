import { packGrams } from "../pets/energy";

/** Pure helpers for shop bundles: what is really in the pack a shop price belongs to. No I/O. */

const SINGLE = /^\s*(\d+(?:[.,]\d+)?)\s*(kg|g)\s*$/i;
const WEIGHTS = /(\d+(?:[.,]\d+)?)\s*(kg|g)\b/gi;
const MULTI = /(?<![\d.,])(\d{1,3})\s*x\s*,?\s*(\d+(?:[.,]\d+)?)\s*(kg|g)\b/i;
const BONUS = /(?<![\d.,])(\d+(?:[.,]\d+)?)(\s*)\+\2(\d+(?:[.,]\d+)?)\s*(kg|g)\b/i;
const toNumber = (s: string) => Number.parseFloat(s.replace(",", "."));

/**
 * zooplus names a bundle in the product name ("Voordeelpakket: 24 x, 400 g", "10+2 kg gratis!") while the pack taken
 * from that name can be only the last weight ("400 g", "2 kg"). The price is for the whole bundle, so the pack has to
 * be the whole bundle too. Only these two clear cases are corrected; mixed sets ("2 kg + 6 x 156 g") and packs that
 * are already a multipack stay as they are.
 */
export function bundlePack(name: string, pack: string): string {
  const single = pack.match(SINGLE);
  if (!single) return pack;
  const size = toNumber(single[1]);
  const unit = single[2].toLowerCase();
  // two different weights in the name: a set of different products, so there is no single pack size to derive
  const weights = new Set([...name.matchAll(WEIGHTS)].map((m) => `${toNumber(m[1])}${m[2].toLowerCase()}`));
  if (weights.size > 1) return pack;

  const multi = name.match(MULTI);
  if (multi && Number(multi[1]) > 1 && toNumber(multi[2]) === size && multi[3].toLowerCase() === unit) {
    return `${Number(multi[1])} x ${single[1]} ${unit}`;
  }
  const bonus = name.match(BONUS);
  if (bonus && toNumber(bonus[1]) > toNumber(bonus[3]) && toNumber(bonus[3]) === size && bonus[4].toLowerCase() === unit) {
    return `${bonus[1]}+${bonus[3]} ${unit}`;
  }
  return pack;
}

/** A price for `fromPack`, converted to `toPack`. Unknown or equal packs: the price is left alone. */
export function priceForPack(price: number | undefined, fromPack: string | undefined, toPack: string | undefined): number | undefined {
  if (!price) return undefined;
  const from = packGrams(fromPack ?? "");
  const to = packGrams(toPack ?? "");
  if (!from || !to || from === to) return price;
  const scaled = Math.round(price * (to / from) * 100) / 100;
  return scaled > 0 && scaled < 1000 ? scaled : undefined;
}
