import { describe, expect, it } from "vitest";
import { z } from "zod";
import { platesPerSide } from "@/lib/plates";
import { retryWhenBusy } from "@/lib/retry";
import { cleanEntries, expandSets, fixSoundAlikes, parsedShape, setsText, spokenReply } from "@/lib/voice/entries";
import { checkAgainstSpeech, mentionsNumber, numbersIn } from "@/lib/voice/numbers";

const entry = ({ sets = 3, reps = 8, weightKg = 60 as number | null, ...over } = {} as { sets?: number; reps?: number; weightKg?: number | null; heard?: string; exerciseId?: string }) => ({
  exerciseId: "Bench",
  heard: "bench",
  setCount: sets as number | null,
  reps: [reps],
  weightKg,
  ...over,
});
const clean = (...entries: ReturnType<typeof entry>[]) => cleanEntries({ entries });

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
    expect(r.unclear).toEqual(["zumba", "zero", "900 kilo", "40 sets"]);
  });
  it("treats no weight and zero weight as bodyweight", () => {
    expect(clean(entry({ weightKg: null, sets: 1 }), entry({ weightKg: 0, sets: 1 })).entries[0].sets.every((s) => s.weightKg === null)).toBe(true);
  });
  it("knows when no numbers were said", () => {
    for (const s of ["aaj mausam bahut accha hai", "bench kiya", "आज मौसम अच्छा है", "done with everyone"]) expect(mentionsNumber(s), s).toBe(false);
    for (const s of ["bench 60", "teen set", "तीन सेट", "Ten reps", "saadhe baarah kilo", "१० रेप्स"]) expect(mentionsNumber(s), s).toBe(true);
  });
  it("only lets the model name today's lifts", () => {
    const ids = JSON.stringify(z.toJSONSchema(parsedShape(["A", "B"])));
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
  it("reads digits and words in English, Hinglish and Hindi", () => {
    expect(values("Rose, 45 Kilos, 10, 10 And9,")).toEqual([45, 10, 10, 9]);
    expect(values("sixty two point five for eight")).toEqual([62.5, 8]);
    expect(values("one hundred twenty kilos, five reps")).toEqual([120, 5]);
    expect(values("forty five and a half")).toEqual([45.5]);
    expect(values("saadhe baarah kilo do set pandrah ke")).toEqual([12.5, 2, 15]);
    expect(values("साठ किलो पे तीन सेट, साढ़े सात, १२.५")).toEqual([60, 3, 7.5, 12.5]);
    expect(values("ek sau bees kilo")).toEqual([120]);
  });
});

describe("checkAgainstSpeech", () => {
  const set = (weightKg: number | null, reps: number[], setCount: number | null = null, exerciseId = "Bench") => ({ heard: "bench", exerciseId, weightKg, setCount, reps });
  const run = (said: string, ...entries: ReturnType<typeof set>[]) => checkAgainstSpeech(said, { entries });
  it("keeps equal sets that were each said", () => {
    const r = run("60 kilos for 8, 60 kilos for 8, and 65 kilos for 5", set(60, [8]), set(60, [8]), set(65, [5]));
    expect(r).toMatchObject({ doubtful: [], missed: [] });
    expect(r.entries).toHaveLength(3);
  });
  it("drops a phrase the model repeated, even with a changed weight", () => {
    const r = run("45 Kilos, 10, 10 And9", set(45, [10, 10, 9], 1), set(45, [10, 10, 9, 9]), set(40, [10, 10, 9]));
    expect(r).toEqual({ entries: [set(45, [10, 10, 9])], doubtful: [], missed: [] });
  });
  it("never passes on a weight or count nobody said", () => {
    expect(run("bench 50 for 10, then 65 for 5", set(50, [10]), set(66.5, [5]))).toMatchObject({ entries: [set(50, [10])], doubtful: ["bench"], missed: [65, 5] });
    expect(run("bench 60 for 8", set(60, [8], 4)).doubtful).toEqual(["bench"]);
  });
  it("notices a number that was left out", () => {
    expect(run("60 kilo, 8, 8 aur 6", set(60, [8, 6])).missed).toEqual([8]);
    expect(run("60 for 8 then 65 for 5", set(60, [8]), set(60, [5])).missed).toEqual([65]);
  });
  it("accepts the ways people and the model write equal sets", () => {
    for (const e of [set(60, [8], 3), set(60, [8, 8, 8], 3), set(60, [8, 8, 8])]) expect(run("60 kilo 3 set 8 reps", e)).toMatchObject({ entries: [set(60, [8], 3)].map((x) => (e.setCount === 3 && e.reps.length === 1 ? x : { weightKg: 60 })), doubtful: [], missed: [] });
    expect(run("push ups 20 20 kiye do set", set(null, [20, 20], 2))).toMatchObject({ doubtful: [], missed: [] });
    expect(run("bench and rows, 3 sets of 8 at 40", set(40, [8], 3), set(40, [8], 3, "Rows")).entries).toHaveLength(2);
    expect(run("bench 135 pounds, 3 sets of 8", set(61.25, [8], 3))).toMatchObject({ doubtful: [], missed: [] });
  });
  it("doesn't reject number words it may not know", () => {
    expect(run("bench baasath kilo teen set aath", set(62, [8], 3)).doubtful).toEqual([]);
  });
});
