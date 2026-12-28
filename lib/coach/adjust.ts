import { dayMinutes } from "@/lib/plan/minutes";
import type { PlannedExercise } from "@/lib/plan/types";

/** What someone changed for today only. The plan stays as it is. */
export type TodayChanges = {
  /** Sets for an exercise, where it differs from the plan */
  sets: Record<string, number>;
  removed: string[];
};
export type TodayChange =
  | { type: "sets"; exerciseId: string; sets: number }
  | { type: "remove" | "restore"; exerciseId: string };

type Log = { exerciseId: string; setNo: number; reps: number; weightKg: number | null };
type Planned = Pick<PlannedExercise, "exerciseId" | "name" | "sets" | "restSec">;

export const NO_CHANGES: TodayChanges = { sets: {}, removed: [] };
export const MOST_SETS = 12;

const highest = (logs: Log[], id: string) => logs.reduce((n, l) => (l.exerciseId === id ? Math.max(n, l.setNo) : n), 0);

/** Today's version of a planned day. */
export function adjustDay<T extends Planned>(exercises: T[], changes: TodayChanges | null) {
  const { sets, removed } = changes ?? NO_CHANGES;
  const kept = exercises.filter((e) => !removed.includes(e.exerciseId)).map((e) => ({ ...e, sets: sets[e.exerciseId] ?? e.sets }));
  return { exercises: kept, removed: exercises.filter((e) => removed.includes(e.exerciseId)), minutes: dayMinutes(kept) };
}

/** How many set rows to show, and the fewest there can be. More sets than planned can be logged by voice. */
export function setRows(exercise: Planned, logs: Log[]) {
  const last = highest(logs, exercise.exerciseId);
  return { rows: Math.min(MOST_SETS, Math.max(exercise.sets, last)), least: Math.max(1, last) };
}

export function applyChange(exercises: Planned[], logs: Log[], changes: TodayChanges, change: TodayChange): { ok: true; changes: TodayChanges } | { ok: false; error: string } {
  const ex = exercises.find((e) => e.exerciseId === change.exerciseId);
  if (!ex) return { ok: false, error: "That exercise isn't in this workout." };
  const id = ex.exerciseId;
  const last = highest(logs, id);
  if (change.type !== "sets") {
    const removed = changes.removed.filter((r) => r !== id);
    if (change.type === "restore") return { ok: true, changes: { ...changes, removed } };
    return last ? { ok: false, error: "Undo its sets first, then remove it." } : { ok: true, changes: { ...changes, removed: [...removed, id] } };
  }
  if (!Number.isInteger(change.sets) || change.sets < 1 || change.sets > MOST_SETS) return { ok: false, error: `Pick 1 to ${MOST_SETS} sets.` };
  if (change.sets < last) return { ok: false, error: `Set ${last} is logged. Undo it first.` };
  const sets = { ...changes.sets, [id]: change.sets };
  if (change.sets === ex.sets) delete sets[id];
  return { ok: true, changes: { ...changes, sets } };
}

/** What someone typed in a row. Missing means "same as the row above". */
export type Draft = { kg?: string; reps?: string };
export type Row = { n: number; kg: string; reps: string; logged: boolean };

/** The numbers in each row. A row that nobody changed copies the one above it. */
export function fillRows(count: number, start: { kg: string; reps: string }, logs: Log[], drafts: Record<number, Draft>): Row[] {
  let above = start;
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    const log = logs.find((l) => l.setNo === n);
    above = log ? { kg: String(log.weightKg ?? ""), reps: String(log.reps) } : { kg: drafts[n]?.kg ?? above.kg, reps: drafts[n]?.reps ?? above.reps };
    return { n, ...above, logged: Boolean(log) };
  });
}

/** Keeps the numbers of sets that are being undone. Only what differs from the row above is kept, so rows still fill down. */
export function draftsAfterUndo(rows: Row[], start: { kg: string; reps: string }, drafts: Record<number, Draft>, undone: number[]): Record<number, Draft> {
  const next = { ...drafts };
  rows.forEach((row, i) => {
    if (!undone.includes(row.n)) return;
    const above = rows[i - 1] ?? start;
    next[row.n] = { ...(row.kg !== above.kg && { kg: row.kg }), ...(row.reps !== above.reps && { reps: row.reps }) };
  });
  return next;
}
