"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { downscaleToDataUrl, firstImageFile } from "@/lib/downscale";

/**
 * Three ways in, because the recipe could be anywhere: the camera (photo of a
 * cookbook), the photo library (a saved screenshot), or the clipboard (a
 * screenshot just taken on a laptop).
 */
export function ImageCapture({
  onImage,
  disabled,
}: {
  onImage: (dataUrl: string) => void;
  disabled?: boolean;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accept = useCallback(
    async (file: File | null) => {
      if (!file) return;
      setError(null);
      try {
        onImage(await downscaleToDataUrl(file));
      } catch {
        setError("Couldn't read that image. Try a different one.");
      }
    },
    [onImage],
  );

  // Paste anywhere on the page — a screenshot goes straight to the clipboard on
  // both macOS and Windows, so making the user find a button first is friction.
  useEffect(() => {
    if (disabled) return;
    const handlePaste = (event: ClipboardEvent) => {
      const file = firstImageFile(event.clipboardData?.files ?? null);
      if (file) {
        event.preventDefault();
        void accept(file);
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [accept, disabled]);

  return (
    <div>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void accept(firstImageFile(event.dataTransfer.files));
        }}
        className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${
          dragging
            ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
            : "border-[var(--color-line)]"
        }`}
      >
        <p className="font-[family-name:var(--font-display)] text-lg">
          Add a recipe
        </p>
        <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
          Take a photo, pick a screenshot, or paste one.
        </p>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            disabled={disabled}
            onClick={() => cameraInput.current?.click()}
            className="rounded-xl bg-[var(--color-accent)] px-5 py-3 font-medium text-white disabled:opacity-40"
          >
            Take a photo
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => fileInput.current?.click()}
            className="rounded-xl border border-[var(--color-line)] px-5 py-3 font-medium disabled:opacity-40"
          >
            Choose a screenshot
          </button>
        </div>

        {/* capture="environment" makes a phone open the rear camera directly
            rather than the photo picker. */}
        <input
          ref={cameraInput}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(event) => {
            void accept(firstImageFile(event.target.files));
            event.target.value = "";
          }}
        />
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            void accept(firstImageFile(event.target.files));
            event.target.value = "";
          }}
        />
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-[var(--color-accent)]">
          {error}
        </p>
      )}
    </div>
  );
}
