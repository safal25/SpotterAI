import type { Profile } from "@/lib/profile";
import { candidatesFor, isAllowed } from "./candidates";
import { dayMinutes } from "./minutes";
import { SLOTS, type Region, type SlotId, type WorkoutPlan } from "./types";

export const MUSCLES = ["Chest", "Back", "Shoulders", "Quads", "Hamstrings", "Glutes", "Biceps", "Triceps", "Calves", "Core"] as const;
export type Muscle = (typeof MUSCLES)[number];

/** Share of a set each muscle gets. The half counts are our own estimate. */
const WORKS: Record<SlotId, Partial<Record<Muscle, number>>> = {
  squat: { Quads: 1, Glutes: 0.5 },
  lunge: { Quads: 1, Glutes: 0.5 },
  hinge: { Hamstrings: 1, Glutes: 0.5 },
  glute: { Glutes: 1, Hamstrings: 0.5 },
  h_push: { Chest: 1, Triceps: 0.5, Shoulders: 0.5 },
  v_push: { Shoulders: 1, Triceps: 0.5 },
  h_pull: { Back: 1, Biceps: 0.5 },
  v_pull: { Back: 1, Biceps: 0.5 },
  side_delt: { Shoulders: 1 },
  rear_delt: { Shoulders: 1 },
  biceps: { Biceps: 1 },
  triceps: { Triceps: 1 },
  leg_curl: { Hamstrings: 1 },
  calves: { Calves: 1 },
  core: { Core: 1 },
};

/** Movements that mainly train a muscle. */
export const slotsFor = (muscle: Muscle) => (Object.keys(WORKS) as SlotId[]).filter((s) => WORKS[s][muscle] === 1);

export function weeklySets(plan: WorkoutPlan): Record<Muscle, number> {
  const out = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  for (const day of plan.days)
    for (const ex of day.exercises)
      for (const [m, share] of Object.entries(WORKS[ex.slot])) out[m as Muscle] += share * ex.sets;
  return out;
}

const REGIONS: { region: Region; label: string }[] = [
  { region: "upper_push", label: "upper-body push" },
  { region: "upper_pull", label: "upper-body pull" },
  { region: "lower_push", label: "lower-body push" },
  { region: "lower_pull", label: "lower-body pull" },
];

/** Every problem with a plan. An empty list means it can be saved. */
export function validatePlan(plan: WorkoutPlan, profile: Profile): string[] {
  const problems: string[] = [];
  const weekdays = plan.days.map((d) => d.weekday);
  if (plan.days.length < 2) problems.push("The plan needs at least 2 training days a week.");
  if (plan.days.length > 6) problems.push("The plan needs at least 1 rest day a week.");
  if (new Set(weekdays).size !== weekdays.length) problems.push("Two workouts fall on the same day.");
  if (weekdays.some((w) => !Number.isInteger(w) || w < 0 || w > 6)) problems.push("A workout has no valid weekday.");

  for (const day of plan.days) {
    if (day.exercises.length === 0) problems.push(`${day.title} has no exercises.`);
    const ids = day.exercises.map((e) => e.exerciseId);
    if (new Set(ids).size !== ids.length) problems.push(`${day.title} lists the same exercise twice.`);
    for (const ex of day.exercises) {
      if (!isAllowed(ex.exerciseId, ex.slot, profile))
        problems.push(`${ex.name} doesn't fit your equipment, experience or injuries.`);
      if (ex.sets < 2 || ex.sets > 5) problems.push(`${ex.name} should have 2 to 5 sets.`);
      if (ex.repLow < 1 || ex.repLow > ex.repHigh) problems.push(`${ex.name} has an invalid rep range.`);
    }
    const limit = profile.hoursPerDay * 60;
    if (dayMinutes(day.exercises) > limit * 1.1) problems.push(`${day.title} runs over ${limit} minutes.`);
  }

  for (const { region, label } of REGIONS) {
    const slots = (Object.keys(SLOTS) as SlotId[]).filter((s) => SLOTS[s].region === region);
    const possible = slots.some((s) => SLOTS[s].kind === "compound" && candidatesFor(s, profile).length > 0);
    const covered = plan.days.some((d) => d.exercises.some((e) => SLOTS[e.slot].region === region));
    if (possible && !covered) problems.push(`Nothing in the week trains ${label}.`);
  }
  return problems;
}
