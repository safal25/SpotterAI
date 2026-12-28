import { describe, expect, it } from "vitest";
import { NO_ANSWERS, type Answers, type Effort } from "@/lib/coach/answers";
import { applyAll, findChanges, plainNote, settle, withSore, type Decision, type ReviewInput, type Session } from "@/lib/coach/review";
import { planFromRules } from "@/lib/plan/assemble";
import type { PlannedExercise } from "@/lib/plan/types";
import { validatePlan } from "@/lib/plan/validate";
import { EQUIPMENT, EXPERIENCE, GOALS, HOURS, type Equipment, type Experience, type Goal } from "@/lib/profile";
import { profile } from "./fixtures";

const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 28);
const me = profile({ hoursPerDay: 1.5 });
const plan = planFromRules(me, 0);
const day = plan.days[0];
const [first, second] = day.exercises;

type Did = { reps?: number; kg?: number | null; sets?: number };
/** A finished workout: every planned set done inside the range, unless `did` says otherwise. */
const session = (ago: number, did: Record<string, Did> = {}, effort: Effort | null = null, planned: PlannedExercise[] = day.exercises): Session => ({
  at: NOW - ago * DAY,
  planned,
  effort,
  logs: planned.flatMap((e, i) => {
    // The weight changes each week, so nothing looks stuck by accident.
    const { reps = e.repLow + 1, kg = 20 + i + ago, sets = e.sets } = did[e.exerciseId] ?? {};
    return Array.from({ length: sets }, () => ({ exerciseId: e.exerciseId, reps, weightKg: kg }));
  }),
});
const weeks = (n: number, did: Record<string, Did>, effort: Effort | null = null) => Array.from({ length: n }, (_, i) => session(i * 7, did, effort));
const look = (sessions: Session[], over: Partial<ReviewInput> = {}) =>
  findChanges({ plan, dayId: day.id, profile: me, answers: NO_ANSWERS, sessions, decisions: [], now: NOW, ...over });
const kinds = (sessions: Session[], over: Partial<ReviewInput> = {}) => look(sessions, over).map((f) => `${f.kind} ${f.name}`);
const decided = (over: Partial<Decision>): Decision[] => [{ kind: "short", exerciseId: first.exerciseId, choice: "kept", at: NOW - 7 * DAY, ...over }];

