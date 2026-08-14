"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { RecipeSummary } from "@/lib/recipes";

export function RecipeLibrary({ recipes }: { recipes: RecipeSummary[] }) {
  const [query, setQuery] = useState("");

  // Searching ingredients as well as titles is what makes this useful on a
  // weeknight: "what can I make with the aubergine in the fridge".
  const searchable = useMemo(
    () =>
      recipes.map((recipe) => ({
        recipe,
        haystack: [
          recipe.title,
          recipe.description ?? "",
          ...recipe.ingredientNames,
        ]
          .join(" ")
          .toLowerCase(),
      })),
    [recipes],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return recipes;
    return searchable
      .filter((entry) => entry.haystack.includes(needle))
      .map((entry) => entry.recipe);
  }, [query, recipes, searchable]);

  if (recipes.length === 0) {
    return (
      <div className="mt-10 rounded-2xl border border-dashed border-[var(--color-line)] p-10 text-center">
        <p className="font-[family-name:var(--font-display)] text-xl">
          Nothing in the cookbook yet
        </p>
        <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
          Screenshot a recipe and add it — it&apos;ll be readable and scalable in
          about ten seconds.
        </p>
        <Link
          href="/recipes/new"
          className="mt-5 inline-block rounded-xl bg-[var(--color-accent)] px-5 py-3 font-medium text-white"
        >
          Add the first one
        </Link>
      </div>
    );
  }

  return (
    <>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search titles and ingredients"
        aria-label="Search recipes"
        className="mt-6 w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
      />

      {filtered.length === 0 ? (
        <p className="mt-8 text-center text-sm text-[var(--color-ink-muted)]">
          Nothing matches &ldquo;{query}&rdquo;.
        </p>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {filtered.map((recipe) => (
            <li key={recipe.id}>
              <Link
                href={`/recipes/${recipe.id}`}
                className="block overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] transition hover:border-[var(--color-accent)]"
              >
                {recipe.imageId ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={`/api/images/${recipe.imageId}`}
                    alt=""
                    loading="lazy"
                    className="h-40 w-full bg-[var(--color-accent-soft)] object-cover"
                  />
                ) : (
                  <div className="h-40 w-full bg-[var(--color-accent-soft)]" />
                )}
                <div className="p-4">
                  <h2 className="font-[family-name:var(--font-display)] text-lg leading-snug">
                    {recipe.title}
                  </h2>
                  <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                    {recipe.baseServings ? `Serves ${recipe.baseServings} · ` : ""}
                    {recipe.sectionCount > 1
                      ? `${recipe.sectionCount} sections · `
                      : ""}
                    {recipe.ingredientNames.length} ingredients · {recipe.createdBy}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
