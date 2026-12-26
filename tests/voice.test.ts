import { describe, expect, it } from "vitest";
import { z } from "zod";
import { platesPerSide } from "@/lib/plates";
import { cleanEntries, parsedShape, setsText, spokenReply } from "@/lib/voice/entries";

const entry = (over = {}) => ({ exerciseId: "Bench", heard: "bench", sets: 3, reps: 8, weightKg: 60, ...over });
const clean = (...entries: ReturnType<typeof entry>[]) => cleanEntries({ entries, finished: false });

describe("cleanEntries", () => {
  it("expands groups and joins the same lift", () => {
    const r = clean(entry({ sets: 2 }), entry({ sets: 1, reps: 6 }));
    expect(r.entries).toEqual([{ exerciseId: "Bench", sets: [{ reps: 8, weightKg: 60 }, { reps: 8, weightKg: 60 }, { reps: 6, weightKg: 60 }] }]);
  });
  it("sets aside unknown lifts and impossible numbers", () => {
    const r = clean(entry({ exerciseId: "unknown", heard: "zumba" }), entry({ reps: 0, heard: "zero" }), entry({ weightKg: 900, heard: "900 kilo" }), entry({ sets: 40, heard: "40 sets" }));
    expect(r.entries).toEqual([]);
    expect(r.unclear).toEqual(["zumba", "zero", "900 kilo", "40 sets"]);
  });
  it("treats no weight and zero weight as bodyweight", () => {
    expect(clean(entry({ weightKg: null, sets: 1 }), entry({ weightKg: 0, sets: 1 })).entries[0].sets.every((s) => s.weightKg === null)).toBe(true);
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
