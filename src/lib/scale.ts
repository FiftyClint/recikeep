/**
 * Ingredient scaling and cook-friendly number formatting.
 *
 * Pure functions, no I/O — the whole point is that this is the one piece of
 * logic the app cannot get subtly wrong without anyone noticing, so it is
 * exhaustively unit tested in tests/scale.test.ts.
 */

/** Units measuring things you count rather than measure out. */
const DISCRETE_UNITS = new Set([
  "",
  "egg",
  "eggs",
  "clove",
  "cloves",
  "can",
  "cans",
  "jar",
  "jars",
  "slice",
  "slices",
  "sheet",
  "sheets",
  "stalk",
  "stalks",
  "sprig",
  "sprigs",
  "head",
  "heads",
  "bunch",
  "bunches",
  "packet",
  "packets",
  "package",
  "packages",
  "loaf",
  "loaves",
  "fillet",
  "fillets",
  "rasher",
  "rashers",
  "stick",
  "sticks",
]);

/**
 * Units where a fraction is meaningless in practice — nobody weighs 137.5g,
 * they weigh 138g. Rendered as rounded whole numbers.
 */
const WHOLE_NUMBER_UNITS = new Set([
  "g",
  "gram",
  "grams",
  "kg",
  "kilogram",
  "kilograms",
  "ml",
  "milliliter",
  "milliliters",
  "millilitre",
  "millilitres",
  "mg",
  "calorie",
  "calories",
  "kcal",
]);

/**
 * How far a value may sit from a whole number and still round to it. 3% is
 * comfortably inside the error of any kitchen measuring cup, so "0.98 cups"
 * becomes "1 cup" rather than being reported with false precision.
 */
const WHOLE_NUMBER_TOLERANCE = 0.03;

/** How far a value may sit from a familiar fraction and still snap to it. */
const FRACTION_TOLERANCE = 0.04;

/** Vulgar fractions cooks actually use, richest denominator first. */
const FRACTION_GLYPHS: ReadonlyArray<readonly [number, number, string]> = [
  [1, 2, "½"],
  [1, 3, "⅓"],
  [2, 3, "⅔"],
  [1, 4, "¼"],
  [3, 4, "¾"],
  [1, 8, "⅛"],
  [3, 8, "⅜"],
  [5, 8, "⅝"],
  [7, 8, "⅞"],
  [1, 6, "⅙"],
  [5, 6, "⅚"],
];

/**
 * Plural unit forms worth collapsing when the amount scales down to exactly 1,
 * so a halved recipe reads "1 cup flour" rather than "1 cups flour".
 *
 * Deliberately a fixed list rather than a general de-pluralising rule: English
 * is irregular enough that guessing would produce worse output than leaving the
 * source's own wording alone.
 */
const SINGULAR_FORMS: Readonly<Record<string, string>> = {
  cups: "cup",
  tablespoons: "tablespoon",
  teaspoons: "teaspoon",
  ounces: "ounce",
  pounds: "pound",
  grams: "gram",
  kilograms: "kilogram",
  liters: "liter",
  litres: "litre",
  milliliters: "milliliter",
  millilitres: "millilitre",
  cloves: "clove",
  cans: "can",
  jars: "jar",
  slices: "slice",
  sheets: "sheet",
  stalks: "stalk",
  sprigs: "sprig",
  heads: "head",
  bunches: "bunch",
  packets: "packet",
  packages: "package",
  sticks: "stick",
  fillets: "fillet",
  rashers: "rasher",
  eggs: "egg",
  pinches: "pinch",
  handfuls: "handful",
};

const normalizeUnit = (unit: string | null): string =>
  (unit ?? "").trim().toLowerCase().replace(/\.$/, "");

/**
 * Multiplies a quantity by the scale factor.
 *
 * A null quantity means the source line had no number to scale ("salt to
 * taste", "a handful of basil"). Those pass straight through — inventing
 * "0.75 to taste" would be worse than doing nothing.
 */
export function scaleQuantity(
  quantity: number | null,
  factor: number,
): number | null {
  if (quantity === null || !Number.isFinite(quantity)) return null;
  if (!Number.isFinite(factor) || factor <= 0) return quantity;
  return quantity * factor;
}

/** Computes the scale factor, guarding the cases where scaling is meaningless. */
export function scaleFactor(
  baseServings: number | null | undefined,
  targetServings: number | null | undefined,
): number {
  if (!baseServings || !targetServings) return 1;
  if (baseServings <= 0 || targetServings <= 0) return 1;
  return targetServings / baseServings;
}