describe("when a change is suggested", () => {
  it("stays quiet after ordinary workouts", () => {
    for (const n of [1, 2, 3, 4, 8]) expect(kinds(weeks(n, {}))).toEqual([]);
    expect(look([])).toEqual([]);
  });
  it("skipped: at 2 in a row, not 1, and only if half the workout was done", () => {
    const skip = { [first.exerciseId]: { sets: 0 } };
    expect(kinds(weeks(1, skip))).toEqual([]);
    expect(kinds([session(0, skip), session(7), session(14, skip)])).toEqual([]);
    expect(kinds(weeks(2, skip))).toEqual([`skipped ${first.name}`]);
    const little = Object.fromEntries(day.exercises.slice(1).map((e) => [e.exerciseId, { sets: 1 }]));
    expect(kinds(weeks(2, { ...skip, ...little }))).not.toContain(`skipped ${first.name}`);
  });
  it("short: at 3 in a row, not 2", () => {
    const short = { [first.exerciseId]: { reps: first.repLow - 1 } };
    expect(kinds(weeks(2, short))).toEqual([]);
    expect(kinds([...weeks(2, short), session(14)])).toEqual([]);
    expect(kinds(weeks(3, short))).toEqual([`short ${first.name}`]);
    expect(look(weeks(3, short))[0].reason).toContain(`${first.repLow - 1}, ${first.repLow - 1} and ${first.repLow - 1} reps`);
  });
  it("fewer sets: at 2 in a row, not 1", () => {
    const fewer = { [first.exerciseId]: { sets: first.sets - 1 } };
    expect(kinds(weeks(1, fewer))).toEqual([]);
    expect(kinds(weeks(2, fewer))).toEqual([`fewer ${first.name}`]);
    expect(look(weeks(2, fewer))[0].options[0].edits).toEqual([{ type: "sets", dayId: day.id, exerciseId: first.exerciseId, sets: first.sets - 1 }]);
  });
  it("stuck: at 4 the same, not 3", () => {
    const same = { [first.exerciseId]: { kg: 40, reps: first.repLow + 1 } };
    expect(kinds(weeks(3, same))).toEqual([]);
    expect(kinds([...weeks(3, same), session(21, { [first.exerciseId]: { kg: 42.5 } })])).toEqual([]);
    expect(kinds(weeks(4, same))).toEqual([`stuck ${first.name}`]);
  });
  it("outgrown: a bodyweight exercise at the top twice, not once", () => {
    const home = profile({ equipment: "none", experience: "intermediate" });
    const p = planFromRules(home, 0);
    const d = p.days.find((x) => x.exercises.some((e) => e.slot === "h_push"))!;
    const ex = d.exercises.find((e) => e.slot === "h_push")!;
    const top = (n: number) => Array.from({ length: n }, (_, i) => session(i * 7, Object.fromEntries(d.exercises.map((e, k) => [e.exerciseId, { kg: null, reps: e === ex ? e.repHigh : e.repLow + ((i + k) % 2) }])), null, d.exercises));
    const run = (n: number) => findChanges({ plan: p, dayId: d.id, profile: home, answers: NO_ANSWERS, sessions: top(n), decisions: [], now: NOW }).map((f) => f.kind);
    expect(run(1)).toEqual([]);
    expect(run(2)).toEqual(["top"]);
  });
  it("too hard: at 2 in a row, and takes a set off the lift furthest short", () => {
    const did = { [second.exerciseId]: { reps: second.repLow - 2 } };
    expect(kinds([session(0, did, "hard"), session(7, {}, "right")])).toEqual([]);
    expect(kinds([session(0, did, "hard")])).toEqual([]);
    expect(kinds([session(0, did, "hard"), session(7, {}, "hard")])).toEqual([`hard ${second.name}`]);
  });
  it("too easy: at 2 in a row, only with every set done, and only under 10 weekly sets", () => {
    const easy = look(weeks(2, {}, "easy"));
    expect(easy.map((f) => f.kind)).toEqual(["easy"]);
    expect(easy[0].options[0].edits[0]).toMatchObject({ type: "sets" });
    expect(kinds(weeks(1, {}, "easy"))).toEqual([]);
    expect(kinds([session(0, { [first.exerciseId]: { sets: 1 } }, "easy"), session(7, {}, "easy")])).toEqual([]);
  });
  it("shows at most 2, with skipped exercises first", () => {
    const did = { [first.exerciseId]: { reps: 1 }, [second.exerciseId]: { sets: 0 }, [day.exercises[2].exerciseId]: { reps: 1 } };
    expect(kinds(weeks(3, did, "hard"))).toEqual([`skipped ${second.name}`, `short ${first.name}`]);
  });
});

describe("what they decided before", () => {
  const short = weeks(8, { [first.exerciseId]: { reps: 1 } });
  it("keeps quiet for 4 weeks about something they kept", () => {
    expect(kinds(short, { decisions: decided({}) })).toEqual([]);
    expect(kinds(short, { decisions: decided({ at: NOW - 27 * DAY }) })).toEqual([]);
    expect(kinds(short, { decisions: decided({ at: NOW - 29 * DAY }) })).toHaveLength(1);
    expect(kinds(short, { decisions: decided({ exerciseId: second.exerciseId }) })).toHaveLength(1);
  });
  it("counts again after an accepted change", () => {
    expect(kinds(short, { decisions: decided({ choice: "accepted", at: NOW - 13 * DAY }) })).toEqual([]);
    expect(kinds(short, { decisions: decided({ choice: "accepted", at: NOW - 15 * DAY }) })).toHaveLength(1);
  });
  it("does the same for how hard it felt", () => {
    const hard = weeks(4, {}, "hard");
    const about = (over: Partial<Decision>) => kinds(hard, { decisions: decided({ kind: "hard", exerciseId: second.exerciseId, ...over }) });
    expect(about({})).toEqual([]);
    expect(about({ choice: "accepted", at: NOW - 3 * DAY })).toEqual([]);
    expect(about({ choice: "accepted", at: NOW - 8 * DAY })).toHaveLength(1);
  });
  it("never silences pain", () => {
    const answers: Answers = { ...NO_ANSWERS, sore: ["knee"] };
    expect(look(weeks(1, {}), { answers, decisions: decided({ kind: "sore", exerciseId: null, at: NOW - DAY }) })).toHaveLength(1);
  });
});

