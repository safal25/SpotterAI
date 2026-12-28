import "server-only";
import { and, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { db, plans, profiles, reviews, setLogs, workouts } from "@/db";
import { advise } from "./coach/advise";
import type { Answers } from "./coach/answers";
import { applyAll, findChanges, withSore, type Decision, type Session, type Suggestion } from "./coach/review";
import { addDays, today } from "./dates";
import { validatePlan } from "./plan/validate";
import type { Area } from "./profile";
import { getPlan, getProfile, UserError } from "./store";

type ReviewRow = typeof reviews.$inferSelect;
/** What the screen needs. The edits themselves stay on the server. */
export type ReviewView = Pick<ReviewRow, "note" | "pickedBy"> & { answers: Answers; suggestions: Omit<Suggestion, "edits">[] };

const view = ({ effort, sore, elsewhere, redFlag, note, pickedBy, suggestions }: ReviewRow): ReviewView => ({
  answers: { effort, sore, elsewhere, redFlag },
  note,
  pickedBy,
  suggestions: suggestions.map((s) => ({ kind: s.kind, exerciseId: s.exerciseId, name: s.name, reason: s.reason, ruleIds: s.ruleIds, sore: s.sore, changes: s.changes, id: s.id, choice: s.choice, decidedAt: s.decidedAt })),
});

const rowOf = async (workoutId: string): Promise<ReviewRow | null> => (await db.select().from(reviews).where(eq(reviews.workoutId, workoutId)))[0] ?? null;

export async function getReview(workoutId: string): Promise<ReviewView | null> {
  const row = await rowOf(workoutId);
  return row && view(row);
}

/** Enough for 4 sessions of a lift done once a week, 6 days a week. */
const LOOK_BACK = 30;

/** This workout and the ones finished before it, newest first. */
async function sessionsUpTo(userId: string, finishedAt: Date): Promise<Session[]> {
  const rows = await db
    .select({ id: workouts.id, dayId: workouts.dayId, finishedAt: workouts.finishedAt, content: plans.content, effort: reviews.effort })
    .from(workouts)
    .innerJoin(plans, eq(plans.id, workouts.planId))
    .leftJoin(reviews, eq(reviews.workoutId, workouts.id))
    .where(and(eq(workouts.userId, userId), eq(workouts.status, "done"), lte(workouts.finishedAt, finishedAt)))
    .orderBy(desc(workouts.finishedAt))
    .limit(LOOK_BACK);
  const logs = rows.length ? await db.select().from(setLogs).where(inArray(setLogs.workoutId, rows.map((r) => r.id))) : [];
  return rows.map((r) => ({
    at: +r.finishedAt!,
    planned: r.content.days.find((d) => d.id === r.dayId)?.exercises ?? [],
    logs: logs.filter((l) => l.workoutId === r.id),
    effort: r.effort,
  }));
}

async function decisionsOf(userId: string): Promise<Decision[]> {
  const rows = await db.select({ suggestions: reviews.suggestions }).from(reviews).where(eq(reviews.userId, userId)).orderBy(desc(reviews.createdAt)).limit(100);
  return rows.flatMap((r) => r.suggestions).flatMap(({ kind, exerciseId, choice, decidedAt }) => (choice ? [{ kind, exerciseId, choice, at: decidedAt! }] : []));
}

const DECIDED = "You've already answered a suggestion, so this review can't be changed.";

/** Looks at a workout finished today. Asking again replaces the review, until they answer a suggestion. */
export async function reviewWorkout(userId: string, workoutId: string, answers: Answers): Promise<ReviewView> {
  const [[workout], before, plan, profile] = await Promise.all([
    db.select().from(workouts).where(and(eq(workouts.id, workoutId), eq(workouts.userId, userId))),
    rowOf(workoutId),
    getPlan(userId, "active"),
    getProfile(userId),
  ]);
  if (!workout || !plan || !profile || workout.status !== "done" || workout.doneOn !== today()) throw new UserError("You can review a workout on the day you finish it. Refresh the page.");
  if (before?.suggestions.some((s) => s.choice)) throw new UserError(DECIDED);

  const [found, decisions] = await Promise.all([sessionsUpTo(userId, workout.finishedAt!), decisionsOf(userId)]);
  const sessions = found.map((s, i) => (i === 0 ? { ...s, effort: answers.effort } : s));
  const findings = findChanges({ plan: plan.content, dayId: workout.dayId, profile, answers, sessions, decisions, now: Date.now() });
  const advice = await advise(userId, plan.content, profile, answers, sessions[0], findings);
  const values = { ...answers, ...advice, createdAt: new Date() };
  const [row] = await db
    .insert(reviews)
    .values({ workoutId, userId, ...values })
    // A slow second request must not wipe a choice they have made since.
    .onConflictDoUpdate({ target: reviews.workoutId, set: values, setWhere: sql`not jsonb_path_exists(${reviews.suggestions}, '$[*].choice ? (@ != null)')` })
    .returning();
  if (!row) throw new UserError(DECIDED);
  return view(row);
}

/** Accept or keep one suggestion. An accepted change applies from the next workout. */
export async function decide(userId: string, workoutId: string, suggestionId: string, choice: "accepted" | "kept"): Promise<ReviewView> {
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(reviews).where(and(eq(reviews.workoutId, workoutId), eq(reviews.userId, userId))).for("update");
    const one = row?.suggestions.find((s) => s.id === suggestionId);
    if (!one) throw new UserError("That suggestion isn't there any more. Refresh the page.");
    if (one.choice) return view(row); // A double tap
    if (choice === "accepted") await accept(tx, userId, one);
    const suggestions = row.suggestions.map((s) => (s === one ? { ...s, choice, decidedAt: Date.now() } : s));
    const [saved] = await tx.update(reviews).set({ suggestions }).where(eq(reviews.workoutId, workoutId)).returning();
    return view(saved);
  });
}

