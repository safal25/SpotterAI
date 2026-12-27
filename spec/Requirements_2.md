# Extra calories burned

**Status: built on Dec 27, 2026.**

## Context

People should see how many extra calories their workout burns: an estimate on the plan before they train, a number that grows as they log, and the day's total on the Today page.

Today the app only shows a range on the done screen (`app/today/done.tsx`), worked out from session time in `lib/coach/calories.ts`. It includes the calories the body would burn at rest.

## What people see

1. **Plan page** (`app/plan/week.tsx`): each workout day shows its estimate next to the exercises and minutes, for example "about 175–280 extra kcal". Each exercise shows its share.
2. **While logging** (`app/today/workout.tsx`): a counter shows "Burned so far: X–Y of about A–B extra kcal". It updates on every set logged or undone, by tap or by voice.
3. **Today page** (`app/today/page.tsx`): a panel titled "Extra calories burned today".
   - Workout open with sets logged: the current figure. The counter in point 2 can be this panel, so the number isn't shown twice.
   - Workout finished today: the final figure. If more than one was finished today, add them up.
   - Nothing logged: no panel.
4. **Done screen**: same figure as the panel, labelled "Extra calories, roughly".

Every place has a "How is this estimated?" link showing the updated rule.

## How to calculate

Code only. The model is not involved.

- **Extra means above rest**, so use MET − 1. The MET values stay as they are (3.5 and 5, 2024 Adult Compendium codes 02054 and 02052), giving 2.5 and 4.
- **Day estimate** = (MET − 1) × body weight (kg) × planned hours (`day.minutes`).
- **Each set is an equal share** = day estimate ÷ planned sets in the day.
- **An exercise's share** = set share × its planned sets.
- **Burned so far** = set share × sets logged, capped at 1.5 × the day estimate.
- **Finished workout** = the same as burned so far at the moment of finishing, so the number never jumps.
- Round to the nearest 5 only when showing or storing a total, never per set.

Example: 70 kg, 60 minutes, 20 planned sets. The day is 175–280 kcal. After 10 sets it shows about 90–140.

Weight lifted and reps don't change the figure. The app has no reliable source for turning them into calories. Sharing by sets is our own rule, so label it that way.

## Changes needed

- `lib/coach/calories.ts`: pure functions for the day estimate and burned so far, with tests.
- `lib/store.ts` (`finishWorkout`): store the new figure in `kcalLow` and `kcalHigh`. No schema change. Keep recording `minutes` as the session time.
- `lib/demo.ts`: seeded history uses the same calculation.
- `data/rules.ts` (`MET_ESTIMATE`): say that resting calories are left out. Add a `house` rule for sharing by sets.
- Work out plan estimates when the page is shown, from the current body weight. Don't save them in the plan.

## Out of scope

- The diet plan and its calorie targets stay as they are.
- Walking (`day.walkMin` and rest days) isn't counted, since it isn't logged.
- Workouts already finished keep their old figures, which include resting calories.

## Done when

- The same 70 kg example gives the figures above, in a test.
- Logging and undoing a set changes the counter straight away, by tap and by voice.
- The Today panel, the done screen and the stored values agree.
- `npm run check` passes.
- It looks right on a phone-sized screen.
