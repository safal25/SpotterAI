"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

export function Building({ days }: { days: number }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const started = useRef(false);

  const build = useCallback(async () => {
    const res = await fetch("/api/plan", { method: "POST" }).catch(() => null);
    if (res?.ok) return router.refresh();
    const body = (await res?.json().catch(() => null)) as { error?: string } | null;
    setError(body?.error ?? "We couldn't reach SpotterAI. Check your connection and try again.");
  }, [router]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void build();
  }, [build]);

  return (
    <div aria-live="polite">
      <h1 className="font-display text-5xl font-semibold leading-none">{error ? "That didn't work" : "Building your week"}</h1>
      {error ? (
        <>
          <p className="mt-3">{error}</p>
          <button className="btn mt-5 bg-ink text-white" onClick={() => { setError(""); void build(); }}>Try again</button>
        </>
      ) : (
        <>
          <p className="mt-3">Choosing exercises for {days} training days, then checking them against your equipment and injuries. This can take up to a minute.</p>
          <div className="mt-8 grid gap-3" aria-hidden>
            {Array.from({ length: days }, (_, i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-card motion-reduce:animate-none" style={{ animationDelay: `${i * 150}ms` }} />)}
          </div>
        </>
      )}
    </div>
  );
}
