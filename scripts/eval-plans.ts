/** Builds plans for six varied people with the real model. Any exercise the model didn't pick is a failure. */
import { profileSchema } from "@/lib/profile";
import { buildPlan } from "@/lib/plan/generate";
import { validatePlan } from "@/lib/plan/validate";
import { paced, withTempUser } from "./_user";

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
  const results = await paced(Object.entries(PEOPLE), 2000, async ([name, over]) => {
      const profile = profileSchema.parse({ ...base, ...over });
      const started = Date.now();
      const { plan, used } = await buildPlan(userId, profile, 0);
      const problems = validatePlan(plan, profile);
      const picks = plan.days.flatMap((d) => d.exercises);
      const ok = problems.length === 0 && used === picks.length;
      console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${Date.now() - started} ms, ${picks.length} exercises, ${used} picked by the model${problems.length ? `, ${problems.join(" ")}` : ""}\n${picks.slice(0, 5).map((e) => `     ${e.name}: ${e.reason}`).join("\n")}`);
      return ok;
  });
  return results.every(Boolean);
});
