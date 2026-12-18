import { describe, expect, it } from "vitest";
import { parseAnalysis } from "../lib/scoring/parse-analysis";
import { parseIngredients } from "../lib/scoring/parse-ingredients";
import { translateIngredient } from "../lib/scoring/translate-ingredient";
import { detectAllergens, checkAllergies } from "../lib/scoring/allergens";
import { computeNutrition, estimateMePer100g } from "../lib/scoring/nutrition";
import { scoreProduct, gradeFor } from "../lib/scoring/score";
import { dailyEnergy, gramsPerDay, lifeStageOf, packGrams } from "../lib/pets/energy";
import { normalizeEan, inferFoodType, inferCategory, cleanName, extractPack } from "../lib/catalog/clean";
import type { PetProfile } from "../lib/scoring/types";

const pet = (over: Partial<PetProfile> = {}): PetProfile => ({
  id: "t",
  name: "Test",
  species: "dog",
  weightKg: 15,
  neutered: false,
  activity: "moderate",
  bodyCondition: "ideal",
  allergens: [],
  customAllergens: [],
  strictAllergies: true,
  ageYears: 4,
  ...over,
});

describe("parseAnalysis", () => {
  it("reads the usual Dutch label formats", () => {
    const a = parseAnalysis("Ruw eiwit: 31,0% - Ruwe celstof: 2,7% - Ruw vet: 21,0% - Ruwe as: 6,5% - Metaboliseerbare energie: 4.216kcal/kg.");
    expect(a).toMatchObject({ protein: 31, fibre: 2.7, fat: 21, ash: 6.5, kcalPer100g: 422 });
  });
  it("reads values without a percent sign", () => {
    const a = parseAnalysis("Ruw Eiwit: 5,9;Ruwe Celstof: 0,1;Ruw Vet: 3;Ruwe As: 0,3;Vocht: 89");
    expect(a).toMatchObject({ protein: 5.9, fibre: 0.1, fat: 3, ash: 0.3, moisture: 89 });
  });
  it("does not confuse fatty acids with fat", () => {
    const a = parseAnalysis("Eiwit: 26%, Vetgehalte: 15%, Omega-6 vetzuren: 2,1%, Ruwe as: 6,4%");
    expect(a.fat).toBe(15);
  });
  it("rejects garbage that adds up to more than 100 %", () => {
    expect(parseAnalysis("Eiwit 60%, vet 40%, as 30%, vocht 20%")).toEqual({});
  });
  it("reads 'vochtigheid' as moisture", () => {
    expect(parseAnalysis("ruw eiwit 13,1% ruw vet 9,2% ruwe as 2,2% ruwe celstof 0,5% vochtigheid 67,5%").moisture).toBe(67.5);
  });
});

describe("dry food filed as wet food", () => {
  it("is recognised from the analysis when the label gives no moisture", () => {
    // a 400 g bag of kibble that a shop listed under "Natvoer"
    const n = computeNutrition("cat", "wet", { protein: 38, fat: 20, ash: 10.5, fibre: 2.1 })!;
    expect(n.asFed.moisture).toBe(9);
    expect(n.dm.protein).toBeLessThan(45);
  });
  it("leaves real wet food alone", () => {
    const n = computeNutrition("dog", "wet", { protein: 12, fat: 10, ash: 2.5, fibre: 0.5 })!;
    expect(n.asFed.moisture).toBe(78);
  });
});

