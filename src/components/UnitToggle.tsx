"use client";

import type { UnitSystem } from "@/lib/convert";

/**
 * Switches the ingredient list between the recipe's own units and metric.
 *
 * Purely a display control — nothing is written back — so a conversion you
 * don't like is one tap from being undone.
 */
export function UnitToggle({
  system,
  onChange,
}: {
  system: UnitSystem;
  onChange: (next: UnitSystem) => void;
}) {
  const options: { value: UnitSystem; label: string }[] = [
    { value: "original", label: "As written" },
    { value: "metric", label: "Metric" },
  ];

  return (
    <div className="mt-3 flex items-center gap-2">
      <span className="text-xs text-[var(--color-ink-muted)]">Units</span>
      <div
        role="group"
        aria-label="Unit system"
        className="flex overflow-hidden rounded-full border border-[var(--color-line)]"
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={system === option.value}
            onClick={() => onChange(option.value)}
            className={`px-3 py-1.5 text-xs transition ${
              system === option.value
                ? "bg-[var(--color-accent)] text-white"
                : "text-[var(--color-ink-muted)]"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
