import "server-only";
import { randomBytes } from "node:crypto";
import { and, count, eq, gte } from "drizzle-orm";
import { db, dietPlans, plans, profiles, setLogs, targets, user, workouts } from "@/db";
import { auth } from "./auth";
import { burnedBySets, dayBurn, setsIn, shown } from "./coach/calories";
import { nextTarget, type LoggedSet, type NextTarget } from "./coach/progression";
import { addDays, today, weekdayOf } from "./dates";
import { dietFromRules } from "./diet/assemble";
import type { DietPrefs } from "./diet/types";
import { loadType } from "./exercises";
import { planFromRules } from "./plan/assemble";
import { isLowerBody } from "./plan/candidates";
import type { PlannedExercise, SlotId } from "./plan/types";
import type { Profile } from "./profile";

const DEMO: Profile = {
  age: 27, heightCm: 174, weightKg: 72, goal: "muscle", experience: "intermediate", equipment: "gym",
  injuries: [{ area: "ankle", status: "healed" }], injuryNotes: "", daysPerWeek: 4, hoursPerDay: 1, diet: "egg", allergies: "",
};
const DEMO_DIET: DietPrefs = { sex: "man", activity: "sitting", style: "modern", allergens: [], whey: true };
const DEMOS_PER_DAY = 300;
const START_KG: Partial<Record<SlotId, number>> = {
  squat: 70, lunge: 12.5, hinge: 60, glute: 60, h_push: 50, v_push: 15, h_pull: 45, v_pull: 45,
  side_delt: 7.5, rear_delt: 15, biceps: 10, triceps: 20, leg_curl: 30, calves: 40, core: 25,
};

/** Plausible reps for a session. Fixed pattern, so every demo looks the same. */
function perform(ex: PlannedExercise, target: { weightKg: number | null; reps: number }, session: number, index: number): LoggedSet[] {
  const seed = session * 3 + index;
  return Array.from({ length: ex.sets }, (_, set) => {
    const tired = seed % 7 === 5 && set === ex.sets - 1 ? 3 : 0;
    const bonus = seed % 3 === 0 ? 2 : 1;
    const reps = Math.min(ex.repHigh + 1, Math.max(3, target.reps + bonus - tired));
    return { weightKg: target.weightKg, reps };
  });
}

/** One lift in today's workout has kept falling short, so the after-workout review has something to suggest. */
const STRUGGLES = 2;

/** Creates a guest with three weeks of sample history, built by the same rules real users get. */
export async function createDemo(): Promise<void> {
  const start = new Date(`${today()}T00:00:00+05:30`);
  const [{ made }] = await db.select({ made: count() }).from(user).where(and(eq(user.isDemo, true), gte(user.createdAt, start)));
  if (made >= DEMOS_PER_DAY) throw new Error("Too many demo accounts today");

  const tag = randomBytes(6).toString("hex");
  const { user: guest } = await auth.api.signUpEmail({
    body: {
      name: "Demo Guest", firstName: "Demo", lastName: "Guest", username: `demo_${tag}`,
      email: `demo-${tag}@example.com`, password: `${randomBytes(18).toString("base64url")}a1!`,
    },
  });
  const userId = guest.id;
  const now = today();
  const from = addDays(now, -21);
  const content = { ...planFromRules(DEMO, weekdayOf(now)), pickedBy: "sample" as const };

  await db.transaction(async (tx) => {
    await tx.update(user).set({ isDemo: true }).where(eq(user.id, userId));
    await tx.insert(profiles).values({ userId, ...DEMO, dietPrefs: DEMO_DIET });
    await tx.insert(dietPlans).values({ userId, status: "active", content: dietFromRules({ ...DEMO, ...DEMO_DIET }, "sample") });
    const [plan] = await tx.insert(plans).values({ userId, status: "active", content, startDate: from }).returning();

    const best = new Map<string, NextTarget>();
    const last = new Map<string, LoggedSet[]>();
    const workoutRows: (typeof workouts.$inferInsert & { id: string })[] = [];
    const setRows: (typeof setLogs.$inferInsert)[] = [];
    let session = 0;
    for (let d = from; d < now; d = addDays(d, 1)) {
      const day = content.days.find((x) => x.weekday === weekdayOf(d));
      if (!day) continue;
      const id = crypto.randomUUID();
      const startedAt = new Date(`${d}T07:10:00+05:30`);
      const minutes = day.minutes - 4 + (session % 4) * 2;
      const planned = setsIn(day.exercises); // every planned set is logged below
      const burn = shown(burnedBySets(dayBurn(DEMO.weightKg, day.minutes), planned, planned));
      workoutRows.push({
        id, userId, planId: plan.id, dayId: day.id, title: day.title, scheduledFor: d, doneOn: d, status: "done",
        startedAt, finishedAt: new Date(+startedAt + minutes * 60000), minutes, kcalLow: burn.low, kcalHigh: burn.high,
      });
      day.exercises.forEach((ex, i) => {
        const weightKg = loadType(ex.exerciseId) === "bodyweight" ? null : (START_KG[ex.slot] ?? 10);
        const goal = best.get(ex.exerciseId) ?? { weightKg, reps: ex.repLow };
        const short = i === STRUGGLES && day.weekday === weekdayOf(now);
        const sets = perform(ex, goal, session, i).map((s, n, all) => (short ? { ...s, reps: ex.repLow - (n === all.length - 1 ? 2 : 0) } : s));
        sets.forEach((s, n) => setRows.push({ workoutId: id, exerciseId: ex.exerciseId, setNo: n + 1, ...s, via: "tap" }));
        const next = nextTarget({
          repLow: ex.repLow, repHigh: ex.repHigh, plannedSets: ex.sets, unit: ex.unit,
          lowerBody: isLowerBody(ex.slot), sets, previous: last.get(ex.exerciseId),
        });
        if (next) best.set(ex.exerciseId, next);
        last.set(ex.exerciseId, sets);
      });
      session += 1;
    }
    await tx.insert(workouts).values(workoutRows);
    await tx.insert(setLogs).values(setRows);
    await tx.insert(targets).values([...best].map(([exerciseId, t]) => ({ userId, exerciseId, ...t })));
  });
}