describe("ingredient parsing", () => {
  it("strips scraper header junk and uses | as separator", () => {
    const { ingredients } = parseIngredients("Gewicht: 3 kg. ingrediënten: rijst | kip 20% | dierlijk vet");
    expect(ingredients.map((i) => i.raw)).toEqual(["rijst", "kip", "dierlijk vet"]);
    expect(ingredients[1].pct).toBe(20);
  });
  it("reads a percentage that sits inside brackets", () => {
    const { ingredients } = parseIngredients("vlees en dierlijke bijproducten (14%, waarvan rund 4%), mineralen");
    expect(ingredients[0].pct).toBe(14);
    expect(ingredients[0].info.kind).toBe("generic_animal");
  });
  it("keeps only the first flavour of a multipack", () => {
    const { ingredients } = parseIngredients("met Rund: Samenstelling: rund 40%, rijst. met Kip: Samenstelling: kip 40%, rijst.");
    expect(ingredients.some((i) => /kip/i.test(i.raw))).toBe(false);
  });
  it("estimates shares that add up to 1 and never grow down the list", () => {
    const { ingredients } = parseIngredients("kip (gedehydreerd) 25%, rijst, maïs, dierlijk vet, gist, mineralen");
    expect(ingredients.reduce((s, i) => s + i.share, 0)).toBeCloseTo(1, 5);
    expect(ingredients[2].share).toBeLessThanOrEqual(ingredients[1].share + 1e-9);
  });
  it("preserves European decimal commas in percentages without splitting on the comma", () => {
    const { ingredients } = parseIngredients("42% kip, 3,3% zoete aardappelen, 0,2% zalmolie, mineralen");
    expect(ingredients.map((i) => i.raw)).toEqual(["kip", "zoete aardappelen", "zalmolie", "mineralen"]);
    expect(ingredients[1].pct).toBe(3.3);
    expect(ingredients[2].pct).toBe(0.2);
  });
  it("translates ingredients into the active page locale (nl, en, de, fr)", () => {
    expect(translateIngredient("vlees en dierlijke bijproducten", "en")).toBe("meat and animal derivatives");
    expect(translateIngredient("vlees en dierlijke bijproducten", "de")).toBe("Fleisch und tierische Nebenerzeugnisse");
    expect(translateIngredient("vlees en dierlijke bijproducten", "fr")).toBe("viandes et sous-produits animaux");
    expect(translateIngredient("gedroogde bietenpulp", "en")).toBe("dried beet pulp");
    expect(translateIngredient("gedroogde bietenpulp", "de")).toBe("getrocknete Rübenschnitzel");
    expect(translateIngredient("gedroogde bietenpulp", "fr")).toBe("pulpe de betterave séchée");
    expect(translateIngredient("salmon oil", "nl")).toBe("zalmolie");
    expect(translateIngredient("glucosamine 500 mg/kg", "de")).toBe("Glucosamin (500 mg/kg)");
  });
});

describe("allergens", () => {
  it("finds named sources in Dutch, English and German", () => {
    expect(detectAllergens("Kippenvet, rundvlees, zalmolie").definite).toEqual(expect.arrayContaining(["chicken", "beef", "fish"]));
    expect(detectAllergens("chicken meal, wheat, whey").definite).toEqual(expect.arrayContaining(["chicken", "wheat", "dairy"]));
    expect(detectAllergens("Huhn, Weizen, Lachs").definite).toEqual(expect.arrayContaining(["chicken", "wheat", "fish"]));
  });
  it("does not treat protein or lactic acid as egg or dairy", () => {
    const a = detectAllergens("dierlijk eiwit, melkzuur, plantaardig eiwitextract");
    expect(a.definite).not.toContain("egg");
    expect(a.definite).not.toContain("dairy");
  });
  it("marks vague wording as possible, never as definite", () => {
    const a = detectAllergens("vlees en dierlijke bijproducten, granen");
    expect(a.definite).toEqual([]);
    expect(a.possible).toEqual(expect.arrayContaining(["chicken", "beef", "pork", "wheat", "corn"]));
    expect(a.possible).not.toContain("fish");
  });
  it("hides a product for an allergic pet in strict mode, and only definite hits otherwise", () => {
    const match = detectAllergens("vlees en dierlijke bijproducten, rijst");
    const strict = checkAllergies(match, undefined, { allergens: ["chicken"], customAllergens: [], strictAllergies: true });
    const loose = checkAllergies(match, undefined, { allergens: ["chicken"], customAllergens: [], strictAllergies: false });
    expect(strict.excluded).toBe(true);
    expect(loose.excluded).toBe(false);
    const named = checkAllergies(detectAllergens("kip, rijst"), undefined, { allergens: ["chicken"], customAllergens: [], strictAllergies: false });
    expect(named.excluded).toBe(true);
  });
  it("resolves custom allergen words in another language", () => {
    const v = checkAllergies(detectAllergens("kalkoen, rijst"), "kalkoen, rijst", { allergens: [], customAllergens: ["turkey"], strictAllergies: true });
    expect(v.excluded).toBe(true);
  });
});

