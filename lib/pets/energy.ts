import type { FoodType, PetProfile } from "../scoring/types";

/**
 * Life stage and daily energy of a pet.
 *
 * Energy follows the FEDIAF Nutritional Guidelines (2021), Annex 7.2.4:
 *  - dogs, Table VII-6/VII-7: 130 (1-2 y), 110 (3-7 y), 95 (>7 y) kcal ME/kg^0.75; 95 low, 110-125 moderate activity
 *  - puppies, Table VII-8a: (254.1 - 135.0 x BW/adult BW) x BW^0.75
 *  - cats, Table VII-9: 75 (52-75) kcal ME/kg^0.67 neutered/indoor, 100 active
 *  - kittens, Table VII-10: 2.0-2.5 x MER up to 4 months, 1.75-2.0 to 9 months, 1.5 to 12 months
 * These are starting points; FEDIAF itself stresses adjusting to the animal's body condition.
 */

export type Stage = "young" | "adult" | "senior";

const DAY = 24 * 3600 * 1000;

export function ageMonths(pet: Pick<PetProfile, "birthDate" | "ageYears">, now = new Date()): number | null {
  if (pet.birthDate) {
    const b = new Date(pet.birthDate);
    if (!Number.isNaN(b.getTime())) return Math.max(0, (now.getTime() - b.getTime()) / (30.44 * DAY));
  }
  if (typeof pet.ageYears === "number") return Math.max(0, pet.ageYears * 12);
  return null;
}

const ADULT_WEIGHT_BY_SIZE = { small: 7, medium: 18, large: 32, giant: 50 } as const;

export function expectedAdultWeight(pet: Pick<PetProfile, "species" | "dogSize" | "adultWeightKg">): number {
  if (pet.adultWeightKg && pet.adultWeightKg > 0) return pet.adultWeightKg;
  if (pet.species === "cat") return 4.3;
  return ADULT_WEIGHT_BY_SIZE[pet.dogSize ?? "medium"];
}

export function lifeStageOf(pet: Pick<PetProfile, "species" | "birthDate" | "ageYears" | "dogSize">, now = new Date()): Stage {
  const m = ageMonths(pet, now);
  if (m === null) return "adult";
  const youngUntil = pet.species === "cat" ? 12 : pet.dogSize === "giant" ? 24 : pet.dogSize === "large" ? 18 : 12;
  if (m < youngUntil) return "young";
  const years = m / 12;
  const seniorFrom = pet.species === "cat" ? 10 : { small: 9, medium: 8, large: 7, giant: 6 }[pet.dogSize ?? "medium"];
  return years >= seniorFrom ? "senior" : "adult";
}

export interface EnergyResult {
  /** kcal metabolisable energy per day */
  kcal: number;
  /** kcal per kg^0.75 (dogs) or kg^0.67 (cats) actually used */
  factor: number;
  stage: Stage;
  /** short code for the explanation shown to the owner */
  basis: "dog_adult" | "dog_puppy" | "cat_adult" | "kitten";
}

export function dailyEnergy(pet: PetProfile, now = new Date()): EnergyResult {
  const stage = lifeStageOf(pet, now);
  const w = Math.min(120, Math.max(0.3, pet.weightKg || 1));
  const months = ageMonths(pet, now) ?? 36;
  let kcal: number;
  let factor: number;
  let basis: EnergyResult["basis"];

  if (pet.species === "dog") {
    const w75 = w ** 0.75;
    if (stage === "young") {
      const p = Math.min(0.99, Math.max(0.05, w / expectedAdultWeight(pet)));
      factor = 254.1 - 135.0 * p;
      basis = "dog_puppy";
    } else {
      let base = pet.activity === "low" ? 95 : pet.activity === "high" ? 135 : 110;
      if (months < 24) base = Math.max(base, 125);
      if (stage === "senior") base *= 0.9;
      if (pet.neutered) base *= 0.93;
      factor = base;
      basis = "dog_adult";
    }
    kcal = factor * w75;
  } else {
    const w67 = w ** 0.67;
    const mer = pet.activity === "low" ? 65 : pet.activity === "high" ? 100 : pet.neutered ? 75 : 90;
    if (stage === "young") {
      const mult = months < 4 ? 2.25 : months < 9 ? 1.9 : 1.5;
      factor = 100 * mult;
      basis = "kitten";
    } else {
      factor = mer;
      basis = "cat_adult";
    }
    kcal = factor * w67;
  }
  // FEDIAF: start from a lower estimate and adjust to body condition
  if (stage !== "young") {
    if (pet.bodyCondition === "overweight") kcal *= 0.8;
    else if (pet.bodyCondition === "underweight") kcal *= 1.2;
  }
  return { kcal: Math.round(kcal), factor: Math.round(factor * 10) / 10, stage, basis };
}

/** Grams of a food per day for a given energy density (kcal per 100 g as fed). */
export function gramsPerDay(kcalPerDay: number, kcalPer100g: number): number {
  if (!kcalPer100g) return 0;
  return Math.round((kcalPerDay / kcalPer100g) * 100);
}

