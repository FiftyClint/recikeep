"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ImageCapture } from "@/components/ImageCapture";
import { RecipeEditor } from "@/components/RecipeEditor";
import { EMPTY_RECIPE, type ExtractedRecipe } from "@/lib/recipe-schema";

type Stage = "capture" | "reading" | "review";

export function NewRecipeFlow() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("capture");
  const [image, setImage] = useState<string | null>(null);
  const [recipe, setRecipe] = useState<ExtractedRecipe>(EMPTY_RECIPE);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleImage(dataUrl: string) {
    setImage(dataUrl);
    setStage("reading");
    setError(null);

    try {
      const response = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: dataUrl }),
      });
      const body = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(body.error ?? "Couldn't read that recipe.");
        // Drop into the editor anyway — a failed read shouldn't cost the user
        // the screenshot they just took. They can type it in over the image.
        setStage("review");
        return;
      }

      setRecipe(body.recipe as ExtractedRecipe);
      setStage("review");
    } catch {
      setError("Network trouble. The recipe is still here — try saving again.");
      setStage("review");
    }
  }

  async function handleSave() {
    setSaving(true);
    setError(null);

    const response = await fetch("/api/recipes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...recipe, image }),
    });
    const body = await response.json().catch(() => ({}));

    if (!response.ok) {
      setError(body.error ?? "Couldn't save that.");
      setSaving(false);
      return;
    }

    router.push(`/recipes/${body.id}`);
    router.refresh();
  }

  function startOver() {
    setStage("capture");
    setImage(null);
    setRecipe(EMPTY_RECIPE);
    setError(null);
  }

  return (
    <div className="mt-5">
      {stage === "capture" && (
        <ImageCapture onImage={(dataUrl) => void handleImage(dataUrl)} />
      )}

      {stage === "reading" && (
        <div className="rounded-2xl border border-[var(--color-line)] p-8 text-center">
          {image && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={image}
              alt="The screenshot being read"
              className="mx-auto mb-5 max-h-64 rounded-xl object-contain"
            />
          )}
          <p className="font-[family-name:var(--font-display)] text-lg">
            Reading the recipe…
          </p>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            This takes a few seconds.
          </p>
        </div>
      )}

      {stage === "review" && (
        <div className="space-y-6">
          <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-accent-soft)] px-4 py-3 text-sm">
            Check this over before saving — mistakes are much easier to fix now
            than later.
          </div>

          {error && (
            <p role="alert" className="text-sm text-[var(--color-accent)]">
              {error}
            </p>
          )}

          {image && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={image}
              alt="The screenshot this recipe came from"
              className="max-h-72 w-full rounded-xl object-contain"
            />
          )}

          <RecipeEditor value={recipe} onChange={setRecipe} />

          <div className="sticky bottom-0 flex gap-3 border-t border-[var(--color-line)] bg-[var(--color-paper)] py-4">
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving || !recipe.title.trim()}
              className="flex-1 rounded-xl bg-[var(--color-accent)] px-4 py-3 font-medium text-white disabled:opacity-40"
            >
              {saving ? "Saving…" : "Save to cookbook"}
            </button>
            <button
              type="button"
              onClick={startOver}
              className="rounded-xl border border-[var(--color-line)] px-4 py-3"
            >
              Start over
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
