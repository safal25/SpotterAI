import type { Streak } from "@/lib/coach/streak";

/** Competition plate colours mark how far the streak has come. */
export function StreakLine({ streak }: { streak: Streak }) {
  const { current, best, next } = streak;
  const color = current >= 30 ? "bg-red text-white" : current >= 10 ? "bg-blue text-white" : current >= 5 ? "bg-yellow" : "bg-card";
  return (
    <p className="mt-3 flex items-center gap-3">
      <span className={`grid size-12 shrink-0 place-items-center rounded-full border-4 border-ink/10 font-display text-2xl font-semibold leading-none ${color}`}>
        <span className="pt-1">{current}</span>
      </span>
      <span>
        <span className="block font-bold">{current === 1 ? "1 workout in a row" : `${current} workouts in a row`}</span>
        <span className="text-sm text-mute">
          {current === 0 && best === 0 ? "Finish a workout to start a streak. Rest days don't break it." : next ? `${next - current} more to reach ${next}. Best so far: ${best}.` : `Best so far: ${best}.`}
        </span>
      </span>
    </p>
  );
}
