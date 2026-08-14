import { describe, expect, it } from "vitest";
import { groupIntoSections } from "@/lib/group";
import type { ExtractedIngredient, ExtractedStep } from "@/lib/recipe-schema";

const ing = (item: string, componentIndex: number | null): ExtractedIngredient => ({
  quantity: 1,
  unit: null,
  item,
  note: null,
  rawText: item,
  componentIndex,
  gramsPerUnit: null,
});

const step = (text: string, componentIndex: number | null): ExtractedStep => ({
  text,
  componentIndex,
});

describe("groupIntoSections — layout choice", () => {
  it("uses list-then-method when the source grouped ingredients but not steps", () => {
    // The common recipe-blog shape: "For the cake / For the icing", then one
    // continuous method covering both.
    const result = groupIntoSections({
      components: [{ name: "Cake" }, { name: "Icing" }],
      ingredients: [ing("flour", 0), ing("butter", 1)],
      steps: [step("Bake the cake.", null), step("Ice it.", null)],
    });

    expect(result.layout).toBe("list-then-method");
    expect(result.hasSections).toBe(true);
  });

  it("uses sections when the source assigned steps to components", () => {
    const result = groupIntoSections({
      components: [{ name: "Meatballs" }, { name: "Sauce" }],
      ingredients: [ing("beef", 0), ing("tomatoes", 1)],
      steps: [step("Roll the meatballs.", 0), step("Simmer the sauce.", 1)],
    });

    expect(result.layout).toBe("sections");
    expect(result.hasSections).toBe(true);
  });

  it("uses list-then-method for a flat recipe with no components at all", () => {
    const result = groupIntoSections({
      components: [],
      ingredients: [ing("flour", null)],
      steps: [step("Mix.", null)],
    });

    expect(result.layout).toBe("list-then-method");
    expect(result.hasSections).toBe(false);
    expect(result.sections).toHaveLength(1);
    expect(result.sections[0].name).toBeNull();
  });
});

describe("groupIntoSections — grouping", () => {
  it("puts each ingredient and step under its own component", () => {
    const result = groupIntoSections({
      components: [{ name: "Meatballs" }, { name: "Sauce" }],
      ingredients: [ing("beef", 0), ing("breadcrumbs", 0), ing("tomatoes", 1)],
      steps: [step("Roll them.", 0), step("Simmer.", 1)],
    });

    expect(result.sections.map((s) => s.name)).toEqual(["Meatballs", "Sauce"]);
    expect(result.sections[0].ingredients.map((i) => i.item)).toEqual([
      "beef",
      "breadcrumbs",
    ]);
    expect(result.sections[1].ingredients.map((i) => i.item)).toEqual(["tomatoes"]);
    expect(result.sections[0].steps.map((s) => s.text)).toEqual(["Roll them."]);
  });

  it("preserves source order within a section", () => {
    const result = groupIntoSections({
      components: [{ name: "Dough" }],
      ingredients: [ing("flour", 0), ing("water", 0), ing("yeast", 0)],
      steps: [],
    });

    expect(result.sections[0].ingredients.map((i) => i.item)).toEqual([
      "flour",
      "water",
      "yeast",
    ]);
  });

  it("preserves component order even when items appear out of order", () => {
    const result = groupIntoSections({
      components: [{ name: "First" }, { name: "Second" }],
      // Deliberately interleaved
      ingredients: [ing("b", 1), ing("a", 0), ing("c", 1)],
      steps: [],
    });

    expect(result.sections.map((s) => s.name)).toEqual(["First", "Second"]);
    expect(result.sections[1].ingredients.map((i) => i.item)).toEqual(["b", "c"]);
  });

  it("puts the ungrouped remainder last, as assembly", () => {
    const result = groupIntoSections({
      components: [{ name: "Meatballs" }, { name: "Sauce" }],
      ingredients: [ing("beef", 0), ing("tomatoes", 1), ing("parmesan", null)],
      steps: [
        step("Roll.", 0),
        step("Simmer.", 1),
        step("Spoon sauce over meatballs and serve.", null),
      ],
    });

    expect(result.sections).toHaveLength(3);
    const last = result.sections[2];
    expect(last.name).toBeNull();
    expect(last.steps.map((s) => s.text)).toEqual([
      "Spoon sauce over meatballs and serve.",
    ]);
    expect(last.ingredients.map((i) => i.item)).toEqual(["parmesan"]);
  });

  it("keeps a section that has steps but no ingredients", () => {
    const result = groupIntoSections({
      components: [{ name: "Dough" }, { name: "To assemble" }],
      ingredients: [ing("flour", 0)],
      steps: [step("Knead.", 0), step("Layer it up.", 1)],
    });

    expect(result.sections.map((s) => s.name)).toEqual(["Dough", "To assemble"]);
    expect(result.sections[1].ingredients).toEqual([]);
    expect(result.sections[1].steps).toHaveLength(1);
  });

  it("drops a section that has nothing under it", () => {
    const result = groupIntoSections({
      components: [{ name: "Used" }, { name: "Empty" }],
      ingredients: [ing("flour", 0)],
      steps: [],
    });

    expect(result.sections.map((s) => s.name)).toEqual(["Used"]);
  });
});

describe("groupIntoSections — bad references degrade rather than fail", () => {
  it("treats an index past the end of the components list as ungrouped", () => {
    const result = groupIntoSections({
      components: [{ name: "Sauce" }],
      ingredients: [ing("tomatoes", 0), ing("mystery", 7)],
      steps: [],
    });

    expect(result.sections[0].ingredients.map((i) => i.item)).toEqual(["tomatoes"]);
    const loose = result.sections.find((s) => s.name === null);
    expect(loose?.ingredients.map((i) => i.item)).toEqual(["mystery"]);
  });

  it("treats a negative index as ungrouped", () => {
    const result = groupIntoSections({
      components: [{ name: "Sauce" }],
      ingredients: [ing("mystery", -1)],
      steps: [],
    });

    expect(result.sections).toHaveLength(1);
    expect(result.sections[0].name).toBeNull();
  });

  it("never loses an ingredient, whatever the indexes say", () => {
    const ingredients = [
      ing("a", 0),
      ing("b", 99),
      ing("c", null),
      ing("d", -3),
      ing("e", 1),
    ];
    const result = groupIntoSections({
      components: [{ name: "One" }, { name: "Two" }],
      ingredients,
      steps: [],
    });

    const rendered = result.sections.flatMap((s) => s.ingredients.map((i) => i.item));
    expect(rendered.sort()).toEqual(["a", "b", "c", "d", "e"]);
  });
});

describe("groupIntoSections — empty recipe", () => {
  it("returns no sections for an empty recipe", () => {
    const result = groupIntoSections({ components: [], ingredients: [], steps: [] });
    expect(result.sections).toEqual([]);
    expect(result.hasSections).toBe(false);
    expect(result.layout).toBe("list-then-method");
  });
});
