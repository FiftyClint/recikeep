# recikeep

Screenshot a recipe, keep it, scale it.

Take a photo of a cookbook page, save a screenshot from Instagram, or paste one
from your clipboard. Claude reads it into a structured recipe you can edit, and
the servings stepper rescales every ingredient — while leaving "salt to taste"
alone.

Built for a two-person household: one shared cookbook, one shared passcode, no
signup.

## How it works

| Piece | What it does |
|---|---|
| `src/lib/extract.ts` | Sends the screenshot to Claude and gets back a validated recipe. Uses structured outputs, so the response either matches the schema or fails loudly — there's no half-parsed middle state. |
| `src/lib/scale.ts` | The scaling and fraction maths. Pure functions, exhaustively unit tested. |
| `src/lib/group.ts` | Groups ingredients and steps into a recipe's named sections, and picks the layout. Also pure, also tested. |
| `src/lib/convert.ts` | Metric conversion. Pure and tested, for the same reason as the scaling: it's arithmetic that fails by producing plausible-looking wrong numbers. |
| `src/lib/recipe-schema.ts` | One zod schema shared by Claude's output format and the API request validation, so the two can't drift. |
| `src/db/schema.ts` | Postgres tables. Ingredient quantities are nullable on purpose — that's what makes "to taste" survive scaling. |

Two design decisions worth knowing about:

**Extraction lands in an editable preview, not straight in the database.** Claude
occasionally misreads a stylised "½" or misses a line. Reviewing before saving
turns that from a silent wrong number into a two-second fix.

**A recipe's sections mirror the source.** Recipes built from parts — "For the meatballs / For the sauce" — keep that structure. If the original split its method by part, each section renders self-contained: heading, its ingredients, then its steps, with step numbers running continuously across the whole recipe. If the original grouped ingredients but wrote one continuous method (the common blog shape), that's what you get instead. The layout is derived from the recipe rather than configured, so the app never restructures something you already know the shape of.

Extraction is told emphatically *not* to invent sections, because that's the predictable failure: a model asked to find structure will find structure that isn't there, and a weeknight pasta split into "Pasta / Sauce / Assembly" is worse than no sections at all. Ingredients and steps that belong to no section are stored with a null reference and render exactly as a flat recipe does.

**Units convert, but only where it's honest.** An "As written / Metric" toggle sits above the ingredients on any recipe where something would actually change (it's hidden otherwise). Cups become grams using a per-ingredient weight — a cup of flour is ~120g and a cup of sugar ~200g, so a single formula can't do this — which extraction records alongside each ingredient. Where no weight is known, imperial volumes still become millilitres and pounds still become grams. Where nothing sensible can be said, the line stays exactly as written: teaspoons stay teaspoons ("5 ml salt" is a worse instruction, not a better one), and so do bare counts like "3 eggs".

Converting is a display transform, never an edit — the stored value is always what the screenshot said, and the original amount stays visible in grey next to the converted one. That matters because unit conversion is where an app can quietly ruin a bake, so nothing is converted on a guess and nothing is converted destructively. If a weight is missing or wrong, the "g/unit" field in the editor is there to fix it.

**Step text is never rewritten when scaling.** Rewriting "bake for 30 minutes" or
"pour in the 2 cups of milk" correctly is a genuinely hard problem — times don't
scale linearly, and getting it wrong silently is worse than leaving it alone. The
scaled ingredient list sits directly above the method, the way a paper recipe
handles it.

## Running it on Replit

1. **Create the database.** Open the Database pane and create a PostgreSQL
   database. This sets `DATABASE_URL` for you — you don't need to fill it in.

2. **Add three secrets** in the Secrets pane:

   | Secret | Value |
   |---|---|
   | `ANTHROPIC_API_KEY` | From [console.anthropic.com](https://console.anthropic.com). Only extraction needs this; everything else works without it. |
   | `HOUSEHOLD_PASSCODE` | Whatever you'll both remember. |
   | `AUTH_SECRET` | Generate one: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |

   The login picker shows Clint and Kristen by default. Set `HOUSEHOLD_MEMBERS`
   to a comma-separated list to change who appears.

3. **Apply the schema**, once, in the Shell:

   ```sh
   npm install && npm run db:migrate
   ```

4. **Deploy.** Click Deploy and choose **Autoscale**. The deployment build runs
   migrations before building, so future schema changes ship with the code that
   needs them.

5. **Install it on your phones.** Open the deployment URL in Safari or Chrome and
   use "Add to Home Screen". It runs full-screen with its own icon.

## Running it locally

```sh
cp .env.example .env     # then fill in the values
npm install
npm run db:migrate
npm run dev
```

## Commands

```sh
npm run dev          # dev server on :3000
npm run build        # production build
npm test             # scaling unit tests
npm run db:generate  # create a migration after editing src/db/schema.ts
npm run db:migrate   # apply pending migrations
```

## Cost

Extraction runs on `claude-opus-5`, which handles stylised recipe cards,
handwriting and awkward crops best. A screenshot is roughly 4,000 image tokens,
so a recipe costs about **5–8 cents**.

To cut that by 5–10×, set `ANTHROPIC_MODEL=claude-sonnet-5` or
`claude-haiku-4-5`. Worth A/B testing against your own screenshots before
switching — the cheaper models are noticeably weaker on low-contrast text over
photos.

Screenshots are downscaled in the browser to 2576px on the long edge before
upload, which is the most Claude's vision API uses anyway.

## Notes

- Oven temperatures aren't converted. They live in the step text, and steps are
  never rewritten (see above), so °F stays °F. Converting them would mean
  editing the method, which is a bigger and riskier change than it looks.
- Images are stored in Postgres rather than on disk, because Replit Autoscale
  instances have ephemeral filesystems and redeploys would wipe them.
- Auth is a shared passcode, not real accounts — a lock on the front door plus a
  name attached to edits. The `created_by` column is there if you ever want to
  migrate to proper accounts.
