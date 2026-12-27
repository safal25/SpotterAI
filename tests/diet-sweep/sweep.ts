import { describe, expect, it } from "vitest";
import { ALLERGENS, allergensIn, getFood, INGREDIENT_IDS, type Allergen } from "@/data/foods";
import { dietFromRules, planWith, wantFor } from "@/lib/diet/assemble";
import { mayHaveWhey } from "@/lib/diet/answers";
import { candidatesFor, mealsFor } from "@/lib/diet/candidates";
import { applyDietEdit, dishOptions } from "@/lib/diet/edit";
import { FAT_RANGE } from "@/lib/diet/fit";
import { dayMacros, fatShare } from "@/lib/diet/macros";
import { DIET_SLOT_IDS, STYLES, type DietPlan, type Eater } from "@/lib/diet/types";
import { validateDiet } from "@/lib/diet/validate";
import { GOALS, type Diet, type Goal } from "@/lib/profile";
import { profile } from "../fixtures";

const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];
const eater = (over: Partial<Eater>): Eater => ({ ...profile(), heightCm: 170, weightKg: 65, daysPerWeek: 3, sex: "man", activity: "sitting", style: "mix", allergens: [], ...over });
const dishes = (p: DietPlan) => p.days.flatMap((d) => d.items).map((i) => getFood(i.foodId)!);

/** Thousands of plans for one diet. Each diet has its own file, so they run at the same time. */
export const sweep = (diet: Diet) =>
  describe(`every kind of person: ${diet}`, () => {
    const SETS: Allergen[][] = [[], ...keys(ALLERGENS).map((a) => [a]), ["milk", "soya"], ["peanuts", "tree_nuts"], ["wheat", "milk"], keys(ALLERGENS)];
    it.each(keys(STYLES))("are valid and safe for every mix of sex, activity, age, goal and allergy: %s", (style) => {
      let checked = 0;
      for (const sex of ["man", "woman"] as const) for (const activity of ["sitting", "on_feet"] as const) for (const age of [28, 66])
        for (const goal of keys(GOALS) as Goal[]) for (const allergens of SETS) {
          const whey = checked % 2 === 0 && mayHaveWhey(diet, allergens);
          const who = eater({ sex, activity, age, goal, diet, style, allergens, whey });
          const plan = dietFromRules(who);
          const label = JSON.stringify({ sex, activity, age, goal, diet, style, allergens });
          const problems = validateDiet(plan, who);
          if (problems.length) expect(problems, label).toEqual([]);
          // Checked again here without the validator, straight from the ingredients.
          for (const f of dishes(plan)) if (allergensIn(f).some((a) => allergens.includes(a))) expect.fail(`${f.id} for ${label}`);
          if (plan.days.some((d) => d.items.length !== DIET_SLOT_IDS.length - (whey ? 0 : 1))) expect.fail(`a part is missing for ${label}`);
          for (const d of plan.days) {
            const m = dayMacros(d, plan), { kcal } = plan.targets.energy!;
            if (Math.abs(m.kcal - kcal) > kcal * 0.05) expect.fail(`${m.kcal} kcal, not ${kcal}, for ${label}`);
            if (fatShare(m) < FAT_RANGE[0] - 0.01 || fatShare(m) > FAT_RANGE[1] + 0.01) expect.fail(`${fatShare(m)} fat for ${label}`);
          }
          checked += 1;
        }
      expect(checked).toBe(2 * 2 * 2 * 3 * SETS.length);
    });
    it("never lead to a plan we'd refuse, whatever it picks and whatever people avoid", () => {
      let seed = 7 + diet.length;
      const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
      const sets: Allergen[][] = [[], ["wheat"], ["milk", "soya"], ["wheat", "peanuts", "tree_nuts"], keys(ALLERGENS)];
      const some = <T extends { id: string }>(list: T[]) => (list.length ? list[random(list.length)].id : undefined);
      for (const style of keys(STYLES)) for (const allergens of sets) for (let n = 0; n < 12; n++) {
        const who = eater({ diet, style, allergens, whey: n % 2 === 0 && mayHaveWhey(diet, allergens), goal: (keys(GOALS) as Goal[])[n % 3] });
        const avoid = Array.from({ length: [0, 2, 10, 25][n % 4] }, () => INGREDIENT_IDS[random(INGREDIENT_IDS.length)] as string);
        const picks = Array.from({ length: 7 }, (_, d) => ({
          ...Object.fromEntries(DIET_SLOT_IDS.map((s) => [s, some(candidatesFor(s, who, avoid, wantFor(s, d, diet), d))])),
          meals: Object.fromEntries((["breakfast", "lunch", "dinner"] as const).map((m) => [m, some(mealsFor(m, who, avoid, wantFor(`${m}_protein`, d, diet), []))])),
        }));
        const problems = validateDiet(planWith(who, picks, "sarvam-105b", avoid).plan, who);
        if (problems.length) expect(problems, JSON.stringify({ diet, style, allergens, avoid })).toEqual([]);
      }
    });
    it.each(["modern", "mix"] as const)("every swap offered really works: %s", (style) => {
      const e = eater({ diet, style }), p = dietFromRules(e);
      for (const d of p.days) for (const slot of DIET_SLOT_IDS) for (const f of dishOptions(p, e, d.weekday, slot)) {
        const done = applyDietEdit(p, e, { type: "swap", weekday: d.weekday, slot, toFoodId: f.id });
        if (!done.ok) expect.fail(`${style} ${d.weekday} ${slot} ${f.id}: ${done.error}`);
      }
    });
  });
