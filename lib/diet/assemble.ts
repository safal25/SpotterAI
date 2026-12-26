import { getFood, type Food } from "@/data/foods";
import { parseFoods } from "./avoid";
import { canFill, dishesFor, freshFor, type Want } from "./candidates";
import { bmiOf, targetsFor } from "./targets";
import { DIET_SLOTS, DIET_SLOT_IDS, type Amounts, type DietDay, type DietItem, type DietPlan, type DietSlot, type Eater, type Targets } from "./types";

/** One egg, chicken, fish or meat dish a day: 100 g raw, in place of 30 g of pulses (pp. 11, 58-60). */
export const FLESH_G = 100;
export const PULSES_SWAPPED_G = 30;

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

/** What a day should add up to. Eggs, meat or fish take the place of some pulses. */
export const dayAmounts = (t: Amounts, flesh: boolean): Amounts => (flesh ? { ...t, pulses: t.pulses - PULSES_SWAPPED_G } : t);

/** Shares each food group between the day's meals, in steps of 5 g, so the day adds up exactly. */
export function withPortions(items: Pick<DietItem, "slot" | "foodId">[], targets: Amounts): DietItem[] {
  const amounts = dayAmounts(targets, hasFlesh({ items }));
  const left = { ...amounts };
  return items.map(({ slot, foodId }, i) => {
    if (isFlesh(foodId)) return { slot, foodId, grams: FLESH_G };
    const { group, share } = DIET_SLOTS[slot];
    const same = items.filter((x) => DIET_SLOTS[x.slot].group === group && !isFlesh(x.foodId));
    const last = !items.slice(i + 1).some((x) => same.includes(x));
    const whole = same.reduce((n, x) => n + DIET_SLOTS[x.slot].share, 0);
    const grams = last ? left[group] : Math.round((amounts[group] * share) / whole / 5) * 5;
    left[group] -= grams;
    return { slot, foodId, grams };
  });
}

type Picks = Partial<Record<DietSlot, string>>;

/** How often one dish may come up in a week before we look for another. */
const limit = (f: Food, options: number, slots: number) => (f.staple ? 7 : Math.max(2, Math.ceil(slots / options)));

/** Fills the week, using a pick only when it is allowed and not overused. `used` counts the picks kept. */
export function fillWeek(who: Eater, avoid: string[], targets: Targets, picks: Picks[]): { days: DietDay[]; used: number; slots: number } {
  const count = new Map<string, number>();
  let used = 0, slots = 0;
  const days = Array.from({ length: 7 }, (_, weekday): DietDay => {
    const items: Pick<DietItem, "slot" | "foodId">[] = [];
    for (const slot of DIET_SLOT_IDS) {
      const options = freshFor(slot, who, avoid, wantFor(slot, weekday, who.diet), items.map((i) => i.foodId));
      if (!options.length) continue;
      slots += 1;
      const times = (f: Food) => count.get(f.id) ?? 0;
      const allowed = options.filter((f) => times(f) < limit(f, options.length, 7));
      const pick = allowed.find((f) => f.id === picks[weekday]?.[slot]);
      if (pick) used += 1;
      const chosen = pick ?? [...(allowed.length ? allowed : options)].sort((a, b) => times(a) - times(b) - (Number(a.staple ?? 0) - Number(b.staple ?? 0)) * 1.5)[0];
      count.set(chosen.id, times(chosen) + 1);
      items.push({ slot, foodId: chosen.id });
    }
    return { weekday, items: withPortions(items, targets) };
  });
  return { days, used, slots };
}

/** Allergens that hide in how food is cooked, which a list of dishes can't catch. */
const COOKING: Partial<Record<Eater["allergens"][number], string>> = {
  wheat: "most hing has wheat flour in it, so buy a gluten-free one",
  milk: "cook without ghee, butter or cream",
  peanuts: "don't cook in groundnut oil or add peanut powder",
  tree_nuts: "make gravies without cashew paste",
  soya: "check that your cooking oil isn't soyabean",
};

/** Plain facts this person should know, worked out in code. */
export function notesFor(who: Eater, avoid: string[], targets: Targets): string[] {
  const notes: string[] = [];
  const { unknown } = parseFoods(who.allergies);
  if (unknown.length)
    notes.push(`We couldn't match "${unknown.slice(0, 5).join(", ")}" to a food we track. Check the dishes yourself before you eat them.`);
  const cooking = who.allergens.flatMap((a) => COOKING[a] ?? []);
  if (cooking.length) notes.push(`For your allergies: ${cooking.join("; ")}.`);
  if (bmiOf(who) < 18.5)
    notes.push(`Your weight is low for your height${who.goal === "fat_loss" ? ", so we haven't cut anything for fat loss" : ""}. Speak to a doctor or dietitian before you change how you eat.`);
  if (who.diet === "vegan") notes.push("Vitamin B12 is hard to get on a vegan diet. Ask a doctor whether you need a supplement.");
  const dairy = dishesFor("breakfast_dairy", who, avoid)[0]?.standIn ?? 0;
  if (dairy === 2) notes.push("Without dairy or soya, this plan has less protein and calcium than the guideline suggests. A dietitian can help you fill the gap.");
  const missing = DIET_SLOT_IDS.filter((s) => !canFill(s, who, avoid)).map((s) => DIET_SLOTS[s].label);
  if (missing.length) notes.push(`With the foods you avoid, some meals have no ${[...new Set(missing)].join(", ")}.`);
  if (targets.cut) notes.push("For fat loss, this has a quarter less grain and 5 g less oil a day than the guideline's usual amounts.");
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
