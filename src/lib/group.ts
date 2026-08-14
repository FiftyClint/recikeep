/**
 * Groups a recipe's ingredients and steps into its named sections, and decides
 * how the cooking view should lay them out.
 *
 * Pure functions, no I/O — the layout rule is the kind of thing that quietly
 * regresses, so it lives in one place with tests rather than being spread
 * across JSX conditionals.
 */
import type {
  ExtractedIngredient,
  ExtractedStep,
  RecipeComponent,
} from "./recipe-schema";

export interface RecipeSection {
  /** null means "the recipe as a whole" — rendered without a heading. */
  name: string | null;
  ingredients: ExtractedIngredient[];
  steps: ExtractedStep[];
}

export type SectionLayout =
  /** Each section is self-contained: heading, its ingredients, then its steps. */
  | "sections"
  /** Grouped ingredient headings, then one continuous method. */
  | "list-then-method";

export interface GroupedRecipe {
  layout: SectionLayout;
  /** Sections in source order; the ungrouped one, if any, comes last. */
  sections: RecipeSection[];
  /** True when there is any named section at all. */
  hasSections: boolean;
}

interface Groupable {
  components: RecipeComponent[];
  ingredients: ExtractedIngredient[];
  steps: ExtractedStep[];
}

/**
 * Chooses the layout by mirroring what the source recipe did.
 *
 * If the original assigned steps to components, it was written as separate
 * sub-recipes and should be cooked that way. If it only grouped ingredients —
 * the common recipe-blog shape — the method is one continuous narrative and
 * splitting it would misrepresent the source.
 *
 * Derived rather than stored, so there is no mode flag to fall out of sync
 * with the content.
 */
export function groupIntoSections(recipe: Groupable): GroupedRecipe {
  const { components, ingredients, steps } = recipe;

  const inComponent = <T extends { componentIndex: number | null }>(
    items: T[],
    index: number,
  ) => items.filter((item) => item.componentIndex === index);

  const ungrouped = <T extends { componentIndex: number | null }>(items: T[]) =>
    items.filter(
      (item) =>
        item.componentIndex === null ||
        item.componentIndex < 0 ||
        item.componentIndex >= components.length,
    );

  const named: RecipeSection[] = components
    .map((component, index) => ({
      name: component.name,
      ingredients: inComponent(ingredients, index),
      steps: inComponent(steps, index),
    }))
    // A heading with nothing under it is noise — drop it rather than render an
    // empty section.
    .filter((section) => section.ingredients.length > 0 || section.steps.length > 0);

  const loose: RecipeSection = {
    name: null,
    ingredients: ungrouped(ingredients),
    steps: ungrouped(steps),
  };

  const sections = [...named];
  // The ungrouped remainder goes last: in a sectioned recipe these are the
  // assembly steps ("Spoon the sauce over the meatballs"), which come at the end.
  if (loose.ingredients.length > 0 || loose.steps.length > 0) {
    sections.push(loose);
  }

  const anyStepIsAssigned = named.some((section) => section.steps.length > 0);

  return {
    layout: anyStepIsAssigned ? "sections" : "list-then-method",
    sections,
    hasSections: named.length > 0,
  };
}

/**
 * Every ingredient in source order, regardless of section.
 *
 * Used by the "list-then-method" layout's ungrouped case and anywhere the flat
 * list is what's wanted.
 */
export function allSteps(sections: RecipeSection[]): ExtractedStep[] {
  return sections.flatMap((section) => section.steps);
}
