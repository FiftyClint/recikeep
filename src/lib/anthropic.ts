import Anthropic from "@anthropic-ai/sdk";

let client: Anthropic | null = null;

/**
 * Lazily constructed so the rest of the app (library, editing, scaling) runs
 * fine without an API key — only extraction needs one.
 */
export function anthropic(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error(
      "ANTHROPIC_API_KEY is not set. Add it in the Replit Secrets pane " +
        "(or your .env locally) to enable reading recipes from screenshots.",
    );
  }
  client ??= new Anthropic();
  return client;
}

/**
 * Opus 5 handles stylised recipe cards, handwriting and awkward crops best,
 * at roughly 5-8 cents a recipe. Override to claude-sonnet-5 or
 * claude-haiku-4-5 to cut that by 5-10x if accuracy holds on your screenshots.
 */
export const EXTRACTION_MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5";
