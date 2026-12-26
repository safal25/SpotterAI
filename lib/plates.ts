/** Competition plate colours, heaviest first. */
export const PLATES = [
  { kg: 25, color: "#d7263d", size: 1 },
  { kg: 20, color: "#1f5fbf", size: 1 },
  { kg: 15, color: "#f2b705", size: 0.88 },
  { kg: 10, color: "#2e8b57", size: 0.74 },
  { kg: 5, color: "#f7f8f9", size: 0.56 },
  { kg: 2.5, color: "#3a4047", size: 0.44 },
  { kg: 1.25, color: "#9aa3ad", size: 0.34 },
] as const;
export const BAR_KG = 20;

/** Plates for one side of a 20 kg bar, or null if the weight can't be loaded exactly. */
export function platesPerSide(totalKg: number): number[] | null {
  let left = (totalKg - BAR_KG) / 2;
  if (left < 0) return null;
  const out: number[] = [];
  for (const { kg } of PLATES)
    while (left >= kg - 1e-9) {
      out.push(kg);
      left -= kg;
    }
  return Math.abs(left) < 1e-9 ? out : null;
}
