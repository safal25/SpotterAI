import type { Profile } from "@/lib/profile";
import { candidatesFor, type Candidate } from "./candidates";
import { dayMinutes } from "./minutes";
import { buildSkeleton, type Skeleton, type SkeletonDay, type SkeletonSlot } from "./skeleton";
import { reasonFor } from "./reasons";
import { SLOTS, type PlanDay, type PlannedExercise, type WorkoutPlan } from "./types";

const HOLD_RANGE = { repLow: 20, repHigh: 45 };

export function toPlanned(s: SkeletonSlot, c: Candidate, profile: Profile): PlannedExercise {
  const hold = c.unit === "sec";
  return {
    exerciseId: c.id,
    name: c.exercise.name,
    slot: s.slot,
    sets: s.sets,
    ...(hold ? HOLD_RANGE : { repLow: s.repLow, repHigh: s.repHigh }),
    unit: hold ? "sec" : "reps",
    restSec: s.restSec,
    reason: reasonFor(c.id, s.slot, profile),
    ruleIds: s.ruleIds,
  };
}

/** Fills a day, using a pick only when it is allowed for that movement and not already used. */
export function fillDay(day: SkeletonDay, profile: Profile, picks: (string | undefined)[]): { day: PlanDay; used: number } {
  const taken = new Set<string>();
  let used = 0;
  const exercises: PlannedExercise[] = [];
  day.slots.forEach((slot, i) => {
    const options = candidatesFor(slot.slot, profile).filter((c) => !taken.has(c.id));
    const chosen = options.find((c) => c.id === picks[i]);
    if (chosen) used += 1;
    const c = chosen ?? options[0];
    if (!c) return;
    taken.add(c.id);
    const planned = toPlanned(slot, c, profile);
    if (profile.injuries.some((x) => x.status === "sore")) planned.ruleIds = [...planned.ruleIds, "HOUSE_INJURY"];
    exercises.push(planned);
  });
  return {
    used,
    day: { id: day.id, title: day.title, weekday: day.weekday, walkMin: day.walkMin, minutes: dayMinutes(exercises), exercises },
  };
}

/** Repeated days rotate the default choice so they aren't identical. */
function defaultPicks(skeleton: Skeleton, profile: Profile): (string | undefined)[][] {
  const seen = new Map<string, number>();
  return skeleton.days.map((d) =>
    d.slots.map((s) => {
      const n = seen.get(s.slot) ?? 0;
      seen.set(s.slot, n + 1);
      const options = candidatesFor(s.slot, profile).slice(0, SLOTS[s.slot].kind === "compound" ? 3 : 2);
      return options[n % Math.max(1, options.length)]?.id;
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
