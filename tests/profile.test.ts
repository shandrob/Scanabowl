import { describe, expect, it } from "vitest";
import { betterThanCurrent } from "../components/pet/CurrentFoodAdvice";
import { resolveCalcPet } from "../components/product/OrderCard";
import type { IndexEntry } from "../lib/data/types";
import { calculatePortion, dailyEnergy } from "../lib/pets/energy";
import { decodePetProfile, encodePetProfile } from "../lib/pets/share";
import { personalFit } from "../lib/scoring/personalize";
import type { PetProfile } from "../lib/scoring/types";

const pet = (over: Partial<PetProfile> = {}): PetProfile => ({
  id: "p",
  name: "Bella",
  species: "cat",
  ageYears: 4,
  weightKg: 4,
  neutered: true,
  activity: "moderate",
  bodyCondition: "ideal",
  allergens: [],
  customAllergens: [],
  strictAllergies: true,
  ...over,
});

const food = (over: Partial<IndexEntry> & { i: string; sc: number }): IndexEntry => ({
  e: over.i,
  s: over.i,
  n: `Food ${over.i}`,
  b: `Brand ${over.i}`,
  t: "dry",
  l: "adult",
  c: "complete",
  g: "B",
  gf: 0,
  im: 0,
  ad: [],
  ap: [],
  pr: ["chicken"],
  k: 380,
  pk: "2 kg",
  cf: "high",
  nu: [40, 18, 40, 8, 1.2],
  ...over,
});

describe("pet profile: food the pet refuses", () => {
  it("is reported when the label names it, without calling it an allergy", () => {
    const fit = personalFit(food({ i: "a", sc: 80, ad: ["fish", "chicken"] }), pet({ dislikes: ["fish"] }));
    expect(fit.disliked).toEqual(["fish"]);
    expect(fit.allergy.excluded).toBe(false);
  });
});

describe("pet profile: pregnant or nursing", () => {
  it("asks for a growth food, like FEDIAF's 'growth and reproduction' standard", () => {
    const mum = pet({ neutered: false, reproduction: "nursing" });
    expect(personalFit(food({ i: "adult", sc: 80, l: "adult" }), mum).notes.some((n) => n.code === "repro_growth_needed")).toBe(true);
    const kitten = personalFit(food({ i: "kitten", sc: 80, l: "young" }), mum);
    expect(kitten.notes.some((n) => n.code === "repro_match")).toBe(true);
    expect(kitten.notes.some((n) => n.code === "stage_too_rich")).toBe(false);
  });
});

describe("pet profile: better than the current food", () => {
  const current = food({ i: "cur", sc: 60 });
  const index = [
    current,
    food({ i: "better", sc: 85 }),
    food({ i: "better-same-brand", sc: 84, b: "Brand better" }),
    food({ i: "wet", sc: 95, t: "wet" }),
    food({ i: "fish", sc: 90, ad: ["fish"] }),
    food({ i: "barely", sc: 62 }),
  ];
  it("suggests the same kind of food, one per brand, clearly better and safe for this pet", () => {
    const list = betterThanCurrent(index, pet({ allergens: ["fish"] }), current);
    expect(list.map((r) => r.e.i)).toEqual(["better"]);
  });
  it("follows the type the owner wants to feed", () => {
    expect(betterThanCurrent(index, pet({ preferredType: "wet" }), current).map((r) => r.e.i)).toEqual(["wet"]);
  });
});

describe("pet profile: shareable link", () => {
  it("round-trips a pet profile including allergies and mixed feeding", () => {
    const original = pet({
      name: "Luna & Bo",
      allergens: ["chicken", "wheat"],
      dislikes: ["fish"],
      wetGramsPerDay: 85,
      preferredType: "dry",
    });
    const token = encodePetProfile(original);
    const decoded = decodePetProfile(token, "new-id");
    expect(decoded).not.toBeNull();
    expect(decoded?.name).toBe("Luna & Bo");
    expect(decoded?.allergens).toEqual(["chicken", "wheat"]);
    expect(decoded?.dislikes).toEqual(["fish"]);
    expect(decoded?.wetGramsPerDay).toBe(85);
    expect(decoded?.preferredType).toBe("dry");
    expect(decodePetProfile("not-valid-base64", "x")).toBeNull();
  });
});

describe("order calculator: pet energy parity", () => {
  it("preserves matched pet body condition, age, and neutering so OrderCard matches PersonalPanel", () => {
    const dashi = pet({
      name: "Dashi",
      species: "cat",
      weightKg: 3.2,
      activity: "moderate",
      bodyCondition: "underweight",
      neutered: true,
    });
    const synced = dailyEnergy(resolveCalcPet(dashi, "cat", 3.2, "moderate"));
    const direct = dailyEnergy(dashi);
    expect(synced.kcal).toBe(direct.kcal);
    expect(synced.kcal).toBe(196);

    // interactive weight/activity override preserves bodyCondition without resetting to ideal
    const heavier = dailyEnergy(resolveCalcPet(dashi, "cat", 4, "high"));
    expect(heavier.kcal).toBeGreaterThan(synced.kcal);

    // mismatched species or no profile falls back to standard ideal adult calculation
    const dogProfile = pet({ name: "Rex", species: "dog", weightKg: 20, bodyCondition: "underweight" });
    const fallback = dailyEnergy(resolveCalcPet(dogProfile, "cat", 3.2, "moderate"));
    expect(fallback.kcal).toBe(163);
    expect(dailyEnergy(resolveCalcPet(null, "cat", 3.2, "moderate")).kcal).toBe(163);
  });

  it("computes verifiable wet + dry mixed feeding breakdown for a 6 kg calm cat with 40 g wet food", () => {
    const mochi = pet({
      name: "Mochi",
      species: "cat",
      weightKg: 6,
      activity: "low",
      bodyCondition: "ideal",
      neutered: true,
      wetGramsPerDay: 40,
    });
    // On a wet food page (102 kcal / 100 g): 40 g wet = 41 kcal, leaving 175 kcal (~45 g dry at 385 kcal/100 g)
    const onWet = calculatePortion(mochi, "wet", 102, 40);
    expect(onWet.totalKcal).toBe(216);
    expect(onWet.mixed).toBe(true);
    expect(onWet.thisFoodGrams).toBe(40);
    expect(onWet.thisFoodKcal).toBe(41);
    expect(onWet.companionType).toBe("dry");
    expect(onWet.companionKcal).toBe(175);
    expect(onWet.companionGrams).toBe(45);
    expect(onWet.thisFoodKcal + onWet.companionKcal).toBe(onWet.totalKcal);

    // On a dry food page (380 kcal / 100 g): 40 g wet (~34 kcal), leaving 182 kcal (48 g of this dry food)
    const onDry = calculatePortion(mochi, "dry", 380, 40);
    expect(onDry.totalKcal).toBe(216);
    expect(onDry.mixed).toBe(true);
    expect(onDry.companionType).toBe("wet");
    expect(onDry.companionGrams).toBe(40);
    expect(onDry.companionKcal).toBe(34);
    expect(onDry.thisFoodKcal).toBe(182);
    expect(onDry.thisFoodGrams).toBe(48);
    expect(onDry.thisFoodKcal + onDry.companionKcal).toBe(onDry.totalKcal);
  });
});
