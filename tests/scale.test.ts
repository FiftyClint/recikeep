import { describe, expect, it } from "vitest";
import {
  formatIngredient,
  formatQuantity,
  scaleFactor,
  scaleQuantity,
} from "@/lib/scale";

describe("scaleQuantity", () => {
  it("passes null through untouched so 'to taste' stays 'to taste'", () => {
    expect(scaleQuantity(null, 2)).toBeNull();
    expect(scaleQuantity(null, 0.5)).toBeNull();
  });

  it("multiplies by the factor", () => {
    expect(scaleQuantity(1.5, 2)).toBe(3);
    expect(scaleQuantity(2, 0.5)).toBe(1);
    expect(scaleQuantity(0.25, 3)).toBeCloseTo(0.75);
  });

  it("leaves the quantity alone for a nonsensical factor", () => {
    expect(scaleQuantity(2, 0)).toBe(2);
    expect(scaleQuantity(2, -1)).toBe(2);
    expect(scaleQuantity(2, Number.NaN)).toBe(2);
  });
});

describe("scaleFactor", () => {
  it("computes target over base", () => {
    expect(scaleFactor(4, 8)).toBe(2);
    expect(scaleFactor(4, 2)).toBe(0.5);
    expect(scaleFactor(3, 4)).toBeCloseTo(1.3333, 3);
  });

  it("falls back to 1 when either side is missing or invalid", () => {
    expect(scaleFactor(null, 8)).toBe(1);
    expect(scaleFactor(4, null)).toBe(1);
    expect(scaleFactor(0, 8)).toBe(1);
    expect(scaleFactor(4, 0)).toBe(1);
    expect(scaleFactor(undefined, undefined)).toBe(1);
  });
});

describe("formatQuantity", () => {
  it("renders common fractions as glyphs", () => {
    expect(formatQuantity(0.5, "cup")).toBe("½");
    expect(formatQuantity(0.25, "cup")).toBe("¼");
    expect(formatQuantity(0.75, "cup")).toBe("¾");
    expect(formatQuantity(1 / 3, "cup")).toBe("⅓");
    expect(formatQuantity(2 / 3, "cup")).toBe("⅔");
    expect(formatQuantity(0.125, "tsp")).toBe("⅛");
  });

  it("renders mixed numbers", () => {
    expect(formatQuantity(1.5, "cups")).toBe("1½");
    expect(formatQuantity(2.25, "cups")).toBe("2¼");
    expect(formatQuantity(2 + 1 / 3, "cups")).toBe("2⅓");
  });

  it("snaps floating-point noise to whole numbers", () => {
    // 0.3333... * 3 in float arithmetic; must not render as 0.99 or 1.0000001
    expect(formatQuantity((1 / 3) * 3, "cups")).toBe("1");
    expect(formatQuantity(2.9999999999999996, "cups")).toBe("3");
    expect(formatQuantity(0.98, "cups")).toBe("1");
  });

  it("keeps whole numbers whole", () => {
    expect(formatQuantity(1, "cup")).toBe("1");
    expect(formatQuantity(12, "cups")).toBe("12");
  });

  it("rounds weights and volumes to whole units — nobody weighs 137.5g", () => {
    expect(formatQuantity(137.5, "g")).toBe("138");
    expect(formatQuantity(250.4, "ml")).toBe("250");
    expect(formatQuantity(1.5, "kg")).toBe("2");
    // Sub-gram amounts stay readable rather than collapsing to 0
    expect(formatQuantity(0.5, "g")).toBe("0.5");
  });

  it("rounds discrete items to whole or half, never thirds", () => {
    expect(formatQuantity(1.5, "eggs")).toBe("1½");
    expect(formatQuantity(2 / 3, "eggs")).toBe("½");
    expect(formatQuantity(1.3, "cloves")).toBe("1½");
    expect(formatQuantity(2.9, "eggs")).toBe("3");
    // Unitless counts ("3 bananas") behave the same way
    expect(formatQuantity(4.5, null)).toBe("4½");
  });

  it("falls back to a decimal rather than misreporting an odd amount", () => {
    // 0.45 is not close to any cooking fraction; report it honestly
    expect(formatQuantity(0.45, "cup")).toBe("0.45");
  });

  it("returns an empty string for a null quantity", () => {
    expect(formatQuantity(null, "cup")).toBe("");
    expect(formatQuantity(null, null)).toBe("");
  });
});

