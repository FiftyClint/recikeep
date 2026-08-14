import Link from "next/link";
import { notFound } from "next/navigation";
import { EditRecipeForm } from "@/components/EditRecipeForm";
import { getRecipe } from "@/lib/recipes";

export const dynamic = "force-dynamic";

export default async function EditRecipePage({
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
      <Link
        href={`/recipes/${recipe.id}`}
        className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-accent)]"
      >
        ← {recipe.title}
      </Link>
      <EditRecipeForm recipe={recipe} />
    </main>
  );
}
