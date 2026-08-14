import Link from "next/link";
import { notFound } from "next/navigation";
import { RecipeView } from "@/components/RecipeView";
import { getRecipe } from "@/lib/recipes";

export const dynamic = "force-dynamic";

export default async function RecipePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const recipe = await getRecipe(id);
  if (!recipe) notFound();

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-8">
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-accent)]"
        >
          ← Cookbook
        </Link>
        <Link
          href={`/recipes/${recipe.id}/edit`}
          className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-accent)]"
        >
          Edit
        </Link>
      </div>

      <RecipeView recipe={recipe} />
    </main>
  );
}
