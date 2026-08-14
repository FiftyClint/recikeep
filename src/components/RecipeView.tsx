"use client";

import { useMemo, useState } from "react";
import { ServingsStepper } from "@/components/ServingsStepper";
import { UnitToggle } from "@/components/UnitToggle";
import { groupIntoSections, type RecipeSection } from "@/lib/group";
import { hasConvertibleAmounts, inSystem, type UnitSystem } from "@/lib/convert";
import { formatIngredient, scaleFactor } from "@/lib/scale";
import type { ExtractedIngredient, ExtractedStep } from "@/lib/recipe-schema";
import type { RecipeDetail } from "@/lib/recipes";

function IngredientList({
  items,
  factor,
  showNotScaled,
  system,
}: {
  items: ExtractedIngredient[];
  factor: number;
  showNotScaled: boolean;
  system: UnitSystem;
}) {
  return (
    <ul className="mt-3 space-y-2">
      {items.map((ingredient, index) => {
        const shown = inSystem(ingredient, system);
        const converted = shown !== ingredient;
        return (
          <li
            key={index}
            className="flex gap-3 border-b border-[var(--color-line)] pb-2 last:border-0"
          >
            <span aria-hidden className="text-[var(--color-ink-muted)]">
              •
            </span>
            <span>
              {formatIngredient(shown, factor)}
              {/* Keep the source amount in view: a converted number you can't
                  check against the original is one you have to trust blindly. */}
              {converted && (
                <span className="ml-2 text-xs text-[var(--color-ink-muted)]">
                  ({formatIngredient({ ...ingredient, item: "", note: null }, factor).trim()})
                </span>
              )}
              {showNotScaled && ingredient.quantity === null && (
                <span className="ml-2 text-xs text-[var(--color-ink-muted)]">
                  (not scaled)
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function StepList({
  items,
  startNumber = 1,
}: {
  items: ExtractedStep[];
  startNumber?: number;
}) {
  return (
    <ol className="mt-3 space-y-4">
      {items.map((step, index) => (
        <li key={index} className="flex gap-3">
          <span
            aria-hidden
            className="font-[family-name:var(--font-display)] text-lg text-[var(--color-accent)]"
          >
            {startNumber + index}
          </span>
          <p className="leading-relaxed">{step.text}</p>
        </li>
      ))}
    </ol>
  );
}

function SectionHeading({ name }: { name: string | null }) {
  /*
   * In the grouped-ingredients layout, unsectioned ingredients are simply the
   * ones listed outside any heading — not assembly work, so "To finish" (the
   * label used in the sectioned layout) would misdescribe them.
   */
  return (
    <h3 className="mt-6 font-[family-name:var(--font-display)] text-lg text-[var(--color-accent)]">
      {name ?? "Other"}
    </h3>
  );
}

export function RecipeView({ recipe }: { recipe: RecipeDetail }) {
  const [servings, setServings] = useState(recipe.baseServings ?? 0);
  const [system, setSystem] = useState<UnitSystem>("original");
  const factor = scaleFactor(recipe.baseServings, servings);
  const scaled = Math.abs(factor - 1) > 1e-9;

  // A toggle that would change nothing is worse than no toggle, so only offer
  // it when at least one ingredient actually converts.
  const convertible = useMemo(
    () => hasConvertibleAmounts(recipe.ingredients),
    [recipe.ingredients],
  );

  const { layout, sections, hasSections } = useMemo(
    () => groupIntoSections(recipe),
    [recipe],
  );

  /**
   * Step numbering runs continuously across sections rather than restarting at
   * 1 in each — "step 7" then means one thing when you're talking across the
   * kitchen, not three.
   */
  let stepOffset = 0;
  const numbered: { section: RecipeSection; start: number }[] = sections.map(
    (section) => {
      const start = stepOffset + 1;
      stepOffset += section.steps.length;
      return { section, start };
    },
  );

  return (
    <article className="mt-4">
      <h1 className="font-[family-name:var(--font-display)] text-3xl leading-tight">
        {recipe.title}
      </h1>

      {recipe.description && (
        <p className="mt-2 text-[var(--color-ink-muted)]">{recipe.description}</p>
      )}

      <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
        {recipe.sourceNote ? `${recipe.sourceNote} · ` : ""}
        Added by {recipe.createdBy}
      </p>

      {recipe.imageId && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={`/api/images/${recipe.imageId}`}
          alt={`The original screenshot of ${recipe.title}`}
          className="mt-5 max-h-80 w-full rounded-2xl object-contain"
        />
      )}

      {convertible && <UnitToggle system={system} onChange={setSystem} />}

      {recipe.baseServings ? (
        <ServingsStepper
          baseServings={recipe.baseServings}
          servings={servings}
          onChange={setServings}
        />
      ) : (
        <p className="mt-6 rounded-xl border border-[var(--color-line)] px-4 py-3 text-sm text-[var(--color-ink-muted)]">
          This recipe has no serving count, so it can&apos;t be scaled.{" "}
          <a href={`/recipes/${recipe.id}/edit`} className="underline">
            Add one
          </a>{" "}
          to turn scaling on.
        </p>
      )}

      {layout === "sections" ? (
        /*
         * The source split its method by part, so each part is cooked as its
         * own mini-recipe: heading, what you need, what you do.
         */
        <div className="mt-8">
          {numbered.map(({ section, start }, index) => (
            <section key={index} className="mt-8 first:mt-0">
              <h2 className="font-[family-name:var(--font-display)] text-xl">
                {section.name ?? "To finish"}
              </h2>
              {section.ingredients.length > 0 && (
                <IngredientList
                  items={section.ingredients}
                  factor={factor}
                  showNotScaled={scaled}
                  system={system}
                />
              )}
              {section.steps.length > 0 && (
                <StepList items={section.steps} startNumber={start} />
              )}
            </section>
          ))}
        </div>
      ) : (
        /*
         * The source gave one continuous method, so the ingredients are grouped
         * under their headings but the method stays whole — splitting it would
         * mean guessing which step belongs to which part.
         */
        <>
          <section className="mt-8">
            <h2 className="font-[family-name:var(--font-display)] text-xl">
              Ingredients
            </h2>
            {hasSections ? (
              sections
                .filter((section) => section.ingredients.length > 0)
                .map((section, index) => (
                  <div key={index}>
                    <SectionHeading name={section.name} />
                    <IngredientList
                      items={section.ingredients}
                      factor={factor}
                      showNotScaled={scaled}
                      system={system}
                    />
                  </div>
                ))
            ) : (
              <IngredientList
                items={sections[0]?.ingredients ?? []}
                factor={factor}
                showNotScaled={scaled}
                system={system}
              />
            )}
            {recipe.ingredients.length === 0 && (
              <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
                No ingredients recorded.
              </p>
            )}
          </section>

          <section className="mt-8">
            <h2 className="font-[family-name:var(--font-display)] text-xl">
              Method
            </h2>
            {scaled && (
              <p className="mt-2 rounded-lg bg-[var(--color-accent-soft)] px-3 py-2 text-xs text-[var(--color-ink-muted)]">
                Amounts in the steps below are as originally written — use the
                scaled ingredient list above.
              </p>
            )}
            <StepList items={recipe.steps} />
            {recipe.steps.length === 0 && (
              <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
                No method recorded.
              </p>
            )}
          </section>
        </>
      )}

      {layout === "sections" && scaled && (
        <p className="mt-6 rounded-lg bg-[var(--color-accent-soft)] px-3 py-2 text-xs text-[var(--color-ink-muted)]">
          Amounts in the steps are as originally written — use the scaled
          ingredient lists above each one.
        </p>
      )}
    </article>
  );
}
