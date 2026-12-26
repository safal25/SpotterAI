import type { Profile } from "@/lib/profile";
import { candidatesFor, type Candidate } from "./candidates";
import { buildSkeleton, dayMinutes, type Skeleton, type SkeletonDay, type SkeletonSlot } from "./skeleton";
import { SLOTS, type PlanDay, type PlannedExercise, type SlotId, type WorkoutPlan } from "./types";

export type Pick = { exerciseId: string; reason: string };

const HOLD_RANGE = { repLow: 20, repHigh: 45 };

export function toPlanned(s: SkeletonSlot, c: Candidate, reason: string): PlannedExercise {
  const hold = c.unit === "sec";
  return {
    exerciseId: c.id,
    name: c.exercise.name,
    slot: s.slot,
    sets: s.sets,
    ...(hold ? HOLD_RANGE : { repLow: s.repLow, repHigh: s.repHigh }),
    unit: hold ? "sec" : "reps",
    restSec: s.restSec,
    reason: reason.trim() || defaultReason(s.slot),
    ruleIds: s.ruleIds,
  };
}

/** Used when the model gave no reason. */
const REASONS: Record<SlotId, string> = {
  squat: "Your main leg lift. It works the front of your thighs, with your glutes helping.",
  lunge: "One leg at a time, so your stronger side can't do all the work.",
  hinge: "Trains the back of your legs by pushing your hips back.",
  glute: "Direct work for your glutes, and easy on the knees.",
  h_push: "Your main chest press, with shoulders and triceps helping.",
  v_push: "Pressing overhead builds the shoulders your chest press misses.",
  h_pull: "Rowing works your mid back and balances all the pressing.",
  v_pull: "Pulling down from above works the widest part of your back.",
  side_delt: "Works the side of the shoulder, which presses barely touch.",
  rear_delt: "Works the back of the shoulder, which presses leave out.",
  biceps: "Direct arm work after your back is done.",
  triceps: "Finishes off the muscle your presses already started on.",
  leg_curl: "Bends the knee under load, which hip hinges don't do.",
  calves: "Direct calf work, because the big leg lifts do little for them.",
  core: "Helps you hold your trunk steady in the big lifts.",
};
export const defaultReason = (slot: SlotId) => REASONS[slot];

/** Fills a day, using a pick only when it is allowed for that movement and not already used. */
export function fillDay(day: SkeletonDay, profile: Profile, picks: (Pick | undefined)[]): { day: PlanDay; used: number } {
  const taken = new Set<string>();
  let used = 0;
  const exercises: PlannedExercise[] = [];
  day.slots.forEach((slot, i) => {
    const options = candidatesFor(slot.slot, profile).filter((c) => !taken.has(c.id));
    const pick = picks[i];
    const chosen = options.find((c) => c.id === pick?.exerciseId);
    if (chosen) used += 1;
    const c = chosen ?? options[0];
    if (!c) return;
    taken.add(c.id);
    const planned = toPlanned(slot, c, chosen ? pick!.reason : "");
    if (profile.injuries.some((x) => x.status === "sore")) planned.ruleIds = [...planned.ruleIds, "HOUSE_INJURY"];
    exercises.push(planned);
  });
  return {
    used,
    day: { id: day.id, title: day.title, weekday: day.weekday, walkMin: day.walkMin, minutes: dayMinutes(exercises), exercises },
  };
}

/** Repeated days rotate the default choice so they aren't identical. */
function defaultPicks(skeleton: Skeleton, profile: Profile): (Pick | undefined)[][] {
  const seen = new Map<string, number>();
  return skeleton.days.map((d) =>
    d.slots.map((s) => {
      const n = seen.get(s.slot) ?? 0;
      seen.set(s.slot, n + 1);
      const options = candidatesFor(s.slot, profile).slice(0, SLOTS[s.slot].kind === "compound" ? 3 : 2);
      const c = options[n % Math.max(1, options.length)];
      return c && { exerciseId: c.id, reason: "" };
    }),
  );
}

export function planFromRules(profile: Profile, firstWeekday: number): WorkoutPlan {
  const skeleton = buildSkeleton(profile, firstWeekday);
  const picks = defaultPicks(skeleton, profile);
  return {
    days: skeleton.days.map((d, i) => fillDay(d, profile, picks[i]).day),
    restWalkMin: skeleton.restWalkMin,
    notes: skeleton.notes,
    pickedBy: "rules",
  };
}
