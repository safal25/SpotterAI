/** MET values from the 2024 Adult Compendium, codes 02054 (3.5) and 02052 (5.0). */
const MET_LOW = 3.5;
const MET_HIGH = 5;

/** 1 MET is the body at rest, which it burns anyway. */
const REST = 1;
/** Logging far more sets than planned stops adding here. */
const MOST = 1.5;

/** A range of extra kcal, above what the body burns at rest. Exact until `shown` rounds it. */
export type Burn = { low: number; high: number };

const times = (b: Burn, n: number): Burn => ({ low: b.low * n, high: b.high * n });
export const addBurn = (a: Burn, b: Burn): Burn => ({ low: a.low + b.low, high: a.high + b.high });

/** A whole workout: (MET - 1) x body weight (kg) x planned hours. */
export const dayBurn = (weightKg: number, minutes: number): Burn => times({ low: MET_LOW - REST, high: MET_HIGH - REST }, (weightKg * Math.max(0, minutes)) / 60);

/** Every set is an equal share of the workout, whatever its weight or reps. */
export const burnedBySets = (day: Burn, plannedSets: number, sets: number): Burn =>
  times(day, plannedSets > 0 ? Math.min(MOST, Math.max(0, sets) / plannedSets) : 0);

export const setsIn = (exercises: readonly { sets: number }[]) => exercises.reduce((n, e) => n + e.sets, 0);

const to5 = (n: number) => Math.round(n / 5) * 5;
/** Rounded to 5, only for showing or saving a total. */
export const shown = (b: Burn): Burn => ({ low: to5(b.low), high: to5(b.high) });
export const burnText = (b: Burn) => {
  const { low, high } = shown(b);
  return low === high ? `${low}` : `${low}–${high}`;
};

/** Time from first tap to finish, ignoring sessions left open or logged afterwards. */
export function sessionMinutes(startedAt: Date, finishedAt: Date, plannedMin: number): number {
  const actual = Math.round((finishedAt.getTime() - startedAt.getTime()) / 60000);
  return actual >= plannedMin * 0.4 && actual <= plannedMin * 1.6 ? actual : plannedMin;
}
