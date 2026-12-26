"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, plans, profiles, workouts } from "@/db";
import { requireUser } from "./auth";
import { addDays, isDate, today } from "./dates";
import { createDemo } from "./demo";
import { applyEdit, alternatives, type Edit } from "./plan/edit";
import { validatePlan } from "./plan/validate";
import { profileSchema } from "./profile";
import { finishWorkout, getPlan, getProfile, removeSet, saveSets, UserError, type SetRow } from "./store";
import { getExercise } from "./exercises";
import { spokenReply } from "./voice/entries";
import { loggableSlot } from "./store";

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

/** Turns expected problems into messages, and hides unexpected ones. */
async function attempt<T extends object>(run: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, ...(await run()) };
  } catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.message };
    if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Check what you entered." };
    console.error(e);
    return { ok: false, error: "That didn't save. Check your connection and try again." };
  }
}

export async function startDemo() {
  let to = "/today";
  try {
    await createDemo();
  } catch (e) {
    console.error("demo failed:", e);
    to = "/?demo=busy";
  }
  redirect(to);
}

export async function saveProfile(input: unknown): Promise<Result> {
  const user = await requireUser();
  return attempt(async () => {
    const values = profileSchema.parse(input);
    await db.insert(profiles).values({ userId: user.id, ...values }).onConflictDoUpdate({ target: profiles.userId, set: values });
    // A new profile makes any unconfirmed plan out of date.
    await db.delete(plans).where(and(eq(plans.userId, user.id), eq(plans.status, "draft")));
    return {};
  });
}

const draftOf = async (userId: string) => {
  const [plan, profile] = await Promise.all([getPlan(userId, "draft"), getProfile(userId)]);
  if (!plan || !profile) throw new UserError("There's no draft plan to change. Refresh the page.");
  return { plan, profile };
};

export async function listSwaps(dayId: string, exerciseId: string) {
  const user = await requireUser();
  return attempt(async () => {
    const { plan, profile } = await draftOf(user.id);
    return { options: alternatives(plan.content, profile, dayId, exerciseId) };
  });
}

const editSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("swap"), dayId: z.string(), exerciseId: z.string(), toExerciseId: z.string() }),
  z.object({ type: z.literal("move"), dayId: z.string(), weekday: z.number().int().min(0).max(6) }),
  z.object({ type: z.literal("sets"), dayId: z.string(), exerciseId: z.string(), sets: z.number().int() }),
  z.object({ type: z.literal("remove"), dayId: z.string(), exerciseId: z.string() }),
]);

export async function editDraft(input: Edit) {
  const user = await requireUser();
  return attempt(async () => {
    const edit = editSchema.parse(input);
    const { plan, profile } = await draftOf(user.id);
    const done = applyEdit(plan.content, profile, edit);
    if (!done.ok) throw new UserError(done.error);
    await db.update(plans).set({ content: done.plan }).where(eq(plans.id, plan.id));
    revalidatePath("/plan");
    return { change: done.change };
  });
}

/** Opens a copy of the current plan for changes. The current one stays in use until confirmed. */
export async function startRevision(): Promise<Result> {
  const user = await requireUser();
  return attempt(async () => {
    const active = await getPlan(user.id, "active");
    if (!active) throw new UserError("There's no active plan to change.");
    await db.insert(plans).values({ userId: user.id, status: "draft", content: active.content }).onConflictDoNothing();
    revalidatePath("/plan");
    return {};
  });
}

export async function discardDraft(): Promise<Result> {
  const user = await requireUser();
  return attempt(async () => {
    await db.delete(plans).where(and(eq(plans.userId, user.id), eq(plans.status, "draft")));
    revalidatePath("/plan");
    return {};
  });
}

export async function confirmPlan(startDate: string): Promise<Result> {
  const user = await requireUser();
  return attempt(async () => {
    const { plan, profile } = await draftOf(user.id);
    const now = today();
    const problems = validatePlan(plan.content, profile);
    if (problems.length) throw new UserError(problems[0]);
    const active = await getPlan(user.id, "active");
    let start = startDate;
    if (active) {
      // Changes apply from today, or tomorrow if today's workout has been started.
      const [begun] = await db
        .select({ id: workouts.id })
        .from(workouts)
        .where(and(eq(workouts.userId, user.id), eq(workouts.scheduledFor, now)));
      start = begun ? addDays(now, 1) : now;
    } else if (!isDate(start) || start < now || start > addDays(now, 60)) {
      throw new UserError("Pick a start date between today and 60 days from now.");
    }
    await db.transaction(async (tx) => {
      if (active) await tx.update(plans).set({ status: "archived", endDate: addDays(start, -1) }).where(eq(plans.id, active.id));
      await tx.update(plans).set({ status: "active", startDate: start }).where(eq(plans.id, plan.id));
    });
    revalidatePath("/", "layout");
    return {};
  });
}

const setInput = z.object({
  exerciseId: z.string().max(120),
  setNo: z.number().int().min(1).max(12).optional(),
  reps: z.number("Enter the reps").int("Reps must be a whole number").min(1, "Enter at least 1 rep").max(600, "Check the reps"),
  weightKg: z.number("Enter the weight").min(0, "Weight can't be below 0").max(500, "Check the weight").nullable(),
});
const slotDate = z.string().refine(isDate, "Refresh the page and try again.");

export async function logSet(scheduledFor: string, input: z.infer<typeof setInput>): Promise<Result<{ logs: SetRow[] }>> {
  const user = await requireUser();
  return attempt(async () => ({
    logs: await saveSets(user.id, slotDate.parse(scheduledFor), [setInput.parse(input)], "tap"),
  }));
}

export async function deleteSet(scheduledFor: string, exerciseId: string, setNo: number): Promise<Result<{ logs: SetRow[] }>> {
  const user = await requireUser();
  return attempt(async () => ({ logs: await removeSet(user.id, slotDate.parse(scheduledFor), exerciseId, setNo) }));
}

const voiceInput = z
  .array(z.object({ exerciseId: z.string(), sets: z.array(setInput.pick({ reps: true, weightKg: true })).min(1).max(10) }))
  .min(1)
  .max(10);

export async function saveVoice(scheduledFor: string, input: z.infer<typeof voiceInput>): Promise<Result<{ logs: SetRow[]; reply: string }>> {
  const user = await requireUser();
  return attempt(async () => {
    const entries = voiceInput.parse(input);
    const date = slotDate.parse(scheduledFor);
    const { day } = await loggableSlot(user.id, date);
    const logs = await saveSets(user.id, date, entries.flatMap((e) => e.sets.map((s) => ({ exerciseId: e.exerciseId, ...s }))), "voice");
    const planned = (id: string) => day.exercises.find((e) => e.exerciseId === id);
    const next = day.exercises
      .map((e) => ({ name: e.name, left: e.sets - logs.filter((l) => l.exerciseId === e.exerciseId).length }))
      .find((e) => e.left > 0);
    return {
      logs,
      reply: spokenReply(
        entries.map((e) => ({
          name: planned(e.exerciseId)?.name ?? getExercise(e.exerciseId)?.name ?? "Exercise",
          unit: planned(e.exerciseId)?.unit ?? "reps",
          sets: e.sets,
        })),
        next ?? null,
      ),
    };
  });
}

export async function finishToday(scheduledFor: string): Promise<Result> {
  const user = await requireUser();
  return attempt(async () => {
    await finishWorkout(user.id, slotDate.parse(scheduledFor));
    revalidatePath("/today");
    return {};
  });
}
