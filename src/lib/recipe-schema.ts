import { z } from "zod";

/**
 * The shape Claude returns from a screenshot, and the shape the save endpoint
 * accepts. One definition so the model's output and the API contract cannot
 * drift apart.
 */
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
});

export const ExtractedRecipeSchema = z.object({
  title: z.string(),
  description: z.string().nullable(),
  sourceNote: z.string().nullable(),
  /** Servings the source was written for; null when it doesn't say. */
  baseServings: z.number().int().positive().nullable(),
  ingredients: z.array(IngredientSchema),
  steps: z.array(z.string()),
});

export type ExtractedRecipe = z.infer<typeof ExtractedRecipeSchema>;
export type ExtractedIngredient = z.infer<typeof IngredientSchema>;

/** What POST /api/recipes and PATCH /api/recipes/[id] accept. */
export const SaveRecipeSchema = ExtractedRecipeSchema.extend({
  title: z.string().trim().min(1, "Give the recipe a title.").max(200),
  description: z.string().trim().max(2000).nullable(),
  sourceNote: z.string().trim().max(300).nullable(),
  ingredients: z.array(
    IngredientSchema.extend({
      item: z.string().trim().min(1).max(300),
      unit: z.string().trim().max(50).nullable(),
      note: z.string().trim().max(300).nullable(),
      rawText: z.string().trim().max(500),
    }),
  ),
  steps: z.array(z.string().trim().min(1).max(4000)),
  /** Data URL of the downscaled screenshot; omitted when editing. */
  image: z.string().startsWith("data:image/").max(12_000_000).nullable().optional(),
});

export type SaveRecipeInput = z.infer<typeof SaveRecipeSchema>;

export const EMPTY_RECIPE: ExtractedRecipe = {
  title: "",
  description: null,
  sourceNote: null,
  baseServings: null,
  ingredients: [],
  steps: [],
};
