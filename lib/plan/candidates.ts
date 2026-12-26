import { POOLS, type PoolItem } from "@/data/pools";
import { getExercise, type Exercise } from "@/lib/exercises";
import type { Equipment, Profile } from "@/lib/profile";
import { SLOTS, type SlotId } from "./types";

export type Candidate = PoolItem & { exercise: Exercise };

const ALLOWED: Record<Equipment, PoolItem["needs"][]> = {
  gym: ["gym", "db", "bar", "none"],
  dumbbells: ["db", "none"],
  bar: ["bar", "none"],
  none: ["none"],
};

/** What to train instead when nothing safe or possible is left for a movement. */
export const SUBSTITUTES: Partial<Record<SlotId, SlotId[]>> = {
  squat: ["glute"],
  lunge: ["glute", "calves"],
  hinge: ["glute", "leg_curl"],
  v_pull: ["h_pull", "rear_delt"],
  v_push: ["h_push", "rear_delt"],
  h_push: ["triceps", "rear_delt"],
  side_delt: ["rear_delt"],
  biceps: ["core"],
  calves: ["glute"],
};

type Limits = Pick<Profile, "equipment" | "experience" | "injuries" | "age">;

export function candidatesFor(slot: SlotId, profile: Limits): Candidate[] {
  const sore = profile.injuries.filter((i) => i.status === "sore").map((i) => i.area);
  const healed = profile.injuries.filter((i) => i.status === "healed").map((i) => i.area);
  const usable = POOLS[slot].flatMap((item): Candidate[] => {
    const exercise = getExercise(item.id);
    if (!exercise) return [];
    if (!ALLOWED[profile.equipment].includes(item.needs)) return [];
    if (item.stress.some((a) => sore.includes(a))) return [];
    if (profile.experience === "beginner" && item.level > 1) return [];
    return [{ ...item, exercise }];
  });
  // Lower is better. Ties keep the hand-picked order.
  const cost = (c: Candidate) =>
    (c.stress.some((a) => healed.includes(a)) ? 2 : 0) +
    (profile.age >= 65 && c.exercise.equipment === "barbell" ? 2 : 0) +
    (profile.equipment === "gym" && c.needs === "none" && slot !== "core" ? 1 : 0);
  return usable.map((c, n) => ({ c, n })).sort((a, b) => cost(a.c) - cost(b.c) || a.n - b.n).map((x) => x.c);
}

export const isAllowed = (exerciseId: string, slot: SlotId, profile: Limits) =>
  candidatesFor(slot, profile).some((c) => c.id === exerciseId);

export const isLowerBody = (slot: SlotId) => SLOTS[slot].region.startsWith("lower");