async function accept(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], userId: string, { edits, sore }: Suggestion) {
  const now = today();
  const mine = await tx.select().from(plans).where(and(eq(plans.userId, userId), inArray(plans.status, ["draft", "active"]))).for("update");
  const [profile] = await tx.select().from(profiles).where(eq(profiles.userId, userId));
  const open = await tx.select({ id: workouts.id }).from(workouts).innerJoin(setLogs, eq(setLogs.workoutId, workouts.id))
    .where(and(eq(workouts.userId, userId), eq(workouts.status, "open"), gte(workouts.scheduledFor, now))).limit(1);
  const active = mine.find((p) => p.status === "active");
  if (!active || !profile) throw new UserError("There's no active plan to change.");
  if (mine.some((p) => p.status === "draft")) throw new UserError("You have plan changes open. Save or discard them on the Workout Plan page first.");
  if (open.length) throw new UserError("You've started another workout. Finish it first.");

  const careful = withSore(profile, sore);
  const done = applyAll(active.content, careful, edits);
  if (!done.ok) throw new UserError(`This no longer fits your plan. ${done.error}`);
  const [problem] = sore.length ? validatePlan(done.plan, careful) : [];
  if (problem) throw new UserError(`This no longer fits your plan. ${problem}`);
  if (sore.length) await tx.update(profiles).set({ injuries: careful.injuries }).where(eq(profiles.userId, userId));
  if (!edits.length) return;

  const used = await tx.select({ on: workouts.scheduledFor }).from(workouts).where(and(eq(workouts.userId, userId), eq(workouts.planId, active.id)));
  if (active.startDate! > now && !used.length) {
    // Already a new version from earlier today, so there is no history to keep.
    await tx.update(plans).set({ content: done.plan }).where(eq(plans.id, active.id));
    return;
  }
  const [begun] = await tx.select({ id: workouts.id }).from(workouts).where(and(eq(workouts.userId, userId), eq(workouts.scheduledFor, now)));
  const start = active.startDate! > now ? active.startDate! : begun ? addDays(now, 1) : now;
  await tx.update(plans).set({ status: "archived", endDate: addDays(start, -1) }).where(eq(plans.id, active.id));
  await tx.insert(plans).values({ userId, status: "active", content: done.plan, startDate: start });
}

/** "It's better now". Exercises that were swapped out stay out until they change the plan. */
export async function markBetter(userId: string, area: Area): Promise<void> {
  await db.transaction(async (tx) => {
    const [profile] = await tx.select({ injuries: profiles.injuries }).from(profiles).where(eq(profiles.userId, userId)).for("update");
    if (!profile) throw new UserError("Refresh the page and try again.");
    await tx
      .update(profiles)
      .set({ injuries: profile.injuries.map((i) => (i.area === area ? { area, status: "healed" as const } : i)) })
      .where(eq(profiles.userId, userId));
  });
}
