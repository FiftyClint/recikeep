"use client";

import { useState } from "react";
import { ServingsStepper } from "@/components/ServingsStepper";
import { formatIngredient, scaleFactor } from "@/lib/scale";
import type { RecipeDetail } from "@/lib/recipes";

export function RecipeView({ recipe }: { recipe: RecipeDetail }) {
  const [servings, setServings] = useState(recipe.baseServings ?? 0);
  const factor = scaleFactor(recipe.baseServings, servings);
  const scaled = Math.abs(factor - 1) > 1e-9;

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

      <section className="mt-8">
        <h2 className="font-[family-name:var(--font-display)] text-xl">
          Ingredients
        </h2>
        <ul className="mt-3 space-y-2">
          {recipe.ingredients.map((ingredient, index) => (
            <li
              key={index}
              className="flex gap-3 border-b border-[var(--color-line)] pb-2 last:border-0"
            >
              <span aria-hidden className="text-[var(--color-ink-muted)]">
                •
              </span>
              <span>
                {formatIngredient(ingredient, factor)}
                {scaled && ingredient.quantity === null && (
                  <span className="ml-2 text-xs text-[var(--color-ink-muted)]">
                    (not scaled)
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
        {recipe.ingredients.length === 0 && (
          <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
            No ingredients recorded.
          </p>
        )}
      </section>

      <section className="mt-8">
        <h2 className="font-[family-name:var(--font-display)] text-xl">Method</h2>
        {scaled && (
          <p className="mt-2 rounded-lg bg-[var(--color-accent-soft)] px-3 py-2 text-xs text-[var(--color-ink-muted)]">
            Amounts in the steps below are as originally written — use the scaled
            ingredient list above.
          </p>
        )}
        <ol className="mt-3 space-y-4">
          {recipe.steps.map((step, index) => (
            <li key={index} className="flex gap-3">
              <span
                aria-hidden
                className="font-[family-name:var(--font-display)] text-lg text-[var(--color-accent)]"
              >
                {index + 1}
              </span>
              <p className="leading-relaxed">{step}</p>
            </li>
          ))}
        </ol>
        {recipe.steps.length === 0 && (
          <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
            No method recorded.
          </p>
        )}
      </section>
    </article>
  );
}
