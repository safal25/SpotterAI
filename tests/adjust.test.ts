import { describe, expect, it } from "vitest";
import { adjustDay, applyChange, draftsAfterUndo, fillRows, MOST_SETS, NO_CHANGES, setRows, type TodayChange, type TodayChanges } from "@/lib/coach/adjust";
import { burnedBySets, burnText, dayBurn, setsIn } from "@/lib/coach/calories";
import { nextTarget } from "@/lib/coach/progression";
import { applyEdit } from "@/lib/plan/edit";
import { planFromRules } from "@/lib/plan/assemble";
import { profile } from "./fixtures";

const day = [
  { exerciseId: "bench", name: "Bench Press", sets: 4, restSec: 120 },
  { exerciseId: "curl", name: "Curl", sets: 3, restSec: 60 },
];
const logs = (exerciseId: string, ...setNos: number[]) => setNos.map((setNo) => ({ exerciseId, setNo, reps: 10, weightKg: 60 }));
const apply = (change: TodayChange, from: TodayChanges = NO_CHANGES, done: ReturnType<typeof logs> = []) => {
  const res = applyChange(day, done, from, change);
  if (!res.ok) throw new Error(res.error);
  return res.changes;
};
const refused = (change: TodayChange, done: ReturnType<typeof logs> = []) => {
  const res = applyChange(day, done, NO_CHANGES, change);
  return res.ok ? "" : res.error;
};

