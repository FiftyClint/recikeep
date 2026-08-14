"use client";

export function ServingsStepper({
  baseServings,
  servings,
  onChange,
}: {
  baseServings: number;
  servings: number;
  onChange: (next: number) => void;
}) {
  const clamp = (value: number) => Math.max(1, Math.min(99, value));
  const changed = servings !== baseServings;

  return (
    <div className="mt-6 rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium">Serves</p>
          <p className="text-xs text-[var(--color-ink-muted)]">
            {changed
              ? `Scaled from ${baseServings}`
              : "As originally written"}
          </p>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChange(clamp(servings - 1))}
            disabled={servings <= 1}
            aria-label="One fewer serving"
            className="h-11 w-11 rounded-full border border-[var(--color-line)] text-xl leading-none disabled:opacity-30"
          >
            −
          </button>
          <span
            aria-live="polite"
            className="w-12 text-center font-[family-name:var(--font-display)] text-2xl"
          >
            {servings}
          </span>
          <button
            type="button"
            onClick={() => onChange(clamp(servings + 1))}
            disabled={servings >= 99}
            aria-label="One more serving"
            className="h-11 w-11 rounded-full border border-[var(--color-line)] text-xl leading-none disabled:opacity-30"
          >
            +
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {[0.5, 2, 3].map((multiplier) => (
          <button
            key={multiplier}
            type="button"
            onClick={() => onChange(clamp(Math.round(baseServings * multiplier)))}
            className="rounded-full border border-[var(--color-line)] px-3 py-1.5 text-xs text-[var(--color-ink-muted)]"
          >
            {multiplier === 0.5 ? "Half" : `${multiplier}×`}
          </button>
        ))}
        {changed && (
          <button
            type="button"
            onClick={() => onChange(baseServings)}
            className="rounded-full border border-[var(--color-accent)] px-3 py-1.5 text-xs text-[var(--color-accent)]"
          >
            Reset
          </button>
        )}
      </div>
    </div>
  );
}
