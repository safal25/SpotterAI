"use client";
import { useRun } from "@/components/use-run";
import { areaIsBetter } from "@/lib/actions";
import type { Area } from "@/lib/profile";

export function Better({ area, name }: { area: Area; name: string }) {
  const { error, pending, run } = useRun();
  return (
    <li className="py-1">
      <div className="flex items-center justify-between gap-3">
        <span className="font-bold">{name}</span>
        <button type="button" className="min-h-11 cursor-pointer font-bold underline underline-offset-4 disabled:opacity-50" disabled={pending} aria-label={`${name}: it's better now`} onClick={() => run(() => areaIsBetter(area))}>
          {pending ? "Saving…" : "It's better now"}
        </button>
      </div>
      {error && <p role="alert" className="text-red">{error}</p>}
    </li>
  );
}