describe("energy and portions (FEDIAF 2021)", () => {
  it("matches the FEDIAF worked example: 15 kg dog at 110 kcal/kg^0.75 = 838 kcal", () => {
    const e = dailyEnergy(pet({ weightKg: 15, ageYears: 4 }));
    expect(e.kcal).toBe(838);
  });
  it("matches the FEDIAF worked example: 4 kg neutered cat at 75 kcal/kg^0.67 = ~189 kcal", () => {
    const e = dailyEnergy(pet({ species: "cat", weightKg: 4, neutered: true, ageYears: 4 }));
    expect(e.kcal).toBeGreaterThanOrEqual(187);
    expect(e.kcal).toBeLessThanOrEqual(192);
  });
  it("gives a growing puppy more energy per kg than an adult", () => {
    const puppy = dailyEnergy(pet({ weightKg: 8, ageYears: 0.4, dogSize: "medium" }));
    const adult = dailyEnergy(pet({ weightKg: 8, ageYears: 4 }));
    expect(puppy.stage).toBe("young");
    expect(puppy.kcal).toBeGreaterThan(adult.kcal);
  });
  it("derives life stage from age and size", () => {
    expect(lifeStageOf({ species: "cat", ageYears: 0.5 })).toBe("young");
    expect(lifeStageOf({ species: "cat", ageYears: 11 })).toBe("senior");
    expect(lifeStageOf({ species: "dog", ageYears: 7, dogSize: "giant" })).toBe("senior");
    expect(lifeStageOf({ species: "dog", ageYears: 7, dogSize: "small" })).toBe("adult");
  });
  it("converts energy to grams and parses pack sizes", () => {
    expect(gramsPerDay(838, 380)).toBe(221);
    expect(packGrams("12x85 g")).toBe(1020);
    expect(packGrams("1.5 kg")).toBe(1500);
    expect(packGrams("70 g")).toBe(70);
  });
  it("estimates ME with the NRC/FEDIAF equation", () => {
    // typical dry cat food: 35 % protein, 15 % fat, 3 % fibre, 8 % ash, 8 % moisture
    const me = estimateMePer100g("cat", { protein: 35, fat: 15, fibre: 3, nfe: 31, moisture: 8 });
    expect(me).toBeGreaterThan(370);
    expect(me).toBeLessThan(395);
  });
});

const wetCatMeat = {
  species: "cat" as const,
  foodType: "wet" as const,
  lifeStage: "adult" as const,
  category: "complete" as const,
  ingredients: "kip 60%, kippenlever 10%, bouillon, zalmolie 1%, mineralen, taurine",
  analysis: "Vocht: 80%, Eiwit: 12%, Vetgehalte: 5%, Ruwe as: 1.8%, Ruwe celstof: 0.3%",
};
const dryCatCereal = {
  species: "cat" as const,
  foodType: "dry" as const,
  lifeStage: "adult" as const,
  category: "complete" as const,
  ingredients: "tarwe, maïs, maïsgluten, vlees en dierlijke bijproducten, suiker, plantaardige bijproducten, mineralen",
  analysis: "Eiwit: 28%, Vetgehalte: 11%, Ruwe as: 7%, Ruwe celstof: 3%, Vocht: 9%",
};

