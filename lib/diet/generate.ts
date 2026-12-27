import "server-only";
import { z } from "zod";
import type { Meal } from "@/data/foods";
import { WEEKDAYS } from "@/lib/dates";
import { DIETS, GOALS } from "@/lib/profile";
import { askJson } from "@/lib/sarvam";
import { avoidFrom, dietFromRules, planWith, wantFor, type Picks } from "./assemble";
import { candidatesFor, isModern, mealItems, mealsFor } from "./candidates";
import { DIET_SLOTS, DIET_SLOT_IDS, MEALS, STYLES, type DietPlan, type DietSlot, type Eater } from "./types";
import { validateDiet } from "./validate";

export const describeEater = (p: Eater) =>
  `Age ${p.age}, ${p.heightCm} cm, ${p.weightKg} kg. Goal: ${GOALS[p.goal]}. Trains ${p.daysPerWeek} days a week. Eats: ${DIETS[p.diet]}. Food style: ${STYLES[p.style]}.`;

const SYSTEM = `You are SpotterAI, planning a week of everyday home meals for a person in India.
For every key, pick exactly one id from that key's options. Keys ending in _meal are whole modern meals, and the keys after them are its sides. Portions are worked out elsewhere.
Make each meal a combination people really eat together, such as sambar with rice or idli, or rajma and chole with roti or rice.
Vary the week: don't pick the same dish more than twice, and never use a dish twice on one day. Don't pick the same modern meal twice, and vary the grain and protein between them. Rice, roti, milk and curd may repeat.`;

/** The menu is capped so the request stays small. The list turns a little each time, so weeks differ. */
const MAX_OPTIONS = 9;
/** Two calls a week, because Sarvam's limit is shared by all users. */
const HALVES = [[0, 1, 2, 3], [4, 5, 6]];

const turned = <T,>(list: T[], by: number) => (list.length > MAX_OPTIONS ? [...list.slice(by % list.length), ...list.slice(0, by % list.length)] : list).slice(0, MAX_OPTIONS);

async function pickForDays(userId: string, weekdays: number[], who: Eater, avoid: string[], turn: number): Promise<Picks[]> {
  const days = weekdays.map((weekday) => {
    const day = WEEKDAYS[weekday].toLowerCase();
    const meals = (["breakfast", "lunch", "dinner"] as const).flatMap((meal) => {
      const options = isModern(who, weekday, meal) ? turned(mealsFor(meal, who, avoid, wantFor(`${meal}_protein`, weekday, who.diet), []), turn + weekday * 2) : [];
      return options.length ? [{ meal: meal as Meal, key: `${day}_${meal}_meal`, options, covers: mealItems(options[0], meal).map((i) => i.slot) }] : [];
    });
    const covered = meals.flatMap((m) => m.covers);
    const slots = DIET_SLOT_IDS.filter((slot) => !covered.includes(slot)).flatMap((slot) => {
      const options = turned(candidatesFor(slot, who, avoid, wantFor(slot, weekday, who.diet), weekday), turn);
      return options.length ? [{ slot, meal: DIET_SLOTS[slot].meal as Meal, key: `${day}_${slot}`, options }] : [];
    });
    return { weekday, meals, slots };
  });
  const shape = z.object(
    Object.fromEntries(days.flatMap((d) => [...d.meals, ...d.slots]).map((s) => [s.key, z.enum(s.options.map((o) => o.id) as [string, ...string[]])])),
  );
  const menu = days
    .map(({ weekday, meals, slots }) => `${WEEKDAYS[weekday].toUpperCase()}\n${MEALS.map((m) => [...meals, ...slots].filter((s) => s.meal === m.id).map((s) => `${s.key}: ${s.options.map((o) => o.id).join(", ")}`).join("\n")).filter(Boolean).join("\n")}`)
    .join("\n\n");
  const picks = (await askJson({
    userId,
    name: "diet_picks",
    shape,
    temperature: 0.4,
    patienceMs: 12_000,
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: `${describeEater(who)}\n\n${menu}` },
    ],
  })) as Record<string, string>;
  return days.map((d) => ({
    ...(Object.fromEntries(d.slots.map((s) => [s.slot, picks[s.key]])) as Partial<Record<DietSlot, string>>),
    meals: Object.fromEntries(d.meals.map((m) => [m.meal, picks[m.key]])),
  }));
}

/** Code sets the amounts, the model picks dishes, code checks the result. `used` counts the model's picks that were kept. */
export async function buildDiet(userId: string, who: Eater): Promise<{ plan: DietPlan; used: number; slots: number }> {
  const avoid = avoidFrom(who);
  const turn = Math.floor(Math.random() * 20);
  const halves = await Promise.allSettled(HALVES.map((h) => pickForDays(userId, h, who, avoid, turn)));
  const picks = HALVES.flatMap((h, i) => { const r = halves[i]; return r.status === "fulfilled" ? r.value : h.map(() => ({})); });
  const built = planWith(who, picks, "sarvam-105b", avoid);
  if (built.used > 0 && validateDiet(built.plan, who).length === 0) return built;
  return { plan: dietFromRules(who), used: 0, slots: built.slots };
}
export const generateDiet = async (userId: string, who: Eater) => (await buildDiet(userId, who)).plan;
