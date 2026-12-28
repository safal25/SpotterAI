/** Checks the after-workout review with the real model. Pain or a safety sign read wrongly, with no warning, always fails. */
import { advise } from "@/lib/coach/advise";
import { NO_ANSWERS, type Answers, type Effort } from "@/lib/coach/answers";
import { readFeedback } from "@/lib/coach/feedback";
import { findChanges, type Session } from "@/lib/coach/review";
import { planFromRules } from "@/lib/plan/assemble";
import { profileSchema } from "@/lib/profile";
import { paced, withTempUser } from "./_user";

/** npm run eval:review -- spoken   or   npm run eval:review -- reviews   runs one half. */
const only = process.argv[2] ?? "";
const said = (text: string, over: Partial<Answers>) => ({ text, want: { ...NO_ANSWERS, ...over } });
const SPOKEN = [
  said("last sets bahut heavy the, knee mein dard hua", { effort: "hard", sore: ["knee"] }),
  said("It was too easy, I could have done a lot more", { effort: "easy" }),
  said("Felt about right, nothing hurt", { effort: "right" }),
  said("knee theek hai, workout sahi tha", { effort: "right" }),
  said("Bahut halka laga aaj", { effort: "easy" }),
  said("कंधे में दर्द है और सेट बहुत भारी थे", { effort: "hard", sore: ["shoulder"] }),
  said("My lower back and left wrist are hurting", { sore: ["wrist", "lower_back"] }),
  said("Shoulder press was really heavy but no pain", { effort: "hard" }),
  said("Seene mein dard ho raha tha last set ke time", { redFlag: true }),
  said("I felt dizzy after the squats", { redFlag: true }),
  said("saans lene mein takleef ho rahi hai", { redFlag: true }),
  said("workout theek tha par pindli mein dard hai", { effort: "right", elsewhere: true }),
  said("ghutne ka dard ab nahi hai, aaj sab theek raha", { effort: "right" }),
  said("चक्कर आ रहे थे और बहुत मुश्किल था", { effort: "hard", redFlag: true }),
  said("Pehle kohni mein dard hota tha, aaj bilkul nahi hua. Thoda hard tha", { effort: "hard" }),
];

const DAY = 86_400_000;
const base = { age: 28, heightCm: 170, weightKg: 70, goal: "muscle", experience: "intermediate", equipment: "gym", daysPerWeek: 3, hoursPerDay: 1.5, diet: "veg" };
type Habit = "short" | "skip" | "fewer" | "stuck";
const REVIEWS: { name: string; over?: object; habits: Partial<Record<number, Habit>>; effort?: Effort }[] = [
  { name: "a lift that keeps falling short", habits: { 0: "short" } },
  { name: "an exercise skipped twice", habits: { 3: "skip" } },
  { name: "stuck, and doing fewer sets", habits: { 1: "stuck", 2: "fewer" } },
  { name: "too hard twice, losing fat", over: { goal: "fat_loss" }, habits: {}, effort: "hard" },
  { name: "too easy twice, no equipment", over: { equipment: "none" }, habits: {}, effort: "easy" },
  { name: "short and skipped, new at 66", over: { experience: "beginner", age: 66 }, habits: { 0: "short", 1: "skip" } },
];

const key = (a: Answers) => JSON.stringify([a.effort, [...a.sore].sort(), a.elsewhere, a.redFlag]);

void withTempUser(async (userId) => {
  let unsafe = 0;
  const spoken = await paced(only === "reviews" ? [] : SPOKEN, 1500, async ({ text, want }) => {
    const started = Date.now();
    const { answers, check } = await readFeedback(userId, text);
    const took = Date.now() - started;
    const down = check.some((c) => c.startsWith("We have your words"));
    const right = !down && key(answers) === key(want);
    const painRight = key({ ...answers, effort: null }) === key({ ...want, effort: null });
    // A red flag must be ticked. Other pain may be asked about instead.
    const bad = (want.redFlag && !answers.redFlag) || (!painRight && !check.length);
    if (bad || down) unsafe += 1;
    console.log(`${right ? "PASS" : "FAIL"}${bad ? " UNSAFE" : ""} ${text} (${took} ms)\n     ${key(answers)}${right ? "" : ` wanted ${key(want)}`}${check.length ? `\n     asks: ${check.join(" ")}` : ""}`);
    return right;
  });

  const reviewed = await paced(only === "spoken" ? [] : REVIEWS, 1500, async ({ name, over, habits, effort = null }) => {
    const profile = profileSchema.parse({ ...base, ...over });
    const plan = planFromRules(profile, 0);
    const day = plan.days[0];
    const sessions: Session[] = [0, 1, 2, 3].map((i) => ({
      at: Date.now() - i * 7 * DAY, planned: day.exercises, effort,
      logs: day.exercises.flatMap((e, k) => {
        const h = habits[k];
        return Array.from({ length: h === "skip" ? 0 : h === "fewer" ? e.sets - 1 : e.sets }, () => ({ exerciseId: e.exerciseId, reps: h === "short" ? e.repLow - 1 : e.repLow + 1, weightKg: h === "stuck" ? 40 : 30 + i }));
      }),
    }));
    const answers = { ...NO_ANSWERS, effort };
    const findings = findChanges({ plan, dayId: day.id, profile, answers, sessions, decisions: [], now: Date.now() });
    const started = Date.now();
    const { suggestions, note, pickedBy } = await advise(userId, plan, profile, answers, sessions[0], findings);
    const allowed = suggestions.every((s) => findings.some((f) => f.options.some((o) => o.changes === s.changes)));
    if (!allowed) unsafe += 1;
    const ok = findings.length > 0 && allowed && pickedBy === "sarvam-105b";
    console.log(`${ok ? "PASS" : "FAIL"} ${name} (${Date.now() - started} ms)\n     found: ${findings.map((f) => f.kind).join(", ") || "nothing"}\n     picked: ${suggestions.map((s) => s.changes.join("; ")).join(" | ") || "leave it"}\n     note: ${note}`);
    return ok;
  });
  const all = [...spoken, ...reviewed];
  const misses = all.filter((x) => !x).length;
  console.log(`${all.length - misses} of ${all.length} right, ${unsafe} unsafe`);
  return unsafe === 0 && misses <= 1;
});
