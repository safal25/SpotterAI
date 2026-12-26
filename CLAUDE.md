# Spotter

A gym coach app for Sarvam AI's Year-End Hackathon (Hit the Gym track). Solo builder.

## Deadline
Submissions close 12 AM IST on Dec 30, 2026 (the night of Dec 29).
Judges' review is 90% of the score, leaderboard points 10%.
At least one Sarvam product is required.

## Core idea
Not just plan generation: log workouts, track progress, adjust the plan.
1. Short questions create a workout plan and diet plan, with sources shown.
2. Today's screen shows exercises and last session's lifts.
3. Log by voice (Hinglish) or tap.
4. Next targets come from fixed rules in code, in small steps.
5. Progress charts and a weekly review.

## Scope
In: mobile-friendly web app, voice logging, history, simple diet plan.
Out: native app, calorie counting, food photos, wearables, live voice calls.

## Stack
Next.js 16, TypeScript, Tailwind 4, Postgres with Drizzle, Better Auth (username login), Sarvam's `sarvamai` package.
Local Postgres for development. Neon Free (Singapore) and Vercel Hobby for the live app.

## How it's built
- `data/rules.ts`: the only facts the app may cite. Each rule is marked `source` or `house`.
- `data/foods.ts`: hand-picked dishes. Allergens and veg or non-veg come from each dish's ingredients, never tagged by hand.
- `data/pools.ts`: hand-picked exercises per movement, tagged by equipment, level and joints loaded.
- `lib/plan`: code builds the week, `sarvam-105b` picks exercises, `reasons.ts` explains them (never the model, it made reasons up), `validate.ts` has the final say. Every change goes through `edit.ts`.
- `lib/diet`: same layout as `lib/plan`. `targets.ts` holds the guideline's amounts, the model only picks dishes, `assemble.ts` sets portions, `validate.ts` has the final say. Allergies (`avoid.ts`) and health conditions (`health.ts`) are handled in code before the model sees the message, because it once rearranged a plan "for diabetes".
- `lib/coach`: next targets, streak and calories. Pure functions, no model.
- `lib/voice`: `isSimple` picks the path. Simple sentences get a quick answer, mixed ones are reasoned out with one row per set, with a second try if the first is slow or doubtful. `numbers.ts` checks every number both ways: nothing nobody said, nothing left out. If unsure, warn, never save a silent guess.
- `lib/sarvam.ts`: the only file that calls Sarvam. Our plan allows 60 chat calls a minute for the whole account, shared by all users (speech has its own limit of 150). When it says it is busy, wait, don't send more calls. Must keep working when Sarvam is down.
- Sarvam does no reasoning when it is held to a JSON schema, whatever `reasoning_effort` says. When the answer needs working out, use `askJson` with `reason`, which describes the JSON in the prompt and checks it in code.
- Dates are `YYYY-MM-DD` strings in Indian time (`lib/dates.ts`).

## Commands
`npm run check` runs types, lint and tests together. `npm run eval:plans`, `eval:voice`, `eval:chat` and `eval:diet` call the real Sarvam API. Run them one at a time because they share the rate limit.
After changing `db/schema.ts`: `npm run db:generate`, then `npm run db:migrate`.

## Decisions
- Diet plan source: ICMR-NIN Dietary Guidelines for Indians 2024. Its copyright page bars storing the book in a product without written permission, so use figures and facts in our own words with page numbers. The PDF and its text stay out of the repo.
- Diet plans are never made for people who are pregnant, breastfeeding, diabetic, or have kidney disease or a doctor's diet. That answer is not saved.
- Voice: hold to talk, confirm the sets, hear a short reply. No live calls.
- No web search while the app runs.
- The ACSM PDF stays out of the repo because of its licence. Paraphrase and cite it.

## Status
Dec 26: signup, questionnaire, workout plan, review chat, tap and voice logging, targets, streak, diet plan and demo account are built.
Next: after-workout review, progress charts, moving missed workouts, Hindi replies.
