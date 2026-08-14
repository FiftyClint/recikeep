import { z } from "zod";

/**
 * The shape Claude returns from a screenshot, and the shape the save endpoint
 * accepts. One definition so the model's output and the API contract cannot
 * drift apart.
 */

/**
 * A named part of a recipe — "Meatballs", "Sauce", "To assemble".
 *
 * Ingredients and steps point at one of these by index, or at nothing. Most
 * recipes have no components at all, and that stays the normal case.
 */
export const ComponentSchema = z.object({
  name: z.string(),
});

/**
 * Index into `components`, or null for "belongs to the recipe as a whole".
 *
 * An index rather than a nested structure so ingredients live in exactly one
 * array; a bad index degrades to ungrouped rather than failing validation.
 */
const componentIndex = z.number().int().nullable();

export const IngredientSchema = z.object({
  /** 0.5 for "1/2", null for "to taste" / "a handful". Never guessed. */
  quantity: z.number().nullable(),
  /** "cup", "tbsp", "g" — null when the amount is a bare count. */
  unit: z.string().nullable(),
  /** The food itself: "all-purpose flour". */
  item: z.string(),
  /** Preparation detail: "finely chopped", "room temperature". */
  note: z.string().nullable(),
  /** The line verbatim, so a bad parse stays recoverable. */
  rawText: z.string(),
  componentIndex,
  /**
   * Weight in grams of ONE unit of this ingredient — 120 for a cup of flour.
   * Null whenever it isn't reasonably known, which turns metric conversion off
   * for that line rather than inventing a number.
   */
  gramsPerUnit: z.number().positive().nullable(),
});

export const StepSchema = z.object({
  text: z.string(),
  componentIndex,
});

export const ExtractedRecipeSchema = z.object({
  title: z.string(),
  description: z.string().nullable(),
  sourceNote: z.string().nullable(),
  /** Servings the source was written for; null when it doesn't say. */
  baseServings: z.number().int().positive().nullable(),
  components: z.array(ComponentSchema),
  ingredients: z.array(IngredientSchema),
  steps: z.array(StepSchema),
});

export type ExtractedRecipe = z.infer<typeof ExtractedRecipeSchema>;
export type ExtractedIngredient = z.infer<typeof IngredientSchema>;
export type ExtractedStep = z.infer<typeof StepSchema>;
export type RecipeComponent = z.infer<typeof ComponentSchema>;

/** What POST /api/recipes and PATCH /api/recipes/[id] accept. */
export const SaveRecipeSchema = ExtractedRecipeSchema.extend({
  title: z.string().trim().min(1, "Give the recipe a title.").max(200),
  description: z.string().trim().max(2000).nullable(),
  sourceNote: z.string().trim().max(300).nullable(),
  components: z.array(
    ComponentSchema.extend({ name: z.string().trim().min(1).max(120) }),
  ),
  ingredients: z.array(
    IngredientSchema.extend({
      item: z.string().trim().min(1).max(300),
      unit: z.string().trim().max(50).nullable(),
      note: z.string().trim().max(300).nullable(),
      rawText: z.string().trim().max(500),
      gramsPerUnit: z.number().positive().max(100_000).nullable(),
    }),
  ),
  steps: z.array(StepSchema.extend({ text: z.string().trim().min(1).max(4000) })),
  /** Data URL of the downscaled screenshot; omitted when editing. */
  image: z.string().startsWith("data:image/").max(12_000_000).nullable().optional(),
}).transform((recipe) => {
  /**
   * Clamp component references that point nowhere.
   *
   * A dangling index is the realistic failure mode: the model returns an index
   * past the end of its own components list, or the editor deletes a section
   * without renumbering. Falling back to "ungrouped" keeps the ingredient
   * visible; rejecting the whole save would lose the recipe over a heading.
   */
  const valid = (index: number | null): number | null =>
    index !== null && index >= 0 && index < recipe.components.length ? index : null;

  return {
    ...recipe,
    ingredients: recipe.ingredients.map((ingredient) => ({
      ...ingredient,
      componentIndex: valid(ingredient.componentIndex),
    })),
    steps: recipe.steps.map((step) => ({
      ...step,
      componentIndex: valid(step.componentIndex),
    })),
  };
});

export type SaveRecipeInput = z.infer<typeof SaveRecipeSchema>;

export const EMPTY_RECIPE: ExtractedRecipe = {
  title: "",
  description: null,
  sourceNote: null,
  baseServings: null,
  components: [],
  ingredients: [],
  steps: [],
};
