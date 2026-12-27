import { describe, expect, it } from "vitest";
import { ALLERGENS, allergensIn, dietOf, FOODS, getFood, INGREDIENT_IDS, type Allergen, type IngredientId } from "@/data/foods";
import { NAMED_MEALS, partsOf } from "@/data/meals";
import { NUTRIENTS, type NutrientId } from "@/data/nutrients";
import { FOOD_RULES, RULES } from "@/data/rules";
import { dietFromRules, hasFlesh, planWith, wantFor } from "@/lib/diet/assemble";
import { answersSchema, startingAnswers, toSave, withAllergy, type Answers } from "@/lib/diet/answers";
import { allergensOf, allergicFoods, parseFoods, widenForAllergy } from "@/lib/diet/avoid";
import { candidatesFor, dishesFor, freshFor, isModern, namedMeal } from "@/lib/diet/candidates";
import { applyDietEdit, dishOptions } from "@/lib/diet/edit";
import { asksForPortion, healthReply, languageOf } from "@/lib/diet/health";
import { amountOf } from "@/lib/diet/measure";
import { mealRules } from "@/lib/diet/reasons";
import { activityFactor, energyFor, LEAST_KCAL, MOST_KCAL, restingKcal } from "@/lib/diet/energy";
import { dayMacros, mealMacros, mixOf, perGram, weekMacros } from "@/lib/diet/macros";
import { proteinNote } from "@/lib/diet/summary";
import { targetsFor } from "@/lib/diet/targets";
import { DIET_SLOTS, DIET_SLOT_IDS, MEALS, STYLES, type DietPlan, type Eater } from "@/lib/diet/types";
import { isOld, OLD_PLAN, validateDiet, weekMix } from "@/lib/diet/validate";
import { DIETS, GOALS, type Diet, type Goal } from "@/lib/profile";
import { profile } from "./fixtures";

const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];
const eater = (over: Partial<Eater> = {}): Eater => ({ ...profile(), heightCm: 170, weightKg: 65, daysPerWeek: 3, sex: "man", activity: "sitting", style: "mix", allergens: [], ...over });
const dishes = (p: DietPlan) => p.days.flatMap((d) => d.items).map((i) => getFood(i.foodId)!);

describe("dish list", () => {
  it("has unique ids that never clash with an ingredient", () => {
    const ids = [...FOODS.map((f) => f.id), ...INGREDIENT_IDS];
    const twice = ids.filter((id, i) => ids.indexOf(id) !== i);
    // A plain food such as banana is both. They must mean the same thing.
    for (const id of twice) expect(getFood(id)!.has, id).toContain(id);
  });
  it("works out allergens and diet from ingredients", () => {
    expect(allergensIn(getFood("tandoori_chicken")!)).toEqual(["milk"]);
    expect(dietOf(getFood("tandoori_chicken")!)).toBe("nonveg");
    expect(allergensIn(getFood("lemon_rice")!)).toEqual(["peanuts"]);
    expect([dietOf(getFood("egg_curry")!), dietOf(getFood("curd")!), dietOf(getFood("tofu")!)]).toEqual(["egg", "veg", "vegan"]);
  });
});

