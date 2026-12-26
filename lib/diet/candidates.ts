import { allergensIn, fitsDiet, FOODS, getFood, type Food } from "@/data/foods";
import { isAvoided } from "./avoid";
import { DIET_SLOTS, type DietSlot, type Eater } from "./types";

export type Limits = Pick<Eater, "diet" | "allergens" | "style">;
/** What a slot asks for on a given day, to reach the guideline's weekly mix */
export type Want = "any" | "whole" | "millet" | "animal" | "fish";

/** Safety only: the diet they follow, allergies, and foods they avoid. */
export const isSafe = (f: Food, who: Pick<Limits, "diet" | "allergens">, avoid: readonly string[]) =>
  fitsDiet(f, who.diet) && !allergensIn(f).some((a) => who.allergens.includes(a)) && !isAvoided(f, avoid);

const PROTEIN: DietSlot[] = ["breakfast_protein", "lunch_protein", "dinner_protein"];
export const isProtein = (slot: DietSlot) => PROTEIN.includes(slot);

/** Dishes that belong in a slot, whoever is eating */
export const fitsSlot = (f: Food, slot: DietSlot) =>
  f.meals.includes(DIET_SLOTS[slot].meal) && (f.group === DIET_SLOTS[slot].group || (f.group === "flesh" && isProtein(slot)));

const notFlesh = (f: Food) => f.group !== "flesh";
const suits = (f: Food, want: Want) =>
  want === "whole" ? f.grain === "whole"
  : want === "millet" ? f.grain === "millet"
  : want === "animal" ? f.group === "flesh"
  : want === "fish" ? f.has.includes("fish")
  : f.group !== "flesh" && f.grain !== "millet";

/** Keeps the narrower list if it has enough dishes in it. */
const prefer = (list: Food[], test: (f: Food) => boolean, enough = 1) => {
  const some = list.filter(test);
  return some.length >= enough ? some : list;
};

/** Every dish this person could have in a slot, best matches first. */
export function dishesFor(slot: DietSlot, who: Limits, avoid: readonly string[]): Food[] {
  const safe = FOODS.filter((f) => fitsSlot(f, slot) && isSafe(f, who, avoid));
  // Real dairy if they can have it, then soya, then a drink with added calcium.
  const level = Math.min(...safe.map((f) => f.standIn ?? 0));
  const usable = safe.filter((f) => (f.standIn ?? 0) === level);
  if (who.style === "mix") return usable;
  // Borrow from the other food style before leaving part of a meal empty.
  const styled = usable.filter((f) => f.style === "any" || f.style === who.style);
  return styled.some(notFlesh) ? styled : usable;
}

/** Whether a slot can be filled without a second egg, meat or fish dish that day */
export const canFill = (slot: DietSlot, who: Limits, avoid: readonly string[]) => dishesFor(slot, who, avoid).some(notFlesh);

/** The dishes to choose from when building the week. */
export function candidatesFor(slot: DietSlot, who: Limits, avoid: readonly string[], want: Want = "any"): Food[] {
  const all = dishesFor(slot, who, avoid);
  if (want === "fish" && !all.some((f) => suits(f, "fish"))) want = "animal";
  if (want === "animal" && !all.some((f) => suits(f, "animal"))) want = "any";
  // Millets have their own days, so the week stays near the guideline's 20 to 30%. Without wheat, they fill in.
  if (want === "any") return prefer(all.filter(notFlesh), (f) => suits(f, "any"), 3);
  return prefer(all, (f) => suits(f, want));
}

/** Two dishes that would feel like the same one on the same day */
export const repeats = (f: Food, slot: DietSlot, others: readonly string[]) =>
  !f.staple && others.some((id) => id === f.id || (isProtein(slot) && getFood(id)?.name === f.name));

/** Dishes not yet eaten that day. Variety within the day comes before the weekly mix, so this widens the list if it has to. */
export function freshFor(slot: DietSlot, who: Limits, avoid: readonly string[], want: Want, others: readonly string[]): Food[] {
  const first = candidatesFor(slot, who, avoid, want);
  for (const list of [() => first, () => candidatesFor(slot, who, avoid), () => dishesFor(slot, who, avoid).filter(notFlesh)]) {
    const fresh = list().filter((f) => !repeats(f, slot, others));
    if (fresh.length) return fresh;
  }
  return first;
}
