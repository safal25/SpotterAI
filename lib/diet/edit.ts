import { getFood, type Food } from "@/data/foods";
import { WEEKDAYS } from "@/lib/dates";
import { hasFlesh, notesFor, wantFor, withPortions } from "./assemble";
import { nameOf } from "./avoid";
import { dishesFor, freshFor, isModern, isProtein, isSafe, mealItems, mealsFor, namedMeal, repeats } from "./candidates";
import { DIET_SLOTS, MEALS, type DietDay, type DietItem, type DietPlan, type DietSlot, type Eater } from "./types";
import { isOld, OLD_PLAN, validateDiet } from "./validate";

/** Every way a diet plan can change, used by both the coach's tools and the buttons. */
export type DietEdit =
  | { type: "swap"; weekday: number; slot: DietSlot; toFoodId: string }
  | { type: "avoid"; ids: string[] }
  | { type: "veg_day"; weekday: number };
export type DietEditResult = { ok: true; plan: DietPlan; change: string } | { ok: false; error: string };

const isFlesh = (id: string) => getFood(id)?.group === "flesh";

/** Safe dishes that could take a slot's place on one day. */
export function dishOptions(plan: DietPlan, who: Eater, weekday: number, slot: DietSlot): Food[] {
  const day = plan.days.find((d) => d.weekday === weekday);
  const now = day?.items.find((i) => i.slot === slot);
  if (!day || !now) return [];
  const others = day.items.filter((i) => i !== now);
  const modern = isModern(who, weekday, DIET_SLOTS[slot].meal);
  return dishesFor(slot, who, plan.avoid)
    .filter((f) => f.id !== now.foodId && !repeats(f, slot, others.map((i) => i.foodId)) && !(f.group === "flesh" && hasFlesh({ items: others })))
    // Dishes in the same style as the meal come first.
    .sort((a, b) => Number((b.style === "modern") === modern) - Number((a.style === "modern") === modern));
}

/** Replaces dishes that no longer fit, choosing the ones used least that week. */
function refill(plan: DietPlan, who: Eater, mustChange: (item: DietItem, day: DietDay) => boolean, meatFree?: number): DietPlan {
  const count = new Map<string, number>();
  for (const i of plan.days.flatMap((d) => d.items)) count.set(i.foodId, (count.get(i.foodId) ?? 0) + 1);
  const days = plan.days.map((day) => {
    if (!day.items.some((i) => mustChange(i, day))) return day;
    let items: Pick<DietItem, "slot" | "foodId">[] = day.items;
    const changing = day.items.filter((i) => mustChange(i, day));
    // A burrito bowl without its chicken isn't one, so look for another whole meal first.
    for (const { id: meal } of MEALS) {
      const named = namedMeal(day.items, meal);
      const slots = named ? mealItems(named, meal).map((i) => i.slot) : [];
      const lost = changing.filter((i) => slots.includes(i.slot));
      if (!lost.length || !isModern(who, day.weekday, meal)) continue;
      const others = items.filter((i) => !slots.includes(i.slot));
      const want = meatFree === day.weekday || hasFlesh({ items: others }) || !isFlesh(named!.protein) ? "any" : wantFor(`${meal}_protein` as DietSlot, day.weekday, who.diet);
      const next = mealsFor(meal, who, plan.avoid, want, others.map((i) => i.foodId)).sort((a, b) => (count.get(a.protein) ?? 0) - (count.get(b.protein) ?? 0))[0];
      if (!next) continue;
      const parts = mealItems(next, meal);
      count.set(next.protein, (count.get(next.protein) ?? 0) + 1);
      items = items.map((i) => parts.find((p) => p.slot === i.slot) ?? i);
      for (const i of lost) changing.splice(changing.indexOf(i), 1);
    }
    for (const item of changing) {
      const others = items.filter((i) => i.slot !== item.slot);
      const want = meatFree === day.weekday || (isProtein(item.slot) && !isFlesh(item.foodId)) ? "any" : wantFor(item.slot, day.weekday, who.diet);
      const next = freshFor(item.slot, who, plan.avoid, want, others.map((i) => i.foodId), day.weekday).sort((a, b) => (count.get(a.id) ?? 0) - (count.get(b.id) ?? 0))[0];
      if (next) count.set(next.id, (count.get(next.id) ?? 0) + 1);
      items = next ? items.map((i) => (i.slot === item.slot ? { slot: i.slot, foodId: next.id } : i)) : others;
    }
    return withPortions(day, items, plan.targets);
  });
  return { ...plan, days };
}

