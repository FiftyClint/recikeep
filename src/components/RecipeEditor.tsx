"use client";

import type {
  ExtractedIngredient,
  ExtractedRecipe,
  ExtractedStep,
} from "@/lib/recipe-schema";

const fieldClass =
  "w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-3 py-2 outline-none focus:border-[var(--color-accent)]";

const emptyIngredient: ExtractedIngredient = {
  quantity: null,
  unit: null,
  item: "",
  note: null,
  rawText: "",
  componentIndex: null,
  gramsPerUnit: null,
};

/** Trims to null so blank optional fields don't persist as empty strings. */
const orNull = (value: string): string | null => (value.trim() ? value : null);

/**
 * Dropdown for putting a row in a section. Rendered on every ingredient and
 * step so a misfiled item is one tap from being right — which matters because
 * extraction gets a heading wrong now and then.
 */
function SectionPicker({
  sections,
  value,
  onChange,
  label,
}: {
  sections: { name: string }[];
  value: number | null;
  onChange: (next: number | null) => void;
  label: string;
}) {
  if (sections.length === 0) return null;

  return (
    <select
      value={value ?? ""}
      aria-label={label}
      onChange={(event) =>
        onChange(event.target.value === "" ? null : Number(event.target.value))
      }
      className="shrink-0 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-2 py-2 text-sm"
    >
      <option value="">No section</option>
      {sections.map((section, index) => (
        <option key={index} value={index}>
          {section.name || `Section ${index + 1}`}
        </option>
      ))}
    </select>
  );
}

