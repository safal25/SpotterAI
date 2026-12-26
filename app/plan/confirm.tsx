"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useRun } from "@/components/use-run";
import { confirmPlan, discardDraft, startRevision } from "@/lib/actions";

export function Confirm({ revising, min, max }: { revising: boolean; min: string; max: string }) {
  const router = useRouter();
  const [date, setDate] = useState(min);
  const { error, pending, run } = useRun();
  return (
    <section className="card mt-8 grid gap-3">
      <h2 className="font-display text-3xl font-semibold leading-none">{revising ? "Happy with the changes?" : "Happy with it?"}</h2>
      {!revising && (
        <label className="grid gap-1 font-bold">
          Start on
          <input type="date" className="field font-normal" value={date} min={min} max={max} onChange={(e) => setDate(e.target.value)} />
        </label>
      )}
      {error && <p role="alert" className="text-red">{error}</p>}
      <button className="btn bg-red text-white hover:bg-[#b91d32]" disabled={pending} onClick={() => run(() => confirmPlan(date), () => router.push(revising ? "/today" : "/diet/offer"))}>
        {pending ? "Saving…" : revising ? "Save changes" : "Start this plan"}
      </button>
      {revising && (
        <button className="btn border-2 border-line" disabled={pending} onClick={() => run(discardDraft)}>Keep my current plan</button>
      )}
    </section>
  );
}

export function ReviseButton() {
  const { error, pending, run } = useRun();
  return (
    <>
      <button className="btn w-full bg-ink text-white" disabled={pending} onClick={() => run(startRevision)}>
        {pending ? "Opening…" : "Change this plan"}
      </button>
      {error && <p role="alert" className="mt-2 text-red">{error}</p>}
    </>
  );
}