describe("pain and safety", () => {
  const messy = weeks(4, { [first.exerciseId]: { reps: 1 }, [second.exerciseId]: { sets: 0 } }, "hard");
  it("never changes the plan after a red flag, whatever else was said", () => {
    expect(look(messy, { answers: { effort: "easy", sore: ["knee"], elsewhere: true, redFlag: true } })).toEqual([]);
  });
  it("only deals with the pain when something hurts", () => {
    expect(look(messy, { answers: { ...NO_ANSWERS, elsewhere: true } })).toEqual([]);
    expect(look(messy, { answers: { ...NO_ANSWERS, sore: ["knee"] } }).map((f) => f.kind)).toEqual(["sore"]);
  });
  it("has nothing to add for an area already marked as sore", () => {
    const sore = withSore(me, ["knee"]);
    expect(look(messy, { profile: sore, plan: planFromRules(sore, 0), answers: { ...NO_ANSWERS, sore: ["knee"] } })).toEqual([]);
  });
  it("turns a healed area sore again, once", () => {
    const healed = profile({ injuries: [{ area: "knee", status: "healed" }] });
    expect(withSore(healed, ["knee"]).injuries).toEqual([{ area: "knee", status: "sore" }]);
  });
});

describe("every suggestion gives a valid plan", () => {
  it.each([7, 11, 13])("for a large mix of logs, seed %i", (start) => {
    let seed = start;
    const dice = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    const seen = new Set<string>();
    for (let round = 0; round < 500; round++) {
      const equipment = (keys(EQUIPMENT) as Equipment[])[dice(4)];
      const who = profile({ equipment, goal: (keys(GOALS) as Goal[])[dice(3)], experience: (keys(EXPERIENCE) as Experience[])[dice(2)], daysPerWeek: 2 + dice(5), hoursPerDay: HOURS[dice(5)] });
      const week = planFromRules(who, dice(7));
      const d = week.days[dice(week.days.length)];
      const habit = d.exercises.map(() => dice(6));
      const effort = ([null, "easy", "right", "hard"] as const)[dice(4)];
      const sessions = Array.from({ length: 1 + dice(5) }, (_, i) =>
        session(i * 7, Object.fromEntries(d.exercises.map((e, k) => [e.exerciseId, [{}, { sets: 0 }, { reps: 1 }, { sets: 1 }, { kg: 30, reps: e.repLow }, { kg: null, reps: e.repHigh }][habit[k]]])), effort, d.exercises));
      const found = findChanges({ plan: week, dayId: d.id, profile: who, answers: { ...NO_ANSWERS, effort }, sessions, decisions: [], now: NOW });
      expect(found.length).toBeLessThanOrEqual(2);
      found.forEach((f) => seen.add(f.kind));
      const picks = found.map((f) => dice(f.options.length + 1) - 1);
      const out = settle(week, who, found, picks);
      picks.forEach((p, i) => { if (p === -1) expect(out.some((s) => s.id === String(i + 1))).toBe(false); });
      for (const order of [out, [...out].reverse()]) {
        const done = applyAll(week, who, order.flatMap((s) => s.edits));
        if (!done.ok) throw new Error(`${done.error} ${JSON.stringify(order)}`);
        expect(validatePlan(done.plan, who)).toEqual([]);
      }
    }
    expect([...seen].sort()).toEqual(["easy", "fewer", "hard", "short", "skipped", "stuck", "top"]);
  });
});

describe("the note code writes", () => {
  it("says what was logged, and never claims a change", () => {
    expect(plainNote(NO_ANSWERS, session(0), [])).toMatch(/^You logged \d+ sets, and \d+ were planned\. Nothing in your plan needs changing\.$/);
    expect(plainNote({ ...NO_ANSWERS, redFlag: true }, session(0), [])).toBe("Your plan hasn't been changed.");
    expect(plainNote({ ...NO_ANSWERS, elsewhere: true }, session(0), [])).toMatch(/can't tell which exercises/);
  });
});
