"use client";
import { useEffect, useState } from "react";
import { STEP_MS, stepAt } from "@/lib/voice/progress";

/** Changing messages for a wait of a few seconds. Screen readers hear `label` once instead of every change. */
export function Working({ steps, label }: { steps: string[]; label: string }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setElapsed((ms) => ms + STEP_MS), STEP_MS);
    return () => clearInterval(t);
  }, []);
  return (
    <p className="flex items-center gap-3 font-bold">
      <span className="sr-only">{label}</span>
      <span className="flex gap-1" aria-hidden>
        {["bg-red", "bg-blue", "bg-yellow"].map((c, i) => (
          <span key={c} className={`h-5 w-1.5 animate-pulse rounded-full motion-reduce:animate-none ${c}`} style={{ animationDelay: `${i * 200}ms` }} />
        ))}
      </span>
      <span aria-hidden data-testid="working">{stepAt(elapsed, steps)}</span>
    </p>
  );
}
