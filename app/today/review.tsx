"use client";
import { useRef, useState } from "react";
import { Choices } from "@/components/choices";
import { HoldToTalk } from "@/components/hold-to-talk";
import { useRun } from "@/components/use-run";
import { RuleList } from "@/components/why";
import { Working } from "@/components/working";
import { answerSuggestion } from "@/lib/actions";
import { EFFORTS, NO_ANSWERS, type Answers, type Effort } from "@/lib/coach/answers";
import type { Heard } from "@/lib/coach/words";
import { AREAS, type Area } from "@/lib/profile";
import type { ReviewView } from "@/lib/reviews";

const LINK = "min-h-11 cursor-pointer font-bold underline underline-offset-4 disabled:opacity-50";
const LISTENING = ["Listening back to that…"];
const READING = ["Filling in your answers…", "Still on it…"];
const REVIEWING = ["Looking at your sets…", "Comparing with earlier workouts…", "Checking what fits your plan…"];

export function Review({ workoutId, saved }: { workoutId: string; saved: ReviewView | null }) {
  const [review, setReview] = useState(saved);
  const [answers, setAnswers] = useState(saved?.answers ?? NO_ANSWERS);
  /** They said nothing hurt, which is different from not answering yet */
  const [fine, setFine] = useState(false);
  const [busy, setBusy] = useState<"" | "audio" | "words" | "review">("");
  const [error, setError] = useState("");
  /** Problems with the voice answers, shown next to the voice button */
  const [voiceError, setVoiceError] = useState("");
  const [words, setWords] = useState("");
  const [check, setCheck] = useState<string[]>([]);
  const card = useRef<HTMLElement>(null);

  async function post<T>(url: string, body: BodyInit, onError: (message: string) => void): Promise<T | null> {
    const res = await fetch(url, { method: "POST", body }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.ok && data) return data as T;
    onError(data?.error ?? "We couldn't send that. Check your connection and try again.");
    return null;
  }

  async function hear(audio: Blob) {
    setBusy("audio");
    const recording = new FormData();
    recording.set("audio", audio);
    const heard = await post<{ transcript: string }>("/api/review/hear", recording, setVoiceError);
    if (heard) {
      setWords(heard.transcript);
      setBusy("words");
      const said = new FormData();
      said.set("text", heard.transcript);
      const read = await post<Heard>("/api/review/hear", said, setVoiceError);
      if (read) {
        setAnswers(read.answers);
        setFine(false);
        setCheck(read.check);
      }
    }
    setBusy("");
  }

  async function send(given: Answers) {
    setBusy("review");
    setError("");
    const done = await post<ReviewView>("/api/review", JSON.stringify({ workoutId, answers: given }), setError);
    setBusy("");
    if (!done) return;
    setAnswers(done.answers);
    setWords("");
    setCheck([]);
    setReview(done);
    card.current?.scrollIntoView({ block: "nearest" });
  }

  const hurts = answers.sore.length > 0 || answers.elsewhere || answers.redFlag;
  const mark = (change: Partial<Answers>) => { setFine(false); setAnswers({ ...answers, ...change }); };
  const box = "mt-5 grid gap-4 rounded-xl bg-card p-4";
  const title = "font-display text-3xl font-semibold leading-none";

  if (review)
    return (
      <section ref={card} aria-label="Workout review" className={box}>
        <div>
          <h2 className={title}>Your review</h2>
          {review.answers.redFlag && <RedFlag />}
          <p className="mt-2">{review.note}</p>
          {(review.answers.sore.length > 0 || review.answers.elsewhere) && <SeeDoctor />}
          {review.pickedBy === "rules" && <p className="mt-2 text-sm text-mute">The coach model wasn&apos;t available, so SpotterAI&apos;s rules picked {review.suggestions.length === 1 ? "this" : "these"}.</p>}
        </div>
        {review.suggestions.map((s) => <SuggestionCard key={s.id} workoutId={workoutId} suggestion={s} onDone={setReview} />)}
        {!review.suggestions.some((s) => s.choice) && <button type="button" className={`${LINK} justify-self-start text-mute`} onClick={() => setReview(null)}>Change my answers</button>}
      </section>
    );

  return (
    <section ref={card} aria-label="Workout review" className={box}>
      <div>
        <h2 className={title}>How did it go?</h2>
        <p className="mt-1 text-mute">Your answers help us spot when your plan needs a change. Say them or tap them.</p>
      </div>
      <HoldToTalk label="Hold and tell us" className="border-2 border-ink" disabled={Boolean(busy)} onStart={() => { setVoiceError(""); setWords(""); setCheck([]); }} onAudio={(audio) => void hear(audio)} onFail={setVoiceError} />
      <div aria-live="polite" className="grid gap-2 empty:hidden">
        {words && <p className="text-mute">“{words}”</p>}
        {(busy === "audio" || busy === "words") && <Working key={busy} steps={busy === "audio" ? LISTENING : READING} label="Reading your answers" />}
        {check.map((c) => <p key={c} className="rounded-lg bg-yellow px-3 py-2">{c}</p>)}
        {voiceError && <p role="alert" className="text-red">{voiceError}</p>}
      </div>
      <Choices<Effort> name="effort" legend="How hard was it?" columns={3} options={Object.entries(EFFORTS) as [Effort, string][]} value={answers.effort ?? undefined} onPick={(effort) => setAnswers({ ...answers, effort })} />
      <fieldset>
        <legend className="mb-2 font-bold">Did anything hurt?</legend>
        <div className="flex flex-wrap gap-2">
          <Chip label="No" on={fine && !hurts} onTap={() => { setFine(true); setAnswers({ ...answers, sore: [], elsewhere: false, redFlag: false }); }} />
          {(Object.entries(AREAS) as [Area, string][]).map(([a, name]) => (
            <Chip key={a} label={name} on={answers.sore.includes(a)} onTap={() => mark({ sore: answers.sore.includes(a) ? answers.sore.filter((x) => x !== a) : [...answers.sore, a] })} />
          ))}
          <Chip label="Somewhere else" on={answers.elsewhere} onTap={() => mark({ elsewhere: !answers.elsewhere })} />
          <Chip label="Chest pain, dizziness or trouble breathing" on={answers.redFlag} onTap={() => mark({ redFlag: !answers.redFlag })} />
        </div>
        {answers.redFlag && <RedFlag />}
      </fieldset>
      <div className="grid gap-2">
        {busy === "review" && <Working steps={REVIEWING} label="Reviewing your workout" />}
        {error && <p role="alert" className="text-red">{error}</p>}
        <button type="button" className="btn w-full bg-red text-white hover:bg-[#b91d32]" disabled={Boolean(busy)} onClick={() => void send(answers)}>{busy === "review" ? "Reviewing…" : "Review my workout"}</button>
        <button type="button" className={`${LINK} text-mute`} disabled={Boolean(busy)} onClick={() => void send(NO_ANSWERS)}>Skip the questions</button>
      </div>
      <p className="text-sm text-mute">We save these answers with your workout, but never your words or the recording.</p>
    </section>
  );
}

