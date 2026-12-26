import data from "@/data/exercises.json";

export type Exercise = {
  id: string;
  name: string;
  force: string | null;
  level: string;
  mechanic: string | null;
  equipment: string | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
  category: string;
  images: string[];
};

/** Shorter, more familiar names than the dataset's. */
const NAMES: Record<string, string> = {
  "Barbell_Bench_Press_-_Medium_Grip": "Barbell Bench Press",
  "Barbell_Incline_Bench_Press_-_Medium_Grip": "Incline Barbell Press",
  "Triceps_Pushdown_-_Rope_Attachment": "Rope Triceps Pushdown",
  "Push-Ups_-_Close_Triceps_Position": "Close-Grip Push-Ups",
  "Front_Squat_Clean_Grip": "Front Squat",
  "Butt_Lift_Bridge": "Glute Bridge",
  "Side_Bridge": "Side Plank",
  "Pushups": "Push-Ups",
  "Pullups": "Pull-Ups",
  "Incline_Push-Up": "Incline Push-Ups",
  "Machine_Shoulder_Military_Press": "Machine Shoulder Press",
  "Leverage_High_Row": "Machine High Row",
  "Leverage_Chest_Press": "Plate-Loaded Chest Press",
  "Leverage_Shoulder_Press": "Plate-Loaded Shoulder Press",
  "Hyperextensions_Back_Extensions": "Back Extensions",
};

const byId = new Map((data as Exercise[]).map((e) => [e.id, { ...e, name: NAMES[e.id] ?? e.name }]));

export const getExercise = (id: string): Exercise | undefined => byId.get(id);

/** Photos stay on the dataset's own host. Their licence is separate from the text. */
export const imageUrls = (id: string): string[] =>
  (byId.get(id)?.images ?? []).map(
    (path) => `https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/${path}`,
  );

export type LoadType = "barbell" | "weight" | "bodyweight";
export const loadType = (id: string): LoadType => {
  const eq = byId.get(id)?.equipment;
  if (eq === "barbell") return "barbell";
  if (eq === "body only" || BODYWEIGHT_IDS.has(id)) return "bodyweight";
  return "weight";
};
/** Listed as "other" in the dataset, but done with body weight. */
const BODYWEIGHT_IDS = new Set(["Inverted_Row", "Hyperextensions_Back_Extensions"]);
