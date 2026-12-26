/** Builds plans for six varied people with the real model, all at once, and checks each one. */
import { profileSchema } from "@/lib/profile";
import { generatePlan } from "@/lib/plan/generate";
import { validatePlan } from "@/lib/plan/validate";
import { withTempUser } from "./_user";

process.env.AI_CALLS_PER_DAY ??= "500";
const base = { age: 28, heightCm: 170, weightKg: 70, goal: "muscle", experience: "beginner", equipment: "gym", daysPerWeek: 3, hoursPerDay: 1, diet: "veg" };
const PEOPLE: Record<string, object> = {
  "gym beginner": {},
  "vegan at home, no equipment": { goal: "fat_loss", equipment: "none", daysPerWeek: 3, hoursPerDay: 0.5, diet: "vegan" },
  "sore knee": { injuries: [{ area: "knee", status: "sore" }], daysPerWeek: 4 },
  "age 68, sore shoulder": { age: 68, goal: "transformation", injuries: [{ area: "shoulder", status: "sore" }], daysPerWeek: 2 },
  "six days, trained": { experience: "intermediate", daysPerWeek: 6, hoursPerDay: 1.5 },
  "dumbbells, healed back": { equipment: "dumbbells", injuries: [{ area: "lower_back", status: "healed" }], daysPerWeek: 4, hoursPerDay: 0.75 },
};

void withTempUser(async (userId) => {
  const results = await Promise.all(
    Object.entries(PEOPLE).map(async ([name, over]) => {
      const profile = profileSchema.parse({ ...base, ...over });
      const started = Date.now();
      const plan = await generatePlan(userId, profile, 0);
      const problems = validatePlan(plan, profile);
      const reasons = plan.days.flatMap((d) => d.exercises.map((e) => e.reason));
      const long = reasons.filter((r) => r.split(/\s+/).length > 30).length;
      const ok = problems.length === 0 && plan.pickedBy === "sarvam-105b";
      console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${Date.now() - started} ms, picked by ${plan.pickedBy}, ${long} long reasons${problems.length ? `, ${problems.join(" ")}` : ""}\n     "${reasons[0]}"`);
      return ok;
    }),
  );
  return results.every(Boolean);
});
