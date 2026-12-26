import type { Food } from "@/data/foods";

const halves = (n: number) => {
  const h = Math.max(1, Math.round(n * 2));
  return `${h >= 2 ? Math.floor(h / 2) : ""}${h % 2 ? "½" : ""}`;
};

/** "3 rotis" and "90 g flour" for a portion */
export function amountOf(f: Food, grams: number): { home: string; weight: string } {
  const n = halves(grams / f.per);
  const unit = f.group === "dairy" && !f.ratio ? "ml" : "g";
  return {
    home: `${n} ${n === "1" || n === "½" ? f.unit[0] : f.unit[1]}`,
    weight: `${Math.round(grams * (f.ratio ?? 1))} ${unit}${f.raw ? ` ${f.raw}` : ""}`,
  };
}

/** Daily amounts in home measures, for the summary at the top */
export const oilText = (grams: number) => `${halves(grams / 5)} teaspoons`;
