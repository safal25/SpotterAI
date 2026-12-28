"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Barbell } from "@/components/barbell";
import { BurnCounter, BurnWhy } from "@/components/burn";
import { RuleNote } from "@/components/why";
import type { RuleId } from "@/data/rules";
import { changeToday, finishToday, logSets, undoSets } from "@/lib/actions";
import { adjustDay, draftsAfterUndo, fillRows, MOST_SETS, setRows, type Draft, type Row, type TodayChange, type TodayChanges } from "@/lib/coach/adjust";
import { addBurn, burnedBySets, dayBurn, setsIn, shown, type Burn } from "@/lib/coach/calories";
import type { PlannedExercise } from "@/lib/plan/types";
import { setsText } from "@/lib/voice/entries";
import { Voice } from "./voice";

type Log = { exerciseId: string; setNo: number; reps: number; weightKg: number | null };
type Progress = { logs: Log[]; changes: TodayChanges };
export type Item = PlannedExercise & {
  load: "barbell" | "weight" | "bodyweight";
  steps: string[];
  images: string[];
  last: { reps: number; weightKg: number | null }[];
  target: { weightKg: number | null; reps: number; reason: string; ruleId: RuleId } | null;
};
const OFFLINE = "That didn't save. Check your connection and try again.";
const LINK = "min-h-11 cursor-pointer font-bold underline underline-offset-4 disabled:opacity-50";

export function Workout({ scheduledFor, items: planned, saved, savedChanges, minutes, weightKg, burnedEarlier }: {
  /** As planned. Today's changes are applied here. */
  items: Item[]; minutes: number;
  scheduledFor: string; saved: Log[]; savedChanges: TodayChanges; weightKg: number;
  /** From workouts already finished today */
  burnedEarlier: Burn | null;
}) {
  const router = useRouter();
  const [{ logs, changes }, setProgress] = useState<Progress>({ logs: saved, changes: savedChanges });
  const [error, setError] = useState("");
  const [finishing, finish] = useTransition();
  const [restoring, restore] = useTransition();
  const { exercises: items, removed, minutes: minutesToday } = adjustDay(planned, changes);
  const doneSets = (id: string) => logs.filter((l) => l.exerciseId === id).length;
  const current = items.find((e) => doneSets(e.exerciseId) < e.sets)?.exerciseId ?? null;
  const [picked, setPicked] = useState<string | null>(null);
  const open = picked ?? current;
  const left = items.filter((e) => doneSets(e.exerciseId) < e.sets).length;
  // A set is worth the same whatever changes today, so the counter never jumps.
  const burnOf = (sets: number) => burnedBySets(dayBurn(weightKg, minutes), setsIn(planned), sets);
  const soFar = shown(burnOf(logs.length));

  return (
    <>
      {items.length > 0 && <p className="mt-4 text-mute">About {minutesToday} minutes. Warm up for 5 first, and stop each set with 2 or 3 reps left.</p>}
      <ol className="mt-3 grid gap-3">
        {items.map((e) => (
          <ExerciseCard
            key={e.exerciseId}
            item={e}
            open={open === e.exerciseId}
            onToggle={() => setPicked(open === e.exerciseId ? "" : e.exerciseId)}
            logs={logs.filter((l) => l.exerciseId === e.exerciseId)}
            scheduledFor={scheduledFor}
            onProgress={(next) => {
              setProgress(next);
              // Finished or removed: move on to the next exercise.
              const now = adjustDay(planned, next.changes).exercises.find((x) => x.exerciseId === e.exerciseId);
              if (!now || next.logs.filter((l) => l.exerciseId === e.exerciseId).length >= now.sets) setPicked(null);
            }}
          />
        ))}
      </ol>
      {items.length === 0 && <p className="mt-4">You&apos;ve removed every exercise for today. Put one back to log it.</p>}
      {removed.length > 0 && (
        <ul className="mt-3" aria-label="Removed today">
          {removed.map((e) => (
            <li key={e.exerciseId} className="flex items-center justify-between gap-3 text-mute">
              <span>Removed today: {e.name}</span>
              <button
                type="button"
                className={`${LINK} shrink-0 text-ink`}
                disabled={restoring}
                aria-label={`Put back ${e.name}`}
                onClick={() =>
                  restore(async () => {
                    const res = await changeToday(scheduledFor, { type: "restore", exerciseId: e.exerciseId }).catch(() => null);
                    setError(!res ? OFFLINE : res.ok ? "" : res.error);
                    if (res?.ok) setProgress(res);
                  })
                }
              >
                Put back
              </button>
            </li>
          ))}
        </ul>
      )}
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
        items={planned.map(({ exerciseId, name, unit }) => ({ exerciseId, name, unit }))}
        onSaved={({ logs, changes }) => { setProgress({ logs, changes }); setPicked(null); }}
        top={logs.length > 0 && <BurnCounter soFar={soFar} day={burnOf(setsIn(items))} total={burnedEarlier && addBurn(burnedEarlier, soFar)} />}
        more={logs.length > 0 && <BurnWhy inBar className="min-w-0 open:w-full" />}
      />
    </>
  );
}

