import "server-only";
import { TRAINING_RULES } from "@/data/rules";
import { WEEKDAYS } from "@/lib/dates";
import type { Profile } from "@/lib/profile";
import { askWithTools, SarvamError, type Message, type Tool } from "@/lib/sarvam";
import { alternatives, applyEdit, type Edit } from "./edit";
import { describeProfile } from "./generate";
import type { WorkoutPlan } from "./types";
import { weeklySets } from "./validate";

const str = (description: string) => ({ type: "string", description });
const tool = (name: string, description: string, properties: Record<string, unknown>): Tool => ({
  type: "function",
  function: { name, description, parameters: { type: "object", properties, required: Object.keys(properties), additionalProperties: false } },
});
const dayId = str("Training day id, such as d1");
const exerciseId = str("Exercise id exactly as shown in the plan");

const TOOLS: Tool[] = [
  tool("list_alternatives", "List safe replacements for one exercise. Call this before swap_exercise.", { dayId, exerciseId }),
  tool("swap_exercise", "Replace an exercise with one returned by list_alternatives.", {
    dayId,
    exerciseId,
    toExerciseId: str("Replacement id from list_alternatives"),
  }),
  tool("move_day", "Move a training day to another weekday. If that weekday is taken, the two swap.", {
    dayId,
    weekday: { type: "string", enum: [...WEEKDAYS] },
  }),
  tool("set_sets", "Change how many sets an exercise has, from 2 to 5.", { dayId, exerciseId, sets: { type: "integer" } }),
  tool("remove_exercise", "Remove an exercise from a day.", { dayId, exerciseId }),
];

const describePlan = (plan: WorkoutPlan) =>
  plan.days
    .map(
      (d) =>
        `${d.id} ${d.title}, ${WEEKDAYS[d.weekday]}, about ${d.minutes} min\n` +
        d.exercises
          .map((e) => `  - ${e.exerciseId} (${e.name}): ${e.sets} x ${e.repLow}-${e.repHigh} ${e.unit}, rest ${e.restSec}s`)
          .join("\n"),
    )
    .join("\n");

const system = (plan: WorkoutPlan, profile: Profile) => `You are SpotterAI, a careful gym coach in India, reviewing a draft weekly plan with the person it's for.
Use the tools to make the changes they ask for. Only say a change was made if a tool returned ok.
If a weekday doesn't work for them and they name no other, move it to the nearest weekday with no training and say which one.
If a tool returns an error, explain it simply and offer what is possible.
If they ask why, answer from the rules below and name the source. Don't invent studies, numbers or medical advice. For pain, suggest seeing a doctor or physio.
Injury limits are firm. If they want an exercise that loads an area marked still sore, say no, name that area, and suggest checking with a physio first. Never offer a way around it, such as adding it themselves.
Don't say an exercise is easier or harder on a joint. You don't have that information.
Reply in the language they write in (English, Hindi or Hinglish), in at most 3 short sentences. No markdown, and no ids such as d1: use the day and exercise names.

THE PERSON
${describeProfile(profile)}

DRAFT PLAN
${describePlan(plan)}
Weekly sets: ${Object.entries(weeklySets(plan)).map(([m, n]) => `${m} ${n}`).join(", ")}

RULES
${TRAINING_RULES.map((r) => `- ${r.title}: ${r.text} (${r.source ? [r.source, r.page].filter(Boolean).join(", ") : "SpotterAI's own rule"})`).join("\n")}`;

const toEdit = (name: string, a: Record<string, unknown>): Edit | null => {
  const day = String(a.dayId ?? "");
  const ex = String(a.exerciseId ?? "");
  if (name === "swap_exercise") return { type: "swap", dayId: day, exerciseId: ex, toExerciseId: String(a.toExerciseId ?? "") };
  if (name === "move_day") return { type: "move", dayId: day, weekday: (WEEKDAYS as readonly string[]).indexOf(String(a.weekday)) };
  if (name === "set_sets") return { type: "sets", dayId: day, exerciseId: ex, sets: Number(a.sets) };
  if (name === "remove_exercise") return { type: "remove", dayId: day, exerciseId: ex };
  return null;
};

/** The model sometimes says "d1", which means nothing on screen. */
export const withoutIds = (reply: string, plan: WorkoutPlan) =>
  plan.days.reduce((text, d) => text.replace(new RegExp(`\\b${d.id}\\b(\\s+${d.title}\\b)?`, "gi"), d.title), reply);

const MAX_ROUNDS = 5;

export type ChatResult = { plan: WorkoutPlan; reply: string; changes: string[] };

export async function reviewChat(
  userId: string,
  start: WorkoutPlan,
  profile: Profile,
  history: { role: "user" | "assistant"; content: string }[],
): Promise<ChatResult> {
  let plan = start;
  const changes: string[] = [];
  const messages: Message[] = [{ role: "system", content: system(plan, profile) }, ...history];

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
      return { plan, changes, reply: (reply && withoutIds(reply, plan)) || (changes.length ? "Done. Have a look at the updated plan." : "Could you say that another way?") };
    }
    messages.push({ role: "assistant", content: message.content ?? "", tool_calls: calls });
    for (const call of calls) {
      let result: unknown;
      try {
        const args = JSON.parse(call.function.arguments || "{}") as Record<string, unknown>;
        if (call.function.name === "list_alternatives") {
          result = { options: alternatives(plan, profile, String(args.dayId), String(args.exerciseId)) };
        } else {
          const edit = toEdit(call.function.name, args);
          const done = edit ? applyEdit(plan, profile, edit) : { ok: false as const, error: "Unknown tool." };
          if (done.ok) {
            plan = done.plan;
            changes.push(done.change);
            result = { ok: true, change: done.change };
          } else result = done;
        }
      } catch {
        result = { ok: false, error: "The tool arguments were not valid JSON." };
      }
      messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }
  return { plan, changes, reply: changes.length ? "I've made these changes. Anything else?" : "I couldn't finish that. Try asking for one change at a time." };
}
