import { RuleList } from "@/components/why";
import { getFood } from "@/data/foods";
import { addDays, today, WEEKDAYS, weekdayOf } from "@/lib/dates";
import { mayHaveWhey } from "@/lib/diet/answers";
import { namedMeal } from "@/lib/diet/candidates";
import { dayMacros, mealMacros, oilOf, weekMacros, type Macros } from "@/lib/diet/macros";
import { amountOf, oilText } from "@/lib/diet/measure";
import { amountRules, energyRules, mealRules } from "@/lib/diet/reasons";
import { num, proteinNote, whyKcal } from "@/lib/diet/summary";
import { DIET_SLOTS, MEALS, type DietPlan, type Eater } from "@/lib/diet/types";
import { DishSwap } from "./tools";

const why = "flex min-h-11 w-fit items-center font-bold text-blue underline underline-offset-4";

/** Protein, carbs and fat in one short line */
const MacroLine = ({ m }: { m: Macros }) => (
  <p className="text-sm text-mute">
    <span className="font-bold text-ink">{num(m.kcal)} kcal</span> · {m.protein} g protein · {m.carbs} g carbs · {m.fat} g fat
  </p>
);

export function DietWeek({ plan, who, editable }: { plan: DietPlan; who: Eater; editable: boolean }) {
  const t = plan.targets;
  const now = weekdayOf(today());
  // Start from today, so the day they need is always first.
  const days = Array.from({ length: 7 }, (_, i) => plan.days.find((d) => d.weekday === weekdayOf(addDays(today(), i)))).filter((d) => d !== undefined);
  const noDairy = plan.days.some((d) => d.items.some((i) => getFood(i.foodId)?.standIn));
  const average = (groups: string[]) => Math.round(plan.days.flatMap((d) => d.items).filter((i) => groups.includes(getFood(i.foodId)?.group ?? "")).reduce((n, i) => n + i.grams, 0) / plan.days.length / 5) * 5;
  const oil = Math.round(plan.days.reduce((n, d) => n + oilOf(d, plan), 0) / plan.days.length);
  const amounts: [label: string, grams: number, unit?: string][] = [
    ["Grains", average(["cereals"])],
    ["Dal and pulses", average(["pulses"])],
    ["Paneer, tofu, yogurt", average(["mains"])],
    ["Egg, meat, fish", average(["flesh"])],
    [noDairy ? "Dairy stand-in" : "Milk or curd", average(["dairy"]), "ml"],
    ["Vegetables", average(["greens", "vegetables", "roots"])],
    ["Fruit", average(["fruit"])],
    ["Nuts and seeds", average(["nuts"])],
    ["Whey", average(["whey"])],
    ["Cooking oil", oil],
  ];
  const week = weekMacros(plan);
  const low = proteinNote(plan, !who.whey && mayHaveWhey(who.diet, who.allergens));
  const notes = [...plan.notes, ...(low ? [low] : [])];
  return (
    <>
      <section className="card mt-5" aria-label="Your average day">
        <h2 className="font-display text-3xl font-semibold leading-none">Your average day</h2>
        <p className="mt-3 font-display text-6xl font-semibold leading-none">{num(week.kcal)} <span className="text-3xl">kcal</span></p>
        <dl className="mt-3 grid grid-cols-3 gap-3">
          {([["Protein", week.protein], ["Carbs", week.carbs], ["Fat", week.fat]] as const).map(([label, grams]) => (
            <div key={label} className="flex flex-col-reverse justify-end">
              <dt className="text-mute">{label}</dt>
              <dd className="font-display text-3xl font-semibold leading-none">{grams} g</dd>
            </div>
          ))}
        </dl>
        {t.energy && <p className="mt-3">{whyKcal(t.energy)}</p>}
        <p className="mt-1 text-mute">These are estimates. Your cooking and brands will change them.</p>
        {t.energy && (
          <details>
            <summary className={why}>How we worked this out</summary>
            <div className="pt-1"><RuleList ids={energyRules(t.energy)} /></div>
          </details>
        )}
        <details>
          <summary className={why}>How much of each food</summary>
          <dl className="mt-1 grid grid-cols-3 gap-3">
            {amounts.filter(([, grams]) => grams > 0).map(([label, grams, unit]) => (
              <div key={label} className="flex flex-col-reverse justify-end">
                <dt className="text-sm leading-tight text-mute">{label}</dt>
                <dd className="font-display text-3xl font-semibold leading-none">{grams} {unit ?? "g"}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-mute">Daily average, weighed raw. Oil is about {oilText(oil)} for the whole day&apos;s cooking.</p>
          <div className="pt-3"><RuleList ids={amountRules(t, who)} /></div>
        </details>
      </section>

      {notes.length > 0 && (
        <ul className="mt-3 grid gap-2 rounded-xl bg-yellow p-4">{notes.map((n) => <li key={n}>{n}</li>)}</ul>
      )}

      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3">
        {days.map((day) => (
          <details key={day.weekday} open={day.weekday === now} className="rounded-xl bg-card">
            <summary className="flex min-h-16 items-center justify-between gap-3 rounded-xl px-4 py-2">
              <span className="font-display text-3xl font-semibold leading-none">{WEEKDAYS[day.weekday]}</span>
              <span className="min-w-0 text-right text-sm text-mute">
                <span className="block truncate">{day.weekday === now ? "Today" : (namedMeal(day.items, "lunch") ?? namedMeal(day.items, "dinner"))?.name ?? getFood(day.items.find((i) => i.slot === "lunch_protein")?.foodId ?? "")?.name}</span>
                {num(dayMacros(day, plan).kcal)} kcal, {dayMacros(day, plan).protein} g protein
              </span>
            </summary>
            <div className="grid gap-4 px-4 pb-4">
              <MacroLine m={dayMacros(day, plan)} />
              {MEALS.map((meal) => {
                const items = day.items.filter((i) => DIET_SLOTS[i.slot].meal === meal.id);
                if (!items.length) return null;
                return (
                  <section key={meal.id} className="border-t border-line pt-3">
                    <h3 className="font-display text-2xl font-medium leading-none text-mute">{meal.title}</h3>
                    {namedMeal(day.items, meal.id) && <p className="mt-1 text-xl font-bold leading-snug">{namedMeal(day.items, meal.id)!.name}</p>}
                    <MacroLine m={mealMacros(day, meal.id, oilOf(day, plan))} />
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
                      <div className="pt-1"><RuleList ids={mealRules(day, meal.id)} /></div>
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
        {plan.pickedBy === "rules" ? " The coach model wasn't available, so SpotterAI's rules picked these dishes." : ""}
      </p>
    </>
  );
}
