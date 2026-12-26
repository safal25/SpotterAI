import type { Area } from "@/lib/profile";
import type { SlotId } from "@/lib/plan/types";

/**
 * Hand-picked exercises per movement, best general choice first.
 * needs: the least equipment it works with. level 2 is for people with some training.
 * stress: joints it loads heavily, used to leave it out when that area is sore.
 */
export type PoolItem = {
  id: string;
  needs: "gym" | "db" | "bar" | "none";
  level: 1 | 2;
  stress: Area[];
  unit?: "sec";
};

const p = (id: string, needs: PoolItem["needs"], level: 1 | 2, stress: Area[] = [], unit?: "sec"): PoolItem => ({
  id,
  needs,
  level,
  stress,
  ...(unit ? { unit } : {}),
});

export const POOLS: Record<SlotId, PoolItem[]> = {
  squat: [
    p("Barbell_Squat", "gym", 1, ["knee", "hip", "lower_back"]),
    p("Leg_Press", "gym", 1, ["knee", "hip"]),
    p("Goblet_Squat", "db", 1, ["knee", "hip"]),
    p("Hack_Squat", "gym", 1, ["knee", "hip"]),
    p("Smith_Machine_Squat", "gym", 1, ["knee", "hip"]),
    p("Front_Squat_Clean_Grip", "gym", 2, ["knee", "hip", "wrist"]),
    p("Box_Squat", "gym", 2, ["knee", "hip", "lower_back"]),
    p("Dumbbell_Squat", "db", 1, ["knee", "hip"]),
    p("Plie_Dumbbell_Squat", "db", 1, ["knee", "hip"]),
    p("Bodyweight_Squat", "none", 1, ["knee"]),
  ],
  lunge: [
    p("Dumbbell_Lunges", "db", 1, ["knee", "hip", "ankle"]),
    p("Split_Squat_with_Dumbbells", "db", 1, ["knee", "hip", "ankle"]),
    p("Dumbbell_Rear_Lunge", "db", 1, ["knee", "hip", "ankle"]),
    p("Dumbbell_Step_Ups", "db", 1, ["knee", "hip", "ankle"]),
    p("Smith_Single-Leg_Split_Squat", "gym", 1, ["knee", "hip", "ankle"]),
    p("Barbell_Walking_Lunge", "gym", 2, ["knee", "hip", "ankle", "lower_back"]),
    p("Bodyweight_Walking_Lunge", "none", 1, ["knee", "hip", "ankle"]),
    p("Step-up_with_Knee_Raise", "none", 1, ["knee", "hip", "ankle"]),
  ],
  hinge: [
    p("Romanian_Deadlift", "gym", 1, ["lower_back", "hip"]),
    p("Stiff-Legged_Dumbbell_Deadlift", "db", 1, ["lower_back", "hip"]),
    p("Barbell_Deadlift", "gym", 2, ["lower_back", "hip", "knee"]),
    p("Trap_Bar_Deadlift", "gym", 1, ["lower_back", "hip", "knee"]),
    p("Smith_Machine_Stiff-Legged_Deadlift", "gym", 1, ["lower_back", "hip"]),
    p("Sumo_Deadlift", "gym", 2, ["lower_back", "hip", "knee"]),
    p("Pull_Through", "gym", 1, ["hip"]),
    p("Hyperextensions_Back_Extensions", "gym", 1, ["lower_back"]),
    p("Single_Leg_Glute_Bridge", "none", 1, []),
  ],
  glute: [
    p("Barbell_Hip_Thrust", "gym", 1, ["hip"]),
    p("Barbell_Glute_Bridge", "gym", 1, []),
    p("One-Legged_Cable_Kickback", "gym", 1, []),
    p("Butt_Lift_Bridge", "none", 1, []),
    p("Glute_Kickback", "none", 1, ["wrist"]),
    p("Single_Leg_Glute_Bridge", "none", 1, []),
  ],
  h_push: [
    p("Barbell_Bench_Press_-_Medium_Grip", "gym", 1, ["shoulder", "elbow", "wrist"]),
    p("Dumbbell_Bench_Press", "db", 1, ["shoulder", "elbow", "wrist"]),
    p("Incline_Dumbbell_Press", "db", 1, ["shoulder", "elbow", "wrist"]),
    p("Machine_Bench_Press", "gym", 1, ["shoulder", "elbow"]),
    p("Leverage_Chest_Press", "gym", 1, ["shoulder", "elbow"]),
    p("Barbell_Incline_Bench_Press_-_Medium_Grip", "gym", 1, ["shoulder", "elbow", "wrist"]),
    p("Smith_Machine_Bench_Press", "gym", 1, ["shoulder", "elbow", "wrist"]),
    p("Dumbbell_Bench_Press_with_Neutral_Grip", "db", 1, ["elbow"]),
    p("Pushups", "none", 1, ["shoulder", "elbow", "wrist"]),
    p("Incline_Push-Up", "none", 1, ["wrist"]),
    p("Decline_Push-Up", "none", 2, ["shoulder", "elbow", "wrist"]),
    p("Push-Up_Wide", "none", 1, ["shoulder", "wrist"]),
  ],
  v_push: [
    p("Seated_Dumbbell_Press", "db", 1, ["shoulder", "elbow", "neck"]),
    p("Standing_Military_Press", "gym", 1, ["shoulder", "elbow", "neck", "lower_back", "wrist"]),
    p("Machine_Shoulder_Military_Press", "gym", 1, ["shoulder", "elbow", "neck"]),
    p("Leverage_Shoulder_Press", "gym", 1, ["shoulder", "elbow", "neck"]),
    p("Standing_Dumbbell_Press", "db", 1, ["shoulder", "elbow", "neck", "lower_back"]),
    p("Arnold_Dumbbell_Press", "db", 2, ["shoulder", "elbow", "neck"]),
    p("Smith_Machine_Overhead_Shoulder_Press", "gym", 1, ["shoulder", "elbow", "neck"]),
    p("Decline_Push-Up", "none", 1, ["shoulder", "elbow", "wrist"]),
  ],
  h_pull: [
    p("Seated_Cable_Rows", "gym", 1, []),
    p("One-Arm_Dumbbell_Row", "db", 1, []),
    p("Bent_Over_Barbell_Row", "gym", 1, ["lower_back"]),
    p("Leverage_High_Row", "gym", 1, []),
    p("Lying_T-Bar_Row", "gym", 1, []),
    p("Dumbbell_Incline_Row", "db", 1, []),
    p("Bent_Over_Two-Dumbbell_Row", "db", 1, ["lower_back"]),
    p("T-Bar_Row_with_Handle", "gym", 2, ["lower_back"]),
    p("Inverted_Row", "none", 1, []),
  ],
  v_pull: [
    p("Wide-Grip_Lat_Pulldown", "gym", 1, ["shoulder"]),
    p("Close-Grip_Front_Lat_Pulldown", "gym", 1, []),
    p("V-Bar_Pulldown", "gym", 1, []),
    p("Underhand_Cable_Pulldowns", "gym", 1, ["elbow"]),
    p("Pullups", "bar", 2, ["shoulder", "elbow"]),
    p("Chin-Up", "bar", 1, ["elbow"]),
    p("Straight-Arm_Dumbbell_Pullover", "db", 1, ["shoulder"]),
  ],
  side_delt: [
    p("Side_Lateral_Raise", "db", 1, ["shoulder"]),
    p("Seated_Side_Lateral_Raise", "db", 1, ["shoulder"]),
    p("Cable_Seated_Lateral_Raise", "gym", 1, ["shoulder"]),
    p("Dumbbell_Scaption", "db", 1, []),
  ],
  rear_delt: [
    p("Face_Pull", "gym", 1, []),
    p("Reverse_Machine_Flyes", "gym", 1, []),
    p("Cable_Rear_Delt_Fly", "gym", 1, []),
    p("Reverse_Flyes", "db", 1, []),
  ],
  biceps: [
    p("Dumbbell_Bicep_Curl", "db", 1, ["elbow"]),
    p("Hammer_Curls", "db", 1, []),
    p("Barbell_Curl", "gym", 1, ["elbow", "wrist"]),
    p("EZ-Bar_Curl", "gym", 1, ["elbow"]),
    p("Incline_Dumbbell_Curl", "db", 1, ["elbow"]),
    p("Standing_Biceps_Cable_Curl", "gym", 1, ["elbow"]),
    p("Concentration_Curls", "db", 1, ["elbow"]),
  ],
  triceps: [
    p("Triceps_Pushdown", "gym", 1, ["elbow"]),
    p("Triceps_Pushdown_-_Rope_Attachment", "gym", 1, []),
    p("Cable_Rope_Overhead_Triceps_Extension", "gym", 1, ["elbow", "shoulder"]),
    p("Standing_Dumbbell_Triceps_Extension", "db", 1, ["elbow", "shoulder"]),
    p("Tricep_Dumbbell_Kickback", "db", 1, []),
    p("Lying_Dumbbell_Tricep_Extension", "db", 2, ["elbow"]),
    p("Bench_Dips", "none", 1, ["shoulder", "elbow", "wrist"]),
    p("Push-Ups_-_Close_Triceps_Position", "none", 1, ["elbow", "wrist"]),
  ],
  leg_curl: [
    p("Lying_Leg_Curls", "gym", 1, []),
    p("Seated_Leg_Curl", "gym", 1, []),
    p("Standing_Leg_Curl", "gym", 1, []),
    p("Butt_Lift_Bridge", "none", 1, []),
  ],
  calves: [
    p("Standing_Calf_Raises", "gym", 1, ["ankle"]),
    p("Seated_Calf_Raise", "gym", 1, ["ankle"]),
    p("Calf_Press_On_The_Leg_Press_Machine", "gym", 1, ["ankle"]),
    p("Standing_Dumbbell_Calf_Raise", "db", 1, ["ankle"]),
  ],
  core: [
    p("Plank", "none", 1, ["wrist"], "sec"),
    p("Dead_Bug", "none", 1, []),
    p("Cable_Crunch", "gym", 1, ["neck", "lower_back"]),
    p("Pallof_Press", "gym", 1, []),
    p("Side_Bridge", "none", 1, ["shoulder"], "sec"),
    p("Reverse_Crunch", "none", 1, ["lower_back"]),
    p("Crunches", "none", 1, ["neck", "lower_back"]),
  ],
};
