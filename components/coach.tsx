"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type Msg = { id: string; role: "user" | "assistant"; content: string; changes: string[] };

/** The chat under a draft plan. The workout and diet plans each pass their own route and examples. */
export function Coach({ messages, api, ideas }: { messages: Msg[]; api: "/api/plan-chat" | "/api/diet-chat"; ideas: string[] }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshing, refresh] = useTransition();
  const waiting = busy || refreshing;

  async function send(message: string) {
    const said = message.trim();
    if (!said || waiting) return;
    setBusy(true);
    setError("");
    setSent(said);
    setText("");
    const res = await fetch(api, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: said }),
    }).catch(() => null);
    setBusy(false);
    if (res?.ok) return refresh(() => router.refresh());
    const body = (await res?.json().catch(() => null)) as { error?: string } | null;
    setError(body?.error ?? "We couldn't reach the coach. Check your connection and try again.");
    setText(said);
  }

  const bubble = (role: "user" | "assistant") =>
    role === "user" ? "ml-auto max-w-[85%] rounded-xl rounded-br-sm bg-ink px-4 py-2 text-white" : "max-w-[90%] rounded-xl rounded-bl-sm bg-card px-4 py-2";
  return (
    <section className="mt-8" aria-label="Coach">
      <h2 className="font-display text-3xl font-semibold leading-none">Want to change something?</h2>
      <div className="mt-3 grid gap-2" aria-live="polite">
        {messages.map((m) => (
          <div key={m.id} className={bubble(m.role)}>
            <p>{m.content}</p>
            {m.changes.length > 0 && (
              <ul className="mt-1 border-t border-line pt-1">
                {m.changes.map((c, i) => <li key={i} className="font-bold text-green">{c}</li>)}
              </ul>
            )}
          </div>
        ))}
        {waiting && sent && !messages.some((m) => m.role === "user" && m.content === sent && m === messages.at(-2)) && (
          <>
            <p className={bubble("user")}>{sent}</p>
            <p className={`${bubble("assistant")} text-mute`}>Looking at your plan…</p>
          </>
        )}
      </div>
      {messages.length === 0 && !waiting && (
        <div className="mt-1 flex flex-wrap gap-2">
          {ideas.map((idea) => (
            <button key={idea} type="button" className="min-h-11 cursor-pointer rounded-lg bg-card px-3 text-left" onClick={() => void send(idea)}>{idea}</button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-red">{error}</p>}
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
        <label htmlFor="ask" className="sr-only">Message the coach</label>
        <input id="ask" className="field" maxLength={600} placeholder="Ask in English or Hinglish" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn bg-ink text-white" disabled={waiting || !text.trim()}>Send</button>
      </form>
    </section>
  );
}
