import { z } from "zod";

export const UNKNOWN = "unknown";

/** Quick mode, for simple sentences. The model copies the numbers and code repeats them. */
export const quickShape = (ids: string[]) =>
  z.object({
    entries: z.array(
      z.object({
        heard: z.string(),
        exerciseId: z.enum([UNKNOWN, ...ids]),
        weightKg: z.number().nullable(),
        /** Only if they said how many sets */
        setCount: z.number().nullable(),
        /** The rep numbers they said, in order */
        reps: z.array(z.number()),
      }),
    ),
  });
export type QuickAnswer = z.infer<ReturnType<typeof quickShape>>;

/** Reasoning mode, for mixed sentences: one row per set. */
export const rowsShape = z.object({
  lifts: z.array(
    z.object({
      heard: z.string(),
      exerciseId: z.string(),
      totalSets: z.number().nullable(),
      sets: z.array(z.object({ set: z.number(), weightKg: z.number().nullable(), reps: z.number().nullable() })),
    }),
  ),
});
export type RowsAnswer = z.infer<typeof rowsShape>;

export type SetRow = { reps: number; weightKg: number | null };
/** What the model heard for one lift, before it is checked. */
export type Lift = { heard: string; exerciseId: string; sets: SetRow[] };
export type VoiceEntry = { exerciseId: string; sets: SetRow[] };
export type VoiceResult = { entries: VoiceEntry[]; unclear: string[]; notes: string[] };

export type Expected = { exerciseId: string; name: string; unit: "reps" | "sec"; weightKg: number | null; barbell: boolean };

const MAX_SETS = 10;
const okReps = (n: number) => Number.isFinite(n) && n >= 1 && n <= 600;
const okWeight = (n: number | null) => n === null || (Number.isFinite(n) && n >= 0 && n <= 500);

/**
 * Turns the numbers that were said into one rep count per set, or null if they don't add up.
 * The model is good at copying numbers and bad at repeating them, so the repeating happens here.
 */
export function expandSets(setCount: number | null, reps: number[]): number[] | null {
  if (!reps.length) return null;
  const same = reps.every((r) => r === reps[0]);
  if (same && setCount !== null) return setCount >= 1 && setCount <= MAX_SETS ? Array(Math.round(setCount)).fill(reps[0]) : null;
  // "3 sets, 8 and 6" could mean several things, so ask instead of guessing.
  if (setCount !== null && setCount !== 1 && setCount !== reps.length) return null;
  return reps.length <= MAX_SETS ? reps : null;
}

export const fromQuick = (answer: QuickAnswer): Lift[] =>
  answer.entries.map((e) => ({
    heard: e.heard,
    exerciseId: e.exerciseId,
    sets: (expandSets(e.setCount, e.reps) ?? []).map((reps) => ({ reps, weightKg: e.weightKg })),
  }));

export const fromRows = (answer: RowsAnswer, ids: string[]): Lift[] =>
  answer.lifts.map((l) => ({
    heard: l.heard,
    exerciseId: ids.includes(l.exerciseId) ? l.exerciseId : UNKNOWN,
    // Reps nobody mentioned become 0, which is never accepted below.
    sets: [...l.sets].sort((a, b) => a.set - b.set).map((s) => ({ reps: s.reps ?? 0, weightKg: s.weightKg })),
  }));

/** Joins repeats of a lift, and sets aside anything that can't be logged. */
export function cleanEntries(lifts: Lift[]): Omit<VoiceResult, "notes"> {
  const byId = new Map<string, VoiceEntry>();
  const unclear: string[] = [];
  for (const { heard, exerciseId, sets } of lifts) {
    if (!sets.length) continue;
    const entry = byId.get(exerciseId) ?? { exerciseId, sets: [] };
    if (exerciseId === UNKNOWN || entry.sets.length + sets.length > MAX_SETS || !sets.every((s) => okReps(s.reps) && okWeight(s.weightKg))) {
      if (heard.trim()) unclear.push(heard.trim());
      continue;
    }
    entry.sets.push(...sets.map((s) => ({ reps: Math.round(s.reps), weightKg: s.weightKg ? Math.round(s.weightKg * 4) / 4 : null })));
    byId.set(exerciseId, entry);
  }
  return { entries: [...byId.values()], unclear };
}

/**
 * "Saat" (7) and "saath" (60) sound almost the same. When one of them makes no sense for
 * this lift, use the other and say so. The person still confirms before anything is saved.
 */
export function fixSoundAlikes(entries: VoiceEntry[], expected: Expected[]): { entries: VoiceEntry[]; notes: string[] } {
  const notes = new Set<string>();
  const fixed = entries.map((entry) => {
    const e = expected.find((x) => x.exerciseId === entry.exerciseId);
    if (!e) return entry;
    return {
      ...entry,
      sets: entry.sets.map((s) => {
        let { reps, weightKg } = s;
        if (weightKg === 7 || weightKg === 60) {
          const likely = e.weightKg !== null ? (Math.abs(60 - e.weightKg) < Math.abs(7 - e.weightKg) ? 60 : 7) : e.barbell ? 60 : weightKg;
          if (likely !== weightKg) notes.add(`Heard ${weightKg} kg for ${e.name}, used ${likely} kg. "Saat" and "saath" sound alike.`);
          weightKg = likely;
        }
        const count = e.unit === "sec" ? (reps === 7 ? 60 : reps) : reps === 60 ? 7 : reps;
        if (count !== reps) notes.add(`Heard ${reps} ${e.unit} for ${e.name}, used ${count}. "Saat" and "saath" sound alike.`);
        reps = count;
        return { reps, weightKg };
      }),
    };
  });
  return { entries: fixed, notes: [...notes] };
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
