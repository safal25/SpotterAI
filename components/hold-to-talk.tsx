"use client";
import { useEffect, useRef, useState } from "react";

const MAX_MS = 29_000; // Sarvam accepts up to 30 seconds
const TAP_MS = 400; // A quick tap records until the next tap

/** Hold it while talking, or tap once to start and again to stop. */
export function HoldToTalk({ label, disabled, onStart, onAudio, onFail, className = "bg-red text-white" }: {
  /** Shown when it isn't recording */
  label: string; disabled: boolean; className?: string;
  onStart: () => void; onAudio: (audio: Blob) => void; onFail: (message: string) => void;
}) {
  const [phase, setPhase] = useState<"idle" | "starting" | "recording">("idle");
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressedAt = useRef(0);
  const released = useRef(false);
  const gone = useRef(false);

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
  };
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      if (timer.current) clearTimeout(timer.current);
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function record() {
    onStart();
    setPhase("starting");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, noiseSuppression: true, echoCancellation: true } });
    } catch (e) {
      setPhase("idle");
      return onFail(e instanceof DOMException && e.name === "NotAllowedError"
        ? "SpotterAI needs the microphone. Allow it in your browser settings, or carry on without it."
        : "We couldn't find a microphone. You can carry on without it.");
    }
    if (gone.current) return stream.getTracks().forEach((t) => t.stop());
    const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 48_000 } : undefined);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      if (gone.current) return;
      setPhase("idle");
      onAudio(new Blob(chunks, { type: rec.mimeType }));
    };
    recorder.current = rec;
    rec.start();
    // The permission prompt steals the press, so start counting from here.
    pressedAt.current = Date.now();
    timer.current = setTimeout(stop, MAX_MS);
    setPhase("recording");
  }

  const press = () => {
    if (phase === "recording") return stop();
    if (phase !== "idle") return;
    released.current = false;
    void record();
  };
  const release = () => {
    if (released.current) return;
    released.current = true;
    if (phase === "recording" && Date.now() - pressedAt.current > TAP_MS) stop();
  };

  const recording = phase === "recording";
  return (
    <button
      type="button"
      onPointerDown={(e) => { if (e.button === 0) { e.preventDefault(); press(); } }}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={release}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => { if (e.detail === 0) press(); }}
      disabled={disabled}
      className={`btn min-h-14 w-full touch-none select-none text-lg ${recording ? "bg-ink text-white" : className}`}
    >
      <span className={`size-3 rounded-full bg-current ${recording ? "animate-pulse" : ""}`} aria-hidden />
      {{ idle: label, starting: "Starting the microphone…", recording: "Listening. Let go when you're done" }[phase]}
    </button>
  );
}
