import Link from "next/link";
import { RecipeLibrary } from "@/components/RecipeLibrary";
import { listRecipes } from "@/lib/recipes";
import { currentSession } from "@/lib/session";

// The library reflects whatever was just saved, so it must not be cached.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [recipes, session] = await Promise.all([listRecipes(), currentSession()]);

  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-8">
      <header className="flex items-baseline justify-between gap-4">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl">
            recikeep
          </h1>
          {session && (
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
              Hello {session.name}
            </p>
          )}
        </div>
        <Link
          href="/recipes/new"
          className="rounded-xl bg-[var(--color-accent)] px-4 py-2.5 font-medium text-white"
        >
          Add recipe
        </Link>
      </header>

      <RecipeLibrary recipes={recipes} />
    </main>
  );
}
