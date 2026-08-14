import { NextResponse } from "next/server";
import { SaveRecipeSchema } from "@/lib/recipe-schema";
import { deleteRecipe, updateRecipe } from "@/lib/recipes";
import { currentSession } from "@/lib/session";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const session = await currentSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { id } = await params;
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
    const updated = await updateRecipe(id, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Recipe not found." }, { status: 404 });
    }
    return NextResponse.json({ id });
  } catch (error) {
    console.error("Failed to update recipe:", error);
    return NextResponse.json({ error: "Couldn't save those changes." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const session = await currentSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { id } = await params;
  const deleted = await deleteRecipe(id);
  if (!deleted) {
    return NextResponse.json({ error: "Recipe not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
