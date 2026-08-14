/**
 * Metric conversion for ingredient amounts.
 *
 * A display transform, exactly like scaling: the stored value is always what
 * the screenshot said, and converting is one tap from being undone. Nothing
 * here writes to the recipe.
 *
 * Pure functions, unit tested — this is arithmetic that silently produces
 * plausible-looking wrong numbers when it breaks, which is the worst kind.
 */
import type { ExtractedIngredient } from "./recipe-schema";

export type UnitSystem = "original" | "metric";

const normalize = (unit: string | null): string =>
  (unit ?? "").trim().toLowerCase().replace(/\.$/, "");

/** Imperial and US weights, in grams per unit. */
const WEIGHT_TO_GRAMS: Readonly<Record<string, number>> = {
  oz: 28.3495,
  ounce: 28.3495,
  ounces: 28.3495,
  lb: 453.592,
  lbs: 453.592,
  pound: 453.592,
  pounds: 453.592,
};

/** US volumes, in millilitres per unit. */
const VOLUME_TO_ML: Readonly<Record<string, number>> = {
  cup: 236.588,
  cups: 236.588,
  "fl oz": 29.5735,
  "fluid ounce": 29.5735,
  "fluid ounces": 29.5735,
  pint: 473.176,
  pints: 473.176,
  quart: 946.353,
  quarts: 946.353,
  gallon: 3785.41,
  gallons: 3785.41,
};

/**
 * Spoon measures are deliberately left alone.
 *
 * Metric and US recipes both use tsp/tbsp, and a cook reading "5 ml salt"
 * instead of "1 tsp salt" has been given a worse instruction, not a converted
 * one. They are still eligible for a grams conversion when a weight is known,
 * since "15 g cocoa" genuinely beats "1 tbsp cocoa" for accuracy.
 */
const SPOON_UNITS = new Set([
  "tsp",
  "teaspoon",
  "teaspoons",
  "tbsp",
  "tbs",
  "tablespoon",
  "tablespoons",
]);

/** Units already metric — nothing to do. */
const ALREADY_METRIC = new Set([
  "g",
  "gram",
  "grams",
  "kg",
  "kilogram",
  "kilograms",
  "ml",
  "millilitre",
  "millilitres",
  "milliliter",
  "milliliters",
  "l",
  "litre",
  "litres",
  "liter",
  "liters",
]);

export interface ConvertedAmount {
  quantity: number;
  unit: string;
}

/**
 * Converts one ingredient's amount to metric, or returns null when there is
 * nothing sensible to convert.
 *
 * Returning null rather than a best guess is the point: a wrong gram weight in
 * a baking recipe ruins the result, so anything we aren't confident about keeps
 * the source's own wording.
 */
export function toMetric(
  ingredient: Pick<ExtractedIngredient, "quantity" | "unit" | "gramsPerUnit">,
): ConvertedAmount | null {
  const { quantity, gramsPerUnit } = ingredient;
  // "Salt to taste" has no number, so there is nothing to convert.
  if (quantity === null || !Number.isFinite(quantity)) return null;

  const unit = normalize(ingredient.unit);
  if (ALREADY_METRIC.has(unit)) return null;

  // 1. A known weight beats everything — this is the conversion that actually
  //    helps, turning cups of flour into grams of flour.
  if (gramsPerUnit !== null && Number.isFinite(gramsPerUnit) && gramsPerUnit > 0) {
    return asWeight(quantity * gramsPerUnit);
  }

  // 2. Weight to weight needs no density.
  const gramsPer = WEIGHT_TO_GRAMS[unit];
  if (gramsPer) return asWeight(quantity * gramsPer);

  // 3. Volume to volume. Less useful than grams, but a metric cook owns a jug.
  const mlPer = VOLUME_TO_ML[unit];
  if (mlPer) return asVolume(quantity * mlPer);

  // Spoons, bare counts ("4 eggs") and anything unrecognised stay as written.
  return null;
}

function asWeight(grams: number): ConvertedAmount {
  // Past a kilo, grams stop being readable.
  if (grams >= 1000) {
    return { quantity: Number((grams / 1000).toFixed(2)), unit: "kg" };
  }
  // Sub-gram amounts are spices; one decimal keeps them meaningful.
  return { quantity: grams < 10 ? Number(grams.toFixed(1)) : Math.round(grams), unit: "g" };
}

function asVolume(ml: number): ConvertedAmount {
  if (ml >= 1000) {
    return { quantity: Number((ml / 1000).toFixed(2)), unit: "l" };
  }
  return { quantity: ml < 10 ? Number(ml.toFixed(1)) : Math.round(ml), unit: "ml" };
}

/**
 * Whether any ingredient in the recipe would actually change.
 *
 * Used to hide the toggle entirely on an all-metric or unconvertible recipe —
 * a control that does nothing is worse than no control.
 */
export function hasConvertibleAmounts(
  ingredients: Pick<ExtractedIngredient, "quantity" | "unit" | "gramsPerUnit">[],
): boolean {
  return ingredients.some((ingredient) => toMetric(ingredient) !== null);
}

/**
 * Applies the chosen unit system to an ingredient, returning a shape that
 * `formatIngredient` can render.
 *
 * Conversion and scaling are both multiplication, so they commute — the caller
 * can convert first and scale after with no ordering concern.
 */
export function inSystem(
  ingredient: ExtractedIngredient,
  system: UnitSystem,
): ExtractedIngredient {
  if (system === "original") return ingredient;

  const converted = toMetric(ingredient);
  if (!converted) return ingredient;

  return {
    ...ingredient,
    quantity: converted.quantity,
    unit: converted.unit,
  };
}

export const SPOONS_LEFT_ALONE = SPOON_UNITS;
