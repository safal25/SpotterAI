import type { RuleId } from "@/data/rules";

export type LoggedSet = { reps: number; weightKg: number | null };
export type NextTarget = { weightKg: number | null; reps: number; ruleId: RuleId; reason: string };

type Input = {
  repLow: number;
  repHigh: number;
  plannedSets: number;
  unit: "reps" | "sec";
  lowerBody: boolean;
  sets: LoggedSet[];
  /** The session before this one for the same exercise, if any */
  previous?: LoggedSet[];
};

const STEP_UPPER = 2.5;
const STEP_LOWER = 5;
const roundTo = (n: number, step: number) => Math.round(n / step) * step;

/** The weight used for most sets. The heavier one wins a tie. */
export function workingWeight(sets: LoggedSet[]): number | null {
  const counts = new Map<number, number>();
  for (const s of sets) if (s.weightKg) counts.set(s.weightKg, (counts.get(s.weightKg) ?? 0) + 1);
  let best: number | null = null;
  for (const [w, n] of counts) {
    const top = best === null ? 0 : counts.get(best)!;
    if (n > top || (n === top && w > (best ?? 0))) best = w;
  }
  return best;
}

/** Fixed rules for the next session. No model is involved. */
export function nextTarget(input: Input): NextTarget | null {
  const { repLow, repHigh, plannedSets, unit, lowerBody, sets, previous } = input;
  if (sets.length === 0) return null;
  const weight = workingWeight(sets);
  const word = unit === "sec" ? "seconds" : "reps";
  const work = sets.filter((s) => (s.weightKg || null) === weight);
  const lowest = Math.min(...work.map((s) => s.reps));
  const allSets = work.length >= plannedSets;

  if (weight === null) {
    const step = unit === "sec" ? 5 : 1;
    if (allSets && lowest >= repHigh)
      return {
        weightKg: null,
        reps: lowest + step,
        ruleId: "HOUSE_BODYWEIGHT",
        reason: `Every set reached ${repHigh} ${word}. Go for ${lowest + step} next time.`,
      };
    if (lowest < repLow)
      return { weightKg: null, reps: repLow, ruleId: "HOUSE_HOLD", reason: `Aim for ${repLow} ${word} on every set.` };
    return {
      weightKg: null,
      reps: Math.min(repHigh, lowest + step),
      ruleId: "HOUSE_BODYWEIGHT",
      reason: `Lowest set was ${lowest} ${word}. Add a little next time.`,
    };
  }

  if (lowest < repLow) {
    const before = previous?.length ? workingWeight(previous) : null;
    const missedBefore =
      before !== null &&
      before >= weight &&
      Math.min(...previous!.filter((s) => s.weightKg === before).map((s) => s.reps)) < repLow;
    if (missedBefore) {
      const lighter = Math.max(2.5, Math.min(weight - 2.5, roundTo(weight * 0.9, 2.5)));
      return {
        weightKg: lighter,
        reps: repLow,
        ruleId: "HOUSE_DELOAD",
        reason: `Two sessions in a row had a set under ${repLow} ${word}. Drop to ${lighter} kg and rebuild.`,
      };
    }
    return {
      weightKg: weight,
      reps: repLow,
      ruleId: "HOUSE_HOLD",
      reason: `One set stopped at ${lowest}. Stay at ${weight} kg and get ${repLow} on every set.`,
    };
  }
  if (allSets && lowest >= repHigh) {
    const heavier = weight + (lowerBody ? STEP_LOWER : STEP_UPPER);
    return {
      weightKg: heavier,
      reps: repLow,
      ruleId: "HOUSE_STEP_UP",
      reason: `All ${work.length} sets reached ${repHigh} at ${weight} kg. Move up to ${heavier} kg.`,
    };
  }
  const reps = Math.min(repHigh, lowest + 1);
  return {
    weightKg: weight,
    reps,
    ruleId: "HOUSE_ADD_REP",
    reason: allSets
      ? `Lowest set was ${lowest} at ${weight} kg. Go for ${reps} on every set.`
      : `You did ${work.length} of ${plannedSets} sets at ${weight} kg. Finish them all next time.`,
  };
}
