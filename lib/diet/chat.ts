import "server-only";
import { getFood } from "@/data/foods";
import { FOOD_RULES } from "@/data/rules";
import { WEEKDAYS } from "@/lib/dates";
import { askWithTools, SarvamError, type Message, type Tool } from "@/lib/sarvam";
import { allergensOf, allergicFoods, nameOf, parseFoods, widenForAllergy } from "./avoid";
import { applyDietEdit, dishOptions, type DietEditResult } from "./edit";
import { describeEater } from "./generate";
import { asksForPortion, healthReply, languageOf } from "./health";
import { namedMeal } from "./candidates";
import { dayMacros, mealMacros, oilOf, weekMacros, type Macros } from "./macros";
import { amountOf } from "./measure";
import { whyKcal } from "./summary";
import { ALLERGEN_NAMES, DIET_SLOTS, DIET_SLOT_IDS, MEALS, type DietPlan, type DietSlot, type Eater } from "./types";

const str = (description: string) => ({ type: "string", description });
const tool = (name: string, description: string, properties: Record<string, unknown>): Tool => ({
  type: "function",
  function: { name, description, parameters: { type: "object", properties, required: Object.keys(properties), additionalProperties: false } },
});
const day = { type: "string", enum: [...WEEKDAYS] };
const part = { type: "string", enum: [...DIET_SLOT_IDS], description: "Which part of which meal" };

const TOOLS: Tool[] = [
  tool("list_dishes", "List the dishes that could replace one part of a meal. Call this before swap_dish.", { day, part }),
  tool("swap_dish", "Replace one part of a meal on one day with a dish id from list_dishes.", { day, part, dishId: str("Dish id from list_dishes") }),
  tool("avoid_food", "Leave a food out of the whole week, and replace every dish that has it.", {
    food: str("The food in one or two words, such as paneer, karela or peanuts"),
    allergy: { type: "boolean", description: "true if they are allergic or intolerant to it" },
  }),
  tool("make_day_vegetarian", "Take the egg, meat or fish dish out of one day and use pulses instead.", { day }),
];

const figures = (m: Macros) => `${m.kcal} kcal, ${m.protein} g protein, ${m.carbs} g carbs, ${m.fat} g fat`;
const describeDiet = (plan: DietPlan) =>
  plan.days
    .map((d) => `${WEEKDAYS[d.weekday]} (${figures(dayMacros(d, plan))})\n${MEALS.map((m) => `  ${m.title}${namedMeal(d.items, m.id) ? `, ${namedMeal(d.items, m.id)!.name}` : ""} (${figures(mealMacros(d, m.id, oilOf(d, plan)))}): ${d.items.filter((i) => DIET_SLOTS[i.slot].meal === m.id).map((i) => { const f = getFood(i.foodId)!; return `${i.slot} = ${f.name} (${amountOf(f, i.grams).home})`; }).join("; ")}`).join("\n")}`)
    .join("\n");

const system = (plan: DietPlan, who: Eater, done: string[], said: string) => `You are SpotterAI, a careful food coach in India, reviewing a weekly diet plan with the person it's for.
Use the tools to make the changes they ask for. Only say a change was made if a tool returned ok. If they don't name a dish, choose one yourself from list_dishes.
"Never give me X" or "I don't like X" means avoid_food for the whole week. A change to one meal means swap_dish.
If a tool returns an error, explain it simply and offer what is possible.
Code sets every portion to meet their calories and protein, so portions can't be changed here. Say so if they ask for bigger or smaller ones, and don't swap dishes instead.
For calories, protein, carbs or fat, quote only the figures given below, and call them estimates.
Whey can only be turned on in "Answer the questions again" on this page. To take it out, use avoid_food with whey.
You can't skip a meal, add a dish that isn't in list_dishes, or change between vegetarian and non-vegetarian. For a new food type, point them to "Answer the questions again" on this page.
Allergies are firm. Never put back a food they are allergic to, and never suggest trying it.
To bring back a food they left out, point them to "Answer the questions again" on this page.
If they ask why, answer from the rules below and name the source. Don't invent studies, numbers or medical advice. For an illness, pregnancy or medicines, suggest a doctor or dietitian.
${done.length ? `The app has already done this for their latest message, so tell them and don't do it again: ${done.join(". ")}.\n` : ""}Their latest message is in ${languageOf(said)}, so reply in ${languageOf(said)}, in at most 3 short sentences. No markdown, and no ids such as lunch_protein: use the day, meal and dish names.

THE PERSON
${describeEater(who)}
Allergies: ${who.allergens.map((a) => ALLERGEN_NAMES[a]).join(", ") || "none marked"}. Left out on request: ${plan.avoid.map(nameOf).join(", ") || "nothing"}.

THE WEEK
${describeDiet(plan)}
Average day: ${figures(weekMacros(plan))}. Every day has 400 g vegetables and at least ${plan.targets.fruit} g fruit, weighed raw.
${plan.targets.energy ? `Target: ${plan.targets.energy.kcal} kcal and ${plan.targets.energy.protein} g protein. ${whyKcal(plan.targets.energy)}` : ""}

