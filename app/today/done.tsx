import { Barbell } from "@/components/barbell";
import { RuleNote } from "@/components/why";
import type { Streak } from "@/lib/coach/streak";
import { loadType } from "@/lib/exercises";
import type { getSummary, WorkoutRow } from "@/lib/store";
import { setsText } from "@/lib/voice/entries";
import { StreakLine } from "./streak";

export function Done({ workout, items, streak }: { workout: WorkoutRow; items: Awaited<ReturnType<typeof getSummary>>; streak: Streak }) {
  const hit = ([5, 10, 30, 60, 100] as number[]).includes(streak.current);
  return (
    <>
      <h1 className="font-display text-5xl font-semibold leading-none">{hit ? `${streak.current} in a row!` : `${workout.title} done`}</h1>
      <StreakLine streak={streak} />
      <dl className="mt-5 grid grid-cols-2 gap-3">
        <div className="card">
          <dt className="text-mute">Time</dt>
          <dd className="font-display text-4xl font-semibold leading-none">{workout.minutes} min</dd>
        </div>
        <div className="card">
          <dt className="text-mute">Calories, roughly</dt>
          <dd className="font-display text-4xl font-semibold leading-none">{workout.kcalLow}–{workout.kcalHigh}</dd>
        </div>
      </dl>
      <details className="mt-1">
        <summary className="flex min-h-11 w-fit items-center font-bold text-blue underline underline-offset-4">How is this estimated?</summary>
        <ul className="card"><RuleNote id="MET_ESTIMATE" /></ul>
      </details>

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
    </>
  );
}
