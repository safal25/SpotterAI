import { describe, expect, it } from "vitest";
import { ALLERGENS, allergensIn, dietOf, FOODS, getFood, INGREDIENT_IDS, type Allergen } from "@/data/foods";
import { FOOD_RULES, RULES } from "@/data/rules";
import { dietFromRules, hasFlesh, planWith, wantFor } from "@/lib/diet/assemble";
import { startingAnswers, toSave, withAllergy, type Answers } from "@/lib/diet/answers";
import { allergensOf, allergicFoods, parseFoods, widenForAllergy } from "@/lib/diet/avoid";
import { candidatesFor, dishesFor, freshFor } from "@/lib/diet/candidates";
import { applyDietEdit, dishOptions } from "@/lib/diet/edit";
import { healthReply, languageOf } from "@/lib/diet/health";
import { amountOf } from "@/lib/diet/measure";
import { mealRules } from "@/lib/diet/reasons";
import { roughKcal, targetsFor } from "@/lib/diet/targets";
import { DIET_SLOTS, DIET_SLOT_IDS, MEALS, STYLES, type DietPlan, type Eater } from "@/lib/diet/types";
import { validateDiet, weekMix } from "@/lib/diet/validate";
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
  it("cut a little for fat loss, but never when someone is underweight", () => {
    const usual = targetsFor(eater()), less = targetsFor(eater({ goal: "fat_loss" }));
    expect(less).toMatchObject({ cereals: 195, oil: 25, pulses: usual.pulses, cut: true });
    expect(roughKcal(usual) - roughKcal(less)).toBeGreaterThanOrEqual(200);
    expect(roughKcal(usual) - roughKcal(less)).toBeLessThanOrEqual(500);
    expect(targetsFor(eater({ goal: "fat_loss", weightKg: 50 })).cut).toBe(false);
    expect(targetsFor(eater({ goal: "fat_loss", age: 70 })).cut).toBe(false);
  });
  it("stay well above the guideline's 1,000 kcal floor for everyone", () => {
    for (const sex of ["man", "woman"] as const) for (const age of [18, 45, 61, 90]) for (const heightCm of [120, 150, 170, 210]) for (const weightKg of [30, 50, 80, 200])
      expect(roughKcal(targetsFor(eater({ sex, age, heightCm, weightKg, goal: "fat_loss" }))), `${sex} ${age} ${heightCm} ${weightKg}`).toBeGreaterThanOrEqual(1200);
  });
  it("come close to the energy the guideline gives", () => {
    expect(Math.abs(roughKcal(targetsFor(eater({ heightCm: 172 }))) - 2080)).toBeLessThanOrEqual(50);
    expect(Math.abs(roughKcal(targetsFor(eater({ sex: "woman", weightKg: 55, heightCm: 157 }))) - 1660)).toBeLessThanOrEqual(50);
  });
});

