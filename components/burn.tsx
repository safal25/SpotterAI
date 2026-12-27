import { burnText, type Burn } from "@/lib/coach/calories";
import { RuleNote } from "./why";

/** `inBar` keeps it short enough for the bar at the bottom of a small phone, where it scrolls. */
export function BurnWhy({ className = "", inBar = false }: { className?: string; inBar?: boolean }) {
  return (
    <details className={className}>
      <summary className="flex min-h-11 w-fit items-center font-bold text-blue underline underline-offset-4">How is this estimated?</summary>
      <ul className={`card grid gap-3 ${inBar ? "max-h-[30dvh] overflow-y-auto" : ""}`}><RuleNote id="MET_ESTIMATE" /><RuleNote id="HOUSE_BURN_SHARE" /></ul>
    </details>
  );
}

/** The counter shown while logging. Kept short, because it stays on screen above the voice button. `total` is the day so far, when another workout was already finished today. */
export function BurnCounter({ soFar, day, total }: { soFar: Burn; day: Burn; total: Burn | null }) {
  return (
    <section aria-label="Extra calories burned today" className="mb-2 text-sm leading-snug">
      <h2 className="font-display text-xl font-semibold leading-none">Extra calories burned today</h2>
      <p>Burned so far: <strong>{burnText(soFar)}</strong> of about {burnText(day)} extra kcal</p>
      {total && <p className="text-mute">With your earlier workout: {burnText(total)} extra kcal</p>}
    </section>
  );
}
