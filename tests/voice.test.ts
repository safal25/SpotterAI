import { describe, expect, it } from "vitest";
import { z } from "zod";
import { platesPerSide } from "@/lib/plates";
import { bestOfTwo, retryWhenBusy } from "@/lib/retry";
import { cleanEntries, expandSets, fixSoundAlikes, fromQuick, fromRows, quickShape, setsText, spokenReply, type Lift } from "@/lib/voice/entries";
import { checkAgainstSpeech, isSimple, mentionsNumber, numbersIn, numbersLine } from "@/lib/voice/numbers";
import { READING, STEP_MS, stepAt } from "@/lib/voice/progress";

const entry = ({ sets = 3, reps = 8, weightKg = 60 as number | null, ...over } = {} as { sets?: number; reps?: number; weightKg?: number | null; heard?: string; exerciseId?: string }) => ({
  exerciseId: "Bench",
  heard: "bench",
  setCount: sets as number | null,
  reps: [reps],
  weightKg,
  ...over,
});
const clean = (...entries: ReturnType<typeof entry>[]) => cleanEntries(fromQuick({ entries }));

describe("cleanEntries", () => {
  it("expands groups and joins the same lift", () => {
    const r = clean(entry({ sets: 2 }), entry({ sets: 1, reps: 6 }));
    expect(r.entries).toEqual([{ exerciseId: "Bench", sets: [{ reps: 8, weightKg: 60 }, { reps: 8, weightKg: 60 }, { reps: 6, weightKg: 60 }] }]);
  });
  it("repeats a single rep count, and keeps a list as it was said", () => {
    expect(expandSets(3, [8])).toEqual([8, 8, 8]);
    expect(expandSets(null, [8])).toEqual([8]);
    expect(expandSets(null, [10, 10, 9])).toEqual([10, 10, 9]);
    expect(expandSets(3, [10, 10, 9])).toEqual([10, 10, 9]);
    expect(expandSets(2, [20, 20])).toEqual([20, 20]);
    expect(expandSets(3, [8, 8, 8])).toEqual([8, 8, 8]);
  });
  it("doesn't guess when sets and reps disagree", () => {
    for (const [n, reps] of [[3, [8, 6]], [3, []], [0, [8]], [40, [8]], [null, Array(11).fill(8).map((r, i) => r + i)]] as [number | null, number[]][])
      expect(expandSets(n, reps)).toBeNull();
  });
  it("sets aside unknown lifts and impossible numbers", () => {
    const r = clean(entry({ exerciseId: "unknown", heard: "zumba" }), entry({ reps: 0, heard: "zero" }), entry({ weightKg: 900, heard: "900 kilo" }), entry({ sets: 40, heard: "40 sets" }));
    expect(r.entries).toEqual([]);
    expect(r.unclear).toEqual(["zumba", "zero", "900 kilo"]); // 40 sets never becomes rows, so the speech check reports it
  });
  it("treats no weight and zero weight as bodyweight", () => {
    expect(clean(entry({ weightKg: null, sets: 1 }), entry({ weightKg: 0, sets: 1 })).entries[0].sets.every((s) => s.weightKg === null)).toBe(true);
  });
  it("knows when no numbers were said", () => {
    for (const s of ["aaj mausam bahut accha hai", "bench kiya", "आज मौसम अच्छा है", "done with everyone"]) expect(mentionsNumber(s), s).toBe(false);
    for (const s of ["bench 60", "teen set", "तीन सेट", "Ten reps", "saadhe baarah kilo", "१० रेप्स"]) expect(mentionsNumber(s), s).toBe(true);
  });
  it("only lets the model name today's lifts", () => {
    const ids = JSON.stringify(z.toJSONSchema(quickShape(["A", "B"])));
    expect(ids).toContain('"enum":["unknown","A","B"]');
  });
});

