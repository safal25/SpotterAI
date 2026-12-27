import { getFood, type Food } from "@/data/foods";
import { add, OIL_PER_GRAM, perGram, ZERO, type Macros } from "./macros";
import { DIET_SLOTS, type DietDay, type DietItem, type Energy, type Targets } from "./types";

/** Fat should bring 20 to 35% of the day's energy. We aim a little inside that. */
export const FAT_RANGE = [0.2, 0.35] as const;

const to5 = (n: number) => Math.round(n / 5) * 5;

/** One thing the fit may turn up or down. `start` is the guideline's amount, which it stays close to. */
type Lever = { start: number; min: number; max: number; step: number; per: Macros };
/** The most energy one meal's grain should bring. Bread weighs more than flour or rice for the same energy. */
const GRAIN_MOST = { breakfast: 330, lunch: 650, dinner: 650 } as const;
/** Nobody wants six wraps for lunch. Big eaters may have a quarter more, and the rest of the energy goes to other foods. */
const MOST_PIECES: Record<string, number> = { toast: 4, breakfast_wrap: 2, ragi_pancakes: 3, wrap: 3, sandwich_bread: 4, jowar_tortilla: 5, roti: 5, bajra_roti: 4, jowar_roti: 4, ragi_mudde: 2 };
const BIG_EATER_KCAL = 2500;
const mostGrain = (f: Food, meal: string, kcal: number) => {
  const byEnergy = Math.floor(GRAIN_MOST[meal as keyof typeof GRAIN_MOST] / perGram(f).kcal / 5) * 5;
  const pieces = (MOST_PIECES[f.id] ?? Infinity) * (kcal > BIG_EATER_KCAL ? 1.25 : 1);
  return Math.min(byEnergy, Math.ceil(pieces) * f.per);
};

/** Sensible portions for the dishes that bring protein */
function proteinRange(f: Food, usual: number): [start: number, min: number, max: number, step: number] {
  if (f.id === "peanut_butter") return [15, 15, 30, 5];
  if (f.id === "greek_yogurt") return [150, 100, 200, 25];
  if (f.group === "mains") return f.has.includes("paneer") ? [75, 50, 100, 5] : [125, 75, 200, 25];
  // The guideline advises up to 900 g of eggs, meat and fish a week (p. 60). Eggs are always two.
  if (f.group === "flesh") return f.has.includes("egg") ? [100, 100, 100, 50] : [100, 100, 125, 5];
  return [to5(Math.min(60, Math.max(20, usual))), 15, 60, 5];
}

const over = (n: number) => (n > 0 ? n : 0);
/** How far a day is from its targets. Calories first, then fat and protein, then staying close to the guideline. */
function miss(kcal: number, protein: number, fatG: number, moved: number, e: Energy) {
  const fat = (fatG * 900) / kcal;
  return (
    (400 * Math.abs(kcal - e.kcal)) / e.kcal +
    8 * (over(22 - fat) + over(fat - 33)) +
    (300 * over(e.protein - protein) + 50 * over(protein - 1.25 * e.protein)) / e.protein +
    2 * moved
  );
}

/**
 * Sets every portion so the day meets its calories and protein. Vegetables and whey are fixed, and fruit never goes below the guideline.
 * It tries small steps, one or two foods at a time, and stops when nothing brings the day closer.
 */
