import { sql } from "drizzle-orm";
import {
  boolean, date, index, integer, jsonb, pgTable, primaryKey, real, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";
import type { RuleId } from "@/data/rules";
import type { TodayChanges } from "@/lib/coach/adjust";
import type { Effort } from "@/lib/coach/answers";
import type { Suggestion } from "@/lib/coach/review";
import type { DietPlan, DietPrefs } from "@/lib/diet/types";
import type { WorkoutPlan } from "@/lib/plan/types";
import type { Area, Diet, Equipment, Experience, Goal, Profile } from "@/lib/profile";

const at = (name: string) => timestamp(name, { withTimezone: true });
const created = () => at("created_at").notNull().defaultNow();

// Login tables, in the shape Better Auth expects.
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  username: text("username").unique(),
  displayUsername: text("display_username"),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  phone: text("phone"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: created(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});
export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    token: text("token").notNull().unique(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    expiresAt: at("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: created(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [index("session_user").on(t.userId)],
);
export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: at("access_token_expires_at"),
    refreshTokenExpiresAt: at("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: created(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [index("account_user").on(t.userId)],
);
export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: at("expires_at").notNull(),
  createdAt: created(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});

const owner = () => text("user_id").notNull().references(() => user.id, { onDelete: "cascade" });

export const profiles = pgTable("profiles", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  age: integer("age").notNull(),
  heightCm: real("height_cm").notNull(),
  weightKg: real("weight_kg").notNull(),
  goal: text("goal").$type<Goal>().notNull(),
  experience: text("experience").$type<Experience>().notNull(),
  equipment: text("equipment").$type<Equipment>().notNull(),
  injuries: jsonb("injuries").$type<Profile["injuries"]>().notNull().default([]),
  injuryNotes: text("injury_notes").notNull().default(""),
  daysPerWeek: integer("days_per_week").notNull(),
  hoursPerDay: real("hours_per_day").notNull(),
  diet: text("diet").$type<Diet>().notNull(),
  allergies: text("allergies").notNull().default(""),
  /** Answers from the diet questions. Empty until someone asks for a diet plan. */
  dietPrefs: jsonb("diet_prefs").$type<DietPrefs>(),
  createdAt: created(),
});

export const plans = pgTable(
  "plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    status: text("status").$type<"draft" | "active" | "archived">().notNull(),
    content: jsonb("content").$type<WorkoutPlan>().notNull(),
    startDate: date("start_date"),
    endDate: date("end_date"),
    createdAt: created(),
  },
  (t) => [
    uniqueIndex("one_draft_per_user").on(t.userId).where(sql`${t.status} = 'draft'`),
    uniqueIndex("one_active_per_user").on(t.userId).where(sql`${t.status} = 'active'`),
  ],
);

export const planMessages = pgTable(
  "plan_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id").notNull().references(() => plans.id, { onDelete: "cascade" }),
    role: text("role").$type<"user" | "assistant">().notNull(),
    content: text("content").notNull(),
    changes: jsonb("changes").$type<string[]>().notNull().default([]),
    createdAt: created(),
  },
  (t) => [index("messages_by_plan").on(t.planId, t.createdAt)],
);

export const dietPlans = pgTable(
  "diet_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    status: text("status").$type<"draft" | "active" | "archived">().notNull(),
    content: jsonb("content").$type<DietPlan>().notNull(),
    createdAt: created(),
  },
  (t) => [
    uniqueIndex("one_diet_draft_per_user").on(t.userId).where(sql`${t.status} = 'draft'`),
    uniqueIndex("one_active_diet_per_user").on(t.userId).where(sql`${t.status} = 'active'`),
  ],
);

export const dietMessages = pgTable(
  "diet_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id").notNull().references(() => dietPlans.id, { onDelete: "cascade" }),
    role: text("role").$type<"user" | "assistant">().notNull(),
    content: text("content").notNull(),
    changes: jsonb("changes").$type<string[]>().notNull().default([]),
    createdAt: created(),
  },
  (t) => [index("messages_by_diet_plan").on(t.planId, t.createdAt)],
);

export const workouts = pgTable(
  "workouts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    planId: uuid("plan_id").notNull().references(() => plans.id, { onDelete: "cascade" }),
    dayId: text("day_id").notNull(),
    title: text("title").notNull(),
    /** The planned date this workout counts for. It can be done on a different day. */
    scheduledFor: date("scheduled_for").notNull(),
    doneOn: date("done_on"),
    status: text("status").$type<"open" | "done">().notNull().default("open"),
    startedAt: at("started_at").notNull().defaultNow(),
    finishedAt: at("finished_at"),
    minutes: integer("minutes"),
    kcalLow: integer("kcal_low"),
    kcalHigh: integer("kcal_high"),
    /** Sets and exercises changed for this workout only. Empty if it follows the plan. */
    todayChanges: jsonb("today_changes").$type<TodayChanges>(),
  },
  (t) => [uniqueIndex("one_workout_per_slot").on(t.userId, t.scheduledFor)],
);

export const setLogs = pgTable(
  "set_logs",
  {
    workoutId: uuid("workout_id").notNull().references(() => workouts.id, { onDelete: "cascade" }),
    exerciseId: text("exercise_id").notNull(),
    setNo: integer("set_no").notNull(),
    reps: integer("reps").notNull(),
    weightKg: real("weight_kg"),
    via: text("via").$type<"tap" | "voice">().notNull(),
    createdAt: created(),
  },
  (t) => [primaryKey({ columns: [t.workoutId, t.exerciseId, t.setNo] })],
);

export const targets = pgTable(
  "targets",
  {
    userId: owner(),
    exerciseId: text("exercise_id").notNull(),
    weightKg: real("weight_kg"),
    reps: integer("reps").notNull(),
    ruleId: text("rule_id").$type<RuleId>().notNull(),
    reason: text("reason").notNull(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.exerciseId] })],
);

/** The after-workout review: their answers, what was suggested and what they chose. Never their words or the recording. */
export const reviews = pgTable(
  "reviews",
  {
    workoutId: uuid("workout_id").primaryKey().references(() => workouts.id, { onDelete: "cascade" }),
    userId: owner(),
    effort: text("effort").$type<Effort>(),
    sore: jsonb("sore").$type<Area[]>().notNull().default([]),
    elsewhere: boolean("elsewhere").notNull().default(false),
    redFlag: boolean("red_flag").notNull().default(false),
    note: text("note").notNull(),
    suggestions: jsonb("suggestions").$type<Suggestion[]>().notNull().default([]),
    /** rules: the model wasn't available. code: there was nothing to pick from. */
    pickedBy: text("picked_by").$type<"sarvam-105b" | "rules" | "code">().notNull(),
    createdAt: created(),
  },
  (t) => [index("reviews_by_user").on(t.userId, t.createdAt)],
);

/** Daily count of Sarvam calls per user, to protect the shared credit balance. */
export const aiUsage = pgTable(
  "ai_usage",
  { userId: owner(), day: date("day").notNull(), calls: integer("calls").notNull().default(0) },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);
