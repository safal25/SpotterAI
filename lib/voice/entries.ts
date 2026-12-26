import { z } from "zod";

export const UNKNOWN = "unknown";

/** What the model returns. Limits are applied in code below, not in the schema. */
export const parsedShape = (ids: string[]) =>
  z.object({
    entries: z.array(
      z.object({
        exerciseId: z.enum([UNKNOWN, ...ids]),
        heard: z.string(),
        sets: z.number(),
        reps: z.number(),
        weightKg: z.number().nullable(),
      }),
    ),
    finished: z.boolean(),
  });
export type Parsed = z.infer<ReturnType<typeof parsedShape>>;

export type VoiceEntry = { exerciseId: string; sets: { reps: number; weightKg: number | null }[] };
export type VoiceResult = { entries: VoiceEntry[]; unclear: string[]; finished: boolean };

const okReps = (n: number) => Number.isFinite(n) && n >= 1 && n <= 600;
const okWeight = (n: number | null) => n === null || (Number.isFinite(n) && n >= 0 && n <= 500);

/** Expands "3 sets of 8" into sets, joins repeats, and sets aside anything that doesn't add up. */
export function cleanEntries(parsed: Parsed): VoiceResult {
  const byId = new Map<string, VoiceEntry>();
  const unclear: string[] = [];
  for (const e of parsed.entries) {
    const count = Math.round(e.sets);
    if (e.exerciseId === UNKNOWN || !okReps(e.reps) || !okWeight(e.weightKg) || count < 1 || count > 10) {
      if (e.heard.trim()) unclear.push(e.heard.trim());
      continue;
    }
    const entry = byId.get(e.exerciseId) ?? { exerciseId: e.exerciseId, sets: [] };
    const weightKg = e.weightKg ? Math.round(e.weightKg * 4) / 4 : null;
    for (let i = 0; i < count && entry.sets.length < 10; i++) entry.sets.push({ reps: Math.round(e.reps), weightKg });
    byId.set(e.exerciseId, entry);
  }
  return { entries: [...byId.values()], unclear, finished: parsed.finished };
}

/** Groups equal sets for reading: 3 x 8 at 60 kg, then 1 x 6 at 65 kg. */
export function groupSets(sets: { reps: number; weightKg: number | null }[]) {
  const out: { count: number; reps: number; weightKg: number | null }[] = [];
  for (const s of sets) {
    const last = out.at(-1);
    if (last && last.reps === s.reps && last.weightKg === s.weightKg) last.count += 1;
    else out.push({ count: 1, ...s });
  }
  return out;
}

export const setsText = (sets: { reps: number; weightKg: number | null }[], unit: "reps" | "sec" = "reps") =>
  groupSets(sets)
    .map((g) => `${g.count} × ${g.reps}${unit === "sec" ? " sec" : ""}${g.weightKg ? ` at ${g.weightKg} kg` : ""}`)
    .join(", ");

/** The spoken confirmation. Built in code so the numbers always match what was saved. */
export function spokenReply(
  saved: { name: string; unit: "reps" | "sec"; sets: { reps: number; weightKg: number | null }[] }[],
  next: { name: string; left: number } | null,
) {
  const parts = saved.map(({ name, unit, sets }) => {
    const groups = groupSets(sets).map((g) => {
      const amount = unit === "sec" ? `${g.reps} seconds` : `${g.reps} ${g.reps === 1 ? "rep" : "reps"}`;
      return `${g.count} ${g.count === 1 ? "set" : "sets"} of ${amount}${g.weightKg ? ` at ${g.weightKg} kilos` : ""}`;
    });
    return `${name}, ${groups.join(", then ")}.`;
  });
  const same = next && saved.some((s) => s.name === next.name);
  const then = !next
    ? "That's everything for today. Tap finish when you're done."
    : same
      ? `${next.left} ${next.left === 1 ? "set" : "sets"} of ${next.name} left.`
      : `Next up, ${next.name}.`;
  return `Saved. ${parts.join(" ")} ${then}`;
}
