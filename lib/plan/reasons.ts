import { POOLS } from "@/data/pools";
import { getExercise } from "@/lib/exercises";
import { AREAS, type Profile } from "@/lib/profile";
import type { SlotId } from "./types";

/**
 * Why an exercise is in the plan. Written here and not by the model, which made up
 * claims such as "the machine guides the path" for a bodyweight squat.
 */
const BY_MOVEMENT: Record<SlotId, string> = {
  squat: "A big leg lift for the front of your thighs, with your glutes helping.",
  lunge: "One leg at a time, so your stronger side can't do all the work.",
  hinge: "Trains the back of your legs and your glutes by pushing your hips back.",
  glute: "Direct work for your glutes.",
  h_push: "Works your chest, with your shoulders and triceps helping.",
  v_push: "Pressing overhead works your shoulders more than a chest press does.",
  h_pull: "Rowing works your mid back and balances your pressing.",
  v_pull: "Pulling down from above works the widest part of your back.",
  side_delt: "Works the side of your shoulders, which presses do less for.",
  rear_delt: "Works the back of your shoulders, which presses leave out.",
  biceps: "Direct work for the front of your upper arms.",
  triceps: "Direct work for the back of your upper arms.",
  leg_curl: "Bends your knees against resistance, which hip hinges don't do.",
  calves: "Direct calf work, because the big leg lifts do little for them.",
  core: "Trains you to hold your trunk steady.",
};

/** Exercises that fill a slot but work differently from the usual one. */
const BY_EXERCISE: Record<string, string> = {
  Single_Leg_Glute_Bridge: "Lifts your hips one leg at a time, for your glutes and the back of your legs.",
  Butt_Lift_Bridge: "Lifts your hips to work your glutes, with the back of your legs helping.",
  Hyperextensions_Back_Extensions: "Bends and straightens you at the hips, for your lower back and glutes.",
  "Decline_Push-Up": "With your feet up, more of the push goes to your upper chest and shoulders.",
  "Straight-Arm_Dumbbell_Pullover": "Works your back and chest as you lower the weight behind your head.",
  Cable_Crunch: "Works the front of your stomach by curling your trunk down.",
  Crunches: "Works the front of your stomach by curling your trunk up.",
  Reverse_Crunch: "Works the front of your stomach by curling your hips up.",
};

/** One extra fact about this person, when there is one we know to be true. */
function personal(exerciseId: string, slot: SlotId, profile: Pick<Profile, "injuries" | "experience">): string {
  const pool = POOLS[slot];
  const stress = pool.find((p) => p.id === exerciseId)?.stress ?? [];
  const spared = (status: "sore" | "healed") =>
    profile.injuries.find((i) => i.status === status && !stress.includes(i.area) && pool.some((p) => p.stress.includes(i.area)));
  const sore = spared("sore");
  if (sore) return `We left out options that load your sore ${AREAS[sore.area].toLowerCase()} more.`;
  const healed = spared("healed");
  if (healed) return `It loads your ${AREAS[healed.area].toLowerCase()} less than some other options.`;
  const equipment = getExercise(exerciseId)?.equipment;
  if (equipment === "machine" && profile.experience === "beginner") return "The machine guides the path, so there's less to balance.";
  if (equipment === "dumbbell" && (slot === "h_push" || slot === "v_push")) return "Each arm lifts its own weight, so one side can't take over.";
  return "";
}

export const reasonFor = (exerciseId: string, slot: SlotId, profile: Pick<Profile, "injuries" | "experience">) =>
  [BY_EXERCISE[exerciseId] ?? BY_MOVEMENT[slot], personal(exerciseId, slot, profile)].filter(Boolean).join(" ");
