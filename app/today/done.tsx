import { Barbell } from "@/components/barbell";
import { BurnWhy } from "@/components/burn";
import { RuleNote } from "@/components/why";
import { burnText, type Burn } from "@/lib/coach/calories";
import type { Streak } from "@/lib/coach/streak";
import { loadType } from "@/lib/exercises";
import type { ReviewView } from "@/lib/reviews";
import type { getSummary, WorkoutRow } from "@/lib/store";
import { setsText } from "@/lib/voice/entries";
import { Review } from "./review";
import { StreakLine } from "./streak";

export function Done({ workout, items, removed, streak, burned, several, review }: Awaited<ReturnType<typeof getSummary>> & {
  workout: WorkoutRow; streak: Streak;
  /** The whole day's extra calories. `several` means more than one workout was finished today. */
  burned: Burn; several: boolean;
  review: ReviewView | null;
}) {
  const hit = ([5, 10, 30, 60, 100] as number[]).includes(streak.current);
  return (
    <>
      <h1 className="font-display text-5xl font-semibold leading-none">{hit ? `${streak.current} in a row!` : `${workout.title} done`}</h1>
      <StreakLine streak={streak} />
      <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-3">
        <div className="card">
          <dt className="text-mute">Time</dt>
          <dd className="font-display text-4xl font-semibold leading-none">{workout.minutes} min</dd>
        </div>
        <div className="card">
          <dt className="text-mute">Extra calories burned today</dt>
          <dd className="font-display text-4xl font-semibold leading-none">{burnText(burned)}</dd>
        </div>
        {several && (
          <div className="card col-span-2 flex flex-wrap items-baseline justify-between gap-x-3">
            <dt className="text-mute">Extra calories, roughly, in {workout.title}</dt>
            <dd className="font-display text-2xl font-semibold leading-none">{burnText({ low: workout.kcalLow ?? 0, high: workout.kcalHigh ?? 0 })}</dd>
          </div>
        )}
      </dl>
      <BurnWhy className="mt-1" />
      <Review key={workout.id} workoutId={workout.id} saved={review} />

      <h2 className="mt-5 font-display text-3xl font-semibold leading-none">Next time</h2>
      <ul className="mt-3 grid gap-3">
        {items.map(({ exercise, sets, target }) => (
          <li key={exercise.exerciseId} className="card">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-lg font-bold leading-snug">{exercise.name}</h3>
                <p className="text-mute">Today: {setsText(sets, exercise.unit)}</p>
              </div>
              {target && (
                <p className="shrink-0 text-right font-display text-3xl font-semibold leading-none">
                  {target.weightKg ? `${target.weightKg} kg` : `${target.reps}${exercise.unit === "sec" ? " sec" : " reps"}`}
                  {target.weightKg && <span className="block text-xl font-medium text-mute">× {target.reps}</span>}
                </p>
              )}
            </div>
            {target && (
              <>
                {target.ruleId === "HOUSE_STEP_UP" && target.weightKg && loadType(exercise.exerciseId) === "barbell" && <Barbell kg={target.weightKg} />}
                <p className="mt-1">{target.reason}</p>
                <details>
                  <summary className="flex min-h-11 w-fit items-center font-bold text-blue underline underline-offset-4">Why?</summary>
                  <ul className="grid gap-3"><RuleNote id={target.ruleId} /><RuleNote id="ACSM_OVERLOAD" /></ul>
                </details>
              </>
            )}
          </li>
        ))}
      </ul>
      {removed.length > 0 && <p className="mt-3 text-mute">Removed today: {removed.join(", ")}. {removed.length === 1 ? "It's" : "They're"} still in your plan for next time.</p>}
    </>
  );
}
