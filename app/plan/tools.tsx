"use client";
import { useState, useTransition } from "react";
import { editDraft, listSwaps } from "@/lib/actions";
import { OFFLINE } from "@/components/use-run";
import { WEEKDAYS } from "@/lib/dates";
import type { Edit } from "@/lib/plan/edit";

export function ExerciseTools({ dayId, exerciseId, name, sets }: { dayId: string; exerciseId: string; name: string; sets: number }) {
  const [options, setOptions] = useState<{ id: string; name: string; equipment: string }[] | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const open = () =>
    start(async () => {
      if (options) return setOptions(null);
      const res = await listSwaps(dayId, exerciseId).catch(() => null);
      if (!res) return setError(OFFLINE);
      if (!res.ok) return setError(res.error);
      setError("");
      setOptions(res.options);
    });
  const edit = (e: Edit) =>
    start(async () => {
      const res = await editDraft(e).catch(() => null);
      setError(!res ? OFFLINE : res.ok ? "" : res.error);
      if (res?.ok) setOptions(null);
    });

  const step = (by: number, label: string) => (
    <button
      type="button"
      className="size-11 cursor-pointer rounded-lg bg-floor font-display text-2xl font-semibold leading-none disabled:cursor-default disabled:opacity-40"
      disabled={pending || sets + by < 2 || sets + by > 5}
      aria-label={`${label} of ${name}`}
      onClick={() => edit({ type: "sets", dayId, exerciseId, sets: sets + by })}
    >
      {by > 0 ? "+" : "−"}
    </button>
  );
  const link = "min-h-11 cursor-pointer font-bold underline underline-offset-4 disabled:opacity-50";
  return (
    <>
      <button type="button" className={link} disabled={pending} aria-expanded={Boolean(options)} onClick={open}>
        {pending ? "Working…" : options ? "Close" : "Swap"}
      </button>
      <button type="button" className={`${link} text-mute`} disabled={pending} aria-label={`Remove ${name}`} onClick={() => edit({ type: "remove", dayId, exerciseId })}>
        Remove
      </button>
      <div className="flex items-center gap-2">
        {step(-1, "One set less")}
        <span className="min-w-12 text-center font-bold">{sets} sets</span>
        {step(1, "One more set")}
      </div>
      {error && <p role="alert" className="w-full pb-2 text-red">{error}</p>}
      {options && (
        <div className="w-full pb-2">
          {options.length === 0 && <p>There&apos;s no other safe match for your equipment and injuries.</p>}
          <ul className="grid gap-1.5">
            {options.map((o) => (
              <li key={o.id}>
                <button
                  type="button"
                  disabled={pending}
                  className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg bg-floor px-3 text-left disabled:opacity-50"
                  onClick={() => edit({ type: "swap", dayId, exerciseId, toExerciseId: o.id })}
                >
                  <span className="font-bold">{o.name}</span>
                  <span className="text-sm text-mute">{o.equipment}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

export function DayMover({ dayId, weekday }: { dayId: string; weekday: number }) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="pb-1">
      <label className="flex items-center gap-2 text-mute">
        Day
        <select
          className="min-h-11 rounded-lg border border-line bg-card px-2 text-ink"
          value={weekday}
          disabled={pending}
          onChange={(e) => {
            const to = Number(e.target.value);
            start(async () => {
              const res = await editDraft({ type: "move", dayId, weekday: to }).catch(() => null);
              setError(!res ? OFFLINE : res.ok ? "" : res.error);
            });
          }}
        >
          {WEEKDAYS.map((w, i) => <option key={w} value={i}>{w}</option>)}
        </select>
      </label>
      {error && <p role="alert" className="text-red">{error}</p>}
    </div>
  );
}
