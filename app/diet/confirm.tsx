"use client";
import { useRouter } from "next/navigation";
import { useRun } from "@/components/use-run";
import { confirmDiet, discardDietDraft, startDietRevision } from "@/lib/diet/actions";

export function ConfirmDiet({ revising }: { revising: boolean }) {
  const router = useRouter();
  const { error, pending, run } = useRun();
  const top = () => { router.refresh(); window.scrollTo(0, 0); };
  return (
    <section className="card mt-8 grid gap-3">
      <h2 className="font-display text-3xl font-semibold leading-none">{revising ? "Happy with the changes?" : "Happy with it?"}</h2>
      {error && <p role="alert" className="text-red">{error}</p>}
      <button className="btn bg-red text-white hover:bg-[#b91d32]" disabled={pending} onClick={() => run(confirmDiet, top)}>
        {pending ? "Saving…" : revising ? "Save changes" : "Use this plan"}
      </button>
      {revising && (
        <button className="btn border-2 border-line" disabled={pending} onClick={() => run(discardDietDraft, top)}>Keep my current plan</button>
      )}
    </section>
  );
}

export function ReviseDiet() {
  const { error, pending, run } = useRun();
  return (
    <>
      <button className="btn w-full bg-ink text-white" disabled={pending} onClick={() => run(startDietRevision, () => window.scrollTo(0, 0))}>
        {pending ? "Opening…" : "Change this plan"}
      </button>
      {error && <p role="alert" className="mt-2 text-red">{error}</p>}
    </>
  );
}
