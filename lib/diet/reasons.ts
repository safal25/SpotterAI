import { getFood, type Meal } from "@/data/foods";
import type { RuleId } from "@/data/rules";
import { namedMeal } from "./candidates";
import { DIET_SLOTS, type DietDay, type Eater, type Energy, type Targets } from "./types";

/** Which facts explain a meal. Worked out from its dishes and never written by the model. */
export function mealRules(day: DietDay, meal: Meal): RuleId[] {
  const items = day.items.filter((i) => DIET_SLOTS[i.slot].meal === meal).flatMap((i) => getFood(i.foodId) ?? []);
  const has = (test: (f: (typeof items)[number]) => boolean) => items.some(test);
  const ids: RuleId[] = [];
  if (namedMeal(day.items, meal)) ids.push("HOUSE_MODERN", "ISSN_DIETS");
  if (meal !== "snack") ids.push("NIN_SPLIT", "ISSN_SPREAD");
  if (has((f) => f.group === "cereals" && f.grain !== "refined")) ids.push("NIN_GRAINS");
  if (has((f) => f.group === "cereals") && has((f) => f.group === "pulses")) ids.push("NIN_PAIR");
  if (has((f) => f.group === "flesh")) ids.push("NIN_FLESH");
  if (has((f) => f.has.includes("fish"))) ids.push("NIN_FISH");
  if (has((f) => ["greens", "vegetables", "roots", "fruit"].includes(f.group))) ids.push("NIN_VEG");
  if (has((f) => f.group === "nuts")) ids.push("NIN_NUTS");
  if (has((f) => f.group === "dairy" && !f.standIn)) ids.push("NIN_MILK");
  if (has((f) => Boolean(f.standIn))) ids.push("HOUSE_DAIRY");
  if (has((f) => f.group === "whey")) ids.push("ISSN_WHEY", "NIN_NO_POWDER");
  return ids;
}

/** Which facts explain the calories and macros */
export const energyRules = (e: Energy): RuleId[] => [
  "MIFFLIN", "FAO_ACTIVITY", "HOUSE_ACTIVITY",
  ...(e.change === "cut" ? (["NAP_DEFICIT", "HOUSE_CUT", "NIN_SLOW_LOSS"] as const) : []),
  ...(e.change === "surplus" ? (["HOUSE_SURPLUS"] as const) : []),
  "ISSN_PROTEIN", "NAP_PROTEIN", "HOUSE_PROTEIN", "NAP_FAT", "USDA",
];

/** Which facts explain the daily amounts */
export const amountRules = (t: Targets, who: Pick<Eater, "diet">): RuleId[] => [
  "NIN_AMOUNTS",
  "NIN_GROUPS",
  ...(t.row === "over60" ? [] : (["HOUSE_ROW", "HOUSE_WEIGHT"] as const)),
  ...(who.diet === "vegan" || who.diet === "veg" ? (["NIN_B12"] as const) : []),
  "NIN_LIMITS",
  "NIN_WATER",
  "HOUSE_MEASURES",
  "HOUSE_ALLERGY",
];
