import { describe, expect, it } from "vitest";
import { feedItem, parseFeed } from "../lib/catalog/awin-feed";
import { bundlePack, priceForPack } from "../lib/catalog/packs";
import { productToRow, rowToProduct, type RowContext } from "../lib/catalog/records";
import { packGrams } from "../lib/pets/energy";

describe("bonus bags", () => {
  it("count the whole bag, not only the free kilos", () => {
    expect(packGrams("10+2 kg")).toBe(12000);
    expect(packGrams("14 + 2,5 kg")).toBe(16500);
  });
  it("are not confused with an age", () => {
    expect(packGrams("Senior 7+ 12 kg")).toBe(12000);
    expect(packGrams("7+ 3 kg")).toBe(3000);
  });
});

describe("shop bundles", () => {
  it("get the pack of the whole bundle, because that is what the price is for", () => {
    expect(bundlePack("Lily's Kitchen Wild Campfire Stew Voordeelpakket: 24 x, 400 g", "400 g")).toBe("24 x 400 g");
    expect(bundlePack("Wellness Core Large Breed 2x, 10kg", "10kg")).toBe("2 x 10 kg");
    expect(bundlePack("Royal Canin Maine Coon Adult 10+2 kg gratis!", "2 kg")).toBe("10+2 kg");
  });
  it("leave everything else alone", () => {
    expect(bundlePack("Applaws Adult Kip 2 kg + 6 x 156 g", "2 kg")).toBe("2 kg"); // two different products
    expect(bundlePack("Animonda Carny 6 x 400 g", "6 x 400 g")).toBe("6 x 400 g");
    expect(bundlePack("Josera Kids hondenvoer 15 kg", "15 kg")).toBe("15 kg");
    expect(bundlePack("Senior 7+ 2 kg", "2 kg")).toBe("2 kg");
    expect(bundlePack("Kattenvoer", "")).toBe("");
  });
  it("are recognised while importing a new zooplus file", () => {
    const rows = parseFeed(
      [
        "product_name,search_price,merchant_deep_link,brand_name,ean,merchant_category",
        `"Royal Canin Maine Coon Adult 10+2 kg gratis!","90.99","https://www.zooplus.nl/shop/katten/kattenvoer_droog/royal_canin/1","Royal Canin","3182550798136","Kat > Kattenvoer > Droogvoer"`,
      ].join("\n"),
    );
    expect(feedItem(rows[0])!.pack).toBe("10+2 kg");
  });
});

describe("price for another pack", () => {
  it("converts a bundle price to the pack on the page", () => {
    expect(priceForPack(104.99, "24 x 400 g", "400 g")).toBe(4.37);
    expect(priceForPack(90.99, "10+2 kg", "12 kg")).toBe(90.99);
  });
  it("leaves the price alone when a pack is unknown, and never invents one", () => {
    expect(priceForPack(9.99, "", "400 g")).toBe(9.99);
    expect(priceForPack(9.99, "400 g", undefined)).toBe(9.99);
    expect(priceForPack(undefined, "400 g", "2 kg")).toBeUndefined();
    expect(priceForPack(900, "1 kg", "20 kg")).toBeUndefined();
  });
});

describe("a brand's product file", () => {
  it("keeps category, food type and life stage when it is written and read back", () => {
    const ctx: RowContext = { knownBrands: ["Merk"], defaultSource: "brand", trustDeclared: true };
    const base = { ean: "8712345678906", merk: "Merk", naam: "Merk Rundreepjes 100 g", doeldier: "Hond", ingredienten: "rund 90%, mineralen, zout, kruiden", analyse: "" };
    for (const extra of [
      { categorie: "Snack", voertype: "Halfvochtig", levensfase: "Alle leeftijden" },
      { categorie: "Supplement", voertype: "Overig", levensfase: "Senior" },
      { categorie: "Volledig", voertype: "Diepvriesvoer", levensfase: "Jong (puppy/kitten)" },
    ]) {
      const first = rowToProduct({ ...base, ...extra }, ctx)!;
      const row = Object.fromEntries(Object.entries(productToRow(first)).map(([k, v]) => [k, String(v ?? "")]));
      const again = rowToProduct(row, ctx)!;
      expect([again.category, again.foodType, again.lifeStage]).toEqual([first.category, first.foodType, first.lifeStage]);
    }
  });
});
