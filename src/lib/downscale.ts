"use client";

/**
 * Claude's vision API tops out at 2576px on the long edge; anything larger is
 * downscaled server-side anyway, so sending it just wastes upload time on a
 * phone connection.
 */
const MAX_EDGE = 2576;
const JPEG_QUALITY = 0.85;

/**
 * Shrinks an image in the browser and returns a JPEG data URL.
 *
 * Doing this client-side keeps a native image dependency out of the server and
 * cuts a 5MB phone screenshot to a few hundred KB before it goes anywhere.
 */
export async function downscaleToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not read that image.");

    // Recipe screenshots are often flattened onto transparency; without a
    // white base, transparent regions turn black in JPEG and swallow the text.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);

    return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
  } finally {
    bitmap.close();
  }
}

/** Pulls the first image out of a paste, drop, or file input event. */
export function firstImageFile(files: FileList | File[] | null): File | null {
  if (!files) return null;
  for (const file of Array.from(files)) {
    if (file.type.startsWith("image/")) return file;
  }
  return null;
}
