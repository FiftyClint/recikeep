import Link from "next/link";
import { NewRecipeFlow } from "@/components/NewRecipeFlow";

export default function NewRecipePage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-8">
      <Link
        href="/"
        className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-accent)]"
      >
        ← Cookbook
      </Link>
      <NewRecipeFlow />
    </main>
  );
}
