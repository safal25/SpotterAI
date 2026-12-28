import "server-only";
import { and, asc, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { db, planMessages, plans, profiles, setLogs, targets, workouts } from "@/db";
import { isLowerBody } from "./plan/candidates";
import type { PlanDay } from "./plan/types";
import { adjustDay, applyChange, NO_CHANGES, type TodayChange, type TodayChanges } from "./coach/adjust";
import { addBurn, burnedBySets, dayBurn, sessionMinutes, setsIn, shown, type Burn } from "./coach/calories";
import { nextTarget, type LoggedSet } from "./coach/progression";
import { computeStreak, nextScheduled, scheduledDates, type PlanPeriod, type Streak } from "./coach/streak";
import { addDays, today, weekdayOf } from "./dates";
import { loadType } from "./exercises";
import type { Profile } from "./profile";
import type { Expected } from "./voice/entries";

export type PlanRow = typeof plans.$inferSelect;
export type WorkoutRow = typeof workouts.$inferSelect;
export type SetRow = { exerciseId: string; setNo: number; reps: number; weightKg: number | null };
export type TargetRow = typeof targets.$inferSelect;

export async function getProfile(userId: string): Promise<Profile | null> {
  const [row] = await db.select().from(profiles).where(eq(profiles.userId, userId));
  return row ?? null;
}

export async function getPlan(userId: string, status: "draft" | "active"): Promise<PlanRow | null> {
  const [row] = await db.select().from(plans).where(and(eq(plans.userId, userId), eq(plans.status, status)));
  return row ?? null;
}

export const getMessages = (planId: string) =>
  db.select().from(planMessages).where(eq(planMessages.planId, planId)).orderBy(asc(planMessages.createdAt));

/** Where someone belongs right after they log in. */
export async function nextStep(userId: string): Promise<"/onboarding" | "/plan" | "/today"> {
  if (await getPlan(userId, "active")) return "/today";
  return (await getProfile(userId)) ? "/plan" : "/onboarding";
}

const startedPlans = (userId: string) =>
  db.select().from(plans).where(and(eq(plans.userId, userId), isNotNull(plans.startDate))).orderBy(desc(plans.startDate), desc(plans.createdAt));

/** The plan that applies on a date. After a plan change, that can still be the old one. */
const inForce = (rows: PlanRow[], date: string) =>
  rows.find((p) => p.startDate! <= date && (!p.endDate || p.endDate >= date));

const periodsOf = (rows: PlanRow[]): PlanPeriod[] =>
  rows.map((p) => ({ weekdays: p.content.days.map((d) => d.weekday), from: p.startDate!, to: p.endDate }));

export type Slot = { plan: PlanRow; day: PlanDay; scheduledFor: string };

function slotOn(rows: PlanRow[], date: string): Slot | null {
  const plan = inForce(rows, date);
  const day = plan?.content.days.find((d) => d.weekday === weekdayOf(date));
  return plan && day ? { plan, day, scheduledFor: date } : null;
}

function nextSlot(rows: PlanRow[], after: string): Slot | null {
  const plan = rows.find((p) => p.status === "active");
  if (!plan) return null;
  const from = plan.startDate! > after ? plan.startDate! : addDays(after, 1);
  return slotOn(rows, nextScheduled(plan.content.days.map((d) => d.weekday), from));
}

export type Today = {
  date: string;
  streak: Streak;
  /** Today's planned workout, or null on a rest day */
  slot: Slot | null;
  next: Slot | null;
  restWalkMin: number;
  /** What the screen shows: today's workout, or the next one if started early */
  open: { slot: Slot; workout: WorkoutRow | null; logs: SetRow[]; changes: TodayChanges; last: Record<string, SetRow[]>; targets: Record<string, TargetRow> } | null;
  doneToday: WorkoutRow | null;
  /** Extra calories from every workout finished today, or null if there are none */
  burnedToday: Burn | null;
  /** How many workouts were finished today */
  finishedToday: number;
};

export async function getToday(userId: string, early = false): Promise<Today | null> {
  const date = today();
  const rows = await startedPlans(userId);
  if (!rows.length) return null;
  const history = await db.select().from(workouts).where(eq(workouts.userId, userId));
  const done = history.filter((w) => w.status === "done");
  const slot = slotOn(rows, date);
  let next = nextSlot(rows, date);
  // If the next workout was already done early, look past it.
  for (let i = 0; i < 7 && next && done.some((w) => w.scheduledFor === next!.scheduledFor); i++)
    next = nextSlot(rows, next.scheduledFor);

  const finished = done.filter((w) => w.doneOn === date).sort((a, b) => +b.finishedAt! - +a.finishedAt!);
  const pending = slot && !done.some((w) => w.scheduledFor === date) ? slot : null;
  const startedEarly = next && history.some((w) => w.status === "open" && w.scheduledFor === next!.scheduledFor);
  const chosen = pending ?? (early || startedEarly ? next : null);

  return {
    date,
    slot,
    next,
    doneToday: finished[0] ?? null,
    finishedToday: finished.length,
    burnedToday: finished.length ? finished.map((w) => ({ low: w.kcalLow ?? 0, high: w.kcalHigh ?? 0 })).reduce(addBurn) : null,
    restWalkMin: (inForce(rows, date) ?? rows[0]).content.restWalkMin,
    streak: computeStreak(scheduledDates(periodsOf(rows), date), new Set(done.map((w) => w.scheduledFor)), date),
    open: chosen && (await openSlot(userId, chosen, history)),
  };
}

async function openSlot(userId: string, slot: Slot, history: WorkoutRow[]) {
  const ids = slot.day.exercises.map((e) => e.exerciseId);
  const workout = history.find((w) => w.scheduledFor === slot.scheduledFor) ?? null;
  const [logs, sessions, goals] = await Promise.all([
    workout ? logsOf(workout.id) : Promise.resolve([]),
    recentSessions(userId, ids, 1),
    db.select().from(targets).where(and(eq(targets.userId, userId), inArray(targets.exerciseId, ids))),
  ]);
  return {
    slot,
    workout,
    logs,
    changes: workout?.todayChanges ?? NO_CHANGES,
    last: Object.fromEntries(ids.map((id) => [id, sessions.get(id)?.[0] ?? []])),
    targets: Object.fromEntries(goals.map((t) => [t.exerciseId, t])),
  };
}

type Db = Pick<typeof db, "select" | "insert" | "update" | "delete">;

export const logsOf = (workoutId: string, on: Db = db): Promise<SetRow[]> =>
  on
    .select({ exerciseId: setLogs.exerciseId, setNo: setLogs.setNo, reps: setLogs.reps, weightKg: setLogs.weightKg })
    .from(setLogs)
    .where(eq(setLogs.workoutId, workoutId))
    .orderBy(asc(setLogs.exerciseId), asc(setLogs.setNo));

/** The latest finished sessions for each exercise, newest first. */
async function recentSessions(userId: string, ids: string[], count: number): Promise<Map<string, SetRow[][]>> {
  const out = new Map<string, SetRow[][]>();
  if (!ids.length) return out;
  const rows = await db
    .select({
      workoutId: setLogs.workoutId, exerciseId: setLogs.exerciseId, setNo: setLogs.setNo, reps: setLogs.reps, weightKg: setLogs.weightKg,
    })
    .from(setLogs)
    .innerJoin(workouts, eq(workouts.id, setLogs.workoutId))
    .where(and(eq(workouts.userId, userId), eq(workouts.status, "done"), inArray(setLogs.exerciseId, ids)))
    .orderBy(desc(workouts.finishedAt), asc(setLogs.setNo));
  const current = new Map<string, string>();
  for (const { workoutId, ...set } of rows) {
    const sessions = out.get(set.exerciseId) ?? [];
    if (current.get(set.exerciseId) !== workoutId) {
      if (sessions.length >= count) continue;
      sessions.push([]);
      current.set(set.exerciseId, workoutId);
    }
    sessions.at(-1)!.push(set);
    out.set(set.exerciseId, sessions);
  }
  return out;
}

export class UserError extends Error {}

/** Finds the workout someone may log against now: today's, or the next one if they start early. */
export async function loggableSlot(userId: string, scheduledFor: string): Promise<Slot> {
  const rows = await startedPlans(userId);
  const date = today();
  const slot = [slotOn(rows, date), nextSlot(rows, date)].find((s) => s?.scheduledFor === scheduledFor);
  if (!slot) throw new UserError("That workout isn't open any more. Refresh to see today's plan.");
  return slot;
}

async function ensureWorkout(userId: string, slot: Slot): Promise<WorkoutRow> {
  await db
    .insert(workouts)
    .values({ userId, planId: slot.plan.id, dayId: slot.day.id, title: slot.day.title, scheduledFor: slot.scheduledFor })
    .onConflictDoNothing({ target: [workouts.userId, workouts.scheduledFor] });
  const [row] = await db
    .select()
    .from(workouts)
    .where(and(eq(workouts.userId, userId), eq(workouts.scheduledFor, slot.scheduledFor)));
  if (row.status === "done") throw new UserError("You've already finished this workout.");
  return row;
}

export type NewSet = { exerciseId: string; setNo?: number; reps: number; weightKg: number | null };

/** What's logged and changed so far in an open workout. */
export type Progress = { logs: SetRow[]; changes: TodayChanges };

/** Runs one change to an open workout at a time: all of it is saved, or none. */
async function inWorkout(userId: string, slot: Slot, run: (tx: Db, workout: WorkoutRow) => Promise<void>): Promise<Progress> {
  const { id } = await ensureWorkout(userId, slot);
  return db.transaction(async (tx) => {
    const [workout] = await tx.select().from(workouts).where(eq(workouts.id, id)).for("update");
    if (workout.status === "done") throw new UserError("You've already finished this workout.");
    await run(tx, workout);
    const [{ changes }] = await tx.select({ changes: workouts.todayChanges }).from(workouts).where(eq(workouts.id, id));
    return { logs: await logsOf(id, tx), changes: changes ?? NO_CHANGES };
  });
}

/** Saves sets. Without a set number, a set goes after the ones already logged. */
export async function saveSets(userId: string, scheduledFor: string, sets: NewSet[], via: "tap" | "voice"): Promise<Progress> {
  const slot = await loggableSlot(userId, scheduledFor);
  const allowed = new Set(slot.day.exercises.map((e) => e.exerciseId));
  if (sets.some((s) => !allowed.has(s.exerciseId))) throw new UserError("That exercise isn't in this workout.");
  return inWorkout(userId, slot, async (tx, workout) => {
    const nextNo = new Map<string, number>();
    for (const l of await logsOf(workout.id, tx)) nextNo.set(l.exerciseId, Math.max(nextNo.get(l.exerciseId) ?? 0, l.setNo));
    for (const s of sets) {
      const setNo = s.setNo ?? (nextNo.get(s.exerciseId) ?? 0) + 1;
      nextNo.set(s.exerciseId, Math.max(nextNo.get(s.exerciseId) ?? 0, setNo));
      const values = { reps: s.reps, weightKg: s.weightKg || null, via };
      await tx
        .insert(setLogs)
        .values({ workoutId: workout.id, exerciseId: s.exerciseId, setNo, ...values })
        .onConflictDoUpdate({ target: [setLogs.workoutId, setLogs.exerciseId, setLogs.setNo], set: values });
    }
    // Logging a removed exercise brings it back.
    const changes = workout.todayChanges;
    if (changes?.removed.some((id) => nextNo.has(id)))
      await tx.update(workouts).set({ todayChanges: { ...changes, removed: changes.removed.filter((id) => !nextNo.has(id)) } }).where(eq(workouts.id, workout.id));
  });
}

/** Undoes one set, or every set of the exercise if no number is given. */
export const removeSets = async (userId: string, scheduledFor: string, exerciseId: string, setNo?: number): Promise<Progress> =>
  inWorkout(userId, await loggableSlot(userId, scheduledFor), async (tx, workout) => {
    await tx
      .delete(setLogs)
      .where(and(eq(setLogs.workoutId, workout.id), eq(setLogs.exerciseId, exerciseId), setNo === undefined ? undefined : eq(setLogs.setNo, setNo)));
  });

/** Changes this workout only. The plan stays as it is. */
export async function changeWorkout(userId: string, scheduledFor: string, change: TodayChange): Promise<Progress> {
  const slot = await loggableSlot(userId, scheduledFor);
  return inWorkout(userId, slot, async (tx, workout) => {
    const done = applyChange(slot.day.exercises, await logsOf(workout.id, tx), workout.todayChanges ?? NO_CHANGES, change);
    if (!done.ok) throw new UserError(done.error);
    await tx.update(workouts).set({ todayChanges: done.changes }).where(eq(workouts.id, workout.id));
  });
}

const plain = (sets: SetRow[]): LoggedSet[] => sets.map(({ reps, weightKg }) => ({ reps, weightKg }));

/** Closes the workout, works out the next targets and estimates calories. */
export async function finishWorkout(userId: string, scheduledFor: string): Promise<void> {
  const slot = await loggableSlot(userId, scheduledFor);
  const [workout, profile] = await Promise.all([ensureWorkout(userId, slot), getProfile(userId)]);
  const logs = await logsOf(workout.id);
  if (!logs.length) throw new UserError("Log at least one set before you finish.");
  const before = await recentSessions(userId, slot.day.exercises.map((e) => e.exerciseId), 1);
  const finishedAt = new Date();
  const minutes = sessionMinutes(workout.startedAt, finishedAt, adjustDay(slot.day.exercises, workout.todayChanges).minutes);
  // The same sum as the counter on screen, so the number doesn't jump at the end.
  const burn = shown(burnedBySets(dayBurn(profile!.weightKg, slot.day.minutes), setsIn(slot.day.exercises), logs.length));

  const goals = slot.day.exercises.flatMap((ex) => {
    const target = nextTarget({
      repLow: ex.repLow,
      repHigh: ex.repHigh,
      plannedSets: ex.sets, // The plan's, so doing fewer sets today can't raise the target.
      unit: ex.unit,
      lowerBody: isLowerBody(ex.slot),
      sets: plain(logs.filter((l) => l.exerciseId === ex.exerciseId)),
      previous: plain(before.get(ex.exerciseId)?.[0] ?? []),
    });
    return target ? [{ exerciseId: ex.exerciseId, set: { ...target, updatedAt: finishedAt } }] : [];
  });

  await db.transaction(async (tx) => {
    const closed = await tx
      .update(workouts)
      .set({ status: "done", finishedAt, doneOn: today(finishedAt), minutes, kcalLow: burn.low, kcalHigh: burn.high })
      .where(and(eq(workouts.id, workout.id), eq(workouts.status, "open")))
      .returning({ id: workouts.id });
    if (!closed.length) return; // A double tap already finished it.
    for (const { exerciseId, set } of goals)
      await tx
        .insert(targets)
        .values({ userId, exerciseId, ...set })
        .onConflictDoUpdate({ target: [targets.userId, targets.exerciseId], set });
  });
}

/** The weight each lift should be near, used to catch misheard numbers. */
export async function expectedFor(userId: string, day: PlanDay): Promise<Expected[]> {
  const ids = day.exercises.map((e) => e.exerciseId);
  const goals = await db
    .select({ exerciseId: targets.exerciseId, weightKg: targets.weightKg })
    .from(targets)
    .where(and(eq(targets.userId, userId), inArray(targets.exerciseId, ids)));
  return day.exercises.map(({ exerciseId, name, unit }) => ({
    exerciseId,
    name,
    unit,
    weightKg: goals.find((g) => g.exerciseId === exerciseId)?.weightKg ?? null,
    barbell: loadType(exerciseId) === "barbell",
  }));
}

/** What to show once a workout is finished. */
export async function getSummary(userId: string, workout: WorkoutRow) {
  const [logs, [plan]] = await Promise.all([
    logsOf(workout.id),
    db.select().from(plans).where(eq(plans.id, workout.planId)),
  ]);
  const day = plan.content.days.find((d) => d.id === workout.dayId);
  const ids = [...new Set(logs.map((l) => l.exerciseId))];
  const goals = ids.length
    ? await db.select().from(targets).where(and(eq(targets.userId, userId), inArray(targets.exerciseId, ids)))
    : [];
  const planned = day?.exercises ?? [];
  return {
    items: planned
      .filter((e) => ids.includes(e.exerciseId))
      .map((e) => ({ exercise: e, sets: logs.filter((l) => l.exerciseId === e.exerciseId), target: goals.find((t) => t.exerciseId === e.exerciseId) ?? null })),
    removed: adjustDay(planned, workout.todayChanges).removed.map((e) => e.name),
  };
}
