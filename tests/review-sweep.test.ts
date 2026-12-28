import { describe, expect, it } from "vitest";
import { applyAll, withSore, workAround } from "@/lib/coach/review";
import { planFromRules } from "@/lib/plan/assemble";
import { isAllowed } from "@/lib/plan/candidates";
import { validatePlan } from "@/lib/plan/validate";
import { AREAS, EQUIPMENT, EXPERIENCE, GOALS, HOURS, type Area, type Equipment, type Experience, type Goal } from "@/lib/profile";
import { profile } from "./fixtures";

const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];
const cases = (keys(GOALS) as Goal[]).flatMap((goal) => (keys(EXPERIENCE) as Experience[]).map((experience) => ({ goal, experience })));

// Small tests in their own file, because all of them together can pass the time limit on a busy machine.
describe("working around a sore joint always gives a valid week that spares it", () => {
  it.each(cases)("for $goal, $experience", ({ goal, experience }) => {
    let checked = 0;
    for (const equipment of keys(EQUIPMENT) as Equipment[])
      for (const daysPerWeek of [2, 3, 4, 5, 6])
        for (const hoursPerDay of HOURS) {
          const who = profile({ goal, equipment, experience, daysPerWeek, hoursPerDay });
          const week = planFromRules(who, 0);
          for (const area of keys(AREAS) as Area[]) {
            const label = `${equipment} ${daysPerWeek}d ${hoursPerDay}h ${area}`;
            const careful = withSore(who, [area]);
            const done = applyAll(week, careful, workAround(week, who, [area])?.edits ?? []);
            if (!done.ok) throw new Error(`${label}: ${done.error}`);
            expect(validatePlan(done.plan, careful), label).toEqual([]);
            expect(done.plan.days.flatMap((d) => d.exercises).filter((e) => !isAllowed(e.exerciseId, e.slot, careful)), label).toEqual([]);
            checked += 1;
          }
        }
    expect(checked).toBe(4 * 5 * 5 * 8);
  });
});