/**
 * Snaps a value to the nearest quantity a cook would actually measure.
 *
 * Floating-point scaling produces things like 2.9999999999999996 and 0.3333333.
 * Rendering those verbatim is technically accurate and practically useless, so
 * anything within tolerance of a familiar fraction is snapped to it.
 */
function snapToCookingValue(value: number): number {
  const whole = Math.round(value);
  if (Math.abs(value - whole) <= WHOLE_NUMBER_TOLERANCE) return whole;

  const floor = Math.floor(value);
  const remainder = value - floor;

  let best = value;
  let bestDistance = Infinity;
  for (const [numerator, denominator] of FRACTION_GLYPHS) {
    const candidate = numerator / denominator;
    const distance = Math.abs(remainder - candidate);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = floor + candidate;
    }
  }

  // Only snap when the value is genuinely close to a familiar fraction;
  // otherwise fall back to a decimal so we do not misreport the amount.
  return bestDistance <= FRACTION_TOLERANCE ? best : value;
}

function formatFraction(value: number): string | null {
  const floor = Math.floor(value + 1e-9);
  const remainder = value - floor;
  if (remainder < 1e-9) return String(floor);

  for (const [numerator, denominator, glyph] of FRACTION_GLYPHS) {
    if (Math.abs(remainder - numerator / denominator) < 1e-6) {
      return floor === 0 ? glyph : `${floor}${glyph}`;
    }
  }
  return null;
}

/** Trims trailing zeros so 1.50 renders as 1.5 and 2.00 as 2. */
function formatDecimal(value: number): string {
  return String(Number(value.toFixed(2)));
}

/**
 * Renders a scaled quantity the way a recipe would write it.
 *
 * Unit-aware because the right rounding differs: you can have ¾ cup of flour,
 * but not ¾ of an egg, and nobody measures 137.5 grams.
 */
export function formatQuantity(
  value: number | null,
  unit: string | null = null,
): string {
  if (value === null || !Number.isFinite(value)) return "";
  if (value <= 0) return "0";

  const normalizedUnit = normalizeUnit(unit);

  if (WHOLE_NUMBER_UNITS.has(normalizedUnit)) {
    // Round to a whole number, but keep sub-gram amounts readable.
    return value < 1 ? formatDecimal(value) : String(Math.round(value));
  }

  if (DISCRETE_UNITS.has(normalizedUnit)) {
    // Halves are the one fraction that makes sense for countable things
    // ("half an onion"); anything else rounds to a whole item.
    const halved = Math.round(value * 2) / 2;
    if (halved < 0.5) return formatFraction(snapToCookingValue(value)) ?? formatDecimal(value);
    if (Number.isInteger(halved)) return String(halved);
    return formatFraction(halved) ?? formatDecimal(halved);
  }

  const snapped = snapToCookingValue(value);
  return formatFraction(snapped) ?? formatDecimal(snapped);
}

/**
 * Collapses a plural unit to its singular when the scaled amount is exactly 1.
 * Preserves the source's capitalisation and leaves unrecognised units alone.
 */
export function singularizeUnit(unit: string | null, value: number | null): string {
  const original = (unit ?? "").trim();
  if (!original || value === null || Math.abs(value - 1) > 1e-9) return original;

  const singular = SINGULAR_FORMS[original.toLowerCase()];
  if (!singular) return original;

  return original[0] === original[0].toUpperCase()
    ? singular[0].toUpperCase() + singular.slice(1)
    : singular;
}

export interface ScalableIngredient {
  quantity: number | null;
  unit: string | null;
  item: string;
  note?: string | null;
  rawText?: string;
}

/**
 * Renders one ingredient line at the given scale factor, e.g.
 * "1½ cups all-purpose flour, sifted" or "salt, to taste".
 */
export function formatIngredient(
  ingredient: ScalableIngredient,
  factor = 1,
): string {
  const scaled = scaleQuantity(ingredient.quantity, factor);
  const amount = formatQuantity(scaled, ingredient.unit);
  // Reads the displayed amount, not the raw value: 0.98 renders as "1", so the
  // unit should follow what the cook actually sees.
  const unit =
    scaled === null ? "" : singularizeUnit(ingredient.unit, Number(amount) || null);

  const head = [amount, unit].filter(Boolean).join(" ");
  const body = [head, ingredient.item.trim()].filter(Boolean).join(" ");
  const note = ingredient.note?.trim();

  return note ? `${body}, ${note}` : body;
}
