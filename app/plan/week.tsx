import { BurnWhy } from "@/components/burn";
import { RuleList } from "@/components/why";
import { burnedBySets, burnText, dayBurn, setsIn } from "@/lib/coach/calories";
import { WEEKDAYS } from "@/lib/dates";
import type { PlannedExercise, WorkoutPlan } from "@/lib/plan/types";
import { weeklySets } from "@/lib/plan/validate";
import { DayMover, ExerciseTools } from "./tools";

const range = (e: PlannedExercise) => `${e.sets} × ${e.repLow}–${e.repHigh}${e.unit === "sec" ? " sec" : ""}`;

export function Week({ plan, editable, weightKg }: { plan: WorkoutPlan; editable: boolean; weightKg: number }) {
  const sets = Object.entries(weeklySets(plan)).filter(([, n]) => n > 0);
  const days = [...plan.days].sort((a, b) => a.weekday - b.weekday);
  return (
    <>
      <div className="mt-5 grid gap-3">
        {days.map((day, i) => (
          <details key={day.id} open={i === 0} className="group rounded-xl bg-card">
            <summary className="flex min-h-16 items-center justify-between gap-3 rounded-xl px-4 py-2">
              <span>
                <span className="block text-sm text-mute">{WEEKDAYS[day.weekday]}</span>
                <span className="block font-display text-3xl font-semibold leading-none">{day.title}</span>
                <span className="block whitespace-nowrap text-sm text-mute">about {burnText(dayBurn(weightKg, day.minutes))} extra kcal</span>
              </span>
              <span className="text-right text-sm text-mute">
                {day.exercises.length} exercises<br />about {day.minutes} min
              </span>
            </summary>
            <div className="px-4 pb-4">
              {editable && <DayMover dayId={day.id} weekday={day.weekday} />}
              <ol className="divide-y divide-line">
                {day.exercises.map((e) => (
                  <li key={e.exerciseId} className="py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="text-lg font-bold leading-snug">{e.name}</h3>
                      <p className="shrink-0 font-display text-2xl font-medium leading-none">{range(e)}</p>
                    </div>
                    <p className="mt-0.5">{e.reason}</p>
                    <p className="text-mute">About {burnText(burnedBySets(dayBurn(weightKg, day.minutes), setsIn(day.exercises), e.sets))} extra kcal</p>
                    <div className="mt-1 flex flex-wrap items-start gap-x-5">
                      <details className="min-w-0 open:w-full">
                        <summary className="flex min-h-11 w-fit items-center font-bold text-blue underline underline-offset-4">Why?</summary>
                        <div className="pb-2 pt-1"><RuleList ids={e.ruleIds} /></div>
                      </details>
                      {editable && <ExerciseTools dayId={day.id} exerciseId={e.exerciseId} name={e.name} sets={e.sets} />}
                    </div>
                  </li>
                ))}
              </ol>
              <p className="mt-2 text-mute">Also today: {day.walkMin} minutes of brisk walking.</p>
            </div>
          </details>
        ))}
      </div>
      <BurnWhy className="mt-1" />

      {plan.notes.length > 0 && (
        <ul className="mt-4 grid gap-2 rounded-xl bg-yellow p-4">{plan.notes.map((n) => <li key={n}>{n}</li>)}</ul>
      )}

      <section className="mt-6">
        <h2 className="font-display text-3xl font-semibold leading-none">Sets per muscle each week</h2>
        <p className="mt-1 text-mute">Around 10 is the guide for muscle growth. Shared work counts as half a set.</p>
        <ul className="mt-3 grid gap-1.5">
          {sets.map(([muscle, n]) => (
            <li key={muscle} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-3">
              <span>{muscle}</span>
              <span className="relative h-3 rounded-full bg-line">
                <span className="absolute inset-y-0 left-0 rounded-full bg-ink" style={{ width: `${Math.min(100, (n / 20) * 100)}%` }} />
                <span className="absolute -inset-y-1 left-1/2 w-0.5 bg-red" />
              </span>
              <span className="text-right font-bold">{n}</span>
            </li>
          ))}
        </ul>
        <details className="mt-3">
          <summary className="flex min-h-11 w-fit items-center font-bold text-blue underline underline-offset-4">Why does the week look like this?</summary>
          <div className="card mt-1"><RuleList ids={["ACSM_TWICE_WEEK", "ACSM_COVERAGE", "ACSM_VOLUME", "WHO_STRENGTH", "WHO_AEROBIC"]} /></div>
        </details>
        <p className="mt-2 text-mute">
          On rest days, walk briskly for about {plan.restWalkMin} minutes.
          {plan.pickedBy === "rules" ? " The coach model wasn't available, so SpotterAI's rules picked these exercises." : ""}
        </p>
      </section>
    </>
  );
}