describe("reading sets back", () => {
  it("writes and speaks the saved numbers", () => {
    const sets = clean(entry({ sets: 2 }), entry({ sets: 1, reps: 1, weightKg: 62.5 })).entries[0].sets;
    expect(setsText(sets)).toBe("2 × 8 at 60 kg, 1 × 1 at 62.5 kg");
    expect(spokenReply([{ name: "Bench", unit: "reps", sets }], { name: "Rows", left: 3 })).toBe("Saved. Bench, 2 sets of 8 reps at 60 kilos, then 1 set of 1 rep at 62.5 kilos. Next up, Rows.");
    expect(spokenReply([{ name: "Bench", unit: "reps", sets: sets.slice(0, 1) }], { name: "Bench", left: 1 })).toBe("Saved. Bench, 1 set of 8 reps at 60 kilos. 1 set of Bench left.");
  });
});

describe("platesPerSide", () => {
  it("loads a 20 kg bar with the fewest plates", () => {
    expect(platesPerSide(20)).toEqual([]);
    expect(platesPerSide(62.5)).toEqual([20, 1.25]);
    expect(platesPerSide(100)).toEqual([25, 15]);
    expect(platesPerSide(150)).toEqual([25, 25, 15]);
  });
  it("gives nothing for weights a bar can't show", () => {
    expect(platesPerSide(15)).toBeNull();
    expect(platesPerSide(61)).toBeNull();
  });
});

describe("fixSoundAlikes", () => {
  const lift = { exerciseId: "Bench", name: "Bench", unit: "reps" as const, weightKg: 62.5, barbell: true };
  const said = (reps: number, weightKg: number | null) => [{ exerciseId: "Bench", sets: [{ reps, weightKg }] }];
  it("picks 7 or 60 by what this person usually lifts, and says so", () => {
    const r = fixSoundAlikes(said(8, 7), [lift]);
    expect(r.entries[0].sets[0].weightKg).toBe(60);
    expect(r.notes[0]).toMatch(/Heard 7 kg for Bench, used 60 kg/);
    expect(fixSoundAlikes(said(12, 60), [{ ...lift, weightKg: 7.5, barbell: false }]).entries[0].sets[0].weightKg).toBe(7);
  });
  it("leaves sensible numbers alone", () => {
    for (const [reps, kg] of [[8, 60], [7, 60], [8, 17], [10, null]] as const)
      expect(fixSoundAlikes(said(reps, kg), [lift])).toEqual({ entries: said(reps, kg), notes: [] });
  });
  it("knows an empty bar is heavier than 7 kg, but doesn't guess for other new lifts", () => {
    expect(fixSoundAlikes(said(8, 7), [{ ...lift, weightKg: null }]).entries[0].sets[0].weightKg).toBe(60);
    expect(fixSoundAlikes(said(8, 7), [{ ...lift, weightKg: null, barbell: false }]).notes).toEqual([]);
  });
  it("fixes 60 reps and 7 second holds", () => {
    expect(fixSoundAlikes(said(60, 60), [lift]).entries[0].sets[0].reps).toBe(7);
    expect(fixSoundAlikes(said(7, null), [{ ...lift, unit: "sec" }]).entries[0].sets[0].reps).toBe(60);
  });
});

describe("bestOfTwo", () => {
  /** Each try is [ms, score], or [ms, Error]. */
  const run = async (tries: [number, number | Error][], afterMs = 30) => {
    let calls = 0;
    const started = Date.now();
    const result = await bestOfTwo(() => { const [ms, r] = tries[calls++]; return new Promise<number>((ok, no) => setTimeout(() => (r instanceof Error ? no(r) : ok(r)), ms)); }, { score: (r) => r, afterMs, tryAgain: (e) => (e as Error).message !== "busy" }).catch((e: Error) => e.message);
    return { result, calls, ms: Date.now() - started };
  };
  it("asks once when the first answer is good and quick", async () => {
    expect(await run([[5, 0]])).toMatchObject({ result: 0, calls: 1 });
  });
  it("doesn't wait for a slow first answer", async () => {
    const r = await run([[400, 0], [10, 0]]);
    expect(r).toMatchObject({ result: 0, calls: 2 });
    expect(r.ms).toBeLessThan(300);
  });
  it("makes no more calls when another one can't help", async () => {
    expect(await run([[5, new Error("busy")]])).toMatchObject({ result: "busy", calls: 1 });
  });
  it("still waits for a slow first answer when the second try is refused", async () => {
    expect(await run([[80, 0], [5, new Error("busy")]])).toMatchObject({ result: 0, calls: 2 });
  });
  it("tries again after a failure or a doubtful answer, and keeps the better one", async () => {
    expect(await run([[5, new Error("cut off")], [5, 0]])).toMatchObject({ result: 0, calls: 2 });
    expect(await run([[5, 1], [5, 3]])).toMatchObject({ result: 1, calls: 2 });
    expect(await run([[5, 2], [5, new Error("busy")]])).toMatchObject({ result: 2, calls: 2 });
    expect(await run([[5, new Error("first")], [5, new Error("second")]])).toMatchObject({ result: "first", calls: 2 });
  });
});

