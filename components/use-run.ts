import { useState, useTransition } from "react";
import type { Result } from "@/lib/attempt";

export const OFFLINE = "That didn't save. Check your connection and try again.";

/** Runs a server action and keeps its error for the screen. */
export function useRun() {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const run = <T extends object>(action: () => Promise<Result<T>>, then?: (value: T) => void) =>
    start(async () => {
      const res = await action().catch(() => null);
      setError(!res ? OFFLINE : res.ok ? "" : res.error);
      if (res?.ok) then?.(res);
    });
  return { error, pending, run };
}