describe("daily amounts", () => {
  const amounts = (over: Partial<Eater>) => { const t = targetsFor(eater(over)); return [t.cereals, t.pulses, t.greens, t.vegetables, t.roots, t.fruit, t.nuts, t.dairy, t.oil]; };
  it("match every row the guideline publishes for adults", () => {
    const man = (weightKg: number) => ({ sex: "man" as const, weightKg, heightCm: weightKg === 55 ? 160 : 172 });
    const woman = (weightKg: number) => ({ sex: "woman" as const, weightKg, heightCm: 157 });
    const feet = { activity: "on_feet" as const };
    expect(amounts(man(65))).toEqual([260, 85, 100, 200, 100, 100, 40, 300, 30]);
    expect(amounts({ ...man(65), ...feet })).toEqual([370, 120, 100, 200, 100, 100, 45, 300, 40]);
    expect(amounts(man(55))).toEqual([230, 75, 100, 200, 100, 100, 30, 300, 30]);
    expect(amounts({ ...man(55), ...feet })).toEqual([320, 105, 100, 200, 100, 100, 40, 300, 35]);
    expect(amounts(woman(55))).toEqual([190, 60, 100, 200, 100, 100, 30, 300, 25]);
    expect(amounts({ ...woman(55), ...feet })).toEqual([270, 90, 100, 200, 100, 100, 40, 300, 30]);
    expect(amounts(woman(50))).toEqual([180, 60, 100, 200, 100, 100, 25, 300, 25]);
    expect(amounts({ ...woman(50), ...feet })).toEqual([250, 85, 100, 200, 100, 100, 30, 300, 30]);
    expect(amounts({ ...man(65), age: 61 })).toEqual([170, 75, 100, 200, 100, 150, 30, 400, 25]);
    expect(amounts({ ...woman(55), age: 61 })).toEqual([140, 70, 100, 200, 100, 150, 30, 400, 15]);
  });
  it("use moderate amounts for people who train 4 or more days", () => {
    expect(targetsFor(eater({ daysPerWeek: 4 })).row).toBe("moderate");
    expect(targetsFor(eater({ daysPerWeek: 3 })).row).toBe("sedentary");
  });
  it("use a healthy weight for the person's height", () => {
    expect(targetsFor(eater({ heightCm: 170, weightKg: 110 })).forKg).toBe(66);
    expect(targetsFor(eater({ heightCm: 170, weightKg: 45 })).forKg).toBe(53);
  });
});

describe("calories and protein", () => {
  const energy = (over: Partial<Eater>) => energyFor(eater(over));
  it("at rest match the Mifflin-St Jeor formula worked out by hand", () => {
    // 10 x 65 + 6.25 x 172 - 5 x 28 + 5, and 10 x 55 + 6.25 x 160 - 5 x 26 - 161
    expect(restingKcal({ sex: "man", weightKg: 65, heightCm: 172, age: 28 })).toBe(1590);
    expect(restingKcal({ sex: "woman", weightKg: 55, heightCm: 160, age: 26 })).toBe(1259);
    expect(restingKcal({ sex: "man", weightKg: 90, heightCm: 175, age: 40 })).toBe(1798.75);
  });
  it("use an activity level inside the published ranges", () => {
    const f = (activity: Eater["activity"], daysPerWeek: number) => activityFactor({ activity, daysPerWeek });
    expect([f("sitting", 3), f("sitting", 4), f("on_feet", 3), f("on_feet", 6)].map((n) => +n.toFixed(2))).toEqual([1.5, 1.6, 1.7, 1.8]);
  });
  it("follow the goal", () => {
    const man = { age: 28, heightCm: 172, weightKg: 65 }, woman = { sex: "woman" as const, age: 26, heightCm: 160, weightKg: 55 };
    expect(energy({ ...man, goal: "muscle" })).toMatchObject({ rest: 1590, burn: 2385, kcal: 2600, protein: 104, change: "surplus" });
    expect(energy({ ...man, goal: "transformation" })).toMatchObject({ kcal: 2400, change: "none" });
    expect(energy({ ...woman, goal: "fat_loss" })).toMatchObject({ rest: 1259, kcal: 1500, protein: 88, change: "cut" });
  });
  it("never cut for someone underweight, or older at a healthy weight", () => {
    expect(energy({ goal: "fat_loss", weightKg: 50 }).change).toBe("none");
    expect(energy({ goal: "fat_loss", age: 70 }).change).toBe("none");
    expect(energy({ goal: "fat_loss" }).change).toBe("cut");
  });
  it("stay between 1,200 and 3,200, and never below resting calories", () => {
    for (const sex of ["man", "woman"] as const) for (const age of [18, 45, 61, 90]) for (const heightCm of [120, 150, 170, 210]) for (const weightKg of [30, 50, 80, 160]) for (const goal of keys(GOALS) as Goal[]) {
      const e = energy({ sex, age, heightCm, weightKg, goal });
      expect(e.kcal).toBeGreaterThanOrEqual(LEAST_KCAL);
      expect(e.kcal).toBeLessThanOrEqual(MOST_KCAL);
      if (e.rest <= MOST_KCAL) expect(e.kcal, JSON.stringify({ sex, age, heightCm, weightKg, goal })).toBeGreaterThanOrEqual(e.rest);
      if (e.change === "cut" && e.kcal < MOST_KCAL) expect(e.burn - e.kcal).toBeLessThanOrEqual(525);
    }
  });
  it("don't set protein too high for heavier people", () => {
    expect(energy({ heightCm: 170, weightKg: 130 }).protein).toBe(Math.round(25 * 1.7 ** 2 * 1.6));
  });
});