export function fitDay(chosen: Pick<DietItem, "slot" | "foodId">[], targets: Targets & { energy: Energy }): Pick<DietDay, "items" | "oil"> {
  const items = chosen.map((i) => ({ ...i, f: getFood(i.foodId)!, ...DIET_SLOTS[i.slot] }));
  const grams = new Map<string, number>();
  let fixed = ZERO;
  const levers: Lever[] = [];
  const own: { slot: DietItem["slot"]; lever: number }[] = [];
  const lever = (slot: DietItem["slot"], f: Food, start: number, min: number, max: number, step: number) => {
    own.push({ slot, lever: levers.length });
    levers.push({ start: Math.min(max, Math.max(min, start)), min, max, step, per: perGram(f) });
  };

  const grains = items.filter((i) => i.group === "cereals");
  const whole = grains.reduce((n, i) => n + i.share, 0);
  for (const i of items) {
    const { f, slot, share, group } = i;
    if (group === "cereals") continue;
    if (group === "pulses") lever(slot, f, ...proteinRange(f, targets.pulses * share));
    else if (group === "dairy") lever(slot, f, f.id === "yogurt_dip" ? 100 : to5(targets.dairy * share), f.id === "yogurt_dip" ? 75 : 100, f.id === "yogurt_dip" ? 200 : 300, 25);
    else if (group === "nuts") lever(slot, f, targets.nuts, 10, f.per === 10 ? 30 : 60, 5);
    else if (group === "fruit") lever(slot, f, targets.fruit, targets.fruit, 300, 50);
    else {
      const same = items.filter((x) => x.group === group);
      const g = group === "whey" ? f.per : to5((targets[group] * share) / same.reduce((n, x) => n + x.share, 0));
      grams.set(slot, g);
      fixed = add(fixed, perGram(f), g);
    }
  }
  const oil = levers.push({ start: targets.oil, min: 5, max: 50, step: 5, per: OIL_PER_GRAM }) - 1;
  const grain = grains.length
    ? levers.push({
        start: targets.cereals, min: 60, max: grains.reduce((n, i) => n + mostGrain(i.f, i.meal, targets.energy.kcal), 0), step: 5,
        per: grains.reduce((n, i) => add(n, perGram(i.f), i.share / whole), ZERO),
      }) - 1
    : -1;

  const at = levers.map((l) => l.start);
  // Grain fills whatever is left, so moving it costs nothing.
  const moved = (i: number, g: number) => (i === grain ? 0 : Math.abs(g - levers[i].start) / levers[i].start);
  const now = levers.reduce((n, l, i) => add(n, l.per, at[i]), fixed);
  let { kcal, protein, fat } = now;
  let drift = 0;
  let best = miss(kcal, protein, fat, drift, targets.energy);
  const steps = levers.flatMap((l, i) => (i === grain ? [l.step, -l.step, 40, -40] : [l.step, -l.step]).map((by) => ({ i, by })));

  // This runs thousands of times a plan, so each try only works out what its step changes.
  for (let round = 0; round < 200; round++) {
    const allowed = steps.flatMap(({ i, by }) => {
      const l = levers[i], g = at[i] + by;
      return g < l.min || g > l.max ? [] : [{ i, by, kcal: l.per.kcal * by, protein: l.per.protein * by, fat: l.per.fat * by, drift: moved(i, g) - moved(i, at[i]) }];
    });
    let first = -1, second = -1;
    for (let a = 0; a < allowed.length; a++) {
      const x = allowed[a];
      const alone = miss(kcal + x.kcal, protein + x.protein, fat + x.fat, drift + x.drift, targets.energy);
      if (alone < best - 1e-6) { best = alone; first = a; second = -1; }
      for (let b = a + 1; b < allowed.length; b++) {
        const y = allowed[b];
        if (y.i === x.i) continue;
        const both = miss(kcal + x.kcal + y.kcal, protein + x.protein + y.protein, fat + x.fat + y.fat, drift + x.drift + y.drift, targets.energy);
        if (both < best - 1e-6) { best = both; first = a; second = b; }
      }
    }
    if (first < 0) break;
    for (const n of [first, second]) {
      if (n < 0) continue;
      const x = allowed[n];
      at[x.i] += x.by; kcal += x.kcal; protein += x.protein; fat += x.fat; drift += x.drift;
    }
  }

  for (const { slot, lever: i } of own) grams.set(slot, at[i]);
  // Share the grain between meals. What one meal has no room for goes to the next.
  let left = grain >= 0 ? at[grain] : 0;
  for (const i of grains) grams.set(i.slot, Math.min(mostGrain(i.f, i.meal, targets.energy.kcal), to5((at[grain] * i.share) / whole)));
  left -= grains.reduce((n, i) => n + grams.get(i.slot)!, 0);
  for (const i of grains) {
    const now = grams.get(i.slot)!;
    const g = Math.max(5, Math.min(mostGrain(i.f, i.meal, targets.energy.kcal), now + left));
    grams.set(i.slot, g);
    left -= g - now;
  }
  return { items: chosen.map(({ slot, foodId }) => ({ slot, foodId, grams: grams.get(slot)! })), oil: at[oil] };
}