describe("retryWhenBusy", () => {
  const busy = (after?: string) => Object.assign(new Error("busy"), { statusCode: 429, rawResponse: { headers: { get: () => after ?? null } } });
  const run = async (failures: unknown[], patience = 6000) => {
    const waits: number[] = [];
    let calls = 0;
    const result = await retryWhenBusy(async () => { calls++; if (failures.length) throw failures.shift(); return "ok"; }, patience, async (ms) => { waits.push(ms); }).catch((e: Error) => e.message);
    return { result, calls, waited: waits.reduce((a, b) => a + b, 0) };
  };
  it("waits briefly and tries again when Sarvam is busy", async () => {
    expect(await run([busy(), busy()])).toMatchObject({ result: "ok", calls: 3 });
  });
  it("waits as long as Sarvam asks, if that is within its limit", async () => {
    const r = await run([busy("9")], 12_000);
    expect(r).toMatchObject({ result: "ok", calls: 2 });
    expect(r.waited).toBeGreaterThanOrEqual(9000);
  });
  it("gives up instead of waiting past its limit", async () => {
    expect(await run([busy("44")])).toEqual({ result: "busy", calls: 1, waited: 0 });
    expect((await run([busy(), busy(), busy(), busy(), busy()], 60000)).calls).toBe(4);
  });
  it("reconnects once if the connection drops", async () => {
    const drop = () => new Error("fetch failed");
    expect(await run([drop()])).toMatchObject({ result: "ok", calls: 2 });
    expect(await run([drop(), drop()])).toMatchObject({ result: "fetch failed", calls: 2 });
  });
  it("doesn't retry other errors", async () => {
    expect(await run([Object.assign(new Error("bad key"), { statusCode: 403 })])).toMatchObject({ result: "bad key", calls: 1 });
  });
});

describe("numbersIn", () => {
  const values = (said: string) => numbersIn(said).map((n) => n.value);
  const kinds = (said: string) => numbersIn(said).map((n) => `${n.value} ${n.kind}`);
  it("reads digits and words in English, Hinglish and Hindi", () => {
    expect(values("Rose, 45 Kilos, 10, 10 And9,")).toEqual([45, 10, 10, 9]);
    expect(values("sixty two point five for eight")).toEqual([62.5, 8]);
    expect(values("one hundred twenty kilos, five reps")).toEqual([120, 5]);
    expect(values("forty five and a half")).toEqual([45.5]);
    expect(values("saadhe baarah kilo do set pandrah ke")).toEqual([12.5, 2, 15]);
    expect(values("साठ किलो पे तीन सेट, साढ़े सात, १२.५")).toEqual([60, 3, 7.5, 12.5]);
    expect(values("ek sau bees kilo")).toEqual([120]);
  });
  it("tells weights and reps from set counts, and ignores 1st and 2nd", () => {
    expect(kinds("4 sets, 1st set with 10 kgs, 2nd set with 12 kgs and 6 reps in each set")).toEqual(["4 sets", "10 amount", "12 amount", "6 amount"]);
    expect(kinds("in the first 2 sets I did 10 reps but in the last 2 I did 8 reps")).toEqual(["2 sets", "10 amount", "2 sets", "8 amount"]);
    expect(kinds("bench 60 kilo 3 set 8 reps")).toEqual(["60 amount", "3 sets", "8 amount"]);
    expect(numbersIn("4 sets, 10 reps in the last 2").filter((n) => n.part).map((n) => n.value)).toEqual([2]);
    expect(kinds("bench 60 kilo teen set 8")).toEqual(["60 amount", "3 sets", "8 amount"]);
    expect(kinds("last set 6 reps")).toEqual(["6 amount"]);
    expect(kinds("set 2 was 60 kilo, rest 3 minutes")).toEqual(["2 maybe", "60 amount", "3 maybe"]);
  });
});