describe("formatIngredient", () => {
  const flour = {
    quantity: 1.5,
    unit: "cups",
    item: "all-purpose flour",
    note: "sifted",
  };

  it("renders a full line unscaled", () => {
    expect(formatIngredient(flour, 1)).toBe("1½ cups all-purpose flour, sifted");
  });

  it("doubles cleanly", () => {
    expect(formatIngredient(flour, 2)).toBe("3 cups all-purpose flour, sifted");
  });

  it("halves cleanly", () => {
    expect(formatIngredient(flour, 0.5)).toBe("¾ cups all-purpose flour, sifted");
  });

  it("leaves unquantified ingredients completely alone at any factor", () => {
    const salt = { quantity: null, unit: null, item: "salt", note: "to taste" };
    expect(formatIngredient(salt, 1)).toBe("salt, to taste");
    expect(formatIngredient(salt, 3)).toBe("salt, to taste");
    expect(formatIngredient(salt, 0.5)).toBe("salt, to taste");
  });

  it("handles an ingredient with no unit", () => {
    const eggs = { quantity: 2, unit: null, item: "eggs", note: null };
    expect(formatIngredient(eggs, 1)).toBe("2 eggs");
    expect(formatIngredient(eggs, 2)).toBe("4 eggs");
  });

  it("handles an ingredient with no note", () => {
    const milk = { quantity: 1, unit: "cup", item: "whole milk", note: null };
    // The unit follows the scaled amount: one cup tripled is three cups.
    expect(formatIngredient(milk, 3)).toBe("3 cups whole milk");
  });

  it("scales a realistic 4-serving recipe to 6 without producing ugly numbers", () => {
    const factor = scaleFactor(4, 6);
    expect(formatIngredient({ quantity: 2, unit: "cups", item: "flour" }, factor))
      .toBe("3 cups flour");
    expect(formatIngredient({ quantity: 1, unit: "tsp", item: "salt" }, factor))
      .toBe("1½ tsp salt");
    expect(formatIngredient({ quantity: 4, unit: null, item: "eggs" }, factor))
      .toBe("6 eggs");
    expect(formatIngredient({ quantity: 500, unit: "g", item: "beef mince" }, factor))
      .toBe("750 g beef mince");
  });
});

describe("unit agreement", () => {
  it("collapses a plural unit when the scaled amount lands on exactly 1", () => {
    const flour = { quantity: 2, unit: "cups", item: "flour", note: null };
    expect(formatIngredient(flour, 0.5)).toBe("1 cup flour");
  });

  it("keeps the plural for any other amount", () => {
    const flour = { quantity: 2, unit: "cups", item: "flour", note: null };
    expect(formatIngredient(flour, 1)).toBe("2 cups flour");
    expect(formatIngredient(flour, 0.75)).toBe("1½ cups flour");
    expect(formatIngredient(flour, 2)).toBe("4 cups flour");
  });

  it("singularises when rounding brings the display to 1", () => {
    // 0.98 renders as "1", so the unit should follow the displayed amount.
    const flour = { quantity: 0.98, unit: "cups", item: "flour", note: null };
    expect(formatIngredient(flour, 1)).toBe("1 cup flour");
  });

  it("leaves abbreviations and unknown units alone", () => {
    expect(formatIngredient({ quantity: 1, unit: "tsp", item: "salt" }, 1)).toBe("1 tsp salt");
    expect(formatIngredient({ quantity: 1, unit: "g", item: "yeast" }, 1)).toBe("1 g yeast");
    expect(formatIngredient({ quantity: 1, unit: "glugs", item: "oil" }, 1)).toBe("1 glugs oil");
  });

  it("preserves capitalisation", () => {
    expect(formatIngredient({ quantity: 1, unit: "Cups", item: "flour" }, 1)).toBe("1 Cup flour");
  });

  it("does not touch unquantified lines", () => {
    const salt = { quantity: null, unit: null, item: "salt", note: "to taste" };
    expect(formatIngredient(salt, 0.5)).toBe("salt, to taste");
  });
});

describe("unit pluralisation", () => {
  it("pluralises when the scaled amount goes above one", () => {
    const crumbs = { quantity: 1, unit: "cup", item: "breadcrumbs", note: null };
    expect(formatIngredient(crumbs, 2)).toBe("2 cups breadcrumbs");
    expect(formatIngredient(crumbs, 3)).toBe("3 cups breadcrumbs");
  });

  it("pluralises a fractional amount above one", () => {
    // "1½" is not a parseable number, so agreement falls back to the value.
    const crumbs = { quantity: 1, unit: "cup", item: "breadcrumbs", note: null };
    expect(formatIngredient(crumbs, 1.5)).toBe("1½ cups breadcrumbs");
  });

  it("pluralises discrete units", () => {
    const garlic = { quantity: 1, unit: "clove", item: "garlic", note: null };
    expect(formatIngredient(garlic, 3)).toBe("3 cloves garlic");
  });

  it("leaves abbreviations alone in both directions", () => {
    const salt = { quantity: 1, unit: "tsp", item: "salt", note: null };
    expect(formatIngredient(salt, 2)).toBe("2 tsp salt");
    expect(formatIngredient(salt, 0.5)).toBe("½ tsp salt");
    const yeast = { quantity: 7, unit: "g", item: "yeast", note: null };
    expect(formatIngredient(yeast, 2)).toBe("14 g yeast");
  });

  it("round-trips: doubling then halving returns the original wording", () => {
    const flour = { quantity: 2, unit: "cups", item: "flour", note: null };
    expect(formatIngredient(flour, 1)).toBe("2 cups flour");
    expect(formatIngredient(flour, 0.5)).toBe("1 cup flour");
    const single = { quantity: 1, unit: "cup", item: "flour", note: null };
    expect(formatIngredient(single, 2)).toBe("2 cups flour");
  });

  it("preserves capitalisation when pluralising", () => {
    const flour = { quantity: 1, unit: "Cup", item: "flour", note: null };
    expect(formatIngredient(flour, 2)).toBe("2 Cups flour");
  });
});
