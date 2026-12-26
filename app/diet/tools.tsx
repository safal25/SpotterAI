"use client";
import { useState } from "react";
import { useRun } from "@/components/use-run";
import { listDishes, swapDish } from "@/lib/diet/actions";
import type { DietSlot } from "@/lib/diet/types";

export function DishSwap({ weekday, slot, name }: { weekday: number; slot: DietSlot; name: string }) {
  const [options, setOptions] = useState<{ id: string; name: string }[] | null>(null);
  const { error, pending, run } = useRun();
  const toggle = () => (options ? setOptions(null) : run(() => listDishes({ weekday, slot }), (r) => setOptions(r.options)));
  return (
    <>
      <button
        type="button"
        className="min-h-11 shrink-0 cursor-pointer font-bold underline underline-offset-4 disabled:opacity-50"
        disabled={pending}
        aria-expanded={Boolean(options)}
        aria-label={`Swap ${name}`}
        onClick={toggle}
      >
        {pending ? "Working…" : options ? "Close" : "Swap"}
      </button>
      {error && <p role="alert" className="w-full pb-2 text-red">{error}</p>}
      {options && (
        <div className="w-full pb-2">
          {options.length === 0 && <p>There&apos;s no other dish that fits here with the foods you avoid.</p>}
          <ul className="grid gap-1.5">
            {options.map((o) => (
              <li key={o.id}>
                <button
                  type="button"
                  disabled={pending}
                  className="min-h-11 w-full cursor-pointer rounded-lg bg-floor px-3 text-left font-bold disabled:opacity-50"
                  onClick={() => run(() => swapDish({ weekday, slot, toFoodId: o.id }), () => setOptions(null))}
                >
                  {o.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
