import { getFood, type Food, type Meal } from "@/data/foods";
import { NUTRIENTS, type NutrientId } from "@/data/nutrients";
import { DIET_SLOTS, MEALS, type DietDay, type DietPlan } from "./types";

export type Macros = { kcal: number; protein: number; carbs: number; fat: number };
export const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
export const add = (a: Macros, b: Macros, times = 1): Macros => ({
  kcal: a.kcal + b.kcal * times, protein: a.protein + b.protein * times, carbs: a.carbs + b.carbs * times, fat: a.fat + b.fat * times,
});
export const sum = (list: Macros[]) => list.reduce((n, m) => add(n, m), ZERO);

/** In these, everything on the list is part of the raw weight. In the rest, the weight is of the first ingredient. */
const SHARED = ["vegetables", "greens", "roots", "fruit", "nuts"];
const COCONUT = 0.05;

export function mixOf(f: Food): Partial<Record<NutrientId, number>> {
  if (f.mix) return f.mix;
  const main = (f.has as string[]).filter((i) => i !== "coconut" || f.has.length === 1);
  const parts = SHARED.includes(f.group) ? main : main.slice(0, 1);
  const mix = Object.fromEntries(parts.map((i) => [i, 1 / parts.length]));
  return f.has.length > 1 && f.has.includes("coconut") ? { ...mix, coconut: COCONUT } : mix;
}

const cache = new Map<string, Macros>();
/** What one gram of a dish's planned amount brings */
export function perGram(f: Food): Macros {
  const known = cache.get(f.id);
  if (known) return known;
  const total = Object.entries(mixOf(f)).reduce((n, [id, share]) => add(n, NUTRIENTS[id as NutrientId], (share / 100) * (f.ratio ?? 1)), ZERO);
  cache.set(f.id, total);
  return total;
}
export const OIL_PER_GRAM = add(ZERO, NUTRIENTS.oil, 0.01);
/** How the day's cooking oil is shared out. Snacks need none. */
const OIL_SHARE: Record<Meal, number> = { breakfast: 0.25, lunch: 0.4, snack: 0, dinner: 0.35 };

/** Rounded the way it's shown, so meals always add up to the day. */
const shown = (m: Macros): Macros => ({ kcal: Math.round(m.kcal / 10) * 10, protein: Math.round(m.protein), carbs: Math.round(m.carbs), fat: Math.round(m.fat) });

export const mealMacros = (day: DietDay, meal: Meal, oil: number): Macros =>
  shown(day.items.filter((i) => DIET_SLOTS[i.slot].meal === meal).reduce((n, i) => { const f = getFood(i.foodId); return f ? add(n, perGram(f), i.grams) : n; }, add(ZERO, OIL_PER_GRAM, oil * OIL_SHARE[meal])));
/** Plans made before calories were added keep their oil in the daily amounts. */
export const oilOf = (day: DietDay, plan: Pick<DietPlan, "targets">) => day.oil ?? plan.targets.oil;
export const dayMacros = (day: DietDay, plan: Pick<DietPlan, "targets">): Macros => sum(MEALS.map((m) => mealMacros(day, m.id, oilOf(day, plan))));
export const weekMacros = (plan: DietPlan): Macros => {
  const total = sum(plan.days.map((d) => dayMacros(d, plan)));
  return shown(add(ZERO, total, 1 / Math.max(1, plan.days.length)));
};
export const fatShare = (m: Macros) => (m.kcal ? (m.fat * 9) / m.kcal : 0);
