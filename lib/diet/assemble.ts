import { getFood, type Food, type Meal } from "@/data/foods";
import { parseFoods } from "./avoid";
import { canFill, dishesFor, freshFor, isModern, mealItems, mealsFor, type Want } from "./candidates";
import { bmiOf, HEALTHY_BMI, MOST_KCAL } from "./energy";
import { fitDay } from "./fit";
import { targetsFor } from "./targets";
import { DIET_SLOTS, DIET_SLOT_IDS, type DietDay, type DietItem, type DietPlan, type DietSlot, type Eater, type Targets } from "./types";

/** Weekday by weekday, Monday first. Together these reach half whole grains and 20 to 30% millets (pp. 6, 11). */
const GRAIN: Partial<Record<DietSlot, Want[]>> = {
  breakfast_grain: ["whole", "any", "whole", "any", "whole", "any", "any"],
  lunch_grain: ["whole", "millet", "any", "whole", "millet", "any", "any"],
  dinner_grain: ["millet", "any", "whole", "millet", "any", "millet", "any"],
};
/** The slot that holds the day's egg, meat or fish dish, with sea fish twice a week (p. 56). */
const ANIMAL: Record<"egg" | "nonveg", [DietSlot, Want][]> = {
  egg: [
    ["breakfast_protein", "animal"], ["lunch_protein", "animal"], ["breakfast_protein", "animal"], ["dinner_protein", "animal"],
    ["breakfast_protein", "animal"], ["lunch_protein", "animal"], ["breakfast_protein", "animal"],
  ],
  nonveg: [
    ["lunch_protein", "animal"], ["dinner_protein", "animal"], ["lunch_protein", "fish"], ["dinner_protein", "animal"],
    ["lunch_protein", "animal"], ["dinner_protein", "fish"], ["breakfast_protein", "animal"],
  ],
};

export function wantFor(slot: DietSlot, weekday: number, diet: Eater["diet"]): Want {
  if (diet === "egg" || diet === "nonveg") {
    const [where, want] = ANIMAL[diet][weekday];
    if (where === slot) return want;
  }
  return GRAIN[slot]?.[weekday] ?? "any";
}

const isFlesh = (foodId: string) => getFood(foodId)?.group === "flesh";
export const hasFlesh = (day: { items: { foodId: string }[] }) => day.items.some((i) => isFlesh(i.foodId));

/** Sets a day's portions. Plans from before we worked out calories can be read but not changed. */
export function withPortions(day: Pick<DietDay, "weekday">, items: Pick<DietItem, "slot" | "foodId">[], targets: Targets): DietDay {
  if (!targets.energy) throw new Error("This plan has no calorie target");
  return { weekday: day.weekday, ...fitDay(items, { ...targets, energy: targets.energy }) };
}

/** The model's choices for one day: whole named meals, and single dishes for the rest */
export type Picks = Partial<Record<DietSlot, string>> & { meals?: Partial<Record<Meal, string>> };
const MAIN_MEALS: Meal[] = ["breakfast", "lunch", "dinner"];

/** How often one dish may come up in a week before we look for another. */
const limit = (f: Food, options: number, slots: number) => (f.staple ? 7 : Math.max(2, Math.ceil(slots / options)));

/** Fills the week, using a pick only when it is allowed and not overused. `used` counts the picks kept. */
export function fillWeek(who: Eater, avoid: string[], targets: Targets, picks: Picks[]): { days: DietDay[]; used: number; slots: number } {
  const count = new Map<string, number>();
  const times = (id: string) => count.get(id) ?? 0;
  const least = <T extends { id: string }>(list: T[], extra: (x: T) => number = () => 0) => [...list].sort((a, b) => times(a.id) - times(b.id) - (extra(a) - extra(b)) * 1.5)[0];
  let used = 0, slots = 0;
  const days = Array.from({ length: 7 }, (_, weekday): DietDay => {
    const picked = new Map<DietSlot, string>();
    // Named meals first, so the rest of the day can be chosen around them.
    for (const meal of MAIN_MEALS.filter((m) => isModern(who, weekday, m))) {
      const options = mealsFor(meal, who, avoid, wantFor(`${meal}_protein` as DietSlot, weekday, who.diet), [...picked.values()]);
      if (!options.length) continue;
      slots += 1;
      const allowed = options.filter((m) => times(m.id) < Math.max(2, Math.ceil(7 / options.length)));
      const pick = allowed.find((m) => m.id === picks[weekday]?.meals?.[meal]);
      if (pick) used += 1;
      const chosen = pick ?? least(allowed.length ? allowed : options, (m) => -times(m.grain) - times(m.protein));
      for (const id of [chosen.id, chosen.grain, chosen.protein, chosen.vegetable]) if (id) count.set(id, times(id) + 1);
      for (const i of mealItems(chosen, meal)) picked.set(i.slot, i.foodId);
    }
    for (const slot of DIET_SLOT_IDS) {
      if (picked.has(slot)) continue;
      const options = freshFor(slot, who, avoid, wantFor(slot, weekday, who.diet), [...picked.values()], weekday);
      if (!options.length) continue;
      slots += 1;
      const allowed = options.filter((f) => times(f.id) < limit(f, options.length, 7));
      const pick = allowed.find((f) => f.id === picks[weekday]?.[slot]);
      if (pick) used += 1;
      const chosen = pick ?? least(allowed.length ? allowed : options, (f) => Number(f.staple ?? 0));
      count.set(chosen.id, times(chosen.id) + 1);
      picked.set(slot, chosen.id);
    }
    const items = DIET_SLOT_IDS.flatMap((slot) => { const foodId = picked.get(slot); return foodId ? [{ slot, foodId }] : []; });
    return withPortions({ weekday }, items, targets);
  });
  return { days, used, slots };
}

