import type { Eater, Energy } from "./types";

export const HEALTHY_BMI = [18.5, 23] as const;
export const bmiOf = (p: Pick<Eater, "heightCm" | "weightKg">) => p.weightKg / (p.heightCm / 100) ** 2;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const to50 = (n: number) => Math.round(n / 50) * 50;

/** Calories burned at rest: Mifflin and St Jeor, 1990 */
export const restingKcal = (p: Pick<Eater, "sex" | "age" | "heightCm" | "weightKg">) =>
  10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === "man" ? 5 : -161);

/** Our values, inside the ranges FAO, WHO and UNU give: 1.40 to 1.69 for light days, 1.70 to 1.99 for active ones. */
export const activityFactor = (p: Pick<Eater, "activity" | "daysPerWeek">) =>
  (p.activity === "on_feet" ? 1.7 : 1.5) + (p.daysPerWeek >= 4 ? 0.1 : 0);

/** Below this, a plan needs a professional. ICMR-NIN's own floor is 1,000 (p. 66). */
export const LEAST_KCAL = 1200;
/** Above this, portions stop being realistic. */
export const MOST_KCAL = 3200;
const PROTEIN_AIM = 1.6;
const PROTEIN_LEAST = 1.2;

export function energyFor(p: Eater): Energy {
  const rest = restingKcal(p);
  const factor = activityFactor(p);
  const burn = rest * factor;
  // Losing weight carries more risk when someone is underweight, or older and already at a healthy weight.
  const mayCut = bmiOf(p) >= (p.age > 60 ? HEALTHY_BMI[1] : HEALTHY_BMI[0]);
  const change = p.goal === "fat_loss" && mayCut ? "cut" : p.goal === "muscle" ? "surplus" : "none";
  const aim = change === "cut" ? burn - clamp(burn * 0.2, 250, 500) : change === "surplus" ? burn + Math.min(burn * 0.1, 300) : burn;
  const least = Math.max(LEAST_KCAL, Math.ceil(rest / 50) * 50);
  // Fat needs little protein, so heavier people get the amount for a BMI of 25.
  const proteinKg = Math.min(p.weightKg, 25 * (p.heightCm / 100) ** 2);
  return {
    rest: Math.round(rest),
    factor,
    burn: Math.round(burn),
    change,
    kcal: clamp(to50(aim), Math.min(least, MOST_KCAL), MOST_KCAL),
    protein: Math.round(proteinKg * PROTEIN_AIM),
    proteinLeast: Math.round(proteinKg * PROTEIN_LEAST),
  };
}