describe("nutrients", () => {
  it("cover every dish", () => {
    for (const f of FOODS) {
      for (const id of keys(mixOf(f))) expect(NUTRIENTS, f.id).toHaveProperty(id);
      expect(perGram(f).kcal, f.id).toBeGreaterThan(0);
    }
  });
  it("have calories that roughly match their macros", () => {
    for (const [id, n] of Object.entries(NUTRIENTS)) {
      const fromMacros = 4 * n.protein + 4 * n.carbs + 9 * n.fat;
      expect(Math.abs(fromMacros - n.kcal), id).toBeLessThanOrEqual(Math.max(20, n.kcal * 0.17));
    }
  });
  it("only count what a dish really has", () => {
    // Every part of a mix has to be an ingredient of the dish, so an allergen can't slip in through its nutrients.
    const FROM: Partial<Record<NutrientId, IngredientId>> = {
      semolina: "wheat", bread: "wheat", wrap: "wheat", pasta: "wheat", brown_rice: "rice", besan: "chana", soya_chunks: "soya", tofu: "soya", soya_milk: "soya",
      chicken_breast: "chicken", tuna: "fish", drumstick_leaf: "drumstick", peanut_butter: "peanut", greek_yogurt: "curd", coconut_drink: "coconut", rice_drink: "rice",
    };
    for (const f of FOODS) for (const id of keys(mixOf(f))) expect(f.has as string[], `${f.id} ${id}`).toContain(FROM[id] ?? id);
  });
  it("give known portions sensible values", () => {
    const of = (id: string, g: number) => Math.round(perGram(getFood(id)!).protein * g);
    expect([of("boiled_eggs", 100), of("chicken_strips", 100), of("whey_shake", 30), of("paneer_bhurji", 50), of("toor_dal", 30)]).toEqual([13, 23, 23, 10, 7]);
    // 150 ml of milk as paneer is a 30 g piece
    expect(of("paneer_cubes", 150)).toBe(6);
  });
});

