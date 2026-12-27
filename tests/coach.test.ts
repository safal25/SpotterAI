import { describe, expect, it } from "vitest";
import { burnedBySets, burnText, dayBurn, sessionMinutes, setsIn, shown } from "@/lib/coach/calories";
import { nextTarget, workingWeight } from "@/lib/coach/progression";
import { computeStreak, nextScheduled, scheduledDates } from "@/lib/coach/streak";
import { addDays, isDate, today, weekdayOf } from "@/lib/dates";
import { passwordProblem, profileSchema } from "@/lib/profile";

const sets = (weightKg: number | null, ...reps: number[]) => reps.map((r) => ({ reps: r, weightKg }));
const base = { repLow: 6, repHigh: 10, plannedSets: 3, unit: "reps" as const, lowerBody: false };

describe("nextTarget", () => {
  it("adds 2.5 kg for upper body and 5 kg for lower body at the top of the range", () => {
    expect(nextTarget({ ...base, sets: sets(60, 10, 10, 10) })).toMatchObject({ weightKg: 62.5, reps: 6, ruleId: "HOUSE_STEP_UP" });
    expect(nextTarget({ ...base, lowerBody: true, sets: sets(80, 10, 11, 10) })).toMatchObject({ weightKg: 85 });
  });
  it("adds a rep inside the range", () => {
    expect(nextTarget({ ...base, sets: sets(60, 9, 8, 8) })).toMatchObject({ weightKg: 60, reps: 9, ruleId: "HOUSE_ADD_REP" });
  });
  it("doesn't add weight when planned sets were missed", () => {
    expect(nextTarget({ ...base, sets: sets(60, 10, 10) })).toMatchObject({ weightKg: 60, ruleId: "HOUSE_ADD_REP" });
  });
  it("repeats the weight after one short session, then drops 10% after two", () => {
    expect(nextTarget({ ...base, sets: sets(60, 8, 6, 5) })).toMatchObject({ weightKg: 60, reps: 6, ruleId: "HOUSE_HOLD" });
    expect(nextTarget({ ...base, sets: sets(60, 6, 5, 5), previous: sets(60, 7, 6, 5) })).toMatchObject({ weightKg: 55, ruleId: "HOUSE_DELOAD" });
  });
  it("doesn't drop the weight if the earlier short session was lighter", () => {
    expect(nextTarget({ ...base, sets: sets(60, 5, 5, 5), previous: sets(55, 5, 5, 5) })).toMatchObject({ ruleId: "HOUSE_HOLD" });
  });
  it("always lowers a light weight on a step back, and never to zero", () => {
    expect(nextTarget({ ...base, sets: sets(5, 4, 4, 4), previous: sets(5, 4, 4, 4) })?.weightKg).toBe(2.5);
    expect(nextTarget({ ...base, sets: sets(2.5, 4, 4, 4), previous: sets(2.5, 4, 4, 4) })?.weightKg).toBe(2.5);
  });
  it("progresses bodyweight reps and timed holds", () => {
    expect(nextTarget({ ...base, sets: sets(null, 10, 10, 10) })).toMatchObject({ weightKg: null, reps: 11 });
    expect(nextTarget({ ...base, unit: "sec", repLow: 20, repHigh: 45, sets: sets(null, 30, 30, 30) })).toMatchObject({ reps: 35 });
  });
  it("ignores warm-up sets at a lighter weight", () => {
    expect(workingWeight([...sets(20, 10), ...sets(60, 10, 10, 10)])).toBe(60);
    expect(nextTarget({ ...base, sets: [...sets(20, 5), ...sets(60, 10, 10, 10)] })).toMatchObject({ weightKg: 62.5 });
  });
  it("gives no target when nothing was logged", () => {
    expect(nextTarget({ ...base, sets: [] })).toBeNull();
  });
});

