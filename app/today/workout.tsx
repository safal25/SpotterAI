"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Barbell } from "@/components/barbell";
import { BurnCounter, BurnWhy } from "@/components/burn";
import { RuleNote } from "@/components/why";
import type { RuleId } from "@/data/rules";
import { deleteSet, finishToday, logSet } from "@/lib/actions";
import { addBurn, burnedBySets, dayBurn, setsIn, shown, type Burn } from "@/lib/coach/calories";
import type { PlannedExercise } from "@/lib/plan/types";
import { setsText } from "@/lib/voice/entries";
import { Voice } from "./voice";

type Log = { exerciseId: string; setNo: number; reps: number; weightKg: number | null };
export type Item = PlannedExercise & {
  load: "barbell" | "weight" | "bodyweight";
  steps: string[];
  images: string[];
  last: { reps: number; weightKg: number | null }[];
  target: { weightKg: number | null; reps: number; reason: string; ruleId: RuleId } | null;
};
const OFFLINE = "That didn't save. Check your connection and try again.";

export function Workout({ scheduledFor, items, saved, minutes, weightKg, burnedEarlier }: {
  scheduledFor: string; items: Item[]; saved: Log[]; minutes: number; weightKg: number;
  /** From workouts already finished today */
  burnedEarlier: Burn | null;
}) {
  const router = useRouter();
  const [logs, setLogs] = useState(saved);
  const [error, setError] = useState("");
  const [finishing, finish] = useTransition();
  const doneSets = (id: string) => logs.filter((l) => l.exerciseId === id).length;
  const current = items.find((e) => doneSets(e.exerciseId) < e.sets)?.exerciseId ?? null;
  const [picked, setPicked] = useState<string | null>(null);
  const open = picked ?? current;
  const left = items.filter((e) => doneSets(e.exerciseId) < e.sets).length;
  const day = dayBurn(weightKg, minutes);
  const soFar = shown(burnedBySets(day, setsIn(items), logs.length));

  return (
    <>
      <p className="mt-4 text-mute">About {minutes} minutes. Warm up for 5 first, and stop each set with 2 or 3 reps left.</p>
      <ol className="mt-3 grid gap-3">
        {items.map((e) => (
          <ExerciseCard
            key={e.exerciseId}
            item={e}
            open={open === e.exerciseId}
            onToggle={() => setPicked(open === e.exerciseId ? "" : e.exerciseId)}
            logs={logs.filter((l) => l.exerciseId === e.exerciseId)}
            scheduledFor={scheduledFor}
            onLogs={(next, complete) => {
              setLogs(next);
              if (complete) setPicked(null);
            }}
          />
        ))}
      </ol>
      <section className="mt-6">
        {error && <p role="alert" className="mb-2 text-red">{error}</p>}
        <button
          className={`btn w-full ${left === 0 ? "bg-red text-white hover:bg-[#b91d32]" : "border-2 border-ink"}`}
          disabled={finishing || logs.length === 0}
          onClick={() =>
            finish(async () => {
              const res = await finishToday(scheduledFor).catch(() => null);
              if (!res?.ok) return setError(res ? res.error : OFFLINE);
              window.scrollTo(0, 0);
              router.replace("/today");
            })
          }
        >
          {finishing ? "Working out your next targets…" : left === 0 ? "Finish workout" : `Finish with ${left} ${left === 1 ? "exercise" : "exercises"} left`}
        </button>
      </section>
      <Voice
        scheduledFor={scheduledFor}
        items={items.map(({ exerciseId, name, unit }) => ({ exerciseId, name, unit }))}
        onSaved={(next) => { setLogs(next); setPicked(null); }}
        top={logs.length > 0 && <BurnCounter soFar={soFar} day={day} total={burnedEarlier && addBurn(burnedEarlier, soFar)} />}
        more={logs.length > 0 && <BurnWhy inBar className="min-w-0 open:w-full" />}
      />
    </>
  );
}

