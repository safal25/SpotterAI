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
- `data/pools.ts`: hand-picked exercises per movement, tagged by equipment, level and joints loaded.
- `lib/plan`: code builds the week, `sarvam-105b` picks exercises, `reasons.ts` explains them (never the model, it made reasons up), `validate.ts` has the final say. Every change goes through `edit.ts`.
- `lib/coach`: next targets, streak and calories. Pure functions, no model.
- `lib/voice`: the model copies out the numbers it heard, code builds the sets. `numbers.ts` rejects any number nobody said.
- `lib/sarvam.ts`: the only file that calls Sarvam. Our account allows about 10 calls at once, then 1 a second, shared by all users. Must keep working when Sarvam is down.
- Dates are `YYYY-MM-DD` strings in Indian time (`lib/dates.ts`).

## Commands
`npm run check` runs types, lint and tests together. `npm run eval:plans`, `eval:voice` and `eval:chat` call the real Sarvam API. Run them one at a time because they share the rate limit.
After changing `db/schema.ts`: `npm run db:generate`, then `npm run db:migrate`.

## Decisions
- Diet plan source: ICMR-NIN Dietary Guidelines for Indians 2024.
- Voice: hold to talk, confirm the sets, hear a short reply. No live calls.
- No web search while the app runs.
- The ACSM PDF stays out of the repo because of its licence. Paraphrase and cite it.

## Status
Dec 26: signup, questionnaire, workout plan, review chat, tap and voice logging, targets, streak and demo account are built.
Next: diet plan, after-workout review, progress charts, moving missed workouts, Hindi replies.
