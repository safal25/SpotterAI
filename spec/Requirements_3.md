# After-workout review

**Status: built on Dec 28, 2026.** What differs from the design below:
- Sarvam picks between the safe options, but code writes the note. In testing, the model got facts wrong in it.
- Doing fewer sets than planned twice in a row also suggests a change, and "removed today" counts as skipped.
- After an accepted change, that lift's count starts again. "Keep as is" never silences pain.
- After any pain, only the pain is dealt with, so nothing adds work that day.
- People can change their answers until they accept or keep a suggestion.

## Context

Your first requirements (point 9) say the agent should think, after each workout, about whether the plan needs updating. Right now, finishing a workout only sets the next weights and reps. If a lift is stuck for weeks, an exercise keeps being skipped, or a knee starts hurting, the plan itself never changes unless the person notices and asks.

**Your choices:** the review uses the logs plus two quick answers, by tap or by voice. If a joint hurts, it offers to work around it for the whole week.

## What people see

1. They finish a workout. The done screen has a new card: **"How did it go?"**
   - How hard was it? *Too easy / About right / Too hard*
   - Did anything hurt? *No, or pick areas (shoulder, knee and so on), "Somewhere else", or "Chest pain, dizziness or trouble breathing"*
2. Or they **hold to talk**: "last sets bahut heavy the, knee mein dard hua". Their words appear, the answers fill in, and they can correct them before continuing.
3. They tap **Review my workout**, or skip the questions.
4. The coach writes a sentence or two and shows **up to 2 suggested changes**. Each has what changes, why, the rule behind it, and two buttons: **Accept** and **Keep as is**.
5. If nothing needs changing, it says so. Most workouts should end this way.

An accepted change starts from the next workout. Past workouts keep showing what was really done.

## When a change is suggested

Code decides when. These are our own rules, and the app labels them that way.

| What happened | Possible changes |
|---|---|
| A joint hurt | Mark it as sore and swap every exercise in the week that loads it |
| A lift fell short 3 sessions in a row, even after the weight was lowered | Another exercise for the same movement, or one set fewer |
| An exercise was skipped twice in a row, though at least half of each workout was logged | Another exercise, or remove it |
| Same weight and reps for 4 sessions | One more set, or another exercise |
| A bodyweight exercise reached the top of its range twice in a row | A harder or weighted version, or one more set |
| "Too hard" twice in a row | One set fewer on the lift that fell furthest short |
| "Too easy" twice in a row, with every set done | One more set for the muscle with the fewest weekly sets, if it's under 10 (ACSM) |

Every option must also pass the existing checks: equipment, injuries, 2 to 5 sets, and the time they have. Anything they keep as is isn't suggested again for 4 weeks.

## What Sarvam does

- **Speech:** `saaras:v4` turns their words into text, and `sarvam-105b` turns the text into the two answers. If they name a body part that didn't get picked, the app asks about it.
- **Choosing:** from the safe options code found, `sarvam-105b` picks the best for this person's goal and history, or "leave it for now". It also writes the short note. If the note has a number that isn't in the logs, code's own note is used.
- **Not Sarvam's job:** pain, reasons and safety stay in code, because the model has made up reasons before.
- **If Sarvam is busy or down:** code picks the first option, tapping still works, and the screen says so. When there's nothing to change, no call is made, which saves the shared limit.

## Pain and safety

- Every pain answer shows "See a doctor or physio if it's sharp, swollen or doesn't settle".
- "Somewhere else" gives that advice only, because we can't tell which exercises to avoid.
- Chest pain, dizziness or trouble breathing gets a clear message to stop and get medical help now, with no plan changes.
- **A way back:** the profile page lists sore areas with "It's better now". Without this, a sore area would be stuck for good, because the questions can't be reopened once a plan starts.
- The two answers are saved with the workout. The recording and their exact words are not.

## Changes

**Database:** one new table, `reviews`, with one row per workout: the answers, the note, the suggestions and what they chose. I'll run this migration on your local database too. It only adds an empty table. Vercel runs it when it deploys.

**Logic**
- `lib/coach/review.ts` (new): the rules above, as pure functions. Uses `alternatives` and `applyEdit` from `lib/plan/edit.ts`, and `weeklySets` from `lib/plan/validate.ts`.
- `lib/coach/feedback.ts` (new): turns words into the two answers, with `askJson` from `lib/sarvam.ts`.
- `lib/coach/advise.ts` (new): Sarvam's choice and note, with the fallback.
- `lib/store.ts`: loads recent sessions for the review, saves decisions, and starts a new version of the plan. If a workout is already done, the old version is kept for history, as `confirmPlan` does now.
- `data/rules.ts`: about 6 new "own rules". `lib/demo.ts`: one lift that keeps falling short, so judges see a real suggestion.

**Screens and routes**
- `app/today/review.tsx` (new), shown by `app/today/done.tsx`. `app/profile/page.tsx` gets the sore areas.
- `components/use-recorder.ts` (new): the hold-to-talk recording, moved out of `app/today/voice.tsx` so both use it.
- `app/api/review/route.ts` and `app/api/review/hear/route.ts` (new). `lib/actions.ts`: accept, keep as is, and mark as healed.

**One limit:** if they already have unsaved plan changes open, Accept asks them to save or discard those first, so neither overwrites the other.

**Not included:** a weekly review, charts, reading the review aloud, and Hindi notes. The last two belong with "Replies in Hindi or English".

## Verification

1. **`npm run check`**, with new tests:
   - Each rule fires at its limit and not one session before.
   - A big sweep of profiles, plans and logs: every suggestion gives a valid plan, at most 2 are shown, and nothing loads a sore area.
   - Kept suggestions don't come back within 4 weeks. Red-flag answers never change the plan.
2. **`npm run eval:review`** (new), with real Sarvam, run twice:
   - About 14 spoken-style answers in English, Hindi and Hinglish, including "knee theek hai" (knee is fine). **A wrongly read pain answer with no warning always fails.**
   - About 6 workouts to review: only allowed options, and no invented numbers.
   - Bar: all pain and safety cases right, at most one other miss.
3. **`npm run eval:chat`**, because the workout coach also sees the new rules.
4. **Browser checks:** the existing 142, plus tapping, speaking, skipping, accepting, keeping, pain across the week, red flags, "It's better now", an open draft, Sarvam off, a double tap, and another user's workout being refused. Also 390, 360 and 320 px, and I'll look at the screenshots.

If something fails, I'll show you, not lower the bar.

## Notes

- Tests use the temporary database, not yours.
- No new packages. I'll update `README.md` and `CLAUDE.md`.
- I'll commit on your PC and **ask before pushing**.
