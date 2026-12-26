import { getFood } from "@/data/foods";
import { WEEKDAYS } from "@/lib/dates";
import { dayAmounts, hasFlesh } from "./assemble";
import { canFill, dishesFor, fitsSlot, isSafe, repeats } from "./candidates";
import { DIET_SLOTS, DIET_SLOT_IDS, type DietPlan, type Eater } from "./types";

/** Every problem with a plan. An empty list means it can be saved. */
export function validateDiet(plan: DietPlan, who: Eater): string[] {
  const problems: string[] = [];
  if (plan.days.map((d) => d.weekday).sort().join() !== "0,1,2,3,4,5,6") problems.push("The plan needs all seven days.");
  const possible = DIET_SLOT_IDS.filter((slot) => canFill(slot, who, plan.avoid));
  for (const day of plan.days) {
    const name = WEEKDAYS[day.weekday] ?? "A day";
    const totals: Record<string, number> = {};
    const seen = new Set<string>();
    for (const item of day.items) {
      const f = getFood(item.foodId);
      if (!f || !DIET_SLOTS[item.slot] || !fitsSlot(f, item.slot)) {
        problems.push(`${name} has a dish we don't know.`);
        continue;
      }
      if (!isSafe(f, who, plan.avoid)) problems.push(`${f.name} doesn't fit your diet, allergies or the foods you avoid.`);
      // A repeat is only a mistake if there was something else to eat.
      const others = day.items.filter((i) => i !== item).map((i) => i.foodId);
      if (seen.has(f.id) && !f.staple && dishesFor(item.slot, who, plan.avoid).some((o) => o.group !== "flesh" && !repeats(o, item.slot, others))) problems.push(`${name} has ${f.name} twice.`);
      seen.add(f.id);
      totals[f.group] = (totals[f.group] ?? 0) + item.grams;
      if (item.grams <= 0) problems.push(`${name} has an empty portion of ${f.name}.`);
    }
    if (new Set(day.items.map((i) => i.slot)).size !== day.items.length) problems.push(`${name} has the same part of a meal twice.`);
    if (day.items.filter((i) => getFood(i.foodId)?.group === "flesh").length > 1)
      problems.push(`${name} has more than one egg, meat or fish dish. The guideline's amounts allow for about one a day.`);
    const want = dayAmounts(plan.targets, hasFlesh(day));
    for (const slot of DIET_SLOT_IDS) {
      const { group } = DIET_SLOTS[slot];
      if (!day.items.some((i) => i.slot === slot) && possible.includes(slot)) problems.push(`${name} is missing ${DIET_SLOTS[slot].label} at ${DIET_SLOTS[slot].meal}.`);
      if (totals[group] !== undefined && totals[group] !== want[group]) {
        problems.push(`${name}'s ${group} don't add up to the daily amount.`);
        delete totals[group];
      }
    }
  }
  return [...new Set(problems)];
}

/** Names of dishes in a plan that this person shouldn't have any more */
export const misfits = (plan: DietPlan, who: Eater): string[] => [
  ...new Set(plan.days.flatMap((d) => d.items).flatMap((i) => { const f = getFood(i.foodId); return f && !isSafe(f, who, plan.avoid) ? [f.name] : []; })),
];

/** How the week compares with the guideline's advice on variety. */
export function weekMix(plan: DietPlan) {
  const items = plan.days.flatMap((d) => d.items).flatMap((i) => { const f = getFood(i.foodId); return f ? [{ f, grams: i.grams }] : []; });
  const sum = (test: (x: (typeof items)[number]) => boolean) => items.filter(test).reduce((n, x) => n + x.grams, 0);
  const cereals = sum((x) => x.f.group === "cereals") || 1;
  return {
    milletPct: Math.round((sum((x) => x.f.grain === "millet") / cereals) * 100),
    wholePct: Math.round((sum((x) => x.f.grain === "millet" || x.f.grain === "whole") / cereals) * 100),
    vegFruitG: Math.round(sum((x) => ["greens", "vegetables", "roots", "fruit"].includes(x.f.group)) / 7),
    fleshG: sum((x) => x.f.group === "flesh"),
    fishG: sum((x) => x.f.has.includes("fish")),
  };
}
