import { createHash } from "node:crypto";
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { slugify, stageInName } from "../lib/catalog/clean";
import { noResultSlug } from "../lib/analytics";
import { popularFoods } from "../lib/data/popular";
import { getProduct } from "../lib/data/products";
import { formatAmount } from "../lib/format";
import { negotiate } from "../lib/i18n/config";
import { createT, fillLinkLanguage } from "../lib/i18n/t";
import { allergenInText } from "../lib/labels";
import { clampDescription } from "../lib/meta";
import { shopLinks } from "../lib/shops";

describe("life stage in the product name", () => {
  it("wins over loose shop tags", () => {
    expect(stageInName("Applaws Cat Adult - Kip 400 g")).toBe("adult");
    expect(stageInName("Orijen Whole Prey Cat & Kitten Kip&Kalkoen")).toBe("all");
    expect(stageInName("Royal Canin Kitten 2 kg")).toBe("young");
    expect(stageInName("Eukanuba Senior Small Breed")).toBe("senior");
    expect(stageInName("Hill's Feline Young Adult Sterilised")).toBe("adult");
    expect(stageInName("Carnilove Cans Chicken & Lamb")).toBeUndefined();
  });
});

describe("searches without results", () => {
  it("are reported as a short, readable address without personal details", () => {
    expect(noResultSlug("Kitekat  Kip & Rijst!")).toBe("kitekat-kip-rijst");
    expect(noResultSlug("Pâtée für Katzen")).toBe("patee-fur-katzen");
    expect(noResultSlug("x".repeat(100)).length).toBe(60);
  });
});

describe("links in texts", () => {
  it("get the page language, while a plain {lang} placeholder keeps working", () => {
    const t = createT(fillLinkLanguage({ a: "Zie de [methode](/{lang}/how-we-score).", b: "Originele versie ({lang})." }, "nl"));
    expect(t("a")).toBe("Zie de [methode](/nl/how-we-score).");
    expect(t("b", { lang: "English" })).toBe("Originele versie (English).");
  });
});

describe("brand and product slugs", () => {
  it("transliterates Nordic letters such as ø cleanly", () => {
    expect(slugify("Smølke")).toBe("smolke");
    expect(slugify("Smølke Adult Kip")).toMatch(/^smolke-/);
  });
});

describe("language from the browser", () => {
  it("follows the visitor's order and skips languages marked as unwanted (q=0)", () => {
    expect(negotiate("fr;q=0.5, de;q=0.9")).toBe("de");
    expect(negotiate("de;q=0, en;q=0.4")).toBe("en");
    expect(negotiate("de;q=0")).toBe("nl");
    expect(negotiate(null)).toBe("nl");
  });
});

describe("amounts and allergen names in a sentence", () => {
  it("follow the language", () => {
    expect(formatAmount(12.5, "nl")).toBe("12,50");
    expect(formatAmount(12.5, "en")).toBe("12.50");
    const t = createT({ allergen: { chicken: "Huhn" } });
    expect(allergenInText(t, "chicken", "de")).toBe("Huhn");
    expect(allergenInText(t, "chicken", "nl")).toBe("huhn");
  });
});

describe("shop links", () => {
  it("only call a bol.com link exact when it really goes to bol.com", () => {
    const bol = (bolUrl?: string) => shopLinks({ ean: "8712345678906", name: "X", brand: "Y", bolUrl }, "nl", "t").find((s) => s.id === "bol")!;
    expect(bol("https://www.bol.com/nl/nl/p/x/1/").exact).toBe(true);
    expect(bol("https://evil.example/bol.com").exact).toBe(false);
    expect(bol("https://evil.example/bol.com").url).not.toContain("evil.example");
    expect(bol().exact).toBe(false);
  });
});

describe("popular foods", () => {
  it("show the current score of foods that exist", async () => {
    const foods = await popularFoods();
    expect(foods.length).toBeGreaterThanOrEqual(12);
    for (const f of foods) expect((await getProduct(f.slug))?.score).toBe(f.score);
  });
});

describe("barcode scanner fallback", () => {
  it("has its decoder on our own site, in the version the library asks for", async () => {
    const mod = await import("barcode-detector/ponyfill");
    const wasm = fs.readFileSync("public/data/zxing_reader.wasm");
    expect(wasm.subarray(0, 4).toString("latin1")).toBe("\0asm");
    expect(createHash("sha256").update(wasm).digest("hex")).toBe(mod.ZXING_WASM_SHA256);
  });
});

describe("meta description clamping", () => {
  it("keeps short descriptions untouched and clamps long ones at a word boundary", () => {
    expect(clampDescription("Short description.")).toBe("Short description.");
    const long =
      "Dit is een vrij lange Nederlandse beschrijving met meerdere woorden die net iets voorbij de maximale grens van honderdvijfenvijftig tekens komt voor zoekmachines.";
    const clamped = clampDescription(long, 155);
    expect(clamped.length).toBeLessThanOrEqual(155);
    expect(clamped.endsWith("…")).toBe(true);
    expect(clamped).not.toMatch(/\s…$/);
  });
});