describe("scoreProduct", () => {
  it("rewards a meat-based wet cat food far above a cereal-based dry cat food", () => {
    const good = scoreProduct(wetCatMeat);
    const poor = scoreProduct(dryCatCereal);
    expect(good.score!).toBeGreaterThan(poor.score! + 25);
    expect(good.grade).toMatch(/[AB]/);
    expect(poor.grade).toMatch(/[DE]/);
    expect(poor.negatives.map((n) => n.code)).toEqual(expect.arrayContaining(["sugar"]));
  });
  it("never scores veterinary diets, treats or complementary foods", () => {
    for (const category of ["veterinary", "treat", "supplement", "complementary"] as const) {
      const r = scoreProduct({ ...wetCatMeat, category });
      expect(r.score).toBeNull();
      expect(r.notScored).toBe(category);
    }
  });
  it("caps foods with a toxic ingredient at 25", () => {
    const r = scoreProduct({ ...wetCatMeat, ingredients: "kip 60%, uipoeder, mineralen" });
    expect(r.score!).toBeLessThanOrEqual(25);
    expect(r.flags.some((f) => f.severity === "hazard")).toBe(true);
    expect(r.grade).toBe("E");
  });
  it("flags propylene glycol for cats but not for dogs", () => {
    const cat = scoreProduct({ ...wetCatMeat, ingredients: "kip 60%, propyleenglycol, mineralen" });
    const dog = scoreProduct({ ...wetCatMeat, species: "dog", ingredients: "kip 60%, propyleenglycol, mineralen" });
    expect(cat.flags.some((f) => f.code === "propylene_glycol")).toBe(true);
    expect(dog.flags.some((f) => f.code === "propylene_glycol")).toBe(false);
  });
  it("only flags whole grapes, not grape-seed extract in a flavouring", () => {
    const seed = scoreProduct({ ...dryCatCereal, species: "dog", ingredients: "kip, rijst, druivenpitextract, mineralen" });
    expect(seed.flags.some((f) => f.code === "raisins")).toBe(false);
    const raisin = scoreProduct({ ...dryCatCereal, species: "dog", ingredients: "kip, rijst, rozijnen, mineralen" });
    expect(raisin.score!).toBeLessThanOrEqual(25);
  });
  it("lowers confidence when the analysis is missing, and still returns a score", () => {
    const r = scoreProduct({ ...wetCatMeat, analysis: "" });
    expect(r.score).not.toBeNull();
    expect(r.confidence).toBe("low");
    expect(r.negatives.some((n) => n.code === "analysis_missing")).toBe(true);
  });
  it("reports grain-free only when no cereal is listed", () => {
    expect(scoreProduct(wetCatMeat).grainFree).toBe(true);
    expect(scoreProduct(dryCatCereal).grainFree).toBe(false);
  });
  it("keeps scores within 0-100 and grades consistent", () => {
    for (const p of [wetCatMeat, dryCatCereal]) {
      const r = scoreProduct(p);
      expect(r.score!).toBeGreaterThanOrEqual(0);
      expect(r.score!).toBeLessThanOrEqual(100);
      expect(r.grade).toBe(gradeFor(r.score!));
    }
    const pil = scoreProduct(wetCatMeat).pillars!;
    expect(pil.nutrition.max + pil.ingredients.max + pil.formulation.max).toBe(100);
  });
  it("marks a food below the FEDIAF protein minimum", () => {
    const r = scoreProduct({ ...dryCatCereal, analysis: "Eiwit: 18%, Vetgehalte: 11%, Ruwe as: 7%, Ruwe celstof: 3%, Vocht: 9%" });
    expect(r.negatives.some((n) => n.code === "protein_below_min")).toBe(true);
  });
  it("flags high dry-matter calcium (high bone/mineral load) and ignores impossible parse outliers", () => {
    const base = scoreProduct({
      ...dryCatCereal,
      species: "dog",
      analysis: "Eiwit: 28%, Vetgehalte: 14%, Ruwe as: 11%, Ruwe celstof: 3%, Vocht: 9%, Calcium: 1.5%, Fosfor: 1.1%",
    });
    const highCa = scoreProduct({
      ...dryCatCereal,
      species: "dog",
      analysis: "Eiwit: 28%, Vetgehalte: 14%, Ruwe as: 11%, Ruwe celstof: 3%, Vocht: 9%, Calcium: 2.8%, Fosfor: 1.6%",
    });
    expect(highCa.negatives.some((n) => n.code === "calcium_high")).toBe(true);
    expect(highCa.pillars!.nutrition.points).toBeLessThan(base.pillars!.nutrition.points);

    // Puppy threshold is stricter (> 1.8% DM)
    const puppyHighCa = scoreProduct({
      ...dryCatCereal,
      species: "dog",
      lifeStage: "young",
      analysis: "Eiwit: 28%, Vetgehalte: 14%, Ruwe as: 8%, Ruwe celstof: 3%, Vocht: 9%, Calcium: 1.9%, Fosfor: 1.3%",
    });
    expect(puppyHighCa.negatives.some((n) => n.code === "calcium_high")).toBe(true);

    // Impossible calcium (> 55% of crude ash, e.g. g/kg parsed as %) is ignored
    const parseOutlier = scoreProduct({
      ...dryCatCereal,
      species: "dog",
      analysis: "Eiwit: 28%, Vetgehalte: 14%, Ruwe as: 8%, Ruwe celstof: 3%, Vocht: 9%, Calcium: 9.0%, Fosfor: 1.1%",
    });
    expect(parseOutlier.negatives.some((n) => n.code === "calcium_high")).toBe(false);
  });
});