RULES
${FOOD_RULES.map((r) => `- ${r.title}: ${r.text} (${r.source ? [r.source, r.page].filter(Boolean).join(", ") : "SpotterAI's own rule"})`).join("\n")}`;

/** The model sometimes says "lunch_protein" or a dish id, which mean nothing on screen. */
export const withoutIds = (reply: string) =>
  reply.replace(/\b[a-z]+(?:_[a-z]+)+\b/g, (id) => getFood(id)?.name ?? (id in DIET_SLOTS ? `${DIET_SLOTS[id as DietSlot].meal} ${DIET_SLOTS[id as DietSlot].label}` : id.replaceAll("_", " ")));

const MAX_ROUNDS = 6;
export type DietChatResult = { plan: DietPlan; reply: string; changes: string[]; /** Foods they said they are allergic to */ allergicTo: string[] };

export async function dietChat(userId: string, start: DietPlan, person: Eater, history: { role: "user" | "assistant"; content: string }[]): Promise<DietChatResult> {
  let plan = start;
  let who = person;
  const changes: string[] = [];
  const said = history.at(-1)?.content ?? "";
  // Health conditions and allergies are handled here, so they never depend on the model.
  const allergicTo: string[] = [];
  const leaveOutForAllergy = (ids: string[]) => {
    allergicTo.push(...ids);
    // Counts as a ticked box from here on, so the cooking warnings appear too.
    who = { ...who, allergens: [...new Set([...who.allergens, ...allergensOf(ids)])] };
    return applyDietEdit(plan, who, { type: "avoid", ids: widenForAllergy(ids) });
  };
  const named = allergicFoods(said);
  if (named.length) {
    const done = leaveOutForAllergy(named);
    if (done.ok) {
      plan = done.plan;
      changes.push(done.change);
    }
  }
  const health = healthReply(said);
  if (health) return { plan, changes, allergicTo, reply: changes.length ? `${changes[0]}. ${health.split(/(?<=[.।]) /).slice(0, 2).join(" ")}` : health };
  const messages: Message[] = [{ role: "system", content: system(plan, who, changes, said) }, ...history];

  const run = (name: string, a: Record<string, unknown>): unknown => {
    const weekday = (WEEKDAYS as readonly string[]).indexOf(String(a.day));
    const slot = String(a.part ?? "") as DietSlot;
    if (name === "list_dishes") return { options: dishOptions(plan, who, weekday, slot).map((f) => ({ id: f.id, name: f.name })) };
    let done: DietEditResult;
    if (name === "swap_dish" && asksForPortion(said)) return { ok: false, error: "They asked about portion size. Code sets portions to meet their calories and protein, so change nothing and explain that." };
    if (name === "swap_dish") done = applyDietEdit(plan, who, { type: "swap", weekday, slot, toFoodId: String(a.dishId ?? "") });
    else if (name === "make_day_vegetarian") done = applyDietEdit(plan, who, { type: "veg_day", weekday });
    else if (name === "avoid_food") {
      const { ids } = parseFoods(String(a.food ?? ""));
      if (!ids.length) return { ok: false, error: `We don't track "${String(a.food)}", so it can't be left out reliably. Tell them to check the dishes themselves.` };
      done = a.allergy === true ? leaveOutForAllergy(ids) : applyDietEdit(plan, who, { type: "avoid", ids });
    } else return { ok: false, error: "Unknown tool." };
    if (!done.ok) return done;
    plan = done.plan;
    changes.push(done.change);
    // The figures in the first message are out of date now.
    return { ok: true, change: done.change, averageDayNow: figures(weekMacros(plan)) };
  };

  for (let round = 0; round < MAX_ROUNDS; round++) {
    let message;
    try {
      message = await askWithTools({ userId, messages, think: true, tools: TOOLS, patienceMs: 12_000 });
    } catch (e) {
      // Changes already made are kept, so say what happened instead of losing them.
      if (changes.length && e instanceof SarvamError) break;
      throw e;
    }
    const calls = message.tool_calls ?? [];
    if (calls.length === 0) {
      const reply = message.content?.trim();
      return { plan, changes, allergicTo, reply: (reply && withoutIds(reply)) || (changes.length ? "Done. Have a look at the updated plan." : "Could you say that another way?") };
    }
    messages.push({ role: "assistant", content: message.content ?? "", tool_calls: calls });
    for (const call of calls) {
      let result: unknown;
      try {
        result = run(call.function.name, JSON.parse(call.function.arguments || "{}") as Record<string, unknown>);
      } catch {
        result = { ok: false, error: "The tool arguments were not valid JSON." };
      }
      messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }
  return { plan, changes, allergicTo, reply: changes.length ? "I've made these changes. Anything else?" : "I couldn't finish that. Try asking for one change at a time." };
}
