"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RecipeEditor } from "@/components/RecipeEditor";
import type { RecipeDetail } from "@/lib/recipes";
import type { ExtractedRecipe } from "@/lib/recipe-schema";

export function EditRecipeForm({ recipe }: { recipe: RecipeDetail }) {
  const router = useRouter();
  const [draft, setDraft] = useState<ExtractedRecipe>({
    title: recipe.title,
    description: recipe.description,
    sourceNote: recipe.sourceNote,
    baseServings: recipe.baseServings,
    components: recipe.components,
    ingredients: recipe.ingredients,
    steps: recipe.steps,
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  async function handleSave() {
    setSaving(true);
    setError(null);

    const response = await fetch(`/api/recipes/${recipe.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      setError(body.error ?? "Couldn't save those changes.");
      setSaving(false);
      return;
    }

    router.push(`/recipes/${recipe.id}`);
    router.refresh();
  }

  async function handleDelete() {
    setSaving(true);
    const response = await fetch(`/api/recipes/${recipe.id}`, { method: "DELETE" });

    if (!response.ok) {
      setError("Couldn't delete that recipe.");
      setSaving(false);
      return;
    }

    router.push("/");
    router.refresh();
  }

  return (
    <div className="mt-5 space-y-6">
      <h1 className="font-[family-name:var(--font-display)] text-2xl">
        Edit recipe
      </h1>

      {error && (
        <p role="alert" className="text-sm text-[var(--color-accent)]">
          {error}
        </p>
      )}

      <RecipeEditor value={draft} onChange={setDraft} />

      <div className="sticky bottom-0 flex gap-3 border-t border-[var(--color-line)] bg-[var(--color-paper)] py-4">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving || !draft.title.trim()}
          className="flex-1 rounded-xl bg-[var(--color-accent)] px-4 py-3 font-medium text-white disabled:opacity-40"
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
        <button
          type="button"
          onClick={() => router.push(`/recipes/${recipe.id}`)}
          className="rounded-xl border border-[var(--color-line)] px-4 py-3"
        >
          Cancel
        </button>
      </div>

      <div className="border-t border-[var(--color-line)] pt-6">
        {confirmingDelete ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm">Delete &ldquo;{recipe.title}&rdquo; for good?</p>
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={saving}
              className="rounded-lg bg-[var(--color-accent)] px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
            >
              Yes, delete it
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(false)}
              className="rounded-lg border border-[var(--color-line)] px-4 py-2 text-sm"
            >
              Keep it
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            className="text-sm text-[var(--color-ink-muted)] underline"
          >
            Delete this recipe
          </button>
        )}
      </div>
    </div>
  );
}