describe("nutrition", () => {
  it("converts to dry matter and derives carbohydrates", () => {
    const n = computeNutrition("cat", "wet", { protein: 11, fat: 5, ash: 2, fibre: 0.5, moisture: 80 })!;
    expect(n.dm.protein).toBeCloseTo(55, 0);
    expect(n.asFed.nfe).toBeCloseTo(1.5, 1);
    expect(n.estimated).toEqual([]);
  });
  it("flags defaults when the label omits values", () => {
    const n = computeNutrition("dog", "dry", { protein: 25, fat: 14 })!;
    expect(n.estimated).toEqual(expect.arrayContaining(["moisture", "ash", "fibre"]));
  });
  it("returns null without protein and fat", () => {
    expect(computeNutrition("dog", "dry", { protein: 25 })).toBeNull();
  });
});

describe("catalogue cleaning", () => {
  it("normalises EANs (UPC-A -> EAN-13)", () => {
    expect(normalizeEan("052742042206")).toBe("0052742042206");
    expect(normalizeEan("'8710255187938")).toBe("8710255187938");
    expect(normalizeEan("abc")).toBe("");
  });
  it("infers food type from moisture first, then the name", () => {
    expect(inferFoodType({ name: "X", moisture: 80 })).toBe("wet");
    expect(inferFoodType({ name: "X", moisture: 9 })).toBe("dry");
    expect(inferFoodType({ name: "Whiskas Tasty Mix In Saus Multipack", pack: "40x85 g" })).toBe("wet");
    expect(inferFoodType({ name: "Lara Adult 2 kg", pack: "2 kg" })).toBe("dry");
  });
  it("recognises veterinary diets and treats", () => {
    expect(inferCategory({ name: "Royal Canin Veterinary Diet Renal" })).toBe("veterinary");
    expect(inferCategory({ name: "Hill's Prescription Diet C/D" })).toBe("veterinary");
    expect(inferCategory({ name: "Timo Vleesworst Eend" })).toBe("treat");
    expect(inferCategory({ name: "Lara Adult Kip" })).toBe("complete");
  });
  it("cleans product names and extracts pack sizes", () => {
    expect(cleanName("Royal Canin Fhn Ageing 15+ - Kattenvoer - 12x85 g")).toBe("Royal Canin Fhn Ageing 15+ - 12x85 g");
    expect(extractPack("Sheba Mini Filets - Kip 40x85 g")).toBe("40x85 g");
  });
});

describe("unreliable ingredient text", () => {
  const base = { species: "cat" as const, foodType: "dry" as const, lifeStage: "adult" as const, category: "complete" as const, analysis: "" };
  it("reads a comma-less list with declared percentages", () => {
    const kinds = parseIngredients("Kipfilet 67% Kippenbouillon 24% Ham 8% Rijst 1%").ingredients.map((i) => i.info.kind);
    expect(kinds).toEqual(["meat", "broth", "meat", "cereal"]);
  });
  it("does not let an unclosed bracket swallow the rest of the list", () => {
    const r = parseIngredients("Maïs, tarwe, gedroogde kip en kalkoen (18% ( kip: 10%, natuurlijke bron van glucosamine), sorghum, gerst, dierlijk vet");
    expect(r.ingredients.length).toBeGreaterThanOrEqual(6);
    expect(r.ingredients[2].info.kind).toBe("meat");
  });
  it("recognises free-range chicken compounds", () => {
    expect(parseIngredients("Verse vrije-uitloopkip 50%, erwten").ingredients[0].info.kind).toBe("meat");
  });
  it("gives no score when a cat food list names no animal ingredient (marketing text)", () => {
    const r = scoreProduct({ ...base, name: "Fokker Cat Steri-Fit Kip", ingredients: "De brokken zorgen ervoor dat alle lichaamsfuncties goed worden ondersteund" });
    expect(r.score).toBeNull();
    expect(r.notScored).toBe("ingredients_unclear");
  });
  it("gives no score when a food named after an animal lists none", () => {
    const r = scoreProduct({ ...base, species: "dog", name: "Beneful Volwassen Kip&Groente", ingredients: "Malse brokken bevatten veel eiwitten, Bevat calcium voor sterke tanden" });
    expect(r.notScored).toBe("ingredients_unclear");
  });
  it("still scores a genuinely plant-based dog food", () => {
    const r = scoreProduct({ ...base, species: "dog", name: "Plantbased Adult Rode Biet&Pompoen", ingredients: "erwten, rijst, pompoen, rode biet, zonnebloemolie, mineralen" });
    expect(r.score).not.toBeNull();
  });
});

