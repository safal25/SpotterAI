import type { Amounts, Eater, Targets } from "./types";

/** ICMR-NIN 2024, Table 1.6 (p. 11) and Annexure V (p. 129). Grams a day, raw. Milk in ml. */
const row = (cereals: number, pulses: number, nuts: number, oil: number, fruit = 100, dairy = 300): Amounts => ({
  cereals, pulses, greens: 100, vegetables: 200, roots: 100, fruit, nuts, dairy, oil,
});
type Pair = [lighter: { kg: number; amounts: Amounts }, heavier: { kg: number; amounts: Amounts }];
const TABLE: Record<Eater["sex"], { sedentary: Pair; moderate: Pair; over60: Amounts }> = {
  man: {
    sedentary: [{ kg: 55, amounts: row(230, 75, 30, 30) }, { kg: 65, amounts: row(260, 85, 40, 30) }],
    moderate: [{ kg: 55, amounts: row(320, 105, 40, 35) }, { kg: 65, amounts: row(370, 120, 45, 40) }],
    over60: row(170, 75, 30, 25, 150, 400),
  },
  woman: {
    sedentary: [{ kg: 50, amounts: row(180, 60, 25, 25) }, { kg: 55, amounts: row(190, 60, 30, 25) }],
    moderate: [{ kg: 50, amounts: row(250, 85, 30, 30) }, { kg: 55, amounts: row(270, 90, 40, 30) }],
    over60: row(140, 70, 30, 15, 150, 400),
  },
};
/** We don't stretch the published amounts further than this. */
const RANGE: Record<Eater["sex"], [number, number]> = { man: [45, 80], woman: [40, 70] };
const HEALTHY_BMI = [18.5, 23] as const;

const to5 = (n: number) => Math.round(n / 5) * 5;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export const bmiOf = (p: Pick<Eater, "heightCm" | "weightKg">) => p.weightKg / (p.heightCm / 100) ** 2;

export function targetsFor(p: Eater): Targets {
  const bmi = bmiOf(p);
  const m2 = (p.heightCm / 100) ** 2;
  // The table is for people at a healthy weight, so use one for their height.
  const forKg = Math.round(clamp(clamp(p.weightKg, HEALTHY_BMI[0] * m2, HEALTHY_BMI[1] * m2), ...RANGE[p.sex]));
  const over60 = p.age > 60;
  const level = over60 ? "over60" : p.activity === "on_feet" || p.daysPerWeek >= 4 ? "moderate" : "sedentary";

  let amounts: Amounts;
  if (level === "over60") amounts = TABLE[p.sex].over60;
  else {
    const [a, b] = TABLE[p.sex][level];
    const step = (forKg - a.kg) / (b.kg - a.kg);
    const between = (k: "cereals" | "pulses") => to5(a.amounts[k] + step * (b.amounts[k] - a.amounts[k]));
    const nearest = Math.abs(forKg - a.kg) < Math.abs(forKg - b.kg) ? a.amounts : b.amounts;
    amounts = { ...nearest, cereals: between("cereals"), pulses: between("pulses") };
  }
  // Losing weight carries more risk when someone is underweight, or older and already at a healthy weight.
  const cut = p.goal === "fat_loss" && bmi >= (over60 ? HEALTHY_BMI[1] : HEALTHY_BMI[0]);
  if (cut) amounts = { ...amounts, cereals: to5(amounts.cereals * 0.75), oil: amounts.oil - 5 };
  return { ...amounts, row: level, forKg, cut };
}

/** Average energy per 100 g raw, p. 8. Grains assume a quarter are millets. */
const KCAL: Record<keyof Amounts, number> = {
  cereals: 340, pulses: 323, greens: 45, vegetables: 35, roots: 59, fruit: 59, nuts: 516, dairy: 72, oil: 900,
};
/** A rough figure to the nearest 50. Pulses stand in for eggs or meat, which bring similar energy. */
export const roughKcal = (t: Amounts) =>
  Math.round((Object.keys(KCAL) as (keyof Amounts)[]).reduce((n, k) => n + (t[k] * KCAL[k]) / 100, 0) / 50) * 50;
