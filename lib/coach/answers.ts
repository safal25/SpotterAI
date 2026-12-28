import type { Area } from "@/lib/profile";

/** The two questions after a workout. Kept apart from the rules, so phones don't download the exercise list for them. */
export const EFFORTS = { easy: "Too easy", right: "About right", hard: "Too hard" } as const;
export type Effort = keyof typeof EFFORTS;
export type Answers = {
  /** null if they skipped the question */
  effort: Effort | null;
  sore: Area[];
  /** Hurt somewhere we can't match to exercises */
  elsewhere: boolean;
  /** Chest pain, dizziness or trouble breathing */
  redFlag: boolean;
};
export const NO_ANSWERS: Answers = { effort: null, sore: [], elsewhere: false, redFlag: false };
