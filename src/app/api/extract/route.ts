import { NextResponse } from "next/server";
import { z } from "zod";
import { extractRecipeFromImage, RecipeExtractionError } from "@/lib/extract";
import { decodeDataUrl } from "@/lib/image";

/** Vision calls on a long recipe can take a while; don't cut them off early. */
export const maxDuration = 120;

const ExtractBody = z.object({
  image: z.string().startsWith("data:image/"),
});

export async function POST(request: Request) {
  const parsed = ExtractBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Send an image." }, { status: 400 });
  }

  const decoded = decodeDataUrl(parsed.data.image);
  if (!decoded) {
    return NextResponse.json(
      { error: "That image format isn't supported. Use a JPEG, PNG or WebP." },
      { status: 400 },
    );
  }

  try {
    const { recipe, usage } = await extractRecipeFromImage(
      decoded.base64,
      decoded.mediaType,
    );
    return NextResponse.json({ recipe, usage });
  } catch (error) {
    if (error instanceof RecipeExtractionError) {
      return NextResponse.json({ error: error.message }, { status: 422 });
    }
    console.error("Recipe extraction failed:", error);
    const message =
      error instanceof Error && error.message.includes("ANTHROPIC_API_KEY")
        ? error.message
        : "Reading that screenshot failed. Try again in a moment.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