export interface PortionBreakdown {
  energy: EnergyResult;
  /** Total daily kcal needed by the pet */
  totalKcal: number;
  /** Whether mixed feeding (wet + dry) is active */
  mixed: boolean;
  /** Grams per day of THIS food (the product being viewed) */
  thisFoodGrams: number;
  /** kcal per day supplied by THIS food */
  thisFoodKcal: number;
  /** kcal per 100 g of THIS food */
  thisFoodKcalPer100g: number;
  /** Companion food type when mixed feeding is active */
  companionType: "wet" | "dry" | null;
  /** Grams per day of the companion food (dry kibble when viewing wet; wet food when viewing dry) */
  companionGrams: number;
  /** kcal per day supplied by the companion food */
  companionKcal: number;
  /** Assumed kcal per 100 g for the companion food */
  companionKcalPer100g: number;
  /** Body condition multiplier actually applied (0.8 overweight, 1.2 underweight, 1.0 ideal/young) */
  bodyConditionFactor: number;
}

/**
 * Single source of truth for daily portion & mixed-feeding calculations.
 * Used identically by both PersonalPanel ("Voor {name}") and OrderCard ("Dagportie- & kostencalculator")
 * so numbers can never drift and every intermediate value can be shown transparently to the owner.
 */
export function calculatePortion(
  pet: PetProfile,
  foodType: FoodType,
  kcalPer100g: number,
  wetGrams: number,
  now = new Date(),
): PortionBreakdown {
  const energy = dailyEnergy(pet, now);
  const totalKcal = energy.kcal;
  const typicalWetKcalPer100g = pet.species === "cat" ? 85 : 95;
  const typicalDryKcalPer100g = pet.species === "cat" ? 385 : 365;
  const bodyConditionFactor =
    energy.stage === "young"
      ? 1
      : pet.bodyCondition === "overweight"
        ? 0.8
        : pet.bodyCondition === "underweight"
          ? 1.2
          : 1;

  const cleanWet = Math.max(0, Math.round(wetGrams));

  if (foodType === "wet" && cleanWet > 0) {
    const thisFoodKcal = Math.min(totalKcal, Math.round((cleanWet * kcalPer100g) / 100));
    const companionKcal = Math.max(0, totalKcal - thisFoodKcal);
    const companionGrams = companionKcal > 0 ? gramsPerDay(companionKcal, typicalDryKcalPer100g) : 0;
    return {
      energy,
      totalKcal,
      mixed: true,
      thisFoodGrams: cleanWet,
      thisFoodKcal,
      thisFoodKcalPer100g: Math.round(kcalPer100g),
      companionType: "dry",
      companionGrams,
      companionKcal,
      companionKcalPer100g: typicalDryKcalPer100g,
      bodyConditionFactor,
    };
  }

  if (foodType !== "wet" && cleanWet > 0) {
    const companionKcal = Math.min(Math.round(totalKcal * 0.85), Math.round((cleanWet * typicalWetKcalPer100g) / 100));
    const thisFoodKcal = Math.max(0, totalKcal - companionKcal);
    const thisFoodGrams = gramsPerDay(thisFoodKcal, kcalPer100g);
    return {
      energy,
      totalKcal,
      mixed: true,
      thisFoodGrams,
      thisFoodKcal,
      thisFoodKcalPer100g: Math.round(kcalPer100g),
      companionType: "wet",
      companionGrams: cleanWet,
      companionKcal,
      companionKcalPer100g: typicalWetKcalPer100g,
      bodyConditionFactor,
    };
  }

  return {
    energy,
    totalKcal,
    mixed: false,
    thisFoodGrams: gramsPerDay(totalKcal, kcalPer100g),
    thisFoodKcal: totalKcal,
    thisFoodKcalPer100g: Math.round(kcalPer100g),
    companionType: null,
    companionGrams: 0,
    companionKcal: 0,
    companionKcalPer100g: 0,
    bodyConditionFactor,
  };
}

/** "12x85 g" -> 1020, "1.5 kg" -> 1500, "70 g" -> 70, "10+2 kg" (bonus bag) -> 12000. */
export function packGrams(pack: string): number | null {
  // "Senior 7+ 12 kg" is an age, not a bonus bag: the plus must have the same spacing on both sides
  const bonus = pack.toLowerCase().match(/(?<![\d.,])(\d+(?:[.,]\d+)?)(\s*)\+\2(\d+(?:[.,]\d+)?)\s*(kg|g)\b/);
  if (bonus) {
    const [a, b] = [bonus[1], bonus[3]].map((x) => Number.parseFloat(x.replace(",", ".")));
    if (a > b) return Math.round((a + b) * (bonus[4] === "kg" ? 1000 : 1));
  }
  const m = pack.toLowerCase().match(/(?:(\d+)\s*x\s*)?(\d+(?:[.,]\d+)?)\s*(kg|g)\b/);
  if (!m) return null;
  const n = Number.parseFloat(m[2].replace(",", "."));
  if (!Number.isFinite(n)) return null;
  const grams = m[3] === "kg" ? n * 1000 : n;
  return Math.round(grams * (m[1] ? Number(m[1]) : 1));
}
