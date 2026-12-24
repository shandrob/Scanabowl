/**
 * Build the website data from the master database.
 *
 *   npm run data:build
 *
 * Reads   database/scraped/*.csv, database/manual/*.csv, database/overrides.csv
 * Writes  data/generated/products.{dog,cat}.json   full records (product pages)
 *         data/generated/slugs.json                slug -> species (routing, sitemap)
 *         public/data/index.{dog,cat}.json          slim records (food finder, barcode lookup)
 *         data/generated/meta.json                  counts + brand lists
 *         public/products/<ean>.webp                optimised product photos
 *         public/data/zxing_reader.wasm             barcode decoder, copied from node_modules
 *         database/build-report.txt                 problems you may want to fix in the database
 *
 * This runs automatically before every `npm run build`, i.e. on every deploy.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { field, readCsv } from "../lib/catalog/csv";
import { inferFoodType, knownBrands, normalizeEan, slugify, toSpecies } from "../lib/catalog/clean";
import { bundlePack, priceForPack } from "../lib/catalog/packs";
import { rowToProduct, type CatalogProduct, type RowContext, type Source } from "../lib/catalog/records";
import { packGrams } from "../lib/pets/energy";
import { recipeKey } from "../lib/guides/defs";
import { detectAllergens } from "../lib/scoring/allergens";
import { scoreProduct } from "../lib/scoring/score";
import { speciesIn } from "../lib/scoring/taxonomy";
import { detailToIndex } from "../lib/data/index-entry";
import type { IndexEntry, IngredientView, Meta, ProductDetail } from "../lib/data/types";
import type { Species } from "../lib/scoring/types";

const ROOT = path.resolve(__dirname, "..");
const DB = path.join(ROOT, "database");
const OUT = path.join(ROOT, "data", "generated");
const PUB = path.join(ROOT, "public");

type Row = Record<string, string>;

function csvFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith(".csv") && !f.startsWith("_") && !f.startsWith("~"))
    .map((f) => path.join(dir, f));
}

/**
 * Merge two records for the same product. `winner` (e.g. a brand or manual CSV row) takes precedence for every field
 * it provides, while any empty field on `winner` falls back to `fallback` so existing prices, links or analyses are never lost.
 * A price taken over from `fallback` is converted when that row describes another pack (24 cans instead of one).
 */
function mergeProducts(winner: CatalogProduct, fallback: CatalogProduct): CatalogProduct {
  return {
    ...fallback,
    ...winner,
    ean: winner.ean || fallback.ean,
    id: winner.ean || fallback.ean || winner.id,
    slug: winner.ean ? winner.slug : fallback.ean ? fallback.slug : winner.slug,
    ingredients: winner.ingredients || fallback.ingredients,
    analysis: winner.analysis || fallback.analysis,
    pack: winner.pack || fallback.pack,
    price: winner.price ?? priceForPack(fallback.price, fallback.pack, winner.pack || fallback.pack),
    bolUrl: winner.bolUrl ?? fallback.bolUrl,
    zooplusUrl: winner.zooplusUrl ?? fallback.zooplusUrl,
    image: winner.image ?? fallback.image,
    imageCredit: winner.imageCredit ?? fallback.imageCredit,
    sourceUrl: winner.sourceUrl ?? fallback.sourceUrl,
    notes: winner.notes ?? fallback.notes,
  };
}

function nameKey(p: CatalogProduct): string {
  return `${p.species}|${slugify(p.brand)}|${slugify(p.name)}|${packGrams(p.pack) ?? slugify(p.pack)}`;
}

const SHOP_FILLER = new Set([
  "hondenvoer", "kattenvoer", "hondenbrokken", "kattenbrokken", "droogvoer", "natvoer",
  "hond", "kat", "dog", "cat", "droog", "nat", "blik", "maaltijdzakjes", "pouch",
  "voor", "met", "en", "in", "van", "de", "het", "voordeelpakket", "multipack", "bonusbag",
  "recipe", "food", "complete", "compleet", "dry", "wet", "breeds", "breed", "science",
  "plan", "prescription", "diet", "veterinary", "nutrition", "health", "care",
  "with", "und", "mit", "et", "au", "aux",
]);