describe("changing today's workout", () => {
  it("changes the sets without touching the plan", () => {
    const now = adjustDay(day, apply({ type: "sets", exerciseId: "bench", sets: 5 }));
    expect(now.exercises.map((e) => e.sets)).toEqual([5, 3]);
    expect(now.minutes).toBeGreaterThan(adjustDay(day, null).minutes);
    expect(day[0].sets).toBe(4);
  });
  it("forgets the change when the sets match the plan again", () => {
    const more = apply({ type: "sets", exerciseId: "bench", sets: 5 });
    expect(apply({ type: "sets", exerciseId: "bench", sets: 4 }, more)).toEqual(NO_CHANGES);
  });
  it("removes an exercise and puts it back in its place", () => {
    const gone = apply({ type: "remove", exerciseId: "bench" });
    expect(adjustDay(day, gone)).toMatchObject({ exercises: [{ exerciseId: "curl" }], removed: [{ exerciseId: "bench" }] });
    expect(apply({ type: "remove", exerciseId: "bench" }, gone)).toEqual(gone);
    expect(adjustDay(day, apply({ type: "restore", exerciseId: "bench" }, gone)).exercises.map((e) => e.exerciseId)).toEqual(["bench", "curl"]);
  });
  it("copes with every exercise removed", () => {
    const none = apply({ type: "remove", exerciseId: "curl" }, apply({ type: "remove", exerciseId: "bench" }));
    expect(adjustDay(day, none).exercises).toEqual([]);
    expect(adjustDay(day, none).removed).toHaveLength(2);
  });
  it("keeps to 1 to 12 sets, and never drops a logged one", () => {
    expect(refused({ type: "sets", exerciseId: "bench", sets: 0 })).toMatch(/1 to 12/);
    expect(refused({ type: "sets", exerciseId: "bench", sets: MOST_SETS + 1 })).toMatch(/1 to 12/);
    expect(refused({ type: "sets", exerciseId: "bench", sets: 2.5 })).toMatch(/1 to 12/);
    expect(refused({ type: "sets", exerciseId: "bench", sets: 2 }, logs("bench", 3))).toMatch(/Set 3 is logged/);
    expect(apply({ type: "sets", exerciseId: "bench", sets: 3 }, NO_CHANGES, logs("bench", 3)).sets).toEqual({ bench: 3 });
  });
  it("won't remove an exercise with logged sets, or one that isn't there", () => {
    expect(refused({ type: "remove", exerciseId: "bench" }, logs("bench", 1))).toMatch(/Undo/);
    expect(refused({ type: "remove", exerciseId: "bench" }, logs("curl", 1))).toBe("");
    expect(refused({ type: "remove", exerciseId: "squat" })).toMatch(/isn't in this workout/);
  });
  it("shows a row for every logged set, even above today's number", () => {
    expect(setRows(day[0], [])).toEqual({ rows: 4, least: 1 });
    expect(setRows(day[0], logs("bench", 1, 2, 3, 4, 5))).toEqual({ rows: 5, least: 5 });
    expect(setRows(day[0], logs("curl", 6))).toEqual({ rows: 4, least: 1 });
  });
});

describe("filling rows down", () => {
  const start = { kg: "50", reps: "8" };
  const text = (rows: ReturnType<typeof fillRows>) => rows.map((r) => `${r.kg}x${r.reps}`).join(" ");
  it("copies a change to the rows below it", () => {
    expect(text(fillRows(4, start, [], {}))).toBe("50x8 50x8 50x8 50x8");
    expect(text(fillRows(4, start, [], { 1: { kg: "60", reps: "10" }, 3: { reps: "8" } }))).toBe("60x10 60x10 60x8 60x8");
  });
  it("carries on from logged sets, and never changes them", () => {
    const rows = fillRows(4, start, logs("bench", 2), { 1: { kg: "40" }, 2: { kg: "99" } });
    expect(text(rows)).toBe("40x8 60x10 60x10 60x10");
    expect(rows.map((r) => r.logged)).toEqual([false, true, false, false]);
  });
  it("leaves a cleared row empty", () => {
    expect(text(fillRows(3, start, [], { 2: { kg: "" } }))).toBe("50x8 x8 x8");
  });
  it("keeps the numbers after an undo, and still fills down", () => {
    const done = [10, 10, 8, 8].map((reps, i) => ({ exerciseId: "bench", setNo: i + 1, reps, weightKg: 60 }));
    const drafts = draftsAfterUndo(fillRows(4, start, done, {}), start, {}, [1, 2, 3, 4]);
    expect(text(fillRows(4, start, [], drafts))).toBe("60x10 60x10 60x8 60x8");
    expect(text(fillRows(4, start, [], { ...drafts, 1: { ...drafts[1], kg: "65" } }))).toBe("65x10 65x10 65x8 65x8");
    const one = draftsAfterUndo(fillRows(4, start, done, {}), start, {}, [3]);
    expect(text(fillRows(4, start, done.filter((l) => l.setNo !== 3), one))).toBe("60x10 60x10 60x8 60x8");
  });
});

describe("what today's changes don't affect", () => {
  it("never moves the calories burned so far", () => {
    const whole = dayBurn(70, 60);
    const soFar = (c: TodayChanges) => ({ so: burnedBySets(whole, setsIn(day), 3), of: burnText(burnedBySets(whole, setsIn(day), setsIn(adjustDay(day, c).exercises))) });
    const plain = soFar(NO_CHANGES);
    const more = soFar(apply({ type: "sets", exerciseId: "bench", sets: 5 }));
    const less = soFar(apply({ type: "remove", exerciseId: "curl" }));
    expect([more.so, less.so]).toEqual([plain.so, plain.so]);
    expect([plain.of, more.of, less.of]).toEqual(["175–280", "200–320", "100–160"]);
  });
  it("never raises the next target for doing fewer sets", () => {
    const input = { repLow: 6, repHigh: 10, unit: "reps" as const, lowerBody: false, plannedSets: 4 };
    for (let n = 1; n < 4; n++)
      expect(nextTarget({ ...input, sets: Array(n).fill({ reps: 10, weightKg: 60 }) })?.weightKg).toBe(60);
    expect(nextTarget({ ...input, sets: Array(5).fill({ reps: 10, weightKg: 60 }) })?.weightKg).toBe(62.5);
  });
});

describe("+ and - on the plan page", () => {
  it("stays within 2 to 5 sets", () => {
    const p = profile({ hoursPerDay: 2 });
    const plan = planFromRules(p, 0);
    const { id: dayId, exercises } = plan.days[0];
    const to = (sets: number) => applyEdit(plan, p, { type: "sets", dayId, exerciseId: exercises[0].exerciseId, sets });
    expect([to(1).ok, to(6).ok]).toEqual([false, false]);
    expect(to(exercises[0].sets === 3 ? 2 : 3).ok).toBe(true);
  });
});
