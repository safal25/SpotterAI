/** MET values from the 2024 Adult Compendium, codes 02054 (3.5) and 02052 (5.0). */
const MET_LOW = 3.5;
const MET_HIGH = 5;

export type Burn = { low: number; high: number };

/** kcal = MET x body weight (kg) x hours, as a range rounded to 5. */
export function estimateBurn(weightKg: number, minutes: number): Burn {
  const hours = Math.max(0, minutes) / 60;
  const round = (n: number) => Math.round(n / 5) * 5;
  return { low: round(MET_LOW * weightKg * hours), high: round(MET_HIGH * weightKg * hours) };
}

/** Time from first tap to finish, ignoring sessions left open or logged afterwards. */
export function sessionMinutes(startedAt: Date, finishedAt: Date, plannedMin: number): number {
  const actual = Math.round((finishedAt.getTime() - startedAt.getTime()) / 60000);
  return actual >= plannedMin * 0.4 && actual <= plannedMin * 1.6 ? actual : plannedMin;
}