describe("streak", () => {
  // Mon 7 Dec 2026, training Mon/Wed/Fri
  const periods = [{ weekdays: [0, 2, 4], from: "2026-12-07", to: null }];
  const all = scheduledDates(periods, "2026-12-18");
  it("lists only planned days", () => {
    expect(all).toEqual(["2026-12-07", "2026-12-09", "2026-12-11", "2026-12-14", "2026-12-16", "2026-12-18"]);
  });
  it("isn't broken by rest days or by today's unfinished workout", () => {
    expect(computeStreak(all, new Set(all.slice(0, 5)), "2026-12-18")).toEqual({ current: 5, best: 5, next: 10 });
    expect(computeStreak(all, new Set(all.slice(0, 5)), "2026-12-17").current).toBe(5);
  });
  it("resets after a missed workout and remembers the best run", () => {
    expect(computeStreak(all, new Set(["2026-12-07", "2026-12-09", "2026-12-14"]), "2026-12-15")).toMatchObject({ current: 1, best: 2 });
    expect(computeStreak(all, new Set(all.slice(0, 5)), "2026-12-19").current).toBe(0);
  });
  it("counts a workout done early", () => {
    expect(computeStreak(all.slice(0, 5), new Set([...all.slice(0, 5), "2026-12-18"]), "2026-12-17").current).toBe(6);
  });
  it("uses the old schedule for dates before a plan change", () => {
    const changed = [{ weekdays: [0, 2, 4], from: "2026-12-07", to: "2026-12-13" }, { weekdays: [1], from: "2026-12-14", to: null }];
    expect(scheduledDates(changed, "2026-12-20")).toEqual(["2026-12-07", "2026-12-09", "2026-12-11", "2026-12-15"]);
  });
  it("finds the next training day", () => {
    expect(nextScheduled([0, 2, 4], "2026-12-08")).toBe("2026-12-09");
    expect(nextScheduled([0], "2026-12-08")).toBe("2026-12-14");
  });
});

describe("dates in Indian time", () => {
  it("switches day at midnight IST, not UTC", () => {
    expect(today(new Date("2026-12-26T18:29:59Z"))).toBe("2026-12-26");
    expect(today(new Date("2026-12-26T18:30:00Z"))).toBe("2026-12-27");
  });
  it("handles weekdays, year ends and bad input", () => {
    expect(weekdayOf("2026-12-26")).toBe(5);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(isDate("2026-02-30")).toBe(false);
    expect(isDate("tomorrow")).toBe(false);
  });
});

describe("calories", () => {
  const day = dayBurn(70, 60);
  it("leaves out resting calories: 70 kg for 60 minutes is 175 to 280", () => {
    expect(shown(day)).toEqual({ low: 175, high: 280 });
    expect(dayBurn(70, 0)).toEqual({ low: 0, high: 0 });
  });
  it("counts each set as an equal share", () => {
    expect(shown(burnedBySets(day, 20, 10))).toEqual({ low: 90, high: 140 });
    expect(burnedBySets(day, 20, 20)).toEqual(day);
    expect(shown(burnedBySets(day, 20, 0))).toEqual({ low: 0, high: 0 });
    expect(burnedBySets(day, 0, 3)).toEqual({ low: 0, high: 0 });
  });
  it("stops at 1.5 times the workout", () => {
    expect(burnedBySets(day, 20, 30)).toEqual({ low: 262.5, high: 420 });
    expect(burnedBySets(day, 20, 200)).toEqual({ low: 262.5, high: 420 });
  });
  it("rounds only at the end, so small sets still add up to the day", () => {
    const small = dayBurn(48, 31);
    const parts = Array.from({ length: 13 }, () => burnedBySets(small, 13, 1));
    expect(parts.reduce((n, p) => n + p.low, 0)).toBeCloseTo(small.low);
    expect(shown(burnedBySets(small, 13, 13))).toEqual(shown(small));
  });
  it("shows one number when both ends round to the same", () => {
    expect(burnText({ low: 4, high: 6 })).toBe("5");
    expect(burnText(day)).toBe("175–280");
    expect(setsIn([{ sets: 3 }, { sets: 4 }])).toBe(7);
  });
  it("falls back to the planned time when the clock is unrealistic", () => {
    const t = (min: number) => new Date(Date.UTC(2026, 11, 26, 10, min));
    expect(sessionMinutes(t(0), t(50), 60)).toBe(50);
    expect(sessionMinutes(t(0), t(3), 60)).toBe(60);
    expect(sessionMinutes(t(0), t(600), 60)).toBe(60);
  });
});

describe("sign-up checks", () => {
  it("wants letters, numbers and a special character", () => {
    expect(passwordProblem("short1!")).toMatch(/8 characters/);
    expect(passwordProblem("onlyletters!")).toMatch(/number/);
    expect(passwordProblem("letters123")).toMatch(/special/);
    expect(passwordProblem("12345678!")).toMatch(/letter/);
    expect(passwordProblem("Str0ng!pass")).toBeNull();
  });
  it("only accepts adults", () => {
    expect(profileSchema.shape.age.safeParse(17).success).toBe(false);
    expect(profileSchema.shape.age.safeParse("18").success).toBe(true);
  });
});