describe("weeks built by rules alone", () => {
  it("keep the guideline's vegetables and fruit, and reach the calories with sensible portions", () => {
    const who = eater({ diet: "nonveg", goal: "transformation", weightKg: 65 });
    const plan = dietFromRules(who);
    for (const day of plan.days) {
      const sum = (g: string) => day.items.filter((i) => getFood(i.foodId)!.group === g).reduce((n, i) => n + i.grams, 0);
      expect([sum("vegetables"), sum("greens"), sum("roots")]).toEqual([200, 100, 100]);
      expect(sum("fruit")).toBeGreaterThanOrEqual(100);
      for (const i of day.items) if (["wrap", "toast", "sandwich_bread"].includes(i.foodId)) expect(i.grams / getFood(i.foodId)!.per).toBeLessThanOrEqual(4);
      expect(day.oil).toBeLessThanOrEqual(50);
      for (const i of day.items) expect(i.grams % 5, i.foodId).toBe(0);
    }
    expect(weekMacros(plan).protein).toBeGreaterThanOrEqual(plan.targets.energy!.protein * 0.95);
  });
  it("reach the guideline's mix of whole grains, millets, vegetables, meat and fish", () => {
    for (const style of keys(STYLES)) for (const diet of keys(DIETS) as Diet[]) {
      const mix = weekMix(dietFromRules(eater({ style, diet })));
      expect(mix.milletPct, `${style} ${diet}`).toBeGreaterThanOrEqual(20);
      // Modern weeks use millet bowls and jowar tacos too, so they may have more.
      expect(mix.milletPct, `${style} ${diet}`).toBeLessThanOrEqual(style === "modern" ? 45 : 32);
      expect(mix.wholePct, `${style} ${diet}`).toBeGreaterThanOrEqual(50);
      expect(mix.vegFruitG).toBeGreaterThanOrEqual(500);
      if (diet !== "nonveg" && diet !== "egg") expect(mix.fleshG).toBe(0);
      expect(mix.fleshG).toBeLessThanOrEqual(900);
      if (diet === "nonveg") expect(mix.fishG).toBeGreaterThanOrEqual(200);
    }
  });
  it("don't repeat a main dish more than the list forces", () => {
    for (const style of keys(STYLES)) {
      const count = new Map<string, number>();
      // Wraps, pasta and herb rice carry the modern meals, so they may come up more often.
      for (const f of dishes(dietFromRules(eater({ style })))) if (!f.staple && !(f.style === "modern" && f.group === "cereals")) count.set(f.id, (count.get(f.id) ?? 0) + 1);
      for (const [id, n] of count) expect(n, `${style} ${id}`).toBeLessThanOrEqual(3);
    }
  });
  it("give enough choice in every slot for every style and diet", () => {
    for (const style of keys(STYLES)) for (const diet of keys(DIETS) as Diet[]) for (const slot of DIET_SLOT_IDS)
      if (slot !== "snack_whey") expect(dishesFor(slot, { style, diet, allergens: [] }, []).length, `${style} ${diet} ${slot}`).toBeGreaterThanOrEqual(DIET_SLOTS[slot].group === "dairy" ? 1 : 4);
  });
  it("cite only food rules, with a published source for every meal", () => {
    const who = eater({ diet: "nonveg" });
    for (const day of dietFromRules(who).days) for (const m of MEALS) {
      const ids = mealRules(day, m.id);
      expect(ids.some((id) => RULES[id].basis === "source"), m.id).toBe(true);
      for (const id of ids) expect(FOOD_RULES).toContain(RULES[id]);
    }
  });
});

describe("the model's picks", () => {
  it("are dropped when unsafe, unknown or overused", () => {
    const who = eater({ diet: "veg", allergens: ["peanuts"] });
    const bad = Array.from({ length: 7 }, () => ({ snack_nuts: "roasted_peanuts", lunch_protein: "chicken_curry", dinner_protein: "rajma_curry", dinner_greens: "made_up" }));
    const { plan, used } = planWith(who, bad, "sarvam-105b");
    expect(validateDiet(plan, who)).toEqual([]);
    expect(used).toBe(2);
    expect(dishes(plan).filter((f) => f.id === "rajma_curry").length).toBeLessThanOrEqual(2);
  });
  it("widen the list when the only match was already eaten that day", () => {
    const who = eater({ style: "north", allergens: ["wheat"], diet: "veg" });
    const options = freshFor("dinner_grain", who, [], "whole", ["brown_rice"]).map((f) => f.id);
    expect(options.length).toBeGreaterThan(0);
    expect(options).not.toContain("brown_rice");
  });
  it("can be whole modern meals", () => {
    const who = eater({ style: "modern", diet: "nonveg" });
    const { plan } = planWith(who, [{ meals: { breakfast: "oats_yogurt", lunch: "burrito_chicken" } }], "sarvam-105b");
    expect([namedMeal(plan.days[0].items, "breakfast")?.name, namedMeal(plan.days[0].items, "lunch")?.name]).toEqual(["Overnight oats with Greek yogurt", "Chicken burrito bowl"]);
    // A meal that isn't allowed is replaced
    const veg = planWith(eater({ style: "modern", diet: "veg" }), [{ meals: { lunch: "burrito_chicken" } }], "sarvam-105b");
    expect([veg.used, dishes(veg.plan).some((f) => f.group === "flesh")]).toEqual([0, false]);
  });
  it("are kept when they fit", () => {
    const who = eater();
    const good = Array.from({ length: 7 }, (_, d) => Object.fromEntries(DIET_SLOT_IDS.map((s) => [s, candidatesFor(s, who, [], wantFor(s, d, who.diet))[0]?.id])));
    expect(planWith(who, good, "sarvam-105b").used).toBeGreaterThan(30);
  });
});

