import { RuleList } from "@/components/why";
import { getFood } from "@/data/foods";
import { addDays, today, WEEKDAYS, weekdayOf } from "@/lib/dates";
import { hasFlesh, PULSES_SWAPPED_G } from "@/lib/diet/assemble";
import { amountOf, oilText } from "@/lib/diet/measure";
import { amountRules, mealRules } from "@/lib/diet/reasons";
import { roughKcal } from "@/lib/diet/targets";
import { DIET_SLOTS, MEALS, type DietPlan, type Eater } from "@/lib/diet/types";
import { DishSwap } from "./tools";

const why = "flex min-h-11 w-fit items-center font-bold text-blue underline underline-offset-4";

export function DietWeek({ plan, who, editable }: { plan: DietPlan; who: Eater; editable: boolean }) {
  const t = plan.targets;
  const now = weekdayOf(today());
  // Start from today, so the day they need is always first.
  const days = Array.from({ length: 7 }, (_, i) => plan.days.find((d) => d.weekday === weekdayOf(addDays(today(), i)))).filter((d) => d !== undefined);
  const noDairy = plan.days.some((d) => d.items.some((i) => getFood(i.foodId)?.standIn));
  const amounts: [label: string, amount: string][] = [
    ["Grains", `${t.cereals} g`],
    ["Dal and pulses", `${t.pulses} g`],
    [noDairy ? "Dairy stand-in" : "Milk or curd", `${t.dairy} ml`],
    ["Leafy greens", `${t.greens} g`],
    ["Other veg", `${t.vegetables} g`],
    ["Root veg", `${t.roots} g`],
    ["Fruit", `${t.fruit} g`],
    ["Nuts and seeds", `${t.nuts} g`],
    ["Cooking oil", `${t.oil} g`],
  ];
  return (
    <>
      <section className="card mt-5" aria-label="Daily amounts">
        <h2 className="font-display text-3xl font-semibold leading-none">Your daily amounts</h2>
        <dl className="mt-3 grid grid-cols-3 gap-x-3 gap-y-3">
          {amounts.map(([label, amount]) => (
            <div key={label} className="flex flex-col-reverse justify-end">
              <dt className="text-sm leading-tight text-mute">{label}</dt>
              <dd className="font-display text-3xl font-semibold leading-none">{amount}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-mute">
          Weighed raw. Oil is about {oilText(t.oil)} for the whole day&apos;s cooking. Altogether, roughly {roughKcal(t).toLocaleString("en-IN")} kcal a day.
          {plan.days.some(hasFlesh) ? ` On days with egg, meat or fish, pulses drop by ${PULSES_SWAPPED_G} g.` : ""}
        </p>
        <details>
          <summary className={why}>Why these amounts?</summary>
          <div className="pt-1"><RuleList ids={amountRules(t, who)} /></div>
        </details>
      </section>

      {plan.notes.length > 0 && (
        <ul className="mt-3 grid gap-2 rounded-xl bg-yellow p-4">{plan.notes.map((n) => <li key={n}>{n}</li>)}</ul>
      )}

      <div className="mt-3 grid gap-3">
        {days.map((day) => (
          <details key={day.weekday} open={day.weekday === now} className="rounded-xl bg-card">
            <summary className="flex min-h-16 items-center justify-between gap-3 rounded-xl px-4 py-2">
              <span className="font-display text-3xl font-semibold leading-none">{WEEKDAYS[day.weekday]}</span>
              <span className="min-w-0 truncate text-right text-sm text-mute">
                {day.weekday === now ? "Today" : getFood(day.items.find((i) => i.slot === "lunch_protein")?.foodId ?? "")?.name}
              </span>
            </summary>
            <div className="grid gap-4 px-4 pb-4">
              {MEALS.map((meal) => {
                const items = day.items.filter((i) => DIET_SLOTS[i.slot].meal === meal.id);
                if (!items.length) return null;
                return (
                  <section key={meal.id} className="border-t border-line pt-3">
                    <h3 className="font-display text-2xl font-medium leading-none text-mute">{meal.title}</h3>
                    <ul className="mt-1">
                      {items.map((item) => {
                        const f = getFood(item.foodId);
                        if (!f) return null;
                        const amount = amountOf(f, item.grams);
                        return (
                          <li key={item.slot} className="flex flex-wrap items-center justify-between gap-x-4 py-1.5">
                            <p className="min-w-0 flex-1 leading-snug">
                              <span className="block text-lg font-bold leading-snug">{f.name}</span>
                              {amount.home} <span className="text-mute">({amount.weight})</span>
                            </p>
                            {editable && <DishSwap weekday={day.weekday} slot={item.slot} name={f.name} />}
                          </li>
                        );
                      })}
                    </ul>
                    <details>
                      <summary className={why}>Why?</summary>
                      <div className="pt-1"><RuleList ids={mealRules(day, meal.id, who)} /></div>
                    </details>
                  </section>
                );
              })}
            </div>
          </details>
        ))}
      </div>
      <p className="mt-4 text-mute">
        Drink about 2 litres of water a day, and keep salt to 5 g. Home measures are estimates. This is general advice for healthy adults, not medical advice.
        {plan.pickedBy === "rules" ? " The coach model wasn't available, so Spotter's rules picked these dishes." : ""}
      </p>
    </>
  );
}
