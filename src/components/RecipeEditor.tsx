"use client";

import type { ExtractedIngredient, ExtractedRecipe } from "@/lib/recipe-schema";

const fieldClass =
  "w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-3 py-2 outline-none focus:border-[var(--color-accent)]";

const emptyIngredient: ExtractedIngredient = {
  quantity: null,
  unit: null,
  item: "",
  note: null,
  rawText: "",
};

/** Trims to null so blank optional fields don't persist as empty strings. */
const orNull = (value: string): string | null => (value.trim() ? value : null);

/**
 * Shared by the post-extraction preview and the edit page.
 *
 * Extraction lands here rather than straight in the database on purpose: Claude
 * will occasionally miss a line or misread a stylised "½", and a two-second fix
 * before saving beats a silent wrong number in the cookbook forever.
 */
export function RecipeEditor({
  value,
  onChange,
}: {
  value: ExtractedRecipe;
  onChange: (next: ExtractedRecipe) => void;
}) {
  const patch = (partial: Partial<ExtractedRecipe>) =>
    onChange({ ...value, ...partial });

  const patchIngredient = (index: number, partial: Partial<ExtractedIngredient>) => {
    const ingredients = value.ingredients.map((ingredient, i) =>
      i === index ? { ...ingredient, ...partial } : ingredient,
    );
    patch({ ingredients });
  };

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Title</span>
          <input
            value={value.title}
            onChange={(event) => patch({ title: event.target.value })}
            placeholder="Weeknight bolognese"
            className={fieldClass}
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Serves</span>
            <input
              type="number"
              min={1}
              inputMode="numeric"
              value={value.baseServings ?? ""}
              onChange={(event) =>
                patch({
                  baseServings: event.target.value
                    ? Number(event.target.value)
                    : null,
                })
              }
              placeholder="Unknown"
              className={fieldClass}
            />
            <span className="mt-1 block text-xs text-[var(--color-ink-muted)]">
              Needed for scaling. Leave blank if the source didn&apos;t say.
            </span>
          </label>

          <label className="block">
            <span className="mb-1 block text-sm font-medium">Source</span>
            <input
              value={value.sourceNote ?? ""}
              onChange={(event) => patch({ sourceNote: orNull(event.target.value) })}
              placeholder="Instagram @someone"
              className={fieldClass}
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block text-sm font-medium">Description</span>
          <textarea
            value={value.description ?? ""}
            onChange={(event) => patch({ description: orNull(event.target.value) })}
            rows={2}
            className={fieldClass}
          />
        </label>
      </section>

      <section>
        <h2 className="font-[family-name:var(--font-display)] text-xl">
          Ingredients
        </h2>
        <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
          Leave the amount blank for things like &ldquo;salt to taste&rdquo; — blank
          amounts are never scaled.
        </p>

        <ul className="mt-3 space-y-3">
          {value.ingredients.map((ingredient, index) => (
            <li
              key={index}
              className="rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-3"
            >
              <div className="grid grid-cols-[4.5rem_5.5rem_1fr] gap-2">
                <input
                  type="number"
                  step="any"
                  inputMode="decimal"
                  value={ingredient.quantity ?? ""}
                  onChange={(event) =>
                    patchIngredient(index, {
                      quantity: event.target.value
                        ? Number(event.target.value)
                        : null,
                    })
                  }
                  placeholder="Amt"
                  aria-label={`Amount for ingredient ${index + 1}`}
                  className={fieldClass}
                />
                <input
                  value={ingredient.unit ?? ""}
                  onChange={(event) =>
                    patchIngredient(index, { unit: orNull(event.target.value) })
                  }
                  placeholder="unit"
                  aria-label={`Unit for ingredient ${index + 1}`}
                  className={fieldClass}
                />
                <input
                  value={ingredient.item}
                  onChange={(event) =>
                    patchIngredient(index, { item: event.target.value })
                  }
                  placeholder="ingredient"
                  aria-label={`Ingredient ${index + 1}`}
                  className={fieldClass}
                />
              </div>

              <div className="mt-2 flex gap-2">
                <input
                  value={ingredient.note ?? ""}
                  onChange={(event) =>
                    patchIngredient(index, { note: orNull(event.target.value) })
                  }
                  placeholder="finely chopped (optional)"
                  aria-label={`Note for ingredient ${index + 1}`}
                  className={fieldClass}
                />
                <button
                  type="button"
                  onClick={() =>
                    patch({
                      ingredients: value.ingredients.filter((_, i) => i !== index),
                    })
                  }
                  aria-label={`Remove ingredient ${index + 1}`}
                  className="shrink-0 rounded-lg border border-[var(--color-line)] px-3 text-sm text-[var(--color-ink-muted)]"
                >
                  Remove
                </button>
              </div>

              {ingredient.rawText && (
                <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
                  From the image: {ingredient.rawText}
                </p>
              )}
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={() =>
            patch({ ingredients: [...value.ingredients, { ...emptyIngredient }] })
          }
          className="mt-3 rounded-lg border border-[var(--color-line)] px-4 py-2 text-sm"
        >
          Add ingredient
        </button>
      </section>

      <section>
        <h2 className="font-[family-name:var(--font-display)] text-xl">Steps</h2>
        <ol className="mt-3 space-y-3">
          {value.steps.map((step, index) => (
            <li key={index} className="flex gap-2">
              <span
                aria-hidden
                className="mt-2 w-6 shrink-0 text-sm text-[var(--color-ink-muted)]"
              >
                {index + 1}.
              </span>
              <textarea
                value={step}
                onChange={(event) =>
                  patch({
                    steps: value.steps.map((existing, i) =>
                      i === index ? event.target.value : existing,
                    ),
                  })
                }
                rows={2}
                aria-label={`Step ${index + 1}`}
                className={fieldClass}
              />
              <button
                type="button"
                onClick={() =>
                  patch({ steps: value.steps.filter((_, i) => i !== index) })
                }
                aria-label={`Remove step ${index + 1}`}
                className="shrink-0 self-start rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm text-[var(--color-ink-muted)]"
              >
                Remove
              </button>
            </li>
          ))}
        </ol>

        <button
          type="button"
          onClick={() => patch({ steps: [...value.steps, ""] })}
          className="mt-3 rounded-lg border border-[var(--color-line)] px-4 py-2 text-sm"
        >
          Add step
        </button>
      </section>
    </div>
  );
}
