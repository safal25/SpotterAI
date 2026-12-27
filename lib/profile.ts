import { z } from "zod";

export const GOALS = {
  muscle: "Build muscle",
  fat_loss: "Lose fat",
  transformation: "Full body transformation",
} as const;
export const EXPERIENCE = {
  beginner: "New to it",
  intermediate: "6 months or more",
} as const;
export const EQUIPMENT = {
  gym: "Full gym",
  dumbbells: "Dumbbells at home",
  bar: "Pull-up bar only",
  none: "No equipment",
} as const;
export const DIETS = {
  veg: "Vegetarian",
  nonveg: "Non-vegetarian",
  egg: "Eggetarian",
  vegan: "Vegan",
} as const;
export const AREAS = {
  shoulder: "Shoulder",
  elbow: "Elbow",
  wrist: "Wrist",
  neck: "Neck",
  lower_back: "Lower back",
  hip: "Hip",
  knee: "Knee",
  ankle: "Ankle",
} as const;

export type Goal = keyof typeof GOALS;
export type Experience = keyof typeof EXPERIENCE;
export type Equipment = keyof typeof EQUIPMENT;
export type Diet = keyof typeof DIETS;
export type Area = keyof typeof AREAS;

const keys = <T extends Record<string, string>>(o: T) =>
  Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

export const HOURS = [0.5, 0.75, 1, 1.5, 2] as const;

export const profileSchema = z.object({
  age: z.coerce
    .number("Enter your age")
    .int("Enter your age in whole years")
    .min(18, "SpotterAI is for adults 18 and over, because its training source only covers adults")
    .max(100, "Check your age"),
  heightCm: z.coerce.number("Enter your height").min(120, "Enter your height in cm").max(230, "Enter your height in cm"),
  weightKg: z.coerce.number("Enter your weight").min(30, "Enter your weight in kg").max(250, "Enter your weight in kg"),
  goal: z.enum(keys(GOALS), "Pick a goal"),
  experience: z.enum(keys(EXPERIENCE), "Pick your experience"),
  equipment: z.enum(keys(EQUIPMENT), "Pick what you can train with"),
  injuries: z
    .array(z.object({ area: z.enum(keys(AREAS)), status: z.enum(["sore", "healed"]) }))
    .max(8)
    .default([]),
  injuryNotes: z.string().trim().max(300).default(""),
  daysPerWeek: z.coerce.number().int().min(2).max(6),
  hoursPerDay: z.coerce.number().refine((h) => (HOURS as readonly number[]).includes(h), "Pick a session length"),
  diet: z.enum(keys(DIETS), "Pick a food preference"),
  allergies: z.string().trim().max(200).default(""),
});

export type Profile = z.infer<typeof profileSchema>;

const nameField = (which: string) => z.string().trim().min(1, `Enter your ${which} name`).max(60, "Use 60 characters or fewer");
/** The details people can change after signing up. An empty phone means none. */
export const accountSchema = z.object({
  firstName: nameField("first"),
  lastName: nameField("last"),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")),
  phone: z.string().trim().refine((p) => !p || /^\+?[\d\s-]{8,16}$/.test(p), "Enter a valid number, or leave it empty"),
});
export type Account = z.infer<typeof accountSchema>;

export const PASSWORD_HINT = "At least 8 characters, with a letter, a number and a special character.";
export const SAME_PASSWORD = "Choose a password you aren't using now";
export const passwordProblem = (p: string): string | null => {
  if (p.length < 8) return "Use at least 8 characters";
  if (p.length > 128) return "Use 128 characters or fewer";
  if (!/[A-Za-z]/.test(p)) return "Add a letter";
  if (!/\d/.test(p)) return "Add a number";
  if (!/[^A-Za-z0-9\s]/.test(p)) return "Add a special character, like ! or @";
  return null;
};