const ZP_SYN: Record<string, string> = {
  chicken: "kip", huhnchen: "kip", huhn: "kip", poulet: "kip",
  beef: "rund", rind: "rund", boeuf: "rund",
  lamb: "lam", lamm: "lam", agneau: "lam",
  salmon: "zalm", lachs: "zalm", saumon: "zalm",
  turkey: "kalkoen", pute: "kalkoen", truthahn: "kalkoen", dinde: "kalkoen",
  duck: "eend", ente: "eend", canard: "eend",
  rabbit: "konijn", kaninchen: "konijn",
  fish: "vis", fisch: "vis", poisson: "vis", zeevis: "vis",
  tuna: "tonijn", thunfisch: "tonijn",
  venison: "hert", hirsch: "hert",
  pork: "varken", schwein: "varken",
  rice: "rijst", reis: "rijst", riz: "rijst",
  potato: "aardappel", kartoffel: "aardappel",
  grainfree: "graanvrij", getreidefrei: "graanvrij",
  sterilized: "sterilised", gesteriliseerd: "sterilised", kastriert: "sterilised",
  kittens: "kitten", welpe: "puppy", puppies: "puppy",
  small: "mini", large: "maxi",
};

function zooplusBrandKey(brand: string): string {
  const s = slugify(brand).replace(/-/g, " ").trim();
  if (!s || s === "overig") return "";
  if (s.startsWith("hill s")) return "hills";
  if (s.startsWith("royal canin")) return "royalcanin";
  if (s.startsWith("purina pro plan") || s.startsWith("pro plan")) return "proplan";
  if (s.startsWith("purina one")) return "purinaone";
  if (s.startsWith("edgard")) return "edgardcooper";
  if (s.startsWith("animonda")) return "animonda";
  return s.replace(/\s+/g, "");
}

function zooplusTokens(brand: string, name: string): string[] {
  const bk = zooplusBrandKey(brand);
  const cleaned = slugify(
    name
      .replace(/(\d+\s*x\s*)?\d+(?:[.,]\d+)?\s*(kg|g|gr|gram|ml|l)\b/gi, " ")
      .replace(/wild\s*zwijn/gi, "wildzwijn")
      .replace(/zoete\s*aardappel/gi, "zoeteaardappel")
      .replace(/grain\s*free/gi, "graanvrij"),
  );
  const toks = cleaned
    .split("-")
    .map((t) => ZP_SYN[t] ?? t)
    .filter((t) => t.length > 1 && !SHOP_FILLER.has(t) && t !== bk);
  return [...new Set(toks)];
}

interface ZooplusEntry {
  url: string;
  price?: string;
  pack?: string;
  packGrams: number | null;
  foodType: string;
  tokens: string[];
  hasYoung: boolean;
  hasSenior: boolean;
}

