"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, dietPlans, profiles } from "@/db";
import { attempt, type Result } from "@/lib/attempt";
import { requireUser } from "@/lib/auth";
import { UserError } from "@/lib/store";
import { answersSchema, toSave } from "./answers";
import { applyDietEdit, dishOptions } from "./edit";
import { getDiet, getEater } from "./store";
import { DIET_SLOT_IDS, type DietSlot } from "./types";
import { validateDiet } from "./validate";

const isDraftOf = (userId: string) => and(eq(dietPlans.userId, userId), eq(dietPlans.status, "draft"));

export async function saveDietAnswers(input: unknown): Promise<Result> {
  const user = await requireUser();
  return attempt(async () => {
    const values = toSave(answersSchema.parse(input));
    const saved = await db.update(profiles).set(values).where(eq(profiles.userId, user.id)).returning({ id: profiles.userId });
    if (!saved.length) throw new UserError("Answer the workout questions first.");
    // New answers make an unconfirmed plan out of date.
    await db.delete(dietPlans).where(isDraftOf(user.id));
    return {};
  });
}

const draftOf = async (userId: string) => {
  const [plan, who] = await Promise.all([getDiet(userId, "draft"), getEater(userId)]);
  if (!plan || !who?.eater) throw new UserError("There's no draft plan to change. Refresh the page.");
  return { plan, eater: who.eater };
};

const place = z.object({ weekday: z.number().int().min(0).max(6), slot: z.enum(DIET_SLOT_IDS as [DietSlot, ...DietSlot[]]) });

export async function listDishes(input: z.infer<typeof place>): Promise<Result<{ options: { id: string; name: string }[] }>> {
  const user = await requireUser();
  return attempt(async () => {
    const { weekday, slot } = place.parse(input);
    const { plan, eater } = await draftOf(user.id);
    return { options: dishOptions(plan.content, eater, weekday, slot).map(({ id, name }) => ({ id, name })) };
  });
}

export async function swapDish(input: z.infer<typeof place> & { toFoodId: string }): Promise<Result<{ change: string }>> {
  const user = await requireUser();
  return attempt(async () => {
    const edit = place.extend({ toFoodId: z.string().max(60) }).parse(input);
    const { plan, eater } = await draftOf(user.id);
    const done = applyDietEdit(plan.content, eater, { type: "swap", ...edit });
    if (!done.ok) throw new UserError(done.error);
    await db.update(dietPlans).set({ content: done.plan }).where(eq(dietPlans.id, plan.id));
    revalidatePath("/diet");
    return { change: done.change };
  });
}

/** Opens a copy of the current plan for changes. The current one stays until they save. */
export async function startDietRevision(): Promise<Result> {
  const user = await requireUser();
  return attempt(async () => {
    const active = await getDiet(user.id, "active");
    if (!active) throw new UserError("There's no diet plan to change.");
    await db.insert(dietPlans).values({ userId: user.id, status: "draft", content: active.content }).onConflictDoNothing();
    revalidatePath("/diet");
    return {};
  });
}

export async function discardDietDraft(): Promise<Result> {
  const user = await requireUser();
  return attempt(async () => {
    await db.delete(dietPlans).where(isDraftOf(user.id));
    revalidatePath("/diet");
    return {};
  });
}

export async function confirmDiet(): Promise<Result> {
  const user = await requireUser();
  return attempt(async () => {
    const { plan, eater } = await draftOf(user.id);
    const problems = validateDiet(plan.content, eater);
    if (problems.length) throw new UserError(problems[0]);
    await db.transaction(async (tx) => {
      await tx.update(dietPlans).set({ status: "archived" }).where(and(eq(dietPlans.userId, user.id), eq(dietPlans.status, "active")));
      await tx.update(dietPlans).set({ status: "active" }).where(eq(dietPlans.id, plan.id));
    });
    revalidatePath("/diet");
    return {};
  });
}
