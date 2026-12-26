/** Checks that the real model turns spoken phrases into exactly the right sets. Five at a time. */
import { parseLog } from "@/lib/voice/parse-log";
import { withTempUser } from "./_user";

process.env.AI_CALLS_PER_DAY ??= "500";
const TODAY = [
  { exerciseId: "bench", name: "Barbell Bench Press", unit: "reps" as const },
  { exerciseId: "row", name: "Seated Cable Rows", unit: "reps" as const },
  { exerciseId: "press", name: "Seated Dumbbell Press", unit: "reps" as const },
  { exerciseId: "pushdown", name: "Triceps Pushdown", unit: "reps" as const },
  { exerciseId: "pushups", name: "Push-Ups", unit: "reps" as const },
  { exerciseId: "plank", name: "Plank", unit: "sec" as const },
];
// Written as "lift reps@kg", one item per set.
const CASES: [string, string[]][] = [
  ["bench 60 kilo pe 3 set 8 reps", ["bench 8@60", "bench 8@60", "bench 8@60"]],
  ["बेंच प्रेस साठ किलो पे तीन सेट दस रेप्स", ["bench 10@60", "bench 10@60", "bench 10@60"]],
  ["Bench kiya, saath kilo, aath aath aur last mein chhe", ["bench 8@60", "bench 8@60", "bench 6@60"]],
  ["Did rows, 45 kilos for 10, 10 and 9", ["row 10@45", "row 10@45", "row 9@45"]],
  ["teen set aath ke dumbbell press, pandrah kilo", ["press 8@15", "press 8@15", "press 8@15"]],
  ["pushdown saadhe baarah kilo, do set pandrah ke", ["pushdown 15@12.5", "pushdown 15@12.5"]],
  ["push ups bees bees kiye do set", ["pushups 20@0", "pushups 20@0"]],
  ["plank 40 second teen baar", ["plank 40@0", "plank 40@0", "plank 40@0"]],
  ["bench 62.5 pe 1 set 6, phir rows 50 pe do set 10", ["bench 6@62.5", "row 10@50", "row 10@50"]],
  ["aaj mausam bahut accha hai", []],
];

void withTempUser(async (userId) => {
  let passed = 0;
  for (let i = 0; i < CASES.length; i += 5)
    await Promise.all(
      CASES.slice(i, i + 5).map(async ([said, want]) => {
        const started = Date.now();
        const got = await parseLog(userId, said, TODAY)
          .then((r) => r.entries.flatMap((e) => e.sets.map((s) => `${e.exerciseId} ${s.reps}@${s.weightKg ?? 0}`)))
          .catch((e: Error) => [`error: ${e.message}`]);
        const ok = JSON.stringify([...got].sort()) === JSON.stringify([...want].sort());
        if (ok) passed += 1;
        console.log(`${ok ? "PASS" : "FAIL"} ${said} (${Date.now() - started} ms)${ok ? "" : `\n     want ${want.join(", ") || "nothing"}\n     got  ${got.join(", ") || "nothing"}`}`);
      }),
    );
  console.log(`${passed} of ${CASES.length} correct`);
  return passed === CASES.length;
});
