import { z } from "zod";
import { ALLERGENS, type Allergen, type FoodGroup, type Meal } from "@/data/foods";
import type { Profile } from "@/lib/profile";

export const SEXES = { man: "Men", woman: "Women" } as const;
export const DAY_ACTIVITY = { sitting: "Mostly sitting", on_feet: "On my feet a lot" } as const;
export const STYLES = { modern: "Modern", north: "North Indian", south: "South Indian", mix: "North and South Indian" } as const;

const keys = <T extends Record<string, string>>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

export const dietPrefsSchema = z.object({
  sex: z.enum(keys(SEXES), "Pick which formula to use"),
  activity: z.enum(keys(DAY_ACTIVITY), "Pick what your day is like"),
  style: z.enum(keys(STYLES), "Pick a food style"),
  allergens: z.array(z.enum(keys(ALLERGENS))).max(10).default([]),
  /** Missing for people who answered before we asked, which means no */
  whey: z.boolean().optional(),
});
export type DietPrefs = z.infer<typeof dietPrefsSchema>;

/** Everything about a person that decides what they eat */
export type Eater = Pick<Profile, "age" | "heightCm" | "weightKg" | "goal" | "daysPerWeek" | "diet" | "allergies"> & DietPrefs;

export const MEALS: { id: Meal; title: string }[] = [
  { id: "breakfast", title: "Breakfast" },
  { id: "lunch", title: "Lunch" },
  { id: "snack", title: "Evening snack" },
  { id: "dinner", title: "Dinner" },
];

type Slot = { meal: Meal; label: string; group: Exclude<FoodGroup, "flesh" | "mains">; share: number };
/** What each meal is made of. Shares follow the guideline's example days (pp. 63, 65). */
export const DIET_SLOTS = {
  breakfast_grain: { meal: "breakfast", label: "grain", group: "cereals", share: 0.33 },
  breakfast_protein: { meal: "breakfast", label: "protein", group: "pulses", share: 0.39 },
  breakfast_dairy: { meal: "breakfast", label: "milk or curd", group: "dairy", share: 0.5 },
  lunch_grain: { meal: "lunch", label: "grain", group: "cereals", share: 0.37 },
  lunch_protein: { meal: "lunch", label: "protein", group: "pulses", share: 0.33 },
  lunch_vegetable: { meal: "lunch", label: "vegetable", group: "vegetables", share: 0.5 },
  lunch_root: { meal: "lunch", label: "root vegetable", group: "roots", share: 1 },
  lunch_dairy: { meal: "lunch", label: "curd", group: "dairy", share: 0.5 },
  snack_fruit: { meal: "snack", label: "fruit", group: "fruit", share: 1 },
  snack_nuts: { meal: "snack", label: "nuts or seeds", group: "nuts", share: 1 },
  snack_whey: { meal: "snack", label: "whey", group: "whey", share: 1 },
  dinner_grain: { meal: "dinner", label: "grain", group: "cereals", share: 0.3 },
  dinner_protein: { meal: "dinner", label: "protein", group: "pulses", share: 0.28 },
  dinner_greens: { meal: "dinner", label: "leafy greens", group: "greens", share: 1 },
  dinner_vegetable: { meal: "dinner", label: "vegetable", group: "vegetables", share: 0.5 },
} as const satisfies Record<string, Slot>;
export type DietSlot = keyof typeof DIET_SLOTS;
export const DIET_SLOT_IDS = Object.keys(DIET_SLOTS) as DietSlot[];

/** The guideline's raw grams a day, with milk in ml. Each day starts from these. */
export type Amounts = Record<Exclude<FoodGroup, "flesh" | "mains" | "whey"> | "oil", number>;
/** What a day should add up to, and how we got there */
export type Energy = {
  /** Calories burned at rest, then with their activity, then what the plan aims for */
  rest: number;
  factor: number;
  burn: number;
  change: "cut" | "surplus" | "none";
  kcal: number;
  protein: number;
  proteinLeast: number;
};
export type Targets = Amounts & {
  row: "sedentary" | "moderate" | "over60";
  /** The body weight the amounts are for */
  forKg: number;
  /** Missing in plans made before we worked out calories */
  energy?: Energy;
};

export type DietItem = { slot: DietSlot; foodId: string; grams: number };
export type DietDay = { weekday: number; items: DietItem[]; /** Grams of cooking oil for the day */ oil?: number };
export type DietPlan = {
  targets: Targets;
  days: DietDay[];
  /** Ingredients or dishes left out on request, as ids from data/foods.ts */
  avoid: string[];
  notes: string[];
  /** Who chose the dishes: the model, code alone when the model was unavailable, or the demo */
  pickedBy: "sarvam-105b" | "rules" | "sample";
};
export { ALLERGENS as ALLERGEN_NAMES, type Allergen };
