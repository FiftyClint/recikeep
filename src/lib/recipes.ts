import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { ingredients, recipeImages, recipes, steps } from "@/db/schema";
import type { ExtractedRecipe, SaveRecipeInput } from "@/lib/recipe-schema";
import { decodeDataUrl } from "@/lib/image";

export interface RecipeDetail extends ExtractedRecipe {
  id: string;
  imageId: string | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface RecipeSummary {
  id: string;
  title: string;
  description: string | null;
  baseServings: number | null;
  imageId: string | null;
  createdBy: string;
  createdAt: Date;
  /** Flattened for the library's client-side search. */
  ingredientNames: string[];
}

/** numeric columns come back as strings from the driver. */
const toNumber = (value: string | null): number | null =>
  value === null ? null : Number(value);

/** ...and go back as strings, so 1/3 doesn't lose precision in a float round-trip. */
const toNumeric = (value: number | null): string | null =>
  value === null ? null : String(value);

async function insertImage(dataUrl: string | null | undefined) {
  if (!dataUrl) return null;
  const decoded = decodeDataUrl(dataUrl);
  if (!decoded) return null;

  const [row] = await db
    .insert(recipeImages)
    .values({ data: decoded.buffer, mimeType: decoded.mediaType })
    .returning({ id: recipeImages.id });
  return row.id;
}

export async function createRecipe(
  input: SaveRecipeInput,
  createdBy: string,
): Promise<string> {
  const imageId = await insertImage(input.image);

  return db.transaction(async (tx) => {
    const [recipe] = await tx
      .insert(recipes)
      .values({
        title: input.title,
        description: input.description,
        sourceNote: input.sourceNote,
        baseServings: input.baseServings,
        imageId,
        createdBy,
      })
      .returning({ id: recipes.id });

    if (input.ingredients.length > 0) {
      await tx.insert(ingredients).values(
        input.ingredients.map((ingredient, index) => ({
          recipeId: recipe.id,
          position: index,
          quantity: toNumeric(ingredient.quantity),
          unit: ingredient.unit,
          item: ingredient.item,
          note: ingredient.note,
          rawText: ingredient.rawText || ingredient.item,
        })),
      );
    }

    if (input.steps.length > 0) {
      await tx.insert(steps).values(
        input.steps.map((text, index) => ({
          recipeId: recipe.id,
          position: index,
          text,
        })),
      );
    }

    return recipe.id;
  });
}

/**
 * Replaces the recipe wholesale.
 *
 * Diffing individual ingredient rows would buy nothing here — the editor sends
 * the full list every time, and at household scale a delete-and-reinsert inside
 * a transaction is both simpler and harder to get wrong.
 */
export async function updateRecipe(
  id: string,
  input: SaveRecipeInput,
): Promise<boolean> {
  const newImageId = await insertImage(input.image);

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: recipes.id })
      .from(recipes)
      .where(eq(recipes.id, id));
    if (!existing) return false;

    await tx
      .update(recipes)
      .set({
        title: input.title,
        description: input.description,
        sourceNote: input.sourceNote,
        baseServings: input.baseServings,
        // Keep the existing screenshot unless a new one was supplied.
        ...(newImageId ? { imageId: newImageId } : {}),
        updatedAt: new Date(),
      })
      .where(eq(recipes.id, id));

    await tx.delete(ingredients).where(eq(ingredients.recipeId, id));
    await tx.delete(steps).where(eq(steps.recipeId, id));

    if (input.ingredients.length > 0) {
      await tx.insert(ingredients).values(
        input.ingredients.map((ingredient, index) => ({
          recipeId: id,
          position: index,
          quantity: toNumeric(ingredient.quantity),
          unit: ingredient.unit,
          item: ingredient.item,
          note: ingredient.note,
          rawText: ingredient.rawText || ingredient.item,
        })),
      );
    }

    if (input.steps.length > 0) {
      await tx.insert(steps).values(
        input.steps.map((text, index) => ({ recipeId: id, position: index, text })),
      );
    }

    return true;
  });
}

export async function deleteRecipe(id: string): Promise<boolean> {
  const deleted = await db
    .delete(recipes)
    .where(eq(recipes.id, id))
    .returning({ id: recipes.id });
  return deleted.length > 0;
}

export async function getRecipe(id: string): Promise<RecipeDetail | null> {
  const [recipe] = await db.select().from(recipes).where(eq(recipes.id, id));
  if (!recipe) return null;

  const [ingredientRows, stepRows] = await Promise.all([
    db
      .select()
      .from(ingredients)
      .where(eq(ingredients.recipeId, id))
      .orderBy(asc(ingredients.position)),
    db
      .select()
      .from(steps)
      .where(eq(steps.recipeId, id))
      .orderBy(asc(steps.position)),
  ]);

  return {
    id: recipe.id,
    title: recipe.title,
    description: recipe.description,
    sourceNote: recipe.sourceNote,
    baseServings: recipe.baseServings,
    imageId: recipe.imageId,
    createdBy: recipe.createdBy,
    createdAt: recipe.createdAt,
    updatedAt: recipe.updatedAt,
    ingredients: ingredientRows.map((row) => ({
      quantity: toNumber(row.quantity),
      unit: row.unit,
      item: row.item,
      note: row.note,
      rawText: row.rawText,
    })),
    steps: stepRows.map((row) => row.text),
  };
}

export async function listRecipes(): Promise<RecipeSummary[]> {
  const recipeRows = await db
    .select()
    .from(recipes)
    .orderBy(desc(recipes.createdAt));
  if (recipeRows.length === 0) return [];

  // One query for every ingredient, grouped in memory. At household scale this
  // is far cheaper than N queries, and the whole table is tiny.
  const ingredientRows = await db
    .select({
      recipeId: ingredients.recipeId,
      item: ingredients.item,
    })
    .from(ingredients);

  const byRecipe = new Map<string, string[]>();
  for (const row of ingredientRows) {
    const list = byRecipe.get(row.recipeId);
    if (list) list.push(row.item);
    else byRecipe.set(row.recipeId, [row.item]);
  }

  return recipeRows.map((recipe) => ({
    id: recipe.id,
    title: recipe.title,
    description: recipe.description,
    baseServings: recipe.baseServings,
    imageId: recipe.imageId,
    createdBy: recipe.createdBy,
    createdAt: recipe.createdAt,
    ingredientNames: byRecipe.get(recipe.id) ?? [],
  }));
}

export async function getImage(id: string) {
  const [row] = await db
    .select()
    .from(recipeImages)
    .where(eq(recipeImages.id, id));
  return row ?? null;
}
