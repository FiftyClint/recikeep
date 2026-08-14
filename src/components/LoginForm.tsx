"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function LoginForm({
  members,
  next,
}: {
  members: string[];
  next?: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(members[0] ?? "");
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);

    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, passcode }),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      setError(body.error ?? "Could not sign in.");
      setPending(false);
      return;
    }

    // Refresh so middleware re-runs with the new cookie before navigating.
    router.replace(next && next.startsWith("/") ? next : "/");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 space-y-5">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Who's cooking?</legend>
        <div className="flex flex-wrap gap-2">
          {members.map((member) => (
            <button
              key={member}
              type="button"
              onClick={() => setName(member)}
              className={`rounded-full border px-4 py-2 text-sm transition ${
                name === member
                  ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                  : "border-[var(--color-line)] text-[var(--color-ink-muted)]"
              }`}
            >
              {member}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className="mb-2 block text-sm font-medium">Household passcode</span>
        <input
          type="password"
          value={passcode}
          onChange={(event) => setPasscode(event.target.value)}
          autoComplete="current-password"
          required
          className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
        />
      </label>

      {error && (
        <p role="alert" className="text-sm text-[var(--color-accent)]">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending || !passcode}
        className="w-full rounded-xl bg-[var(--color-accent)] px-4 py-3 font-medium text-white transition disabled:opacity-40"
      >
        {pending ? "Checking…" : "Open the cookbook"}
      </button>
    </form>
  );
}