describe("label quirks", () => {
  it("reads defatted meat as meat, not as fat", () => {
    expect(parseIngredients("Rijst (3%), gedroogd ontvet lamsvlees (18%), gevogeltevet (8%)").ingredients[1].info.kind).toBe("meat");
  });
  it("keeps nested brackets inside their parent ingredient", () => {
    const r = parseIngredients("95% kalkoen (66% (hart, lever, vlees, nek), 29% kalkoenbouillon), 4% boerenkool, 1% mineralen.");
    expect(r.ingredients.map((i) => i.info.kind)).toEqual(["meat", expect.any(String), "mineral"]);
    expect(r.ingredients[0].pct).toBe(95);
  });
});

describe("comma-less ingredient lists", () => {
  it("splits a list where every ingredient starts with a capital", () => {
    const r = parseIngredients("Kip (19%) Tarwe Gedehydreerd gevogelte-eiwit Maïs Rijst (7%) Dierlijk vet Mineralen");
    expect(r.ingredients.map((i) => i.raw)).toEqual(["Kip", "Tarwe", "Gedehydreerd gevogelte-eiwit", "Maïs", "Rijst", "Dierlijk vet", "Mineralen"]);
    expect(r.ingredients[0].pct).toBe(19);
  });
  it("uses full stops as separators when there are no commas", () => {
    const r = parseIngredients("Ganzenvlees 70%. Gedroogde Wortelvlokken. Stukjes Verse Aardappelen. Gedehydrateerde Groene Erwten.");
    expect(r.ingredients.length).toBe(4);
    expect(r.ingredients[0].info.kind).toBe("meat");
  });
});

describe("reading errors that made famous foods score wrong", () => {
  it("does not read '100% natuurlijk' as the share of an ingredient", () => {
    const r = parseIngredients("vlees en dierlijke bijproducten (34%, waarvan 94% natuurlijk), vis- en bijproducten (100% natuurlijk, waarvan 4% zalm), mineralen");
    expect(r.ingredients[1].pct).toBeUndefined();
  });
  it("ignores a declared share that cannot be right in a descending list", () => {
    const r = parseIngredients("Vers varken (16%), gedroogd varken (16%), erwten, linzen, zeewier (1,2%), gevriesdroogde varkenslever (100%), zout");
    expect(r.ingredients.find((i) => i.raw.startsWith("gevriesdroogde"))?.pct).toBeUndefined();
    expect(r.ingredients[0].pct).toBe(16);
  });
  it("reads only the first recipe of a multipack", () => {
    const r = parseIngredients("Met kip en groenten: vlees en dierlijke bijproducten (39%, waarvan 4% kip), groenten (4%), granen, mineralen.Met rund en groenten: vlees en dierlijke bijproducten (39%), groenten, granen");
    expect(r.ingredients.map((i) => i.raw)).toEqual(["vlees en dierlijke bijproducten", "groenten", "granen", "mineralen"]);
    expect(parseIngredients("Samenstelling: met tonijn - Samenstelling: vlees en dierlijke bijproducten (95% natuurlijk), vis").ingredients[0].info.kind).toBe("generic_animal");
  });
  it("gives no score to marketing text or a variety-box description", () => {
    const base = { species: "dog" as const, foodType: "dry" as const, lifeStage: "adult" as const, category: "complete" as const, analysis: "" };
    expect(scoreProduct({ ...base, name: "Schesir Hond Bio Blik Paté", ingredients: "gebruikt en het bevat geen kunstmatige conserveermiddelen of kleurstoffen. Bio Organic SCHESIR BIO wordt gecontroleerd en biologisch gecertificeerd door een onafhankelijk instituut" }).notScored).toBe("ingredients_unclear");
    expect(scoreProduct({ ...base, name: "Renske Puppy Variatiebox", ingredients: "In dit pakket speciaal voor puppy's ontdek je: 600g droogvoer met Verse Kip & Lam, 100g Renske Vers Zalm" }).notScored).toBe("ingredients_unclear");
  });
});