describe("numbersLine", () => {
  it("lists the numbers for the model, and stays quiet when it might miss one", () => {
    expect(numbersLine("I did 4 sets of bench, 10 kg and 12 kg, ten reps in the first 2")).toBe("The numbers they said, in order, already checked: 4 sets, 10, 12, 10, 2 of the sets.");
    expect(numbersLine("bench baasath kilo teen set aath")).toBe("");
  });
});

describe("isSimple", () => {
  it("uses quick mode only for one weight, one rep count and one set count", () => {
    for (const s of ["bench 60 kilo pe 3 set 8 reps", "Bench Press, 60 kg, 3 set, 10 reps.", "15 push ups", "plank 40 second teen baar", "बेंच प्रेस साठ किलो पे तीन सेट दस रेप्स", "3 sets of 8 at 60 on bench"]) expect(isSimple(s), s).toBe(true);
  });
  it("sends anything mixed to reasoning", () => {
    for (const s of ["bench 10 kg 6 reps, 12 kg 6 reps", "bench 10 kg, 12 kg, 6 each", "1st set 10 kg 6 reps", "60 kilos for 10, 10 and 9", "pehle do set 10 reps", "bench 60 for 8 then rows"]) expect(isSimple(s), s).toBe(false);
  });
});

describe("checkAgainstSpeech", () => {
  /** "10@6 12@6" is 10 kg for 6, then 12 kg for 6. */
  const lift = (rows: string, exerciseId = "Bench"): Lift => ({ heard: exerciseId, exerciseId, sets: rows.split(" ").filter(Boolean).map((r) => ({ weightKg: Number(r.split("@")[0]) || null, reps: Number(r.split("@")[1]) })) });
  const run = (said: string, ...lifts: Lift[]) => checkAgainstSpeech(said, lifts);
  const fine = { doubtful: [], missed: [], count: null };
  const SAME_REPS = "I did 4 sets of bench press, 1st set with 10 kgs, 2nd set with 12 kgs, 3rd set with 15 kgs and 4th set with 15 kgs and 6 reps in each set.";
  const SPLIT_REPS = "I did 4 sets of bench press, 10 kg, 12 kg, 15 kg and 15 kg. In the first two sets I did 10 reps but in the last 2 I did 8 reps.";

  it("keeps every set when the reps were said once for all of them", () => {
    const right = lift("10@6 12@6 15@6 15@6");
    expect(run(SAME_REPS, right)).toEqual({ lifts: [right], ...fine });
  });
  it("accepts reps that change halfway", () => {
    const right = lift("10@10 12@10 15@8 15@8");
    expect(run(SPLIT_REPS, right)).toEqual({ lifts: [right], ...fine });
    expect(run("Bench press ke 4 set kiye, pehle do set 40 kilo pe 10 reps, last do set 50 kilo pe 8 reps", lift("40@10 40@10 50@8 50@8"))).toMatchObject(fine);
    expect(run("Bench, two sets at 50 for 10, then two at 60 for 6", lift("50@10 50@10 60@6 60@6"))).toMatchObject(fine);
  });
  it("catches a weight used as the reps", () => {
    expect(run(SAME_REPS, lift("10@10 12@12 15@15 15@15")).missed).toEqual([6]);
    expect(run(SAME_REPS, lift("10@10 12@10 15@10 15@10")).missed).toEqual([6]);
  });
  it("catches a weight that was left out or changed", () => {
    expect(run(SPLIT_REPS, lift("10@10 10@10 15@8 15@8")).missed).toEqual([12]);
    expect(run("bench 60 for 8 then 65 for 5", lift("60@8 60@5")).missed).toEqual([65]);
    expect(run("60 kilo, 8, 8 aur 6", lift("60@8 60@6")).missed).toEqual([8]);
  });
  it("never passes on a number nobody said", () => {
    expect(run("bench 50 for 10, then 65 for 5", lift("50@10 66.5@5"))).toMatchObject({ lifts: [lift("50@10")], doubtful: ["Bench"], missed: [65, 5] });
    expect(run("bench 60 kilo 4 sets", lift("60@4 60@4 60@4 60@4")).doubtful).toEqual(["Bench"]);
  });
  it("also checks sentences where every number is an English word", () => {
    const said = "I did four sets of bench press. First set with ten kilograms, second set with twelve kilograms, third set with fifteen kilograms, and fourth set with fifteen kilograms and six reps in each set.";
    const right = lift("10@6 12@6 15@6 15@6");
    expect(run(said, right)).toEqual({ lifts: [right], ...fine });
    expect(run(said, lift("10@6 12@6 15@6 16@6")).doubtful).toEqual(["Bench"]);
    expect(run(said, lift("10@10 12@12 15@15 15@15")).missed).toEqual([6]);
  });
  it("notices when the number of sets is wrong", () => {
    expect(run(SAME_REPS, lift("10@6 12@6 15@6")).count).toEqual({ said: 4, found: 3 });
    expect(run(SPLIT_REPS, lift("10@10 10@12 10@15 10@15 0@10 0@8 0@10 0@8")).count).toEqual({ said: 4, found: 8 });
    expect(run("bench 2 sets of 10 at 50 then 60 for 6", lift("50@10 50@10 60@6")).count).toBeNull();
    expect(run("bench 60 kilo 3 set 8 reps", lift("60@8 60@8 60@8 60@8 60@8 60@8")).count).toEqual({ said: 3, found: 6 });
    expect(run("bench 60 for 8", lift("60@8 60@8 60@8 60@8")).count).toMatchObject({ found: 4 });
  });
  it("accepts simple sentences, two lifts, pounds and timed holds", () => {
    expect(run("bench 60 kilo 3 set 8 reps", lift("60@8 60@8 60@8"))).toMatchObject(fine);
    expect(run("push ups 20 20 kiye do set", lift("0@20 0@20"))).toMatchObject(fine);
    expect(run("bench 4 sets of 8 at 60, then rows 3 sets of 10 at 45", lift("60@8 60@8 60@8 60@8"), lift("45@10 45@10 45@10", "Rows"))).toMatchObject(fine);
    expect(run("bench 135 pounds, 3 sets of 8", lift("61.25@8 61.25@8 61.25@8"))).toMatchObject(fine);
    expect(run("plank 40 second teen baar", lift("0@40 0@40 0@40"))).toMatchObject(fine);
  });
  it("doesn't reject number words it may not know", () => {
    expect(run("bench baasath kilo teen set aath", lift("62@8 62@8 62@8")).doubtful).toEqual([]);
  });
});

describe("fromRows", () => {
  it("puts sets in order, and sets aside unknown lifts and missing reps", () => {
    const row = (set: number, weightKg: number | null, reps: number | null) => ({ set, weightKg, reps });
    const lifts = fromRows({ lifts: [{ heard: "bench", exerciseId: "Bench", totalSets: 2, sets: [row(2, 12, 8), row(1, 10, 10)] }, { heard: "zumba", exerciseId: "Zumba", totalSets: 1, sets: [row(1, null, 5)] }, { heard: "rows at 40", exerciseId: "Rows", totalSets: 1, sets: [row(1, 40, null)] }] }, ["Bench", "Rows"]);
    expect(cleanEntries(lifts)).toEqual({ entries: [{ exerciseId: "Bench", sets: [{ reps: 10, weightKg: 10 }, { reps: 8, weightKg: 12 }] }], unclear: ["zumba", "rows at 40"] });
  });
});

describe("progress messages", () => {
  it("moves on every couple of seconds and stays on the last one", () => {
    expect(READING.map((_, i) => stepAt(i * STEP_MS + 100, READING))).toEqual(READING);
    expect(stepAt(60_000, READING)).toBe(READING.at(-1));
  });
});
