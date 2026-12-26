import { addDays, weekdayOf } from "@/lib/dates";

export const MILESTONES = [5, 10, 30, 60, 100] as const;
export type Streak = { current: number; best: number; next: number | null };

/** One version of the plan and the dates it was in force. An open end means it still is. */
export type PlanPeriod = { weekdays: number[]; from: string; to: string | null };

/** Every workout date the plan asked for, from its start up to and including `until`. */
export function scheduledDates(periods: PlanPeriod[], until: string): string[] {
  const out = new Set<string>();
  for (const p of periods) {
    const last = p.to && p.to < until ? p.to : until;
    for (let d = p.from; d <= last; d = addDays(d, 1)) if (p.weekdays.includes(weekdayOf(d))) out.add(d);
  }
  return [...out].sort();
}

export function nextScheduled(weekdays: number[], from: string): string {
  let d = from;
  for (let i = 0; i < 7; i++, d = addDays(d, 1)) if (weekdays.includes(weekdayOf(d))) return d;
  return from;
}

/**
 * Counts completed scheduled workouts in a row. Rest days are never scheduled, so they
 * neither add nor break. Today's workout only counts once it's done.
 */
export function computeStreak(scheduled: string[], done: Set<string>, today: string): Streak {
  const early = [...done].filter((d) => d > today);
  const dates = [...new Set([...scheduled.filter((d) => d <= today), ...early])].sort();
  let run = 0;
  let best = 0;
  for (const d of dates) {
    if (done.has(d)) run += 1;
    else if (d !== today) run = 0;
    best = Math.max(best, run);
  }
  return { current: run, best, next: MILESTONES.find((m) => m > run) ?? null };
}
