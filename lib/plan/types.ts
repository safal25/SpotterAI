import type { RuleId } from "@/data/rules";

export const SLOTS = {
  squat: { label: "Squat", kind: "compound", region: "lower_push" },
  lunge: { label: "Single leg", kind: "compound", region: "lower_push" },
  hinge: { label: "Hip hinge", kind: "compound", region: "lower_pull" },
  glute: { label: "Glutes", kind: "compound", region: "lower_pull" },
  h_push: { label: "Chest press", kind: "compound", region: "upper_push" },
  v_push: { label: "Overhead press", kind: "compound", region: "upper_push" },
  h_pull: { label: "Row", kind: "compound", region: "upper_pull" },
  v_pull: { label: "Pull down", kind: "compound", region: "upper_pull" },
  side_delt: { label: "Shoulders", kind: "isolation", region: "upper_push" },
  rear_delt: { label: "Rear shoulders", kind: "isolation", region: "upper_pull" },
  biceps: { label: "Biceps", kind: "isolation", region: "upper_pull" },
  triceps: { label: "Triceps", kind: "isolation", region: "upper_push" },
  leg_curl: { label: "Hamstrings", kind: "isolation", region: "lower_pull" },
  calves: { label: "Calves", kind: "isolation", region: "lower_push" },
  core: { label: "Core", kind: "isolation", region: "core" },
} as const;
export type SlotId = keyof typeof SLOTS;
export type Region = (typeof SLOTS)[SlotId]["region"];

export type PlannedExercise = {
  exerciseId: string;
  name: string;
  slot: SlotId;
  sets: number;
  repLow: number;
  repHigh: number;
  unit: "reps" | "sec";
  restSec: number;
  reason: string;
  ruleIds: RuleId[];
};

export type PlanDay = {
  id: string;
  title: string;
  /** 0 = Monday ... 6 = Sunday */
  weekday: number;
  minutes: number;
  /** Easy cardio, such as a brisk walk, on the same day */
  walkMin: number;
  exercises: PlannedExercise[];
};

export type WorkoutPlan = {
  days: PlanDay[];
  restWalkMin: number;
  notes: string[];
  /** Who chose the exercises: the model, code alone when the model was unavailable, or the demo */
  pickedBy: "sarvam-105b" | "rules" | "sample";
};
