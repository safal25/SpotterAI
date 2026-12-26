/** Checks that real model output becomes exactly the right sets. A wrong result with no warning always fails. */
import { parseLog } from "@/lib/voice/parse-log";
import { paced, withTempUser } from "./_user";

const TODAY = [
  { exerciseId: "bench", name: "Barbell Bench Press", unit: "reps" as const },
  { exerciseId: "row", name: "Seated Cable Rows", unit: "reps" as const },
  { exerciseId: "press", name: "Seated Dumbbell Press", unit: "reps" as const },
  { exerciseId: "pushdown", name: "Triceps Pushdown", unit: "reps" as const },
  { exerciseId: "pushups", name: "Push-Ups", unit: "reps" as const },
  { exerciseId: "plank", name: "Plank", unit: "sec" as const },
];
// Written as "lift reps@kg", one item per set.
const x = (n: number, set: string) => Array<string>(n).fill(set);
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
  // Real transcripts from Saaras, mistakes included.
  ["Rose, 45 Kilos, 10, 10 And9,", ["row 10@45", "row 10@45", "row 9@45"]],
  ["Bench Press, 60 kg, 3 set, 10 reps.", ["bench 10@60", "bench 10@60", "bench 10@60"]],
  ["Bench press, 60 kilos for 8, 60 kilos for 8, and 65 kilos for 5.", ["bench 8@60", "bench 8@60", "bench 5@65"]],
  // Not used as examples in the prompt, to catch a prompt that only suits the cases above.
  ["Rows, chaar set das ke, pachaas kilo par", x(4, "row 10@50")],
  ["ट्राइसेप पुशडाउन पंद्रह किलो, तीन सेट बारह", x(3, "pushdown 12@15")],
  ["shoulder press saadhe satrah kilo se do set aath", x(2, "press 8@17.5")],
  ["first set bench 50 for 10, then 60 for 8, then 65 for 5", ["bench 10@50", "bench 8@60", "bench 5@65"]],
  ["15 push ups", ["pushups 15@0"]],
  ["squats 80 kilo 5 reps", []],
];

void withTempUser(async (userId) => {
  const results = await paced(CASES, 1300, async ([said, want]) => {
    const started = Date.now();
    const r = await parseLog(userId, said, TODAY).catch((e: Error) => ({ entries: [], unclear: [`error: ${e.message}`], notes: [] }));
    const got = r.entries.flatMap((e) => e.sets.map((s) => `${e.exerciseId} ${s.reps}@${s.weightKg ?? 0}`));
    const warned = [...r.unclear, ...r.notes];
    const right = JSON.stringify([...got].sort()) === JSON.stringify([...want].sort());
    const result = right ? "right" : warned.length ? "warned" : "SILENTLY WRONG";
    console.log(`${right ? "PASS" : result} ${said} (${Date.now() - started} ms)${right ? "" : `\n     want ${want.join(", ") || "nothing"}\n     got  ${got.join(", ") || "nothing"}\n     told the user: ${warned.join(" | ") || "nothing"}`}`);
    return result;
  });
  const n = (x: string) => results.filter((r) => r === x).length;
  console.log(`${n("right")} of ${CASES.length} right, ${n("warned")} wrong with a warning, ${n("SILENTLY WRONG")} silently wrong`);
  return n("SILENTLY WRONG") === 0 && n("right") >= CASES.length * 0.9;
});