function Chip({ label, on, onTap }: { label: string; on: boolean; onTap: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onTap} className={`min-h-11 cursor-pointer rounded-lg border-2 px-3 text-left ${on ? "border-ink bg-ink text-white" : "border-line bg-card"}`}>
      {label}
    </button>
  );
}

const RedFlag = () => (
  <p role="alert" className="mt-3 rounded-lg border-2 border-red px-3 py-2 font-bold">
    Stop exercising and get medical help now. In India, call 112. Don&apos;t train again until a doctor says it&apos;s fine.
  </p>
);
const SeeDoctor = () => <p className="mt-2 rounded-lg bg-yellow px-3 py-2">See a doctor or physio if it&apos;s sharp, swollen or doesn&apos;t settle.</p>;

function SuggestionCard({ workoutId, suggestion: s, onDone }: { workoutId: string; suggestion: ReviewView["suggestions"][number]; onDone: (r: ReviewView) => void }) {
  const { error, pending, run } = useRun();
  const answer = (choice: "accepted" | "kept") => run(() => answerSuggestion(workoutId, s.id, choice), (res) => onDone(res.review));
  const names = s.sore.map((a) => AREAS[a]).join(", ");
  return (
    <article className="border-t border-line pt-4">
      <ul className="grid gap-1 text-lg font-bold leading-snug">
        {names && <li>Mark as sore: {names}</li>}
        {s.changes.map((c) => <li key={c}>{c}</li>)}
      </ul>
      <p className="mt-1">{s.reason}</p>
      <details>
        <summary className="flex min-h-11 w-fit items-center font-bold text-blue underline underline-offset-4">Why?</summary>
        <div className="pb-2"><RuleList ids={s.ruleIds} /></div>
      </details>
      {error && <p role="alert" className="mb-2 text-red">{error}</p>}
      {s.choice ? (
        <p role="status" className={`font-bold ${s.choice === "accepted" ? "text-green" : ""}`}>{s.choice === "accepted" ? "Accepted. It starts from your next workout." : "Kept as is."}</p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn bg-ink px-2 text-white" disabled={pending} onClick={() => answer("accepted")}>{pending ? "Saving…" : "Accept"}</button>
          <button type="button" className="btn border-2 border-line px-2" disabled={pending} onClick={() => answer("kept")}>Keep as is</button>
        </div>
      )}
    </article>
  );
}