async function main() {
  const started = Date.now();
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(path.join(PUB, "data"), { recursive: true });
  fs.mkdirSync(path.join(PUB, "products"), { recursive: true });

  // The barcode scanner's decoder for browsers without a built-in one (e.g. iPhone Safari). Served from our own site:
  // the Content-Security-Policy blocks the public CDN that the library uses by default.
  fs.copyFileSync(path.join(ROOT, "node_modules", "zxing-wasm", "dist", "reader", "zxing_reader.wasm"), path.join(PUB, "data", "zxing_reader.wasm"));

  // ---------------------------------------------------------------- read
  const raw: Array<{ row: Row; source: Source; file: string }> = [];
  for (const [folder, source] of [
    ["scraped", "scraped"],
    ["manual", "manual"],
    ["brands", "brand"],
  ] as const) {
    for (const file of csvFiles(path.join(DB, folder))) {
      const rows = readCsv(file);
      for (const row of rows) raw.push({ row, source, file: path.relative(DB, file) });
    }
  }
  const overridesFile = path.join(DB, "overrides.csv");
  const overrides = new Map<string, Row>();
  if (fs.existsSync(overridesFile)) {
    for (const r of readCsv(overridesFile)) {
      const ean = normalizeEan(field(r, "ean"));
      if (ean) overrides.set(ean, r);
    }
  }
  // database/zooplus/*.csv: the zooplus product file from Awin (npm run data:zooplus). Every food gets its exact
  // zooplus link by barcode; foods we did not have yet are added only when zooplus shows their ingredient list.
  const zooplus = new Map<string, { url: string; price?: string; pack?: string }>();
  const zooplusByBrand = new Map<string, ZooplusEntry[]>();
  const zooplusNoLabel = new Set<string>();
  for (const file of csvFiles(path.join(DB, "zooplus"))) {
    for (const row of readCsv(file)) {
      const ean = normalizeEan(field(row, "ean"));
      const url = (row.zooplus_url ?? "").trim();
      const price = field(row, "price") || undefined;
      const pack = bundlePack(field(row, "name"), field(row, "pack")) || undefined;
      if (ean && url) zooplus.set(ean, { url, price, pack });
      if (url) {
        const sp = toSpecies(field(row, "species"), field(row, "name"));
        const bk = zooplusBrandKey(field(row, "brand"));
        if (sp && bk) {
          const tokens = zooplusTokens(field(row, "brand"), field(row, "name"));
          if (tokens.length >= 2) {
            const ft = inferFoodType({ name: field(row, "name"), declared: field(row, "foodType"), pack });
            const key = `${sp}|${bk}`;
            const list = zooplusByBrand.get(key) ?? [];
            list.push({
              url,
              price,
              pack,
              packGrams: pack ? packGrams(pack) : null,
              foodType: ft,
              tokens,
              hasYoung: tokens.some((t) => t === "puppy" || t === "kitten" || t === "junior"),
              hasSenior: tokens.some((t) => t === "senior" || t === "mature"),
            });
            zooplusByBrand.set(key, list);
          }
        }
      }
      if (!field(row, "ingredients")) {
        if (ean) zooplusNoLabel.add(ean);
        continue;
      }
      // photos come from database/images (npm run data:zooplus -- --images), never hot-linked from the shop
      raw.push({ row: { ...row, afbeelding: "", ...(pack ? { verpakking: pack } : {}) }, source: "scraped", file: path.relative(DB, file) });
    }
  }
  const brandList = knownBrands(raw.map(({ row }) => ({ name: field(row, "name"), brand: field(row, "brand") })));

  // ---------------------------------------------------------------- clean + merge
  const report: string[] = [];
  const byId = new Map<string, CatalogProduct>();
  const idByName = new Map<string, string>();
  let unusable = 0;
  for (const { row, source, file } of raw) {
    let r = row;
    const ean = normalizeEan(field(row, "ean"));
    const ov = ean ? overrides.get(ean) : undefined;
    if (ov) {
      r = { ...row };
      for (const [k, v] of Object.entries(ov)) if (k !== "ean" && String(v ?? "").trim()) r[k] = v;
    }
    const ctx: RowContext = { knownBrands: brandList, defaultSource: source, trustDeclared: true };
    const p = rowToProduct(r, ctx);
    if (!p) {
      unusable++;
      continue;
    }
    const nk = nameKey(p);
    const existingId = byId.has(p.id) ? p.id : !p.ean ? idByName.get(nk) : undefined;
    const prev = existingId ? byId.get(existingId) : undefined;
    // manual / brand / user rows always win over scraped ones; otherwise keep the richer row, merging missing fields
    const rank = (x: CatalogProduct) => (x.source === "scraped" ? 0 : 1);
    if (!prev) {
      byId.set(p.id, p);
      idByName.set(nk, p.id);
    } else {
      const pWins = rank(p) > rank(prev) || (rank(p) === rank(prev) && p.ingredients.length + p.analysis.length > prev.ingredients.length + prev.analysis.length);
      const merged = pWins ? mergeProducts(p, prev) : mergeProducts(prev, p);
      if (existingId && existingId !== merged.id) byId.delete(existingId);
      byId.set(merged.id, merged);
      idByName.set(nk, merged.id);
    }
    void file;
  }

  // unique slugs
  const slugs = new Set<string>();
  // one spelling per brand ("TROVET" and "Trovet" are the same brand): the most common spelling wins
  {
    const key = (b: string) => b.toLowerCase().replace(/[^a-z0-9]/g, "");
    const counts = new Map<string, Map<string, number>>();
    for (const p of byId.values()) {
      const m = counts.get(key(p.brand)) ?? new Map<string, number>();
      m.set(p.brand, (m.get(p.brand) ?? 0) + 1);
      counts.set(key(p.brand), m);
    }
    for (const p of byId.values()) {
      const m = counts.get(key(p.brand));
      if (m && m.size > 1) p.brand = [...m.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0][0];
    }
  }
  const products = [...byId.values()].sort((a, b) => a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name));
  let zooplusLinked = 0;
  let zooplusFuzzyLinked = 0;
  for (const p of products) {
    let z = p.ean ? zooplus.get(p.ean) : undefined;
    const exactEan = Boolean(z);
    if (!z) {
      const bk = zooplusBrandKey(p.brand);
      const cands = bk ? zooplusByBrand.get(`${p.species}|${bk}`) : undefined;
      if (cands) {
        const pt = zooplusTokens(p.brand, p.name);
        if (pt.length >= 2) {
          const pg = p.pack ? packGrams(p.pack) : null;
          let best: ZooplusEntry | null = null;
          let bestScore = 0;
          let bestSamePack = false;
          for (const c of cands) {
            if ((p.foodType === "dry" || p.foodType === "wet") && (c.foodType === "dry" || c.foodType === "wet") && c.foodType !== p.foodType) continue;
            if (p.lifeStage === "young" && !c.hasYoung) continue;
            if (p.lifeStage === "adult" && (c.hasYoung || c.hasSenior)) continue;
            if (p.lifeStage === "senior" && !c.hasSenior) continue;
            const inter = pt.filter((t) => c.tokens.includes(t)).length;
            const union = new Set([...pt, ...c.tokens]).size;
            const score = inter / union;
            const samePack = Boolean(pg && c.packGrams && pg === c.packGrams);
            if (score > bestScore || (score === bestScore && samePack && !bestSamePack)) {
              bestScore = score;
              best = c;
              bestSamePack = samePack;
            }
          }
          if (best && bestScore >= 0.72) {
            z = best;
            zooplusFuzzyLinked++;
          }
        }
      }
    }
    if (!z) continue;
    p.zooplusUrl = z.url;
    if (!p.pack && z.pack) p.pack = z.pack;
    if (!p.price && z.price) {
      const n = Number.parseFloat(z.price.replace(",", "."));
      if (Number.isFinite(n) && n > 0 && n < 1000) {
        const pg = packGrams(p.pack);
        const zg = z.pack ? packGrams(z.pack) : null;
        if (exactEan) {
          // When zooplus sells a multipack (e.g. 6x400g) under the single-can EAN (400g), scale price to match p.pack
          p.price = priceForPack(n, z.pack, p.pack);
        } else if (pg && zg && pg === zg) {
          p.price = n;
        }
      }
    }
    zooplusLinked++;
  }
  for (const p of products) {
    let s = p.slug;
    let n = 2;
    while (slugs.has(s)) s = `${p.slug}-${n++}`;
    p.slug = s;
    slugs.add(s);
  }

  // ---------------------------------------------------------------- images
  const imgSrc = path.join(DB, "images");
  const imgFiles = new Map<string, string>();
  if (fs.existsSync(imgSrc)) {
    for (const f of fs.readdirSync(imgSrc)) {
      const m = f.match(/^(\d{8,14})\.(jpe?g|png|webp)$/i);
      if (m) imgFiles.set(normalizeEan(m[1]), path.join(imgSrc, f));
    }
  }
  // database/image-credits.csv: photos from openly licensed sources (filled by tools/fetch_opff_images.py)
  const credits = new Map<string, { source: string; license: string; url?: string }>();
  const creditsFile = path.join(DB, "image-credits.csv");
  if (fs.existsSync(creditsFile)) {
    for (const r of readCsv(creditsFile)) {
      const ean = normalizeEan(r.ean ?? "");
      const source = (r.bron ?? r.source ?? "").trim();
      if (ean && source) credits.set(ean, { source, license: (r.licentie ?? r.license ?? "").trim(), ...(r.url ? { url: r.url.trim() } : {}) });
    }
  }
  let imagesDone = 0;
  for (const p of products) {
    const src = p.ean ? imgFiles.get(p.ean) : undefined;
    if (!src) continue;
    const dest = path.join(PUB, "products", `${p.ean}.webp`);
    const stale = !fs.existsSync(dest) || fs.statSync(dest).mtimeMs < fs.statSync(src).mtimeMs;
    if (stale) {
      try {
        await sharp(src).rotate().resize({ width: 480, height: 480, fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toFile(dest);
        imagesDone++;
      } catch (e) {
        report.push(`IMAGE  ${p.ean}: could not convert (${(e as Error).message})`);
        continue;
      }
    }
    p.image = `/products/${p.ean}.webp`;
    const credit = credits.get(p.ean);
    if (credit) p.imageCredit = credit;
  }
  // Share product photos across pack sizes of the same recipe (e.g. 1.5 kg -> 5 kg without its own EAN/photo)
  const photoByRecipe = new Map<string, { image: string; imageCredit?: CatalogProduct["imageCredit"] }>();
  for (const p of products) {
    if (!p.image) continue;
    const key = `${p.species}|${p.foodType}|${recipeKey(p)}`;
    if (!photoByRecipe.has(key)) photoByRecipe.set(key, { image: p.image, imageCredit: p.imageCredit });
  }
  for (const p of products) {
    if (p.image) continue;
    const donor = photoByRecipe.get(`${p.species}|${p.foodType}|${recipeKey(p)}`);
    if (!donor) continue;
    p.image = donor.image;
    if (donor.imageCredit) p.imageCredit = donor.imageCredit;
  }

  // ---------------------------------------------------------------- blog images
  // content/blog/<slug>/*.png|jpg -> public/blog-images/<slug>/*.webp (max 1600 px wide)
  const blogDir = path.join(ROOT, "content", "blog");
  let blogImages = 0;
  if (fs.existsSync(blogDir)) {
    for (const d of fs.readdirSync(blogDir, { withFileTypes: true })) {
      if (!d.isDirectory() || d.name.startsWith("_") || d.name.startsWith(".")) continue;
      for (const f of fs.readdirSync(path.join(blogDir, d.name))) {
        const m = f.match(/^(.+)\.(png|jpe?g|webp)$/i);
        if (!m) continue;
        const src = path.join(blogDir, d.name, f);
        const destDir = path.join(PUB, "blog-images", d.name);
        const dest = path.join(destDir, `${m[1]}.webp`);
        if (fs.existsSync(dest) && fs.statSync(dest).mtimeMs >= fs.statSync(src).mtimeMs) continue;
        fs.mkdirSync(destDir, { recursive: true });
        try {
          await sharp(src).rotate().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 80 }).toFile(dest);
          blogImages++;
        } catch (e) {
          report.push(`BLOG IMAGE ${d.name}/${f}: ${(e as Error).message}`);
        }
      }
    }
  }

  // ---------------------------------------------------------------- owner photo
  // content/about/photo.jpg (or .png/.webp, any size) -> public/about-photo.webp for the About page (portrait, 4:5)
  {
    const aboutDir = path.join(ROOT, "content", "about");
    const src = fs.existsSync(aboutDir) ? fs.readdirSync(aboutDir).find((f) => /^photo\.(jpe?g|png|webp)$/i.test(f)) : undefined;
    const dest = path.join(PUB, "about-photo.webp");
    if (src) {
      const from = path.join(aboutDir, src);
      if (!fs.existsSync(dest) || fs.statSync(dest).mtimeMs < fs.statSync(from).mtimeMs) {
        try {
          await sharp(from).rotate().resize({ width: 480, height: 600, fit: "cover", position: "top" }).webp({ quality: 82 }).toFile(dest);
        } catch (e) {
          report.push(`ABOUT PHOTO ${src}: ${(e as Error).message}`);
        }
      }
    } else if (fs.existsSync(dest)) fs.unlinkSync(dest);
  }

  // ---------------------------------------------------------------- score
  const details: Record<Species, ProductDetail[]> = { dog: [], cat: [] };
  const index: Record<Species, IndexEntry[]> = { dog: [], cat: [] };
  const slugMap: Record<string, Species> = {};
  const problems = { noIngredients: [] as string[], noAnalysis: [] as string[], suspicious: [] as string[], lowConfidence: 0, hazards: [] as string[] };

  for (const p of products) {
    const result = scoreProduct(p);
    const allergens = detectAllergens(p.ingredients);
    const proteins = [
      ...new Set(
        result.ingredients
          .filter((i) => ["meat", "fish", "egg", "insect", "animal_extract", "generic_animal"].includes(i.info.kind))
          .flatMap((i) => (i.info.species ? [i.info.species] : speciesIn(i.raw)))
          .filter((s) => !["dairy", "egg"].includes(s) || s === "egg"),
      ),
    ].slice(0, 6);
    const ingredients: IngredientView[] = result.ingredients.map((i) => ({
      raw: i.raw,
      kind: i.info.kind,
      share: Math.round(i.share * 1000) / 10,
      ...(i.pct !== undefined ? { pct: i.pct } : {}),
      named: i.info.clarity >= 0.5,
    }));
    const n = result.nutrition;
    const detail: ProductDetail = {
      id: p.id,
      ean: p.ean,
      slug: p.slug,
      name: p.name,
      brand: p.brand,
      species: p.species,
      foodType: p.foodType,
      lifeStage: p.lifeStage,
      category: p.category,
      pack: p.pack,
      ...(p.price ? { price: p.price } : {}),
      ...(p.bolUrl ? { bolUrl: p.bolUrl } : {}),
      ...(p.zooplusUrl ? { zooplusUrl: p.zooplusUrl } : {}),
      ...(p.image ? { image: p.image } : {}),
      ...(p.image && p.imageCredit ? { imageCredit: p.imageCredit } : {}),
      source: p.source,
      ingredientsText: p.ingredients,
      analysisText: p.analysis,
      score: result.score,
      grade: result.grade,
      confidence: result.confidence,
      ...(result.notScored ? { notScored: result.notScored } : {}),
      pillars: result.pillars,
      positives: result.positives,
      negatives: result.negatives,
      flags: result.flags,
      animalProteinShare: result.animalProteinShare === null ? null : Math.round(result.animalProteinShare * 1000) / 1000,
      animalDmShare: result.animalDmShare === null ? null : Math.round(result.animalDmShare * 1000) / 1000,
      grainFree: result.grainFree,
      nutrition: n,
      ingredients,
      allergens,
      proteins,
    };
    details[p.species].push(detail);
    slugMap[p.slug] = p.species;
    index[p.species].push(detailToIndex(detail));

    // ---- data-quality report
    const label = `${p.ean || p.id} | ${p.brand} | ${p.name}`;
    if (p.category === "complete") {
      if (!p.ingredients) problems.noIngredients.push(label);
      else if (!p.analysis) problems.noAnalysis.push(label);
      const isPlantBased = /\b(plant[-\s]?based|plantaardig\w*|veggie|vegetal|vega|vegetarisch\w*|vegan\w*|hypo[-\s]?sensitive\s+groente)\b/i.test(`${p.brand} ${p.name}`);
      if (result.score !== null && (result.animalProteinShare ?? 0) === 0 && result.ingredients.length > 0 && !isPlantBased) problems.suspicious.push(`${label}  (no animal ingredient recognised: check the ingredient text)`);
      if (result.confidence === "low") problems.lowConfidence++;
      if (result.flags.some((f) => f.severity === "hazard")) problems.hazards.push(`${label}  -> ${result.flags.filter((f) => f.severity === "hazard").map((f) => f.code).join(",")}`);
    }
  }

  // ---------------------------------------------------------------- write
  const writeJson = (file: string, data: unknown) => fs.writeFileSync(file, JSON.stringify(data));
  for (const sp of ["dog", "cat"] as const) {
    details[sp].sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    index[sp].sort((a, b) => (b.sc ?? -1) - (a.sc ?? -1) || a.n.localeCompare(b.n));
    writeJson(path.join(OUT, `products.${sp}.json`), details[sp]);
    writeJson(path.join(PUB, "data", `index.${sp}.json`), index[sp]);
  }
  // Browsers keep the food index for a long time: its address carries a version that changes with the content,
  // so a visitor never keeps searching an old list after a data update.
  const indexVersion = createHash("sha1").update(JSON.stringify(index)).digest("hex").slice(0, 10);
  writeJson(path.join(OUT, "index-version.json"), { v: indexVersion });
  writeJson(path.join(OUT, "slugs.json"), slugMap);
  const eanMap: Record<string, string> = {};
  for (const p of products) if (p.ean) eanMap[p.ean] = p.slug;
  writeJson(path.join(OUT, "ean.json"), eanMap);
  const brands = (sp: Species) => [...new Set(index[sp].filter((e) => e.c === "complete").map((e) => e.b))].sort((a, b) => a.localeCompare(b));
  const meta: Meta = {
    generatedAt: new Date().toISOString(),
    counts: {
      dog: index.dog.length,
      cat: index.cat.length,
      scoredDog: index.dog.filter((e) => e.sc !== null).length,
      scoredCat: index.cat.filter((e) => e.sc !== null).length,
    },
    brands: { dog: brands("dog"), cat: brands("cat") },
  };
  writeJson(path.join(OUT, "meta.json"), meta);

  const lines = [
    `Scanabowl data build - ${meta.generatedAt}`,
    `Products: ${products.length} (dogs ${meta.counts.dog}, cats ${meta.counts.cat}); scored: ${meta.counts.scoredDog + meta.counts.scoredCat}`,
    `Rows read: ${raw.length}; unusable rows skipped: ${unusable}; images converted this run: ${imagesDone}; blog images: ${blogImages}; products with a photo: ${products.filter((p) => p.image).length}`,
    ...(zooplus.size ? [`zooplus product file: ${zooplus.size} foods, ${zooplusLinked} linked to a food on the site (${zooplusFuzzyLinked} via recipe+pack match); ${[...zooplusNoLabel].filter((e) => !eanMap[e]).length} new foods not added because zooplus shows no ingredient list`] : []),
    "",
    `== TOXIC INGREDIENTS FOUND (${problems.hazards.length}) - please double-check the ingredient text`,
    ...problems.hazards.slice(0, 60),
    "",
    `== NO INGREDIENT TEXT (${problems.noIngredients.length}) - fill in \"ingredienten\" so these can be scored`,
    ...problems.noIngredients.slice(0, 100),
    "",
    `== NO ANALYSIS TEXT (${problems.noAnalysis.length}) - scored with reduced confidence; fill in \"analyse\" for a more precise score`,
    ...problems.noAnalysis.slice(0, 100),
    "",
    `== SUSPICIOUS (${problems.suspicious.length}) - ingredient text probably wrong (scraper glitch)`,
    ...problems.suspicious.slice(0, 100),
  ];
  fs.writeFileSync(path.join(DB, "build-report.txt"), lines.join("\n"), "utf8");

  console.log(
    `data: ${products.length} products (${meta.counts.dog} dog / ${meta.counts.cat} cat), ${meta.counts.scoredDog + meta.counts.scoredCat} scored, ${imagesDone} images, ${((Date.now() - started) / 1000).toFixed(1)}s`,
  );
  console.log(`report: database/build-report.txt  (no ingredients: ${problems.noIngredients.length}, suspicious: ${problems.suspicious.length}, hazards: ${problems.hazards.length})`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
