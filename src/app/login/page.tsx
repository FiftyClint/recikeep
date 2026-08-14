import { householdMembers } from "@/lib/auth";
import { LoginForm } from "@/components/LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-6 py-12">
      <h1 className="font-[family-name:var(--font-display)] text-4xl text-[var(--color-ink)]">
        recikeep
      </h1>
      <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
        Screenshot a recipe, keep it, scale it.
      </p>
      <LoginForm members={householdMembers()} next={next} />
    </main>
  );
}
