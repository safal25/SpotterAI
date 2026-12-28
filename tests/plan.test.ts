import { describe, expect, it } from "vitest";
import { POOLS } from "@/data/pools";
import { RULES } from "@/data/rules";
import { getExercise } from "@/lib/exercises";
import { AREAS, EQUIPMENT, EXPERIENCE, GOALS, HOURS, type Area, type Equipment, type Experience, type Goal } from "@/lib/profile";
import { candidatesFor } from "@/lib/plan/candidates";
import { planFromRules } from "@/lib/plan/assemble";
import { reasonFor } from "@/lib/plan/reasons";
import { dayMinutes } from "@/lib/plan/minutes";
import { walkingTargets } from "@/lib/plan/skeleton";
import { SLOTS, type SlotId } from "@/lib/plan/types";
import { validatePlan, weeklySets } from "@/lib/plan/validate";
import { profile } from "./fixtures";

const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];

describe("exercise pools", () => {
  it("only names exercises that exist in the dataset", () => {
    const missing = Object.values(POOLS).flat().filter((x) => !getExercise(x.id)).map((x) => x.id);
    expect(missing).toEqual([]);
  });
  it("never offers an exercise that loads a sore area", () => {
    for (const area of keys(AREAS) as Area[])
      for (const slot of keys(SLOTS) as SlotId[])
        for (const c of candidatesFor(slot, profile({ injuries: [{ area, status: "sore" }] })))
          expect(c.stress, `${c.id} with a sore ${area}`).not.toContain(area);
  });
  it("keeps healed areas available but ranks them lower", () => {
    const c = candidatesFor("h_push", profile({ injuries: [{ area: "shoulder", status: "healed" }] }));
    expect(c[0].stress).not.toContain("shoulder");
    expect(c.some((x) => x.stress.includes("shoulder"))).toBe(true);
  });
});

describe("plans built by rules alone", () => {
  // One test per goal, because all of them together can pass the time limit on a busy machine.
  it.each(keys(GOALS) as Goal[])("are valid for %s with every mix of equipment, experience, days, length and sore area", (goal) => {
    const sore: (Area | null)[] = [null, ...(keys(AREAS) as Area[])];
    let checked = 0;
    for (const equipment of keys(EQUIPMENT) as Equipment[])
      for (const experience of keys(EXPERIENCE) as Experience[])
        for (const daysPerWeek of [2, 3, 4, 5, 6])
          for (const hoursPerDay of HOURS)
            for (const area of sore) {
              const p = profile({
                goal, equipment, experience, daysPerWeek, hoursPerDay,
                injuries: area ? [{ area, status: "sore" }] : [],
              });
              const plan = planFromRules(p, 0);
              const label = JSON.stringify({ goal, equipment, experience, daysPerWeek, hoursPerDay, area });
              expect(validatePlan(plan, p), label).toEqual([]);
              expect(plan.days).toHaveLength(daysPerWeek);
              checked += 1;
            }
    expect(checked).toBe(4 * 2 * 5 * 5 * 9);
  });
  it("cite only known rules, and at least one published source per exercise", () => {
    for (const ex of planFromRules(profile(), 0).days.flatMap((d) => d.exercises)) {
      for (const id of ex.ruleIds) expect(RULES[id]).toBeDefined();
      expect(ex.ruleIds.some((id) => RULES[id].basis === "source")).toBe(true);
    }
  });
  it("put big lifts before small ones", () => {
    for (const day of planFromRules(profile({ daysPerWeek: 4 }), 0).days) {
      const kinds = day.exercises.map((e) => SLOTS[e.slot].kind);
      expect(kinds.lastIndexOf("compound")).toBeLessThan(kinds.indexOf("isolation"));
    }
  });
  it("reach 10 weekly sets for chest and back when building muscle with an hour, 4 days a week", () => {
    const sets = weeklySets(planFromRules(profile({ daysPerWeek: 4 }), 0));
    expect(sets.Chest).toBeGreaterThanOrEqual(10);
    expect(sets.Back).toBeGreaterThanOrEqual(10);
  });
  it("start on the chosen weekday", () => {
    expect(planFromRules(profile(), 5).days.map((d) => d.weekday)).toEqual([5, 0, 2]);
  });
});

describe("validatePlan", () => {
  it("catches unsafe, duplicate and overlong plans", () => {
    const p = profile({ injuries: [{ area: "knee", status: "sore" }] });
    const plan = planFromRules(p, 0);
    plan.days[0].exercises[0] = { ...plan.days[0].exercises[0], exerciseId: "Barbell_Squat", slot: "squat", name: "Barbell Squat" };
    plan.days[1].weekday = plan.days[0].weekday;
    plan.days[1].exercises.forEach((e) => (e.sets = 9));
    const text = validatePlan(plan, p).join(" ");
    expect(text).toMatch(/Barbell Squat doesn't fit/);
    expect(text).toMatch(/same day/);
    expect(text).toMatch(/2 to 5 sets/);
    expect(text).toMatch(/runs over/);
  });
});

describe("time and walking", () => {
  it("adds warm-up, sets, rest and setup", () => {
    expect(dayMinutes([{ sets: 3, restSec: 120 }])).toBe(5 + 9);
  });
  it("reaches WHO's 150 minutes for every goal and number of days", () => {
    for (const goal of keys(GOALS) as Goal[])
      for (const n of [2, 3, 4, 5, 6]) {
        const w = walkingTargets(goal, n);
        expect(w.onTraining * n + w.rest * (7 - n), `${goal} ${n}`).toBeGreaterThanOrEqual(150);
      }
  });
});

describe("reasons", () => {
  const all = Object.entries(POOLS).flatMap(([slot, items]) => items.map((p) => ({ slot: slot as SlotId, ...p })));
  const beginner = { experience: "beginner" as const, injuries: [] };
  it("only says a machine guides you when it's a machine", () => {
    for (const p of all)
      expect(/machine/i.test(reasonFor(p.id, p.slot, beginner)), p.id).toBe(getExercise(p.id)!.equipment === "machine");
  });
  it("never mentions an injury the person doesn't have", () => {
    for (const p of all) expect(reasonFor(p.id, p.slot, beginner), p.id).not.toMatch(/sore|we left out|loads your/i);
    for (const p of all.filter((x) => !x.stress.includes("knee"))) {
      const reason = reasonFor(p.id, p.slot, { ...beginner, injuries: [{ area: "knee", status: "sore" }] });
      expect(/sore knee/.test(reason), p.id).toBe(POOLS[p.slot].some((x) => x.stress.includes("knee")));
    }
  });
  it("describes stand-ins by what they do, not by the slot they fill", () => {
    expect(reasonFor("Butt_Lift_Bridge", "leg_curl", beginner)).not.toMatch(/knees/);
    expect(reasonFor("Decline_Push-Up", "v_push", beginner)).not.toMatch(/overhead/);
  });
});