/**
 * Shared by the post-extraction preview and the edit page.
 *
 * Extraction lands here rather than straight in the database on purpose: Claude
 * will occasionally miss a line, misread a stylised "½", or file an ingredient
 * under the wrong heading, and a two-second fix before saving beats a silent
 * wrong number in the cookbook forever.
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

  const patchIngredient = (index: number, partial: Partial<ExtractedIngredient>) =>
    patch({
      ingredients: value.ingredients.map((ingredient, i) =>
        i === index ? { ...ingredient, ...partial } : ingredient,
      ),
    });

  const patchStep = (index: number, partial: Partial<ExtractedStep>) =>
    patch({
      steps: value.steps.map((step, i) =>
        i === index ? { ...step, ...partial } : step,
      ),
    });

  /**
   * Moving a section changes what every componentIndex points at, so the
   * references are remapped in the same update. Doing it any other way
   * silently reshuffles which ingredients belong to which section.
   */
  const moveSection = (from: number, to: number) => {
    if (to < 0 || to >= value.components.length) return;

    const components = [...value.components];
    const [moved] = components.splice(from, 1);
    components.splice(to, 0, moved);

    const remap = (index: number | null): number | null => {
      if (index === null) return null;
      if (index === from) return to;
      // Everything between the old and new slot shifts by one.
      if (from < to && index > from && index <= to) return index - 1;
      if (from > to && index >= to && index < from) return index + 1;
      return index;
    };

    patch({
      components,
      ingredients: value.ingredients.map((ingredient) => ({
        ...ingredient,
        componentIndex: remap(ingredient.componentIndex),
      })),
      steps: value.steps.map((step) => ({
        ...step,
        componentIndex: remap(step.componentIndex),
      })),
    });
  };

  /**
   * Removing a section keeps everything filed under it — those rows become
   * ungrouped. Deleting a heading should never take a list of ingredients with
   * it, and this mirrors the `on delete set null` in the schema.
   */
  const removeSection = (target: number) => {
    const remap = (index: number | null): number | null => {
      if (index === null) return null;
      if (index === target) return null;
      return index > target ? index - 1 : index;
    };

    patch({
      components: value.components.filter((_, i) => i !== target),
      ingredients: value.ingredients.map((ingredient) => ({
        ...ingredient,
        componentIndex: remap(ingredient.componentIndex),
      })),
      steps: value.steps.map((step) => ({
        ...step,
        componentIndex: remap(step.componentIndex),
      })),
    });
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
        <h2 className="font-[family-name:var(--font-display)] text-xl">Sections</h2>
        <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
          For recipes built from parts — a sauce, a filling, a topping. Most
          recipes need none.
        </p>

        {value.components.length > 0 && (
          <ul className="mt-3 space-y-2">
            {value.components.map((component, index) => (
              <li key={index} className="flex gap-2">
                <input
                  value={component.name}
                  onChange={(event) =>
                    patch({
                      components: value.components.map((existing, i) =>
                        i === index ? { name: event.target.value } : existing,
                      ),
                    })
                  }
                  placeholder="Sauce"
                  aria-label={`Section ${index + 1} name`}
                  className={fieldClass}
                />
                {/* Buttons rather than drag: reliable with a thumb, and
                    impossible to trigger by accident while scrolling. */}
                <button
                  type="button"
                  onClick={() => moveSection(index, index - 1)}
                  disabled={index === 0}
                  aria-label={`Move section ${index + 1} up`}
                  className="shrink-0 rounded-lg border border-[var(--color-line)] px-3 disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => moveSection(index, index + 1)}
                  disabled={index === value.components.length - 1}
                  aria-label={`Move section ${index + 1} down`}
                  className="shrink-0 rounded-lg border border-[var(--color-line)] px-3 disabled:opacity-30"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => removeSection(index)}
                  aria-label={`Remove section ${index + 1}`}
                  className="shrink-0 rounded-lg border border-[var(--color-line)] px-3 text-sm text-[var(--color-ink-muted)]"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        <button
          type="button"
          onClick={() =>
            patch({ components: [...value.components, { name: "" }] })
          }
          className="mt-3 rounded-lg border border-[var(--color-line)] px-4 py-2 text-sm"
        >
          Add section
        </button>

        {value.components.length > 0 && (
          <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
            Removing a section keeps its ingredients and steps — they just stop
            being grouped.
          </p>
        )}
      </section>

      <section>
        <h2 className="font-[family-name:var(--font-display)] text-xl">
          Ingredients
        </h2>
        <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
          Leave the amount blank for things like &ldquo;salt to taste&rdquo; — blank
          amounts are never scaled. &ldquo;g/unit&rdquo; is the weight of one unit
          (a cup of flour is about 120g); it powers the metric toggle, and blank
          just means that line stays as written.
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
                {/* Drives metric conversion for this line. Editable because a
                    wrong weight is worse than none, and only the cook can tell. */}
                <input
                  type="number"
                  step="any"
                  min={0}
                  inputMode="decimal"
                  value={ingredient.gramsPerUnit ?? ""}
                  onChange={(event) =>
                    patchIngredient(index, {
                      gramsPerUnit: event.target.value
                        ? Number(event.target.value)
                        : null,
                    })
                  }
                  placeholder="g/unit"
                  title="Grams in one unit of this ingredient — used for metric conversion"
                  aria-label={`Grams per unit for ingredient ${index + 1}`}
                  className={`${fieldClass} max-w-24`}
                />
                <SectionPicker
                  sections={value.components}
                  value={ingredient.componentIndex}
                  onChange={(next) =>
                    patchIngredient(index, { componentIndex: next })
                  }
                  label={`Section for ingredient ${index + 1}`}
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
            <li key={index}>
              <div className="flex gap-2">
                <span
                  aria-hidden
                  className="mt-2 w-6 shrink-0 text-sm text-[var(--color-ink-muted)]"
                >
                  {index + 1}.
                </span>
                <textarea
                  value={step.text}
                  onChange={(event) =>
                    patchStep(index, { text: event.target.value })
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
              </div>
              {value.components.length > 0 && (
                <div className="mt-2 pl-8">
                  <SectionPicker
                    sections={value.components}
                    value={step.componentIndex}
                    onChange={(next) => patchStep(index, { componentIndex: next })}
                    label={`Section for step ${index + 1}`}
                  />
                </div>
              )}
            </li>
          ))}
        </ol>

        <button
          type="button"
          onClick={() =>
            patch({ steps: [...value.steps, { text: "", componentIndex: null }] })
          }
          className="mt-3 rounded-lg border border-[var(--color-line)] px-4 py-2 text-sm"
        >
          Add step
        </button>

        {value.components.length > 0 && (
          <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
            Only put steps in sections if the original recipe wrote a separate
            method for each part. Otherwise leave them unsectioned and the whole
            method stays together.
          </p>
        )}
      </section>
    </div>
  );
}