describe("metadata before a recipe label", () => {
  it("keeps the ingredient list", () => {
    const r = parseIngredients("Gewicht: 1.5 kg. Smaak: Lam. with Lamb : gemalen rijst, maïsglutenmeel, kippen- en kalkoenenmeel, gemalen maïs, dierlijk vet, lamsmeel");
    expect(r.ingredients.length).toBe(6);
    expect(r.ingredients[0].info.kind).toBe("cereal");
  });
});

describe("ingredient dictionary gaps found in the Pets Place data", () => {
  const kind = (t: string) => parseIngredients(t).ingredients[0].info.kind;
  it("knows game birds and other game", () => {
    for (const t of ["Verse fazant 30%", "kwartel", "parelhoen", "wild zwijn", "haas"]) expect(kind(t)).toBe("meat");
  });
  it("knows compound fish names", () => {
    expect(kind("Gedroogde oceaanvis (26%)")).toBe("fish");
    expect(kind("zeevis")).toBe("fish");
  });
  it("does not mistake a tuna species for oil, but still reads German oils", () => {
    expect(kind("Tonggol Tonijn Filet 75%")).toBe("fish");
    expect(kind("Lachsöl")).toBe("fish_oil");
    expect(kind("boerenkool")).not.toBe("plant_oil");
  });
});

describe("dry and wet cat food are each measured against their own kind (method 1.1)", () => {
  const kibble = (analysis: string) => ({
    species: "cat" as const,
    foodType: "dry" as const,
    lifeStage: "adult" as const,
    category: "complete" as const,
    ingredients: "kip 40%, gedroogde kip 25%, kippenvet 10%, zalm 5%, erwten, zalmolie 2%, mineralen, taurine",
    analysis,
  });

  it("gives a meat-rich kibble a top grade, as good as a comparable wet food", () => {
    const dry = scoreProduct(kibble("Eiwit: 40%, Vetgehalte: 20%, Ruwe as: 8%, Ruwe celstof: 2.5%, Vocht: 9%"));
    const wet = scoreProduct({ ...wetCatMeat, ingredients: "kip 60%, kippenlever 10%, kippenvet 3%, zalm 5%, erwten, zalmolie 1%, mineralen, taurine" });
    expect(dry.grade).toBe("A");
    expect(Math.abs(dry.score! - wet.score!)).toBeLessThanOrEqual(6);
  });

  it("still ranks a low-carb kibble above a starchy one", () => {
    const lowCarb = scoreProduct(kibble("Eiwit: 42%, Vetgehalte: 20%, Ruwe as: 8%, Ruwe celstof: 2.5%, Vocht: 9%"));
    const starchy = scoreProduct(kibble("Eiwit: 28%, Vetgehalte: 11%, Ruwe as: 7%, Ruwe celstof: 3%, Vocht: 9%"));
    expect(lowCarb.score!).toBeGreaterThan(starchy.score!);
  });

  it("shows drinking advice for kibble instead of a minus", () => {
    const r = scoreProduct(kibble("Eiwit: 40%, Vetgehalte: 20%, Ruwe as: 8%, Ruwe celstof: 2.5%, Vocht: 9%"));
    expect(r.flags.some((f) => f.code === "dry_food_tip" && f.severity === "info")).toBe(true);
    expect(r.negatives.some((n) => n.code === "dry_food_cat")).toBe(false);
  });
});

describe("percentage-before-label analytical constituents", () => {
  it("parses Dutch wet and dry labels where the percentage precedes the nutrient name", () => {
    expect(parseAnalysis("84,0% vocht, 8,0% eiwit, 4,5% vetgehalte, 0,3% ruwe vezel, 2,0% ruwe as")).toEqual({
      moisture: 84,
      protein: 8,
      fat: 4.5,
      fibre: 0.3,
      ash: 2,
    });
    expect(parseAnalysis("32,0% eiwit, 9,0% vetgehalte, 2,5% ruwe celstof, 8,0% ruwe as, 1,1% calcium, 1,0% fosfor, 0,4% taurine")).toEqual({
      protein: 32,
      fat: 9,
      fibre: 2.5,
      ash: 8,
      calcium: 1.1,
      phosphorus: 1,
      taurine: 0.4,
    });
  });
});
