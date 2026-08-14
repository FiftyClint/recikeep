import { describe, expect, it } from "vitest";
import { hasConvertibleAmounts, inSystem, toMetric } from "@/lib/convert";
import { formatIngredient, scaleFactor } from "@/lib/scale";
import type { ExtractedIngredient } from "@/lib/recipe-schema";

const make = (
  partial: Partial<ExtractedIngredient> & { item?: string },
): ExtractedIngredient => ({
  quantity: 1,
  unit: null,
  item: partial.item ?? "thing",
  note: null,
  rawText: "",
  componentIndex: null,
  gramsPerUnit: null,
  ...partial,
});

describe("toMetric — weight-backed volume conversion", () => {
  it("turns cups into grams using the ingredient's own weight", () => {
    // A cup of flour and a cup of sugar weigh very different amounts, which is
    // exactly why this needs a per-ingredient weight rather than a formula.
    expect(toMetric(make({ quantity: 2, unit: "cups", gramsPerUnit: 120 }))).toEqual({
      quantity: 240,
      unit: "g",
    });
    expect(toMetric(make({ quantity: 2, unit: "cups", gramsPerUnit: 200 }))).toEqual({
      quantity: 400,
      unit: "g",
    });
  });

  it("uses a weight for spoon measures too, where it beats the spoon", () => {
    expect(toMetric(make({ quantity: 2, unit: "tbsp", gramsPerUnit: 7.5 }))).toEqual({
      quantity: 15,
      unit: "g",
    });
  });

  it("promotes to kilograms past 1000g", () => {
    expect(toMetric(make({ quantity: 10, unit: "cups", gramsPerUnit: 120 }))).toEqual({
      quantity: 1.2,
      unit: "kg",
    });
  });

  it("keeps a decimal for small amounts so spices stay meaningful", () => {
    const result = toMetric(make({ quantity: 1, unit: "tsp", gramsPerUnit: 5.7 }));
    expect(result).toEqual({ quantity: 5.7, unit: "g" });
  });
});

describe("toMetric — conversions needing no weight", () => {
  it("converts imperial weights directly", () => {
    expect(toMetric(make({ quantity: 1, unit: "lb" }))).toEqual({
      quantity: 454,
      unit: "g",
    });
    expect(toMetric(make({ quantity: 8, unit: "oz" }))).toEqual({
      quantity: 227,
      unit: "g",
    });
    expect(toMetric(make({ quantity: 3, unit: "lbs" }))).toEqual({
      quantity: 1.36,
      unit: "kg",
    });
  });

  it("converts imperial volumes to millilitres when no weight is known", () => {
    expect(toMetric(make({ quantity: 1, unit: "cup" }))).toEqual({
      quantity: 237,
      unit: "ml",
    });
    expect(toMetric(make({ quantity: 1, unit: "pint" }))).toEqual({
      quantity: 473,
      unit: "ml",
    });
    expect(toMetric(make({ quantity: 2, unit: "quarts" }))).toEqual({
      quantity: 1.89,
      unit: "l",
    });
  });
});

describe("toMetric — what it deliberately refuses to convert", () => {
  it("leaves spoon measures alone when no weight is known", () => {
    // "5 ml salt" is a worse instruction than "1 tsp salt", not a better one.
    expect(toMetric(make({ quantity: 1, unit: "tsp" }))).toBeNull();
    expect(toMetric(make({ quantity: 2, unit: "tablespoons" }))).toBeNull();
  });

  it("leaves already-metric units alone", () => {
    expect(toMetric(make({ quantity: 500, unit: "g" }))).toBeNull();
    expect(toMetric(make({ quantity: 250, unit: "ml" }))).toBeNull();
    expect(toMetric(make({ quantity: 1, unit: "kg" }))).toBeNull();
  });

  it("leaves bare counts alone — eggs have no useful metric form", () => {
    expect(toMetric(make({ quantity: 4, unit: null }))).toBeNull();
    expect(toMetric(make({ quantity: 2, unit: "cloves" }))).toBeNull();
  });

  it("leaves unquantified ingredients alone", () => {
    expect(toMetric(make({ quantity: null, unit: "cups", gramsPerUnit: 120 }))).toBeNull();
  });

  it("ignores a nonsensical weight rather than producing zero", () => {
    expect(toMetric(make({ quantity: 2, unit: "cups", gramsPerUnit: 0 }))).toEqual({
      quantity: 473,
      unit: "ml",
    });
    expect(toMetric(make({ quantity: 2, unit: "cups", gramsPerUnit: -5 }))).toEqual({
      quantity: 473,
      unit: "ml",
    });
  });

  it("is case and punctuation insensitive about units", () => {
    expect(toMetric(make({ quantity: 1, unit: "LB" }))).toEqual({
      quantity: 454,
      unit: "g",
    });
    expect(toMetric(make({ quantity: 1, unit: "oz." }))).toEqual({
      quantity: 28,
      unit: "g",
    });
  });
});

describe("hasConvertibleAmounts", () => {
  it("is false for an all-metric recipe, so the toggle can stay hidden", () => {
    expect(
      hasConvertibleAmounts([
        make({ quantity: 500, unit: "g" }),
        make({ quantity: 1, unit: "tsp" }),
        make({ quantity: 4, unit: null }),
      ]),
    ).toBe(false);
  });

  it("is true as soon as one ingredient would change", () => {
    expect(
      hasConvertibleAmounts([
        make({ quantity: 500, unit: "g" }),
        make({ quantity: 1, unit: "cup" }),
      ]),
    ).toBe(true);
  });

  it("is false for an empty recipe", () => {
    expect(hasConvertibleAmounts([])).toBe(false);
  });
});

describe("conversion composes with scaling", () => {
  it("gives the same result whichever order they are applied", () => {
    const flour = make({ quantity: 2, unit: "cups", item: "flour", gramsPerUnit: 120 });
    const factor = 2;

    // Convert, then scale.
    const convertedFirst = formatIngredient(inSystem(flour, "metric"), factor);
    // Scale, then convert — the same arithmetic in the other order.
    const scaledFirst = toMetric({
      quantity: flour.quantity! * factor,
      unit: flour.unit,
      gramsPerUnit: flour.gramsPerUnit,
    });

    expect(convertedFirst).toBe("480 g flour");
    expect(scaledFirst).toEqual({ quantity: 480, unit: "g" });
  });

  it("renders a scaled metric line the way a recipe would write it", () => {
    const flour = make({ quantity: 2, unit: "cups", item: "flour", gramsPerUnit: 120 });
    expect(formatIngredient(inSystem(flour, "original"), 1)).toBe("2 cups flour");
    expect(formatIngredient(inSystem(flour, "metric"), 1)).toBe("240 g flour");
    expect(formatIngredient(inSystem(flour, "metric"), scaleFactor(4, 6))).toBe(
      "360 g flour",
    );
    expect(formatIngredient(inSystem(flour, "metric"), 0.5)).toBe("120 g flour");
  });

  it("leaves an unconvertible line identical in both systems", () => {
    const salt = make({ quantity: null, unit: null, item: "salt", note: "to taste" });
    expect(formatIngredient(inSystem(salt, "metric"), 2)).toBe("salt, to taste");
    expect(formatIngredient(inSystem(salt, "original"), 2)).toBe("salt, to taste");
  });

  it("keeps the note when converting", () => {
    const butter = make({
      quantity: 1,
      unit: "cup",
      item: "butter",
      note: "softened",
      gramsPerUnit: 227,
    });
    expect(formatIngredient(inSystem(butter, "metric"), 1)).toBe("227 g butter, softened");
  });
});
