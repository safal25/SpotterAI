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
const sets = (lift: string, ...rows: string[]) => rows.map((r) => `${lift} ${r}`);
const CASES: [string, string[]][] = [
  // English
  ["I did 4 sets of bench press, 1st set with 10 kgs, 2nd set with 12 kgs, 3rd set with 15 kgs and 4th set with 15 kgs and 6 reps in each set.", sets("bench", "6@10", "6@12", "6@15", "6@15")],
  ["I did 4 sets of bench press, 10 kg, 12 kg, 15 kg and 15 kg. In the first two sets I did 10 reps but for the last 2 I did 8 reps.", sets("bench", "10@10", "10@12", "8@15", "8@15")],
  ["Three sets of rows at 40 kilos, 12, 10 and 8 reps", sets("row", "12@40", "10@40", "8@40")],
  ["Bench, two sets at 50 for 10, then two at 60 for 6", sets("bench", "10@50", "10@50", "6@60", "6@60")],
  ["I did 3 sets of push ups, 15 in the first and 12 in the other two", sets("pushups", "15@0", "12@0", "12@0")],
  ["Bench 4 sets of 8 at 60, then rows 3 sets of 10 at 45", [...x(4, "bench 8@60"), ...x(3, "row 10@45")]],
  ["Shoulder press, first set 12 kg for 12, second set 14 kg for 10, third set 16 kg for 8", sets("press", "12@12", "10@14", "8@16")],
  ["Pushdown 3 sets, 15 reps each, weights were 20, 22.5 and 25", sets("pushdown", "15@20", "15@22.5", "15@25")],
  ["Three planks, 60 seconds, 45 seconds and 30 seconds", sets("plank", "60@0", "45@0", "30@0")],
  ["Bench press, 60 kilos for 8, 60 kilos for 8, and 65 kilos for 5.", sets("bench", "8@60", "8@60", "5@65")],
  ["first set bench 50 for 10, then 60 for 8, then 65 for 5", sets("bench", "10@50", "8@60", "5@65")],
  ["Did rows, 45 kilos for 10, 10 and 9", sets("row", "10@45", "10@45", "9@45")],
  ["Rose, 45 Kilos, 10, 10 And9,", sets("row", "10@45", "10@45", "9@45")], // a real transcript
  ["Bench Press, 60 kg, 3 set, 10 reps.", x(3, "bench 10@60")], // a real transcript
  ["3 sets of 8 on bench at 60 kilos", x(3, "bench 8@60")],
  ["Seated cable rows, 4 sets of 12 at 35 kg", x(4, "row 12@35")],
  ["15 push ups", ["pushups 15@0"]],
  // Real transcripts of the two sentences this was fixed for. Sometimes every number is a word.
  ["I did four sets of bench press. First set with ten kilograms, second set with twelve kilograms, third set with fifteen kilograms, and fourth set with fifteen kilograms and six reps in each set.", sets("bench", "6@10", "6@12", "6@15", "6@15")],
  ["I did four sets of bench press, 10 kilogram, 12 kilogram, 15 kilogram, and 15 kilogram. In the first two sets, I did 10 reps, but for the last two, I did eight reps.", sets("bench", "10@10", "10@12", "8@15", "8@15")],
  // Hinglish
  ["bench 60 kilo pe 3 set 8 reps", x(3, "bench 8@60")],
  ["Bench press ke 4 set kiye, pehle do set 40 kilo pe 10 reps, last do set 50 kilo pe 8 reps", sets("bench", "10@40", "10@40", "8@50", "8@50")],
  ["Rows ke teen set, 30, 35 aur 40 kilo, har set mein 10 reps", sets("row", "10@30", "10@35", "10@40")],
  ["Bench kiya, saath kilo, aath aath aur last mein chhe", sets("bench", "8@60", "8@60", "6@60")],
  ["teen set aath ke dumbbell press, pandrah kilo", x(3, "press 8@15")],
  ["pushdown saadhe baarah kilo, do set pandrah ke", x(2, "pushdown 15@12.5")],
  ["push ups bees bees kiye do set", x(2, "pushups 20@0")],
  ["plank 40 second teen baar", x(3, "plank 40@0")],
  ["bench 62.5 pe 1 set 6, phir rows 50 pe do set 10", ["bench 6@62.5", "row 10@50", "row 10@50"]],
  ["Rows, chaar set das ke, pachaas kilo par", x(4, "row 10@50")],
  ["shoulder press saadhe satrah kilo se do set aath", x(2, "press 8@17.5")],
  // Hindi
  ["बेंच प्रेस साठ किलो पे तीन सेट दस रेप्स", x(3, "bench 10@60")],
  ["ट्राइसेप पुशडाउन पंद्रह किलो, तीन सेट बारह", x(3, "pushdown 12@15")],
  ["बेंच के 3 सेट, 40, 45 और 50 किलो, हर सेट में 8 रेप्स", sets("bench", "8@40", "8@45", "8@50")],
  // Nothing to log
  ["aaj mausam bahut accha hai", []],
  ["squats 80 kilo 5 reps", []],
];

/** npm run eval:voice -- "four sets" 5   runs matching phrases five times each. */
const only = process.argv[2] ?? "";
const repeat = Number(process.argv[3] ?? 1);

void withTempUser(async (userId) => {
  const chosen = CASES.filter(([said]) => !only || new RegExp(only, "i").test(said)).flatMap((c) => Array<(typeof CASES)[number]>(repeat).fill(c));
  const results = await paced(chosen, 1500, async ([said, want]) => {
    const started = Date.now();
    const r = await parseLog(userId, said, TODAY).catch((e: Error) => ({ entries: [], unclear: [`error: ${e.message}`], notes: [] }));
    const got = r.entries.flatMap((e) => e.sets.map((s) => `${e.exerciseId} ${s.reps}@${s.weightKg ?? 0}`));
    const warned = [...r.unclear, ...r.notes];
    const right = JSON.stringify([...got].sort()) === JSON.stringify([...want].sort());
    const result = right ? "right" : warned.length ? "warned" : "SILENTLY WRONG";
    console.log(`${right ? "PASS" : result} ${said} (${Date.now() - started} ms)${right ? "" : `\n     want ${want.join(", ") || "nothing"}\n     got  ${got.join(", ") || "nothing"}\n     told the user: ${warned.join(" | ") || "nothing"}`}`);
    return result;
  });
  const n = (kind: string) => results.filter((r) => r === kind).length;
  console.log(`${n("right")} of ${chosen.length} right, ${n("warned")} wrong with a warning, ${n("SILENTLY WRONG")} silently wrong`);
  return n("SILENTLY WRONG") === 0 && n("right") >= chosen.length * 0.9;
});
