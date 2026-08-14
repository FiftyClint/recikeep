import { NextResponse } from "next/server";
import { SaveRecipeSchema } from "@/lib/recipe-schema";
import { createRecipe } from "@/lib/recipes";
import { currentSession } from "@/lib/session";

export async function POST(request: Request) {
  const session = await currentSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const parsed = SaveRecipeSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "That recipe isn't valid." },
      { status: 400 },
    );
  }

  try {
    const id = await createRecipe(parsed.data, session.name);
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    console.error("Failed to save recipe:", error);
    return NextResponse.json({ error: "Couldn't save that recipe." }, { status: 500 });
  }
}
