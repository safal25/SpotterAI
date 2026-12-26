import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db, dietMessages, dietPlans, profiles } from "@/db";
import type { Eater } from "./types";

export type DietRow = typeof dietPlans.$inferSelect;
type ProfileRow = typeof profiles.$inferSelect;

/** The profile, and everything the diet plan needs once the diet questions are answered. */
export async function getEater(userId: string): Promise<{ profile: ProfileRow; eater: Eater | null } | null> {
  const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId));
  if (!profile) return null;
  return { profile, eater: profile.dietPrefs && { ...profile, ...profile.dietPrefs } };
}

export async function getDiet(userId: string, status: "draft" | "active"): Promise<DietRow | null> {
  const [row] = await db.select().from(dietPlans).where(and(eq(dietPlans.userId, userId), eq(dietPlans.status, status)));
  return row ?? null;
}

export const getDietMessages = (planId: string) =>
  db.select().from(dietMessages).where(eq(dietMessages.planId, planId)).orderBy(asc(dietMessages.createdAt));
