import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  ingredients,
  recipeComponents,
  recipeImages,
  recipes,
  steps,
} from "@/db/schema";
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
  /** How many named parts the recipe has; 0 for a flat recipe. */
  sectionCount: number;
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

/**
 * The wire format addresses components by index; the database addresses them by
 * id. That translation lives here and nowhere else — nothing outside this file
 * deals in component ids.
 */
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function insertComponents(
  tx: Tx,
  recipeId: string,
  input: SaveRecipeInput,
): Promise<(string | null)[]> {
  if (input.components.length === 0) return [];

  const rows = await tx
    .insert(recipeComponents)
    .values(
      input.components.map((component, index) => ({
        recipeId,
        position: index,
        name: component.name,
      })),
    )
    .returning({ id: recipeComponents.id });

  return rows.map((row) => row.id);
}

async function insertContents(
  tx: Tx,
  recipeId: string,
  input: SaveRecipeInput,
  componentIds: (string | null)[],
) {
  // SaveRecipeSchema has already clamped out-of-range indexes to null, so this
  // lookup can only miss if that guard is removed.
  const componentIdFor = (index: number | null) =>
    index === null ? null : (componentIds[index] ?? null);

  if (input.ingredients.length > 0) {
    await tx.insert(ingredients).values(
      input.ingredients.map((ingredient, index) => ({
        recipeId,
        position: index,
        componentId: componentIdFor(ingredient.componentIndex),
        quantity: toNumeric(ingredient.quantity),
        unit: ingredient.unit,
        gramsPerUnit: toNumeric(ingredient.gramsPerUnit),
        item: ingredient.item,
        note: ingredient.note,
        rawText: ingredient.rawText || ingredient.item,
      })),
    );
  }

  if (input.steps.length > 0) {
    await tx.insert(steps).values(
      input.steps.map((step, index) => ({
        recipeId,
        position: index,
        componentId: componentIdFor(step.componentIndex),
        text: step.text,
      })),
    );
  }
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

    const componentIds = await insertComponents(tx, recipe.id, input);
    await insertContents(tx, recipe.id, input, componentIds);

    return recipe.id;
  });
}

/**
 * Replaces the recipe wholesale.
 *
 * Diffing individual rows would buy nothing here — the editor sends the full
 * recipe every time, and at household scale a delete-and-reinsert inside a
 * transaction is both simpler and harder to get wrong. Components are deleted
 * last so the `set null` on ingredients/steps never fires against rows that
 * are about to be replaced anyway.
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
    await tx.delete(recipeComponents).where(eq(recipeComponents.recipeId, id));

    const componentIds = await insertComponents(tx, id, input);
    await insertContents(tx, id, input, componentIds);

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

  const [componentRows, ingredientRows, stepRows] = await Promise.all([
    db
      .select()
      .from(recipeComponents)
      .where(eq(recipeComponents.recipeId, id))
      .orderBy(asc(recipeComponents.position)),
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

  // Back to indexes for the wire format. Rows saved before components existed
  // have a null componentId and come through as null — i.e. ungrouped.
  const indexOf = new Map(componentRows.map((row, index) => [row.id, index]));
  const toIndex = (componentId: string | null): number | null =>
    componentId === null ? null : (indexOf.get(componentId) ?? null);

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
    components: componentRows.map((row) => ({ name: row.name })),
    ingredients: ingredientRows.map((row) => ({
      quantity: toNumber(row.quantity),
      unit: row.unit,
      gramsPerUnit: toNumber(row.gramsPerUnit),
      item: row.item,
      note: row.note,
      rawText: row.rawText,
      componentIndex: toIndex(row.componentId),
    })),
    steps: stepRows.map((row) => ({
      text: row.text,
      componentIndex: toIndex(row.componentId),
    })),
  };
}

export async function listRecipes(): Promise<RecipeSummary[]> {
  const recipeRows = await db
    .select()
    .from(recipes)
    .orderBy(desc(recipes.createdAt));
  if (recipeRows.length === 0) return [];

  // One query each for ingredients and components, grouped in memory. At
  // household scale this is far cheaper than N queries per recipe.
  const [ingredientRows, componentRows] = await Promise.all([
    db
      .select({ recipeId: ingredients.recipeId, item: ingredients.item })
      .from(ingredients),
    db
      .select({ recipeId: recipeComponents.recipeId })
      .from(recipeComponents),
  ]);

  const itemsByRecipe = new Map<string, string[]>();
  for (const row of ingredientRows) {
    const list = itemsByRecipe.get(row.recipeId);
    if (list) list.push(row.item);
    else itemsByRecipe.set(row.recipeId, [row.item]);
  }

  const sectionsByRecipe = new Map<string, number>();
  for (const row of componentRows) {
    sectionsByRecipe.set(row.recipeId, (sectionsByRecipe.get(row.recipeId) ?? 0) + 1);
  }

  return recipeRows.map((recipe) => ({
    id: recipe.id,
    title: recipe.title,
    description: recipe.description,
    baseServings: recipe.baseServings,
    imageId: recipe.imageId,
    createdBy: recipe.createdBy,
    createdAt: recipe.createdAt,
    ingredientNames: itemsByRecipe.get(recipe.id) ?? [],
    sectionCount: sectionsByRecipe.get(recipe.id) ?? 0,
  }));
}

export async function getImage(id: string) {
  const [row] = await db
    .select()
    .from(recipeImages)
    .where(eq(recipeImages.id, id));
  return row ?? null;
}
