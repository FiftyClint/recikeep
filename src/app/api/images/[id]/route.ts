import { getImage } from "@/lib/recipes";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  // A malformed id would make Postgres throw on the uuid cast; treat it as a
  // plain 404 rather than a 500.
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return new Response("Not found", { status: 404 });
  }

  const image = await getImage(id);
  if (!image) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(image.data), {
    headers: {
      "Content-Type": image.mimeType,
      // Image bytes are immutable once written — a new screenshot gets a new id.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