function ExerciseCard({ item, open, onToggle, logs, scheduledFor, onProgress }: {
  item: Item; open: boolean; onToggle: () => void; logs: Log[]; scheduledFor: string; onProgress: (p: Progress) => void;
}) {
  const { target, last } = item;
  const complete = logs.length >= item.sets;
  const weight = target?.weightKg ?? last.find((s) => s.weightKg)?.weightKg ?? null;
  const { rows: count, least } = setRows(item, logs);
  const start = { kg: String(weight ?? ""), reps: String(target?.reps ?? item.repLow) };
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const rows = fillRows(count, start, logs, drafts);
  const left = rows.filter((r) => !r.logged);
  const [error, setError] = useState<{ n?: number; text: string } | null>(null);
  const [pending, begin] = useTransition();

  const run = (action: () => ReturnType<typeof logSets>, n?: number, after?: () => void) =>
    begin(async () => {
      const res = await action().catch(() => null);
      if (!res?.ok) return setError({ n, text: res ? res.error : OFFLINE });
      setError(null);
      after?.();
      onProgress({ logs: res.logs, changes: res.changes });
    });
  const log = (which: Row[]) => {
    const empty = item.load !== "bodyweight" && which.find((r) => !r.kg.trim());
    if (empty) return setError({ n: empty.n, text: "Enter the weight you lifted." });
    run(
      () => logSets(scheduledFor, which.map((r) => ({ exerciseId: item.exerciseId, setNo: r.n, reps: number(r.reps), weightKg: r.kg.trim() ? number(r.kg) : null }))),
      which.length === 1 ? which[0].n : undefined,
    );
  };
  const undo = (n?: number) =>
    run(
      () => undoSets(scheduledFor, item.exerciseId, n),
      n,
      () => setDrafts(draftsAfterUndo(rows, start, drafts, n ? [n] : logs.map((l) => l.setNo))),
    );
  const change = (c: TodayChange) => run(() => changeToday(scheduledFor, c));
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
            {rows.map((row) => (
              <SetRow
                key={row.n}
                row={row}
                item={item}
                pending={pending}
                error={error?.n === row.n ? error.text : ""}
                onType={(draft) => { setDrafts({ ...drafts, [row.n]: { ...drafts[row.n], ...draft } }); setError(null); }}
                onLog={() => log([row])}
                onUndo={() => undo(row.n)}
              />
            ))}
          </div>
          {error && !rows.some((r) => r.n === error.n) && <p role="alert" className="mt-2 text-red">{error.text}</p>}
          {left.length > 1 && (
            <button type="button" className="btn mt-3 w-full border-2 border-ink" disabled={pending} onClick={() => log(left)}>
              {pending ? "Saving…" : logs.length ? `Log the other ${left.length} sets` : `Log all ${left.length} sets`}
            </button>
          )}
          <div className="mt-1 flex flex-wrap gap-x-5">
            {count < MOST_SETS && <button type="button" className={LINK} disabled={pending} onClick={() => change({ type: "sets", exerciseId: item.exerciseId, sets: count + 1 })}>Add a set</button>}
            {count > least && <button type="button" className={LINK} disabled={pending} onClick={() => change({ type: "sets", exerciseId: item.exerciseId, sets: count - 1 })}>Remove a set</button>}
            {logs.length > 1 && <button type="button" className={LINK} disabled={pending} onClick={() => undo()}>Undo all</button>}
            {logs.length === 0 && <button type="button" className={`${LINK} text-mute`} disabled={pending} onClick={() => change({ type: "remove", exerciseId: item.exerciseId })}>Remove exercise</button>}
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

const number = (s: string) => Number(s.replace(",", "."));

function SetRow({ row, item, pending, error, onType, onLog, onUndo }: {
  row: Row; item: Item; pending: boolean; error: string; onType: (d: Draft) => void; onLog: () => void; onUndo: () => void;
}) {
  const { n, logged } = row;
  const box = "min-h-12 w-full min-w-0 rounded-lg border border-line px-2 text-center font-display text-2xl font-semibold disabled:border-transparent disabled:bg-floor";
  return (
    <div>
      <div className="grid grid-cols-[1.5rem_1fr_1fr_5.5rem] items-center gap-2">
        <span className="font-display text-xl text-mute">{n}</span>
        <label className="relative">
          <span className="sr-only">Set {n} weight in kg{item.load === "bodyweight" ? ", if you added any" : ""}</span>
          <input className={`${box} pr-8`} inputMode="decimal" placeholder={item.load === "bodyweight" ? "body" : ""} value={row.kg} disabled={logged || pending} onChange={(e) => onType({ kg: e.target.value })} />
          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-sm text-mute">kg</span>
        </label>
        <label className="relative">
          <span className="sr-only">Set {n} {item.unit === "sec" ? "seconds" : "reps"}</span>
          <input className={`${box} pr-10`} inputMode="numeric" value={row.reps} disabled={logged || pending} onChange={(e) => onType({ reps: e.target.value })} />
          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-sm text-mute">{item.unit}</span>
        </label>
        {logged ? (
          <button type="button" className="min-h-12 cursor-pointer rounded-lg font-bold text-mute underline underline-offset-4" disabled={pending} aria-label={`Undo set ${n}`} onClick={onUndo}>
            Undo
          </button>
        ) : (
          <button type="button" className="min-h-12 cursor-pointer rounded-lg bg-ink font-bold text-white disabled:opacity-50" disabled={pending} aria-label={`Log set ${n}`} onClick={onLog}>
            {pending ? "…" : "Log"}
          </button>
        )}
      </div>
      {error && <p role="alert" className="mt-1 text-red">{error}</p>}
    </div>
  );
}
