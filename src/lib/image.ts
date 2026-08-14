/** Image formats Claude's vision API accepts. */
const ALLOWED_MEDIA_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export interface DecodedImage {
  base64: string;
  buffer: Buffer;
  mediaType: string;
}

/**
 * Parses a `data:image/...;base64,...` URL into bytes.
 *
 * Returns null rather than throwing on anything malformed or unsupported so
 * callers can turn it into a clean 400 instead of a stack trace.
 */
export function decodeDataUrl(dataUrl: string): DecodedImage | null {
  const match = /^data:([a-z]+\/[a-z0-9.+-]+);base64,(.+)$/i.exec(dataUrl);
  if (!match) return null;

  const mediaType = match[1].toLowerCase();
  if (!ALLOWED_MEDIA_TYPES.has(mediaType)) return null;

  const base64 = match[2];
  const buffer = Buffer.from(base64, "base64");
  if (buffer.length === 0) return null;

  return { base64, buffer, mediaType };
}
