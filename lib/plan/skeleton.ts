import type { RuleId } from "@/data/rules";
import type { Goal, Profile } from "@/lib/profile";
import { candidatesFor, SUBSTITUTES } from "./candidates";
import { SLOTS, type SlotId } from "./types";

export type SkeletonSlot = {
  slot: SlotId;
  sets: number;
  repLow: number;
  repHigh: number;
  restSec: number;
  ruleIds: RuleId[];
};
export type SkeletonDay = {
  id: string;
  title: string;
  weekday: number;
  walkMin: number;
  slots: SkeletonSlot[];
};
export type Skeleton = { days: SkeletonDay[]; restWalkMin: number; notes: string[] };

type Template = { title: string; slots: SlotId[] };

const FULL_A: Template = { title: "Full body A", slots: ["squat", "h_push", "h_pull", "hinge", "core", "side_delt", "biceps", "triceps"] };
const FULL_B: Template = { title: "Full body B", slots: ["hinge", "v_push", "v_pull", "lunge", "h_push", "core", "calves", "triceps"] };
const FULL_C: Template = { title: "Full body C", slots: ["squat", "h_push", "v_pull", "glute", "h_pull", "core", "side_delt", "biceps"] };
const UPPER_A: Template = { title: "Upper body A", slots: ["h_push", "h_pull", "v_push", "v_pull", "biceps", "triceps", "side_delt", "core"] };
const UPPER_B: Template = { title: "Upper body B", slots: ["h_push", "v_pull", "h_push", "h_pull", "side_delt", "biceps", "triceps", "core"] };
const LOWER_A: Template = { title: "Lower body A", slots: ["squat", "hinge", "lunge", "leg_curl", "calves", "core", "glute"] };
const LOWER_B: Template = { title: "Lower body B", slots: ["hinge", "squat", "glute", "leg_curl", "core", "calves", "lunge"] };
const PUSH: Template = { title: "Push", slots: ["h_push", "v_push", "h_push", "side_delt", "triceps", "core"] };
const PULL: Template = { title: "Pull", slots: ["v_pull", "h_pull", "rear_delt", "biceps", "v_pull", "core"] };
const LEGS: Template = { title: "Legs", slots: ["squat", "hinge", "lunge", "leg_curl", "calves", "core"] };

const SPLITS: Record<number, Template[]> = {
  2: [FULL_A, FULL_B],
  3: [FULL_A, FULL_B, FULL_C],
  4: [UPPER_A, LOWER_A, UPPER_B, LOWER_B],
  5: [UPPER_A, LOWER_A, PUSH, PULL, LEGS],
  6: [PUSH, PULL, LEGS, { ...PUSH, title: "Push 2" }, { ...PULL, title: "Pull 2" }, { ...LEGS, title: "Legs 2" }],
};
const SPACING: Record<number, number[]> = {
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 4, 5],
  6: [0, 1, 2, 3, 4, 5],
};
const EXERCISES_FOR_HOURS: Record<string, number> = { "0.5": 4, "0.75": 5, "1": 6, "1.5": 7, "2": 8 };

const REPS: Record<Goal, { compound: [number, number]; isolation: [number, number] }> = {
  muscle: { compound: [6, 10], isolation: [10, 15] },
  fat_loss: { compound: [10, 15], isolation: [12, 15] },
  transformation: { compound: [8, 12], isolation: [10, 15] },
};
const REST: Record<Goal, { compound: number; isolation: number }> = {
  muscle: { compound: 120, isolation: 75 },
  fat_loss: { compound: 90, isolation: 60 },
  transformation: { compound: 105, isolation: 75 },
};

export const WARMUP_MIN = 5;
const SET_SEC = 40;
const SETUP_SEC = 60;
export const exerciseSeconds = (sets: number, restSec: number) => sets * (SET_SEC + restSec) + SETUP_SEC;
export const dayMinutes = (items: { sets: number; restSec: number }[]) =>
  WARMUP_MIN + Math.round(items.reduce((s, x) => s + exerciseSeconds(x.sets, x.restSec), 0) / 60);