export function applyDietEdit(plan: DietPlan, who: Eater, edit: DietEdit): DietEditResult {
  if (isOld(plan)) return { ok: false, error: `${OLD_PLAN} Make a new plan to change it.` };
  let next: DietPlan;
  let change: string;

  if (edit.type === "avoid") {
    const ids = edit.ids.filter((id) => !plan.avoid.includes(id));
    if (!ids.length) return { ok: false, error: edit.ids.length ? `${edit.ids.map(nameOf).join(", ")} is already left out.` : "Name a food to leave out." };
    const avoid = [...plan.avoid, ...ids];
    const gone = plan.days.flatMap((d) => d.items).filter((i) => { const f = getFood(i.foodId); return !f || !isSafe(f, who, avoid); });
    next = refill({ ...plan, avoid, notes: notesFor(who, avoid, plan.targets) }, who, (i) => gone.includes(i));
    const dishes = [...new Set(gone.map((i) => getFood(i.foodId)?.name ?? ""))].filter(Boolean);
    change = dishes.length ? `Left out ${ids.map(nameOf).join(", ")}: replaced ${dishes.join(", ")}` : `Left out ${ids.map(nameOf).join(", ")}. It wasn't in this week's plan`;
  } else {
    const day = plan.days.find((d) => d.weekday === edit.weekday);
    if (!day) return { ok: false, error: "Pick a day from Monday to Sunday." };
    const name = WEEKDAYS[day.weekday];
    if (edit.type === "veg_day") {
      const old = day.items.filter((i) => isFlesh(i.foodId));
      if (!old.length) return { ok: false, error: `${name} already has no eggs, meat or fish.` };
      next = refill(plan, who, (i, d) => d === day && old.includes(i), day.weekday);
      const now = next.days.find((d) => d.weekday === day.weekday)!.items.find((i) => i.slot === old[0].slot);
      change = `${name} is vegetarian: ${getFood(old[0].foodId)!.name} → ${(now && getFood(now.foodId)?.name) ?? "nothing"}`;
    } else {
      const item = day.items.find((i) => i.slot === edit.slot);
      if (!item) return { ok: false, error: `${name} has no "${edit.slot}".` };
      const options = dishOptions(plan, who, day.weekday, edit.slot);
      const to = options.find((f) => f.id === edit.toFoodId);
      if (!to) {
        const wanted = getFood(edit.toFoodId);
        const meat = wanted?.group === "flesh" && isSafe(wanted, who, plan.avoid) && hasFlesh({ items: day.items.filter((i) => i !== item) });
        return {
          ok: false,
          error: meat
            ? `${name} already has an egg, meat or fish dish. The guideline's amounts allow for about one a day, so swap that one instead.`
            : `${wanted?.name ?? edit.toFoodId} doesn't fit there with their diet, allergies and food style. Options: ${options.map((f) => f.id).join(", ") || "none"}.`,
        };
      }
      const items = day.items.map((i) => (i === item ? { slot: i.slot, foodId: to.id } : i));
      next = { ...plan, days: plan.days.map((d) => (d === day ? withPortions(d, items, plan.targets) : d)) };
      change = `${name} ${DIET_SLOTS[edit.slot].meal}: ${getFood(item.foodId)!.name} → ${to.name}`;
    }
  }
  const before = new Set(validateDiet(plan, who));
  const problem = validateDiet(next, who).find((p) => !before.has(p));
  return problem ? { ok: false, error: problem } : { ok: true, plan: next, change };
}
