"use client";
import { useEffect, useRef, useState } from "react";
import { Working } from "@/components/working";
import { saveVoice } from "@/lib/actions";
import type { TodayChanges } from "@/lib/coach/adjust";
import { setsText, type VoiceEntry } from "@/lib/voice/entries";
import { LISTENING, READING } from "@/lib/voice/progress";

type Log = { exerciseId: string; setNo: number; reps: number; weightKg: number | null };
type Heard = { transcript: string; entries: VoiceEntry[]; unclear: string[]; notes: string[] };
type Stage = "idle" | "starting" | "recording" | "reading" | "review" | "saving";

const MAX_MS = 29_000; // Sarvam accepts up to 30 seconds
const TAP_MS = 400; // A quick tap records until the next tap
/** A silent clip. Playing it during the tap lets iPhones play the reply later. */
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

export function Voice({ scheduledFor, items, onSaved, top, more }: {
  /** Shown above and beside the controls in the bar, which stays in view */
  top?: React.ReactNode; more?: React.ReactNode;
  scheduledFor: string; items: { exerciseId: string; name: string; unit: "reps" | "sec" }[]; onSaved: (progress: { logs: Log[]; changes: TodayChanges }) => void;
}) {
  const [stage, setStage] = useState<Stage>("idle");
  const [heard, setHeard] = useState<Heard | null>(null);
  const [error, setError] = useState("");
  const [said, setSaid] = useState("");
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  /** Their words, shown while the sets are worked out */
  const [words, setWords] = useState("");
  /** The last thing we heard by voice, so it is still treated as speech if it is sent again */
  const spokenWords = useRef("");
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressedAt = useRef(0);
  const released = useRef(false);

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
  };
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    recorder.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);

  async function send<T>(fields: Record<string, string | Blob>, ifBusy = ""): Promise<T | null> {
    const body = new FormData();
    body.set("scheduledFor", scheduledFor);
    for (const [k, v] of Object.entries(fields)) body.set(k, v);
    const res = await fetch("/api/voice-log", { method: "POST", body }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.ok && data) return data as T;
    // 503 means Sarvam is busy or down, so trying again soon is worth it.
    setError((res?.status === 503 && ifBusy) || (data?.error ?? "We couldn't send that. Check your connection and try again."));
    setStage("idle");
    return null;
  }

  async function readAudio(audio: Blob) {
    setStage("reading");
    setWords("");
    const data = await send<{ transcript: string }>({ audio });
    if (!data) return;
    spokenWords.current = data.transcript;
    // If working out the sets fails, their words are kept so they don't have to say it again.
    if (!(await readText(data.transcript))) {
      setText(data.transcript);
      setTyping(true);
    }
  }

  async function readText(said: string) {
    setStage("reading");
    setWords(said);
    const data = await send<Heard>(
      { text: said, ...(said === spokenWords.current ? { spoken: "1" } : {}) },
      "We have your words, but couldn't work out the sets just now. Wait a few seconds, then tap Read to try again.",
    );
    if (!data) return false;
    setHeard(data);
    setStage("review");
    return true;
  }

  async function record() {
    setError("");
    setSaid("");
    setHeard(null);
    setTyping(false);
    setStage("starting");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, noiseSuppression: true, echoCancellation: true } });
    } catch (e) {
      setStage("idle");
      setError(e instanceof DOMException && e.name === "NotAllowedError"
        ? "SpotterAI needs the microphone. Allow it in your browser settings, or type your sets instead."
        : "We couldn't find a microphone. You can type your sets instead.");
      return;
    }
    const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 48_000 } : undefined);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      void readAudio(new Blob(chunks, { type: rec.mimeType }));
    };
    recorder.current = rec;
    rec.start();
    // The permission prompt steals the press, so start counting from here.
    pressedAt.current = Date.now();
    timer.current = setTimeout(stop, MAX_MS);
    setStage("recording");
  }

  const press = () => {
    if (stage === "recording") return stop();
    if (stage !== "idle" && stage !== "review") return;
    released.current = false;
    void record();
  };
  const release = () => {
    if (released.current) return;
    released.current = true;
    if (stage === "recording" && Date.now() - pressedAt.current > TAP_MS) stop();
  };

  async function save() {
    if (!heard?.entries.length) return;
    const audio = new Audio(SILENCE);
    void audio.play().catch(() => null);
    setStage("saving");
    const res = await saveVoice(scheduledFor, heard.entries).catch(() => null);
    if (!res?.ok) {
      setError(res ? res.error : "That didn't save. Check your connection and try again.");
      return setStage("review");
    }
    onSaved(res);
    setSaid(res.reply);
    setHeard(null);
    setTyping(false);
    setText("");
    setError("");
    setStage("idle");
    // The reply is already on screen, so a failed voice is not an error.
    const spoken = await fetch("/api/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: res.reply }) }).catch(() => null);
    if (!spoken?.ok) return;
    const url = URL.createObjectURL(await spoken.blob());
    audio.src = url;
    audio.onended = () => URL.revokeObjectURL(url);
    void audio.play().catch(() => null);
  }

  const itemOf = (id: string) => items.find((i) => i.exerciseId === id);
  const drop = (id: string) => setHeard((h) => h && { ...h, entries: h.entries.filter((e) => e.exerciseId !== id) });
  const recording = stage === "recording";
  const label = { idle: "Hold and say your sets", starting: "Starting the microphone…", recording: "Listening. Let go when you're done", reading: "One moment…", review: "Hold to say it again", saving: "Saving…" }[stage];

  return (
    <section aria-label="Log by voice" className="sticky bottom-0 -mx-4 mt-6 border-t border-line bg-floor px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
      {top}
      <div aria-live="polite">
        {error && <p role="alert" className="mb-2 text-red">{error}</p>}
        {said && stage === "idle" && <p className="mb-2">{said}</p>}
        {stage === "reading" && (
          <div className="card mb-3 grid gap-2">
            {words && <p className="text-mute">“{words}”</p>}
            <Working key={words ? "sets" : "audio"} steps={words ? READING : LISTENING} label="Working out your sets" />
          </div>
        )}
        {heard && (stage === "review" || stage === "saving") && (
          <div className="card mb-3">
            <p className="text-mute">“{heard.transcript}”</p>
            {heard.entries.length > 0 ? (
              <ul className="mt-2 grid gap-1">
                {heard.entries.map((e) => (
                  <li key={e.exerciseId} className="flex items-center justify-between gap-3">
                    <span>
                      <span className="block font-bold">{itemOf(e.exerciseId)?.name}</span>
                      {setsText(e.sets, itemOf(e.exerciseId)?.unit)}
                    </span>
                    <button type="button" className="min-h-11 cursor-pointer text-mute underline underline-offset-4" onClick={() => drop(e.exerciseId)}>Remove</button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2">No sets found. Try saying the exercise, the weight, the sets and the reps.</p>
            )}
            {heard.notes.map((n) => <p key={n} className="mt-2 rounded-lg bg-yellow px-3 py-2">{n}</p>)}
            {heard.unclear.length > 0 && <p className="mt-2 text-red">Not sure about: {heard.unclear.join(", ")}</p>}
            {heard.entries.length > 0 && (
              <button type="button" className="btn mt-3 w-full bg-ink text-white" disabled={stage === "saving"} onClick={() => void save()}>
                {stage === "saving" ? "Saving…" : "Save these sets"}
              </button>
            )}
          </div>
        )}
      </div>
      {typing ? (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; setError(""); setHeard(null); void readText(text.trim()); }}>
          <label htmlFor="typed" className="sr-only">Type your sets</label>
          <input id="typed" className="field" maxLength={500} placeholder="bench 60 kilo 3 set 8 reps" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn bg-ink text-white" disabled={stage === "reading" || !text.trim()}>{stage === "reading" ? "Reading…" : "Read"}</button>
        </form>
      ) : (
        <button
          type="button"
          onPointerDown={(e) => { if (e.button === 0) { e.preventDefault(); press(); } }}
          onPointerUp={release}
          onPointerCancel={release}
          onPointerLeave={release}
          onContextMenu={(e) => e.preventDefault()}
          onClick={(e) => { if (e.detail === 0) press(); }}
          disabled={stage === "reading" || stage === "saving"}
          className={`btn min-h-14 w-full touch-none select-none text-lg text-white ${recording ? "bg-ink" : "bg-red"}`}
        >
          <span className={`size-3 rounded-full bg-white ${recording ? "animate-pulse" : ""}`} aria-hidden />
          {label}
        </button>
      )}
      <div className="mt-1 flex flex-wrap items-start justify-between gap-x-4">
        <button type="button" className="min-h-11 cursor-pointer text-mute underline underline-offset-4" onClick={() => { setTyping(!typing); setError(""); }}>
          {typing ? "Use the microphone" : "Type it instead"}
        </button>
        {more}
      </div>
    </section>
  );
}