const roundUp5 = (n: number) => Math.ceil(n / 5) * 5;

/** Walking minutes that take the week to WHO's 150 (more for fat loss). */
export const walkingTargets = (goal: Goal, trainingDays: number) => {
  const weekly = goal === "fat_loss" ? 200 : 150;
  const onTraining = goal === "fat_loss" && trainingDays >= 5 ? 20 : 15;
  const rest = Math.min(60, roundUp5(Math.max(0, weekly - onTraining * trainingDays) / (7 - trainingDays)));
  return { onTraining, rest };
};

export function buildSkeleton(profile: Profile, firstWeekday: number): Skeleton {
  const { goal, daysPerWeek, hoursPerDay } = profile;
  const notes: string[] = [];
  const budget = hoursPerDay * 60;
  const count = EXERCISES_FOR_HOURS[String(hoursPerDay)] ?? 6;
  const walk = walkingTargets(goal, daysPerWeek);
  const dropped = new Set<SlotId>();

  const days = SPLITS[daysPerWeek].map((template, i): SkeletonDay => {
    const chosen: SlotId[] = [];
    for (const wanted of template.slots) {
      if (chosen.length >= count) break;
      const slot = [wanted, ...(SUBSTITUTES[wanted] ?? [])].find((s) => {
        const repeats = chosen.filter((c) => c === s).length;
        return candidatesFor(s, profile).length > repeats && (s === wanted || !template.slots.includes(s));
      });
      if (slot !== wanted) dropped.add(wanted);
      if (slot) chosen.push(slot);
    }
    // Big lifts first, small ones after, core last.
    const rank = (s: SlotId) => (s === "core" ? 2 : SLOTS[s].kind === "compound" ? 0 : 1);
    const ordered = chosen.map((s, n) => ({ s, n })).sort((a, b) => rank(a.s) - rank(b.s) || a.n - b.n).map((x) => x.s);

    const slots = ordered.map((slot): SkeletonSlot => {
      const kind = SLOTS[slot].kind;
      const [repLow, repHigh] = REPS[goal][kind];
      return {
        slot,
        sets: 2,
        repLow,
        repHigh,
        restSec: REST[goal][kind],
        ruleIds: [
          ...(kind === "compound" ? (["ACSM_ORDER"] as const) : []),
          "ACSM_COVERAGE",
          "ACSM_TWO_SETS",
          "ACSM_RIR",
          "HOUSE_REPS",
          "HOUSE_REST",
          ...(goal === "muscle" ? (["ACSM_VOLUME"] as const) : []),
        ],
      };
    });

    while (slots.length > 3 && dayMinutes(slots) > budget) slots.pop();
    const maxSets = (s: SkeletonSlot) => (goal === "muscle" && SLOTS[s.slot].kind === "compound" ? 4 : 3);
    for (const level of [3, 4]) {
      for (const s of slots) {
        if (s.sets >= level || level > maxSets(s)) continue;
        s.sets += 1;
        if (dayMinutes(slots) > budget) s.sets -= 1;
      }
    }
    return {
      id: `d${i + 1}`,
      title: template.title,
      weekday: (firstWeekday + SPACING[daysPerWeek][i]) % 7,
      walkMin: walk.onTraining,
      slots,
    };
  });

  const sore = profile.injuries.filter((x) => x.status === "sore");
  if (sore.length)
    notes.push(
      "Exercises that load the area you marked as sore are left out. Check with a doctor or physio before training it again.",
    );
  if (dropped.size) {
    const names = [...dropped].map((s) => SLOTS[s].label.toLowerCase()).join(", ");
    notes.push(`No safe match for: ${names}. Another movement takes its place where there is one.`);
  }
  if (profile.age >= 65)
    notes.push("From age 65, add balance practice on 3 days a week if you feel unsteady, such as standing on one leg near a wall.");
  return { days, restWalkMin: walk.rest, notes };
}
