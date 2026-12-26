/** What the screen says while a log is being read. The last line stays until the answer arrives. */
export const LISTENING = ["Listening back to that…"];
export const READING = [
  "Matching weights to sets…",
  "Counting your reps…",
  "Double-checking the numbers…",
  "Still on it. Mixed sets take a little longer.",
];
export const STEP_MS = 2000;

export const stepAt = (elapsedMs: number, steps: string[]) => steps[Math.min(Math.floor(elapsedMs / STEP_MS), steps.length - 1)];