describe("foods people type", () => {
  it("are matched in English, Hinglish and Hindi", () => {
    expect(parseFoods("Allergic to peanuts, and I don't like karela")).toEqual({ ids: ["peanut", "karela"], unknown: [] });
    expect(parseFoods("moongphali se allergy hai, paneer mat do")).toEqual({ ids: ["peanut", "paneer"], unknown: [] });
    expect(parseFoods("दूध और अंडा").ids).toEqual(expect.arrayContaining(["milk", "egg"]));
    expect(parseFoods("sweet potatoes").ids).toEqual(["sweet_potato"]);
    expect(parseFoods("none")).toEqual({ ids: [], unknown: [] });
  });
  it("never let a dish name hide an ingredient", () => {
    expect(parseFoods("allergic to almonds and walnuts").ids).toEqual(["almond", "walnut"]);
    expect(parseFoods("no sugar")).toEqual({ ids: [], unknown: ["sugar"] });
    expect(widenForAllergy(parseFoods("soya milk").ids)).toContain("soya");
  });
  it("cover whole families", () => {
    expect(parseFoods("nuts").ids).toEqual(expect.arrayContaining(["peanut", "almond", "cashew", "walnut", "pista"]));
    expect(parseFoods("dairy").ids).toEqual(expect.arrayContaining(["milk", "curd", "paneer"]));
  });
  it("are reported when we don't know them, instead of being ignored", () => {
    expect(parseFoods("onion, kiwi")).toEqual({ ids: [], unknown: ["onion", "kiwi"] });
    expect(dietFromRules(eater({ allergies: "kiwi" })).notes.join()).toMatch(/couldn't match "kiwi"/);
  });
  it("stretch to everything with the same allergen", () => {
    expect(allergensOf(["milk"])).toEqual(["milk"]);
    expect(widenForAllergy(["milk"])).toEqual(expect.arrayContaining(["milk", "curd", "paneer"]));
    expect(widenForAllergy(["karela"])).toEqual(["karela"]);
  });
  it("keep typed foods out of the plan", () => {
    const plan = dietFromRules(eater({ allergies: "no rajma, palak" }));
    expect(dishes(plan).some((f) => f.has.includes("rajma") || f.has.includes("palak"))).toBe(false);
  });
});

describe("allergies", () => {
  it.each([
    ["I'm allergic to peanuts, no paneer", ["peanut"]],
    ["allergic to milk and eggs. I don't like karela", ["milk", "egg"]],
    ["mujhe moongphali se allergy hai, paneer mat do", ["peanut"]],
    ["I have a peanut allergy, can I have more paneer?", ["peanut"]],
    ["lactose intolerant", ["milk", "curd", "paneer", "whey"]],
    ["I'm not allergic to milk", []],
    ["no allergies", []],
    ["mujhe doodh se allergy nahi hai", []],
    ["not allergic to milk but allergic to fish", ["fish"]],
    ["paneer mat do", []],
  ])("are read from what people write: %s", (text, ids) => expect(allergicFoods(text)).toEqual(ids));

  const answers = (over: Partial<Answers> = {}): Answers => ({ sex: "man", activity: "sitting", style: "mix", allergens: [], diet: "veg", avoidText: "", noCondition: true, ...over });
  it("typed as text count as ticked boxes", () => {
    expect(toSave(answers({ allergens: ["soya"], avoidText: "allergic to milk" })).dietPrefs.allergens).toEqual(["soya", "milk"]);
    expect(toSave(answers({ avoidText: "no paneer" })).dietPrefs.allergens).toEqual([]);
  });
  it("never save the health answer", () => {
    expect(JSON.stringify(toSave(answers()))).not.toContain("noCondition");
  });
  it("typed at signup are ticked on the diet screen", () => {
    expect(startingAnswers(profile({ allergies: "peanuts, karela" }), null, null)).toMatchObject({ allergens: ["peanuts"], avoidText: "peanuts, karela", guessed: true });
  });
  it("told to the coach are kept for the next plan", () => {
    const { dietPrefs: prefs } = toSave(answers());
    const kept = withAllergy(profile(), prefs, ["peanut", "baingan"]);
    expect(kept).toMatchObject({ dietPrefs: { allergens: ["peanuts"] }, allergies: "baingan" });
    const plan = { ...dietFromRules(eater()), avoid: ["paneer", "karela", "rajma_curry"] };
    const again = startingAnswers(profile({ allergies: "karela" }), prefs, plan);
    expect(again).toMatchObject({ avoidText: "karela, paneer, Rajma", guessed: false });
    expect(parseFoods(again.avoidText).ids).toEqual(expect.arrayContaining(["karela", "paneer", "rajma"]));
  });
  it("come with a warning about hidden allergens", () => {
    expect(dietFromRules(eater({ allergens: ["wheat"] })).notes.join()).toMatch(/hing/);
  });
});

describe("health conditions", () => {
  it.each(["Mujhe diabetes hai, uske hisaab se plan badal do", "I'm pregnant, is this ok?", "mujhe sugar hai", "I have high BP", "kidney problem hai", "मुझे डायबिटीज है"])("get a fixed reply that points to a doctor: %s", (text) =>
    expect(healthReply(text)).toMatch(/doctor|डॉक्टर/));
  it.each(["no sugar please", "Paneer mat do", "Why so much dal?", "Give me more rajma", "I'm allergic to peanuts"])("don't block normal requests: %s", (text) =>
    expect(healthReply(text)).toBeNull());
  it("are answered in the language they wrote in", () => {
    expect([languageOf("Mujhe diabetes hai"), languageOf("What do I eat on Monday?"), languageOf("मुझे पनीर नहीं चाहिए"), languageOf("Change the dal in Monday's dinner")]).toEqual(["Hinglish", "English", "Hindi", "English"]);
  });
});

describe("changes", () => {
  const who = eater({ diet: "nonveg" });
  const plan = dietFromRules(who);
  it("swap one dish and keep the day's totals", () => {
    const to = dishOptions(plan, who, 0, "dinner_greens")[0];
    const done = applyDietEdit(plan, who, { type: "swap", weekday: 0, slot: "dinner_greens", toFoodId: to.id });
    expect(done.ok && done.change).toContain(to.name);
    expect(done.ok && validateDiet(done.plan, who)).toEqual([]);
  });
  it("leave a food out of the whole week", () => {
    const done = applyDietEdit(plan, who, { type: "avoid", ids: ["chicken"] });
    if (!done.ok) throw new Error(done.error);
    expect(dishes(done.plan).some((f) => f.has.includes("chicken"))).toBe(false);
    expect(validateDiet(done.plan, who)).toEqual([]);
    expect(applyDietEdit(done.plan, who, { type: "avoid", ids: ["chicken"] }).ok).toBe(false);
  });
  it("make a day vegetarian and fill the gap", () => {
    const done = applyDietEdit(plan, who, { type: "veg_day", weekday: 1 });
    if (!done.ok) throw new Error(done.error);
    const tuesday = done.plan.days[1];
    expect(hasFlesh(tuesday)).toBe(false);
    expect(tuesday.items.filter((i) => i.slot.endsWith("_protein")).every((i) => ["pulses", "mains"].includes(getFood(i.foodId)!.group))).toBe(true);
    expect(applyDietEdit(done.plan, who, { type: "veg_day", weekday: 1 }).ok).toBe(false);
  });
  it("refuse anything unsafe, or a second meat dish in a day", () => {
    const allergic = eater({ diet: "nonveg", allergens: ["peanuts"] }), p = dietFromRules(allergic);
    expect(applyDietEdit(p, allergic, { type: "swap", weekday: 0, slot: "snack_nuts", toFoodId: "roasted_peanuts" }).ok).toBe(false);
    const second = applyDietEdit(plan, who, { type: "swap", weekday: 0, slot: "dinner_protein", toFoodId: "chicken_curry" });
    expect(second.ok ? "" : second.error).toMatch(/about one a day/);
  });
  it("are checked again if the person's answers change", () => {
    expect(validateDiet(plan, eater({ diet: "vegan" })).length).toBeGreaterThan(0);
  });
});

describe("modern meals", () => {
  it("are made of real dishes and have unique names", () => {
    for (const m of NAMED_MEALS) expect(partsOf(m).length, m.id).toBe(m.vegetable ? 3 : 2);
    expect(new Set(NAMED_MEALS.map((m) => m.name)).size).toBe(NAMED_MEALS.length);
  });
  it("are about two thirds of the main meals, for every diet and single allergy", () => {
    for (const diet of keys(DIETS) as Diet[]) for (const allergens of [[], ...keys(ALLERGENS).map((a) => [a])] as Allergen[][]) {
      const who = eater({ style: "modern", diet, allergens });
      const plan = dietFromRules(who);
      const names = plan.days.flatMap((d) => (["breakfast", "lunch", "dinner"] as const).filter((m) => isModern(who, d.weekday, m) && namedMeal(d.items, m)));
      expect(names.length, `${diet} ${allergens}`).toBe(14);
    }
  });
  it("never appear for people who picked Indian food", () => {
    for (const style of ["north", "south", "mix"] as const) for (const diet of keys(DIETS) as Diet[])
      expect(dishes(dietFromRules(eater({ style, diet }))).some((f) => f.style === "modern"), `${style} ${diet}`).toBe(false);
  });
  it("become another whole meal when a food in them is left out", () => {
    const who = eater({ style: "modern", diet: "veg" });
    const before = planWith(who, [{ meals: { lunch: "rice_paneer" } }], "sarvam-105b").plan;
    const done = applyDietEdit(before, who, { type: "avoid", ids: ["paneer"] });
    if (!done.ok) throw new Error(done.error);
    expect(namedMeal(done.plan.days[0].items, "lunch")).toBeDefined();
    expect(dishes(done.plan).some((f) => f.has.includes("paneer"))).toBe(false);
  });
});

describe("requests about portions", () => {
  it.each(["Give me double rice at lunch every day", "bigger portions please", "roti ki matra badhao", "I want more rice", "चावल दोगुना कर दो"])("are recognised: %s", (text) => expect(asksForPortion(text)).toBe(true));
  it.each(["Paneer mat do", "Give me more rajma", "Change Monday's dinner", "How much protein is this?", "Tuesday ko non-veg mat rakhna"])("leave other requests alone: %s", (text) => expect(asksForPortion(text)).toBe(false));
});

describe("whey", () => {
  const hasWhey = (who: Eater) => dishes(dietFromRules(who)).filter((f) => f.id === "whey_shake").length;
  it("is one scoop a day, only for people who asked", () => {
    expect([hasWhey(eater({ whey: true })), hasWhey(eater({ whey: false })), hasWhey(eater())]).toEqual([7, 0, 0]);
    expect(dietFromRules(eater({ whey: true })).days.every((d) => d.items.find((i) => i.slot === "snack_whey")?.grams === 30)).toBe(true);
  });
  it("is never given to vegans or with a milk allergy, whatever was saved", () => {
    expect([hasWhey(eater({ whey: true, diet: "vegan" })), hasWhey(eater({ whey: true, allergens: ["milk"] }))]).toEqual([0, 0]);
    const answers = { sex: "man", activity: "sitting", style: "modern", allergens: [], diet: "veg", avoidText: "", noCondition: true, whey: true } as const;
    expect(toSave(answersSchema.parse(answers)).dietPrefs.whey).toBe(true);
    expect(toSave(answersSchema.parse({ ...answers, diet: "vegan" })).dietPrefs.whey).toBe(false);
    expect(toSave(answersSchema.parse({ ...answers, avoidText: "allergic to milk" })).dietPrefs.whey).toBe(false);
  });
  it("can be taken out again, and is flagged if the answer changes", () => {
    const who = eater({ whey: true }), plan = dietFromRules(who);
    const done = applyDietEdit(plan, who, { type: "avoid", ids: parseFoods("whey protein").ids });
    if (!done.ok) throw new Error(done.error);
    expect(dishes(done.plan).some((f) => f.group === "whey")).toBe(false);
    expect(validateDiet(plan, eater({ whey: false })).length).toBeGreaterThan(0);
  });
  it("warns about soya, and is suggested only when it would help", () => {
    expect(dietFromRules(eater({ whey: true, allergens: ["soya"] })).notes.join()).toMatch(/soya lecithin/);
    const cut = eater({ goal: "fat_loss", diet: "veg", sex: "woman", heightCm: 160, weightKg: 55, style: "north" });
    const plan = dietFromRules(cut);
    if (weekMacros(plan).protein < plan.targets.energy!.protein * 0.92) expect(proteinNote(plan, true)).toMatch(/Whey would help/);
    expect(proteinNote(dietFromRules({ ...cut, whey: true }), false)).toBeNull();
  });
});

describe("plans made before calories were added", () => {
  const who = eater();
  const fresh = dietFromRules(who);
  const old: DietPlan = { ...fresh, targets: { ...fresh.targets, energy: undefined }, days: fresh.days.map(({ weekday, items }) => ({ weekday, items })) };
  it("still show their calories, but can't be changed", () => {
    expect(isOld(JSON.parse(JSON.stringify(old)))).toBe(true);
    expect(weekMacros(old).kcal).toBeGreaterThan(1000);
    expect(validateDiet(old, who)).toEqual([OLD_PLAN]);
    expect(applyDietEdit(old, who, { type: "avoid", ids: ["karela"] }).ok).toBe(false);
  });
});

describe("amounts on screen", () => {
  it("add up: meals make the day", () => {
    const plan = dietFromRules(eater({ style: "modern", whey: true }));
    for (const d of plan.days) {
      const meals = MEALS.map((m) => mealMacros(d, m.id, d.oil!));
      for (const k of ["kcal", "protein", "carbs", "fat"] as const) expect(meals.reduce((n, m) => n + m[k], 0)).toBe(dayMacros(d, plan)[k]);
    }
  });
  it("read naturally", () => {
    const text = (id: string, g: number) => { const a = amountOf(getFood(id)!, g); return `${a.home} (${a.weight})`; };
    expect(text("roti", 100)).toBe("3½ rotis (100 g flour)");
    expect(text("toor_dal", 30)).toBe("1 katori (30 g dry)");
    expect(text("toor_dal", 15)).toBe("½ katori (15 g dry)");
    expect(text("boiled_eggs", 100)).toBe("2 eggs (100 g)");
    expect(text("curd", 150)).toBe("1 katori (150 ml curd)");
    expect(text("paneer_cubes", 150)).toBe("3 small cubes (30 g paneer)");
  });
});
