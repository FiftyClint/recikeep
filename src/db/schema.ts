import { relations } from "drizzle-orm";
import {
  customType,
  index,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Screenshots live in Postgres rather than on disk: Replit Autoscale instances
 * have ephemeral filesystems and redeploys wipe them, so a written file would
 * silently disappear. Images are downscaled in the browser before upload, so
 * rows land around 300-600KB.
 */
const bytea = customType<{ data: Buffer; default: false }>({
  dataType() {
    return "bytea";
  },
});

export const recipeImages = pgTable("recipe_images", {
  id: uuid("id").primaryKey().defaultRandom(),
  data: bytea("data").notNull(),
  mimeType: text("mime_type").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * A named part of a recipe: "Meatballs", "Sauce", "To assemble".
 *
 * Optional — most recipes have none, and ingredients/steps that belong to no
 * component are the recipe as a whole.
 */
export const recipeComponents = pgTable(
  "recipe_components",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    name: text("name").notNull(),
  },
  (table) => [index("recipe_components_recipe_id_idx").on(table.recipeId)],
);

export const recipes = pgTable(
  "recipes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    description: text("description"),
    /** Where it came from, e.g. "Instagram @smittenkitchen" or "Mum's text". */
    sourceNote: text("source_note"),
    /** Servings the recipe was written for. Null when the source didn't say. */
    baseServings: integer("base_servings"),
    imageId: uuid("image_id").references(() => recipeImages.id, {
      onDelete: "set null",
    }),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("recipes_created_at_idx").on(table.createdAt)],
);

export const ingredients = pgTable(
  "ingredients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    /**
     * Which part of the recipe this belongs to. Null means the recipe as a
     * whole — which is every ingredient in every recipe saved before
     * components existed, so they keep rendering exactly as they did.
     *
     * `set null` rather than cascade: deleting a section heading must not
     * silently delete the ingredients underneath it.
     */
    componentId: uuid("component_id").references(() => recipeComponents.id, {
      onDelete: "set null",
    }),
    /**
     * Null on purpose for "salt to taste" / "a handful of basil". A null
     * quantity is what tells the scaler to pass the line through untouched
     * instead of inventing "0.75 to taste".
     *
     * numeric is returned as a string by the driver; parse at the boundary.
     */
    quantity: numeric("quantity", { precision: 12, scale: 4 }),
    unit: text("unit"),
    /**
     * Weight in grams of ONE unit of this ingredient — 120 for a cup of flour,
     * 200 for a cup of sugar. Null when unknown, which is every row saved
     * before unit conversion existed.
     *
     * Per-unit rather than a total for the stated amount, so editing the
     * quantity in the editor can't silently invalidate it.
     */
    gramsPerUnit: numeric("grams_per_unit", { precision: 12, scale: 4 }),
    item: text("item").notNull(),
    note: text("note"),
    /** The line exactly as it appeared in the screenshot. Never overwritten. */
    rawText: text("raw_text").notNull(),
  },
  (table) => [index("ingredients_recipe_id_idx").on(table.recipeId)],
);

export const steps = pgTable(
  "steps",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    /** See ingredients.componentId — same semantics. */
    componentId: uuid("component_id").references(() => recipeComponents.id, {
      onDelete: "set null",
    }),
    text: text("text").notNull(),
  },
  (table) => [index("steps_recipe_id_idx").on(table.recipeId)],
);

export const recipesRelations = relations(recipes, ({ one, many }) => ({
  image: one(recipeImages, {
    fields: [recipes.imageId],
    references: [recipeImages.id],
  }),
  ingredients: many(ingredients),
  steps: many(steps),
  components: many(recipeComponents),
}));

export const recipeComponentsRelations = relations(
  recipeComponents,
  ({ one, many }) => ({
    recipe: one(recipes, {
      fields: [recipeComponents.recipeId],
      references: [recipes.id],
    }),
    ingredients: many(ingredients),
    steps: many(steps),
  }),
);

export const ingredientsRelations = relations(ingredients, ({ one }) => ({
  recipe: one(recipes, {
    fields: [ingredients.recipeId],
    references: [recipes.id],
  }),
}));

export const stepsRelations = relations(steps, ({ one }) => ({
  recipe: one(recipes, { fields: [steps.recipeId], references: [recipes.id] }),
}));

export type RecipeRow = typeof recipes.$inferSelect;
export type RecipeComponentRow = typeof recipeComponents.$inferSelect;
export type IngredientRow = typeof ingredients.$inferSelect;
export type StepRow = typeof steps.$inferSelect;