describe("weeks built by rules alone", () => {
  const SETS: Allergen[][] = [[], ...keys(ALLERGENS).map((a) => [a]), ["milk", "soya"], ["peanuts", "tree_nuts"], ["wheat", "milk"], keys(ALLERGENS)];
  it.each(keys(DIETS) as Diet[])("are valid and safe for every mix of sex, activity, age, goal, style and allergy: %s", (diet) => {
    let checked = 0;
    for (const sex of ["man", "woman"] as const) for (const activity of ["sitting", "on_feet"] as const) for (const age of [28, 66])
      for (const goal of keys(GOALS) as Goal[]) for (const style of keys(STYLES)) for (const allergens of SETS) {
        const who = eater({ sex, activity, age, goal, diet, style, allergens });
        const plan = dietFromRules(who);
        const label = JSON.stringify({ sex, activity, age, goal, diet, style, allergens });
        const problems = validateDiet(plan, who);
        if (problems.length) expect(problems, label).toEqual([]);
        // Checked again here without the validator, straight from the ingredients.
        for (const f of dishes(plan)) if (allergensIn(f).some((a) => allergens.includes(a))) expect.fail(`${f.id} for ${label}`);
        if (plan.days.some((d) => d.items.length !== DIET_SLOT_IDS.length)) expect.fail(`a part is missing for ${label}`);
        checked += 1;
      }
    expect(checked).toBe(2 * 2 * 2 * 3 * 3 * SETS.length);
  });
  it("add up to the daily amounts, with 30 g less pulses on egg or meat days", () => {
    const who = eater({ diet: "nonveg" });
    for (const day of dietFromRules(who).days) {
      const sum = (g: string) => day.items.filter((i) => getFood(i.foodId)!.group === g).reduce((n, i) => n + i.grams, 0);
      expect([sum("cereals"), sum("pulses"), sum("flesh"), sum("vegetables"), sum("dairy")]).toEqual([260, 55, 100, 200, 300]);
    }
  });
  it("reach the guideline's mix of whole grains, millets, vegetables, meat and fish", () => {
    for (const style of keys(STYLES)) for (const diet of keys(DIETS) as Diet[]) {
      const mix = weekMix(dietFromRules(eater({ style, diet })));
      expect(mix.milletPct, `${style} ${diet}`).toBeGreaterThanOrEqual(20);
      expect(mix.milletPct, `${style} ${diet}`).toBeLessThanOrEqual(30);
      expect(mix.wholePct, `${style} ${diet}`).toBeGreaterThanOrEqual(50);
      expect(mix.vegFruitG).toBe(500);
      expect(mix.fleshG).toBe(diet === "nonveg" || diet === "egg" ? 700 : 0);
      if (diet === "nonveg") expect(mix.fishG).toBe(200);
    }
  });
  it("don't repeat a main dish more than the list forces", () => {
    for (const style of keys(STYLES)) {
      const count = new Map<string, number>();
      for (const f of dishes(dietFromRules(eater({ style })))) if (!f.staple) count.set(f.id, (count.get(f.id) ?? 0) + 1);
      for (const [id, n] of count) expect(n, `${style} ${id}`).toBeLessThanOrEqual(3);
    }
  });
  it("give enough choice in every slot for every style and diet", () => {
    for (const style of keys(STYLES)) for (const diet of keys(DIETS) as Diet[]) for (const slot of DIET_SLOT_IDS)
      expect(dishesFor(slot, { style, diet, allergens: [] }, []).length, `${style} ${diet} ${slot}`).toBeGreaterThanOrEqual(DIET_SLOTS[slot].group === "dairy" ? 1 : 4);
  });
  it("cite only food rules, with a published source for every meal", () => {
    const who = eater({ diet: "nonveg" });
    for (const day of dietFromRules(who).days) for (const m of MEALS) {
      const ids = mealRules(day, m.id, who);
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
  it("never lead to a plan we'd refuse, whatever it picks and whatever people avoid", () => {
    let seed = 7;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const sets: Allergen[][] = [[], ["wheat"], ["milk", "soya"], ["wheat", "peanuts", "tree_nuts"], keys(ALLERGENS)];
    for (const diet of keys(DIETS) as Diet[]) for (const style of keys(STYLES)) for (const allergens of sets) for (let n = 0; n < 20; n++) {
      const who = eater({ diet, style, allergens });
      const avoid = Array.from({ length: [0, 2, 10, 25][n % 4] }, () => INGREDIENT_IDS[random(INGREDIENT_IDS.length)] as string);
      const picks = Array.from({ length: 7 }, (_, d) => Object.fromEntries(DIET_SLOT_IDS.flatMap((s) => {
        const c = candidatesFor(s, who, avoid, wantFor(s, d, diet));
        return c.length ? [[s, c[random(c.length)].id]] : [];
      })));
      const problems = validateDiet(planWith(who, picks, "sarvam-105b", avoid).plan, who);
      if (problems.length) expect(problems, JSON.stringify({ diet, style, allergens, avoid })).toEqual([]);
    }
  });
  it("widen the list when the only match was already eaten that day", () => {
    const who = eater({ style: "north", allergens: ["wheat"], diet: "veg" });
    const options = freshFor("dinner_grain", who, [], "whole", ["brown_rice"]).map((f) => f.id);
    expect(options.length).toBeGreaterThan(0);
    expect(options).not.toContain("brown_rice");
  });
  it("are kept when they fit", () => {
    const who = eater();
    const good = Array.from({ length: 7 }, (_, d) => Object.fromEntries(DIET_SLOT_IDS.map((s) => [s, candidatesFor(s, who, [], wantFor(s, d, who.diet))[0].id])));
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
    ["lactose intolerant", ["milk", "curd", "paneer"]],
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
  it("every option offered really works", () => {
    for (const diet of keys(DIETS) as Diet[]) {
      const e = eater({ diet }), p = dietFromRules(e);
      for (const d of p.days) for (const slot of DIET_SLOT_IDS) for (const f of dishOptions(p, e, d.weekday, slot)) {
        const done = applyDietEdit(p, e, { type: "swap", weekday: d.weekday, slot, toFoodId: f.id });
        if (!done.ok) expect.fail(`${diet} ${d.weekday} ${slot} ${f.id}: ${done.error}`);
      }
    }
  });
  it("leave a food out of the whole week", () => {
    const done = applyDietEdit(plan, who, { type: "avoid", ids: ["chicken"] });
    if (!done.ok) throw new Error(done.error);
    expect(dishes(done.plan).some((f) => f.has.includes("chicken"))).toBe(false);
    expect(validateDiet(done.plan, who)).toEqual([]);
    expect(applyDietEdit(done.plan, who, { type: "avoid", ids: ["chicken"] }).ok).toBe(false);
  });
  it("make a day vegetarian and give the pulses back", () => {
    const done = applyDietEdit(plan, who, { type: "veg_day", weekday: 1 });
    if (!done.ok) throw new Error(done.error);
    const tuesday = done.plan.days[1];
    expect(hasFlesh(tuesday)).toBe(false);
    expect(tuesday.items.filter((i) => getFood(i.foodId)!.group === "pulses").reduce((n, i) => n + i.grams, 0)).toBe(85);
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

describe("amounts on screen", () => {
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