function ExerciseCard({ item, open, onToggle, logs, scheduledFor, onLogs }: {
  item: Item; open: boolean; onToggle: () => void; logs: Log[]; scheduledFor: string; onLogs: (l: Log[], complete: boolean) => void;
}) {
  const { target, last } = item;
  const complete = logs.length >= item.sets;
  const weight = target?.weightKg ?? last.find((s) => s.weightKg)?.weightKg ?? null;
  const rows = Math.min(12, Math.max(item.sets, ...logs.map((l) => l.setNo)));
  return (
    <li className={`rounded-xl bg-card ${complete ? "opacity-80" : ""}`}>
      <h2>
        <button type="button" aria-expanded={open} onClick={onToggle} className="flex min-h-16 w-full cursor-pointer items-center justify-between gap-3 px-4 py-2 text-left">
          <span className="min-w-0">
            <span className="block text-lg font-bold leading-snug">{item.name}</span>
            <span className="text-mute">
              {logs.length ? setsText(logs, item.unit) : `${item.sets} × ${item.repLow}–${item.repHigh}${item.unit === "sec" ? " sec" : ""}`}
            </span>
          </span>
          <span className={`grid h-10 min-w-12 shrink-0 place-items-center rounded-lg px-2 pt-1 font-display text-2xl font-semibold leading-none ${complete ? "bg-green text-white" : "bg-floor"}`}>
            {logs.length}/{item.sets}
          </span>
        </button>
      </h2>
      {open && (
        <div className="px-4 pb-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-mute">Target</p>
              <p className="font-display text-5xl font-semibold leading-none">
                {weight ? `${weight} kg` : `${target?.reps ?? item.repLow}${item.unit === "sec" ? " sec" : " reps"}`}
              </p>
              {weight && <p className="font-display text-2xl leading-none text-mute">× {target?.reps ?? item.repLow} or more</p>}
            </div>
            {item.load === "barbell" && weight !== null && <Barbell key={weight} kg={weight} />}
          </div>
          <p className="mt-2">
            {target ? target.reason : item.load === "bodyweight" ? `First time. Aim for ${item.repLow} to ${item.repHigh} on each set.` : "First time. Pick a weight you could lift 2 or 3 more times at the end of the set."}
          </p>
          {last.length > 0 && <p className="text-mute">Last time: {setsText(last, item.unit)}</p>}

          <div className="mt-3 grid gap-2">
            {Array.from({ length: rows }, (_, i) => {
              const log = logs.find((l) => l.setNo === i + 1);
              return (
                <SetRow
                  key={`${i + 1}-${log ? `${log.reps}-${log.weightKg}` : "new"}-${logs.at(-1)?.weightKg ?? ""}`}
                  n={i + 1}
                  item={item}
                  log={log}
                  weight={logs.at(-1)?.weightKg ?? weight}
                  scheduledFor={scheduledFor}
                  onLogs={(next) => onLogs(next, next.filter((l) => l.exerciseId === item.exerciseId).length >= item.sets)}
                />
              );
            })}
          </div>

          <details className="mt-2">
            <summary className="flex min-h-11 w-fit items-center font-bold text-blue underline underline-offset-4">How to do it</summary>
            {item.images.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- small photos from the dataset's own host */}
                {item.images.slice(0, 2).map((src, i) => <img key={src} src={src} alt={`${item.name}, ${i === 0 ? "start" : "end"} position`} loading="lazy" className="aspect-[4/3] w-full rounded-lg bg-floor object-cover" />)}
              </div>
            )}
            <ol className="mt-2 list-decimal space-y-1 pl-5">{item.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
            <p className="mt-2 text-sm text-mute">
              Steps and photos: <a className="underline" href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noreferrer">free-exercise-db</a>
            </p>
          </details>
          <details>
            <summary className="flex min-h-11 w-fit items-center font-bold text-blue underline underline-offset-4">Why this target?</summary>
            <ul className="grid gap-3">
              {target && <RuleNote id={target.ruleId} />}
              <RuleNote id="ACSM_RIR" />
              <RuleNote id="HOUSE_REPS" />
            </ul>
          </details>
        </div>
      )}
    </li>
  );
}

function SetRow({ n, item, log, weight, scheduledFor, onLogs }: {
  n: number; item: Item; log?: Log; weight: number | null; scheduledFor: string; onLogs: (l: Log[]) => void;
}) {
  const [kg, setKg] = useState(String(log?.weightKg ?? weight ?? ""));
  const [reps, setReps] = useState(String(log?.reps ?? item.target?.reps ?? item.repLow));
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const number = (s: string) => Number(s.replace(",", "."));

  const run = (action: () => ReturnType<typeof logSet>) =>
    start(async () => {
      const res = await action().catch(() => null);
      if (!res?.ok) return setError(res ? res.error : OFFLINE);
      setError("");
      onLogs(res.logs);
    });
  const save = () => {
    if (item.load !== "bodyweight" && !kg.trim()) return setError("Enter the weight you lifted.");
    run(() => logSet(scheduledFor, { exerciseId: item.exerciseId, setNo: n, reps: number(reps), weightKg: kg.trim() ? number(kg) : null }));
  };

  const box = "min-h-12 w-full min-w-0 rounded-lg border border-line px-2 text-center font-display text-2xl font-semibold disabled:border-transparent disabled:bg-floor";
  return (
    <div>
      <div className="grid grid-cols-[1.5rem_1fr_1fr_5.5rem] items-center gap-2">
        <span className="font-display text-xl text-mute">{n}</span>
        <label className="relative">
          <span className="sr-only">Set {n} weight in kg{item.load === "bodyweight" ? ", if you added any" : ""}</span>
          <input className={`${box} pr-8`} inputMode="decimal" placeholder={item.load === "bodyweight" ? "body" : ""} value={kg} disabled={Boolean(log) || pending} onChange={(e) => setKg(e.target.value)} />
          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-sm text-mute">kg</span>
        </label>
        <label className="relative">
          <span className="sr-only">Set {n} {item.unit === "sec" ? "seconds" : "reps"}</span>
          <input className={`${box} pr-10`} inputMode="numeric" value={reps} disabled={Boolean(log) || pending} onChange={(e) => setReps(e.target.value)} />
          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-sm text-mute">{item.unit}</span>
        </label>
        {log ? (
          <button type="button" className="min-h-12 cursor-pointer rounded-lg font-bold text-mute underline underline-offset-4" disabled={pending} aria-label={`Undo set ${n}`} onClick={() => run(() => deleteSet(scheduledFor, item.exerciseId, n))}>
            Undo
          </button>
        ) : (
          <button type="button" className="min-h-12 cursor-pointer rounded-lg bg-ink font-bold text-white disabled:opacity-50" disabled={pending} aria-label={`Log set ${n}`} onClick={save}>
            {pending ? "…" : "Log"}
          </button>
        )}
      </div>
      {error && <p role="alert" className="mt-1 text-red">{error}</p>}
    </div>
  );
}
