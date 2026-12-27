import { weekMacros } from "./macros";
import type { DietPlan, Energy } from "./types";

export const num = (n: number) => n.toLocaleString("en-IN");

/** How we got from the resting formula to the plan's calories */
export function whyKcal(e: Energy): string {
  const change = Math.abs(e.kcal - e.burn);
  const last =
    e.change === "cut" && e.kcal < e.burn ? `We take off about ${num(Math.round(change / 10) * 10)} to lose fat.`
    : e.change === "surplus" && e.kcal > e.burn ? `We add about ${num(Math.round(change / 10) * 10)} to build muscle.`
    : "The plan stays close to that.";
  return `You burn about ${num(Math.round(e.rest / 10) * 10)} kcal a day at rest, and about ${num(Math.round(e.burn / 10) * 10)} with your activity. ${last}`;
}

/** Said plainly when the foods someone eats can't reach their protein target. */
export function proteinNote(plan: DietPlan, canAddWhey: boolean): string | null {
  const e = plan.targets.energy;
  const { protein } = weekMacros(plan);
  if (!e || protein >= e.protein * 0.92) return null;
  return `This plan averages ${protein} g of protein a day, and we aim for ${e.protein} g. That's as far as your food choices and calories allow.${canAddWhey ? " Whey would help close the gap." : ""}`;
}