/** Allergens that hide in how food is cooked, which a list of dishes can't catch. */
const COOKING: Partial<Record<Eater["allergens"][number], string>> = {
  wheat: "most hing and soy sauce have wheat in them, so buy gluten-free ones",
  milk: "cook without ghee, butter or cream",
  peanuts: "don't cook in groundnut oil or add peanut powder",
  tree_nuts: "make gravies without cashew paste",
  soya: "check that your cooking oil isn't soyabean, and read the label on bread and wraps",
};

/** Plain facts this person should know, worked out in code. */
export function notesFor(who: Eater, avoid: string[], targets: Targets): string[] {
  const notes: string[] = [];
  const { unknown } = parseFoods(who.allergies);
  if (unknown.length)
    notes.push(`We couldn't match "${unknown.slice(0, 5).join(", ")}" to a food we track. Check the dishes yourself before you eat them.`);
  const cooking = who.allergens.flatMap((a) => COOKING[a] ?? []);
  if (cooking.length) notes.push(`For your allergies: ${cooking.join("; ")}.`);
  if (dishesFor("snack_whey", who, avoid).length)
    notes.push(`Whey is counted as one 30 g scoop with about 23 g of protein. Brands differ, so check yours.${who.allergens.includes("soya") ? " Many contain soya lecithin, so read the label first." : ""}`);
  if (bmiOf(who) < HEALTHY_BMI[0])
    notes.push(`Your weight is low for your height${who.goal === "fat_loss" ? ", so we haven't cut anything for fat loss" : ""}. Speak to a doctor or dietitian before you change how you eat.`);
  if (who.diet === "vegan") notes.push("Vitamin B12 is hard to get on a vegan diet. Ask a doctor whether you need a supplement.");
  const dairy = dishesFor("breakfast_dairy", who, avoid)[0]?.standIn ?? 0;
  if (dairy === 2) notes.push("Without dairy or soya, this plan has less protein and calcium than the guideline suggests. A dietitian can help you fill the gap.");
  const missing = DIET_SLOT_IDS.filter((s) => s !== "snack_whey" && !canFill(s, who, avoid)).map((s) => DIET_SLOTS[s].label);
  if (missing.length) notes.push(`With the foods you avoid, some meals have no ${[...new Set(missing)].join(", ")}.`);
  if (targets.energy && targets.energy.kcal === MOST_KCAL && targets.energy.burn > MOST_KCAL)
    notes.push(`You may burn more than ${MOST_KCAL.toLocaleString("en-IN")} kcal a day, which is the most this plan goes up to. A dietitian can help you plan the rest.`);
  return notes;
}

export const avoidFrom = (who: Pick<Eater, "allergies">) => parseFoods(who.allergies).ids;

export function planWith(who: Eater, picks: Picks[], pickedBy: DietPlan["pickedBy"], avoid = avoidFrom(who)) {
  const targets = targetsFor(who);
  const { days, used, slots } = fillWeek(who, avoid, targets, picks);
  const plan: DietPlan = { targets, days, avoid, notes: notesFor(who, avoid, targets), pickedBy };
  return { plan, used, slots };
}
export const dietFromRules = (who: Eater, pickedBy: DietPlan["pickedBy"] = "rules") => planWith(who, [], pickedBy).plan;
