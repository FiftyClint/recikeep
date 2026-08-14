import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { anthropic, EXTRACTION_MODEL } from "./anthropic";
import { ExtractedRecipeSchema, type ExtractedRecipe } from "./recipe-schema";

const EXTRACTION_PROMPT = `You are reading a screenshot or photo of a recipe and turning it into structured data. The image might be a recipe blog, an Instagram or TikTok post, a photo of a cookbook page, a handwritten card, or a text message.

Transcribe what is actually in the image. Do not add ingredients, steps, or serving counts that are not there, and do not "improve" the recipe.

Rules:
- quantity: a decimal number. Convert fractions: "1/2" and "½" both become 0.5, "1 1/2" and "1½" become 1.5, "⅓" becomes 0.3333.
- quantity: null when there is no number — "salt to taste", "a handful of basil", "a drizzle of olive oil". Never invent a number for these.
- For a range ("2-3 cloves"), use the lower number.
- unit: normalise to a short form when one is clearly intended ("tablespoon" -> "tbsp", "teaspoon" -> "tsp", "grams" -> "g", "cups" -> "cup"). Use null when the amount is a bare count ("3 eggs", "1 onion").
- item: the ingredient itself, without the amount or the preparation.
- note: preparation or state ("finely chopped", "room temperature", "plus more for dusting"). null when there is none.
- rawText: the ingredient line exactly as written in the image, character for character.
- gramsPerUnit: the weight in grams of ONE of the unit given, for this specific ingredient — for "2 cups flour" that is the weight of a single cup of flour, about 120. For "1 cup granulated sugar" it is about 200; for "1 cup butter", about 227. For a bare count, it is the weight of one item ("4 eggs" -> about 50). This is what lets the app offer the recipe in grams, which matters most for baking.
- gramsPerUnit: null unless you are reasonably confident. Use null for vague amounts ("a handful"), for ingredients whose weight varies wildly with size or preparation, and for anything you would be guessing at. A wrong weight ruins a bake, so null is always the safer answer.
- steps: one array entry per step, in order, each with the step text. Strip leading numbering ("1.", "Step 2:"). Keep the wording as written.
- baseServings: the number of servings the recipe states ("Serves 4", "Makes 12 cookies" -> 12). null when the image does not say. Do not estimate.
- sourceNote: where it came from if the image shows it — an account handle, site name, or cookbook title. null otherwise.
- description: a one-line description only if the image contains one. null otherwise.

Sections (the "components" array):

Some recipes are built from named parts, marked by headings in the image like "For the sauce", "For the meatballs", "Filling:", "Topping", "Marinade", "To serve", "To assemble". When the image shows headings like that, list each one in "components" in the order it appears, and point each ingredient and step at it with "componentIndex" (0 for the first component, 1 for the second, and so on).

- Name the component after the heading with any leading "For the" removed: "For the sauce" -> "Sauce", "For the meatballs" -> "Meatballs". Keep "To serve" and "To assemble" as they are.
- componentIndex: null for any ingredient or step that sits outside every heading — a step like "Spoon the sauce over the meatballs and serve" that ties the parts together, or an ingredient listed before the first heading.
- Only assign steps to a component when the method itself is split up under those headings. If the recipe groups its ingredients under headings but then gives one continuous list of steps, put every step at componentIndex null. Do not guess which part of the method each step belongs to.

ONLY create components when the image actually shows those headings. Most recipes have none. If the ingredients are one plain list with no headings above them, return "components": [] and set componentIndex to null on every ingredient and step. Do not divide an ordinary recipe into parts because it seems tidier — a simple recipe split into invented sections is worse than one with no sections at all.

If the image is not a recipe at all, return an empty ingredients array and empty steps array, with the title describing what the image actually shows.`;

export interface ExtractionResult {
  recipe: ExtractedRecipe;
  model: string;
  usage: { inputTokens: number; outputTokens: number };
}

/**
 * Sends a screenshot to Claude and gets back a validated recipe.
 *
 * Uses structured outputs rather than parsing prose, so the response either
 * matches the schema or the SDK throws — there is no half-parsed middle state
 * to defend against downstream.
 */
export async function extractRecipeFromImage(
  imageBase64: string,
  mediaType: string,
): Promise<ExtractionResult> {
  const response = await anthropic().messages.parse({
    model: EXTRACTION_MODEL,
    max_tokens: 16000,
    output_config: {
      // Transcription, not reasoning — low effort keeps latency and cost down
      // without measurably hurting accuracy on this task.
      effort: "low",
      format: zodOutputFormat(ExtractedRecipeSchema),
    },
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: {
              type: "base64",
              media_type: mediaType as "image/jpeg" | "image/png" | "image/webp" | "image/gif",
              data: imageBase64,
            },
          },
          { type: "text", text: EXTRACTION_PROMPT },
        ],
      },
    ],
  });

  // Safety classifiers can decline a request with a 200 and an empty content
  // array; reading content[0] blindly would throw something unhelpful.
  if (response.stop_reason === "refusal") {
    throw new RecipeExtractionError(
      "Claude declined to read that image. Try a different screenshot.",
    );
  }

  if (!response.parsed_output) {
    throw new RecipeExtractionError(
      response.stop_reason === "max_tokens"
        ? "That recipe was too long to read in one pass. Try cropping the screenshot."
        : "Couldn't read a recipe out of that image.",
    );
  }

  return {
    recipe: response.parsed_output,
    model: response.model,
    usage: {
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
    },
  };
}

export class RecipeExtractionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RecipeExtractionError";
  }
}
