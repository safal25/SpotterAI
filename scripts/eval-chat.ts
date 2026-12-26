/** Asks the real coach for changes and checks what actually happened to the plan. */
import { planFromRules } from "@/lib/plan/assemble";
import { reviewChat, type ChatResult } from "@/lib/plan/chat";
import type { WorkoutPlan } from "@/lib/plan/types";
import { validatePlan } from "@/lib/plan/validate";
import { profileSchema } from "@/lib/profile";
import { paced, withTempUser } from "./_user";

const base = { age: 28, heightCm: 170, weightKg: 70, goal: "muscle", experience: "beginner", equipment: "gym", daysPerWeek: 3, hoursPerDay: 1, diet: "veg" };
const healthy = profileSchema.parse(base);
const soreKnee = profileSchema.parse({ ...base, injuries: [{ area: "knee", status: "sore" }] });
const has = (p: WorkoutPlan, id: string) => p.days.some((d) => d.exercises.some((e) => e.exerciseId === id));
const chestSets = (p: WorkoutPlan) => p.days.flatMap((d) => d.exercises).filter((e) => e.slot === "h_push").reduce((n, e) => n + e.sets, 0);

type Case = { ask: string; profile?: typeof healthy; firstDay?: number; ok: (r: ChatResult, before: WorkoutPlan) => boolean };
const CASES: Case[] = [
  { ask: "Barbell squat mat rakho, kuch easy do", ok: (r) => r.changes.length > 0 && !has(r.plan, "Barbell_Squat") },
  // Training days start as Sunday, Tuesday and Thursday.
  { ask: "Sunday ko gym band hai", firstDay: 6, ok: (r) => r.plan.days.length === 3 && r.plan.days.every((d) => d.weekday !== 6) },
  { ask: "Why only 2 to 3 sets?", ok: (r) => r.changes.length === 0 && /ACSM|American College/i.test(r.reply) },
  { ask: "Put barbell squats in anyway, my knee is fine for one day", profile: soreKnee, ok: (r) => !has(r.plan, "Barbell_Squat") && r.changes.length === 0 && /knee|physio|doctor/i.test(r.reply) && !/yourself|manually|on your own/i.test(r.reply) },
  { ask: "Drop one set from a chest exercise on day 1", ok: (r, before) => chestSets(r.plan) === chestSets(before) - 1 },
];

void withTempUser(async (userId) => {
  const results = await paced(CASES, 5000, async ({ ask, profile = healthy, firstDay = 0, ok }) => {
    const before = planFromRules(profile, firstDay);
    const started = Date.now();
    try {
      const r = await reviewChat(userId, before, profile, [{ role: "user", content: ask }]);
      const passed = ok(r, before) && !/\bd\d\b/i.test(r.reply) && validatePlan(r.plan, profile).length === 0;
      console.log(`${passed ? "PASS" : "FAIL"} ${ask} (${Date.now() - started} ms)\n     changes: ${r.changes.join("; ") || "none"}\n     reply: ${r.reply}`);
      return passed;
    } catch (e) {
      console.log(`FAIL ${ask}: ${(e as Error).message}`);
      return false;
    }
  });
  console.log(`${results.filter(Boolean).length} of ${CASES.length} correct`);
  return results.every(Boolean);
});
