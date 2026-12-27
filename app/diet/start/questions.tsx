"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Choices } from "@/components/choices";
import { Working } from "@/components/working";
import { ALLERGENS, type Allergen } from "@/data/foods";
import { saveDietAnswers } from "@/lib/diet/actions";
import { answersSchema, mayHaveWhey, type StartingAnswers } from "@/lib/diet/answers";
import { DAY_ACTIVITY, SEXES, STYLES, type DietPrefs } from "@/lib/diet/types";
import { DIETS, type Diet } from "@/lib/profile";

const STEPS = ["Working out your calories and protein…", "Picking dishes for each day…", "Checking your allergies…", "Balancing the week…", "Almost there. A full week takes a little longer."];
const options = <T extends string>(o: Record<T, string>) => Object.entries(o) as [T, string][];

export function DietQuestions({ saved }: { saved: StartingAnswers }) {
  const router = useRouter();
  const [d, setD] = useState(saved);
  const [condition, setCondition] = useState<"no" | "yes">();
  const [stage, setStage] = useState<"asking" | "saving" | "building" | "stuck">("asking");
  const [error, setError] = useState("");
  const set = <K extends keyof StartingAnswers>(k: K, v: StartingAnswers[K]) => setD((x) => ({ ...x, [k]: v }));

  async function build() {
    setStage("building");
    setError("");
    window.scrollTo(0, 0);
    const res = await fetch("/api/diet", { method: "POST" }).catch(() => null);
    if (res?.ok) return router.push("/diet");
    const body = (await res?.json().catch(() => null)) as { error?: string } | null;
    setError(body?.error ?? "We couldn't reach SpotterAI. Check your connection and try again.");
    setStage("stuck");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (mayHaveWhey(d.diet, d.allergens) && d.whey === undefined) return setError("Answer the whey question first");
    if (!condition) return setError("Answer the health question first");
    const answers = answersSchema.safeParse({ ...d, noCondition: condition === "no" });
    if (!answers.success) return setError(answers.error.issues[0].message);
    setError("");
    setStage("saving");
    const res = await saveDietAnswers(answers.data).catch(() => null);
    if (res?.ok) return build();
    setStage("asking");
    setError(res && !res.ok ? res.error : "We couldn't save that. Check your connection and try again.");
  }

  if (stage === "building" || stage === "stuck") {
    return (
      <div aria-live="polite" className="pt-4">
        <h1 className="font-display text-5xl font-semibold leading-none">{stage === "stuck" ? "That didn't work" : "Building your week of meals"}</h1>
        {stage === "stuck" ? (
          <>
            <p role="alert" className="mt-3">{error}</p>
            <button className="btn mt-5 bg-ink text-white" onClick={() => void build()}>Try again</button>
          </>
        ) : (
          <>
            <div className="mt-4"><Working steps={STEPS} label="Building your diet plan" /></div>
            <div className="mt-8 grid gap-3" aria-hidden>
              {Array.from({ length: 7 }, (_, i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-card motion-reduce:animate-none" style={{ animationDelay: `${i * 150}ms` }} />)}
            </div>
          </>
        )}
      </div>
    );
  }

  const tick = (a: Allergen) => set("allergens", d.allergens.includes(a) ? d.allergens.filter((x) => x !== a) : [...d.allergens, a]);
  return (
    <form onSubmit={submit} className="grid gap-6">
      <div>
        <h1 className="font-display text-5xl font-semibold leading-none">A few questions about food</h1>
        <p className="mt-2 text-mute">We already have your age, height, weight and goal.</p>
      </div>
      <Choices<DietPrefs["sex"]> name="sex" legend="Calories are worked out differently for men and women. Which should we use?" options={options(SEXES)} value={d.sex} onPick={(v) => set("sex", v)} />
      <Choices<DietPrefs["activity"]> name="activity" legend="Outside your workouts, what is your day like?" options={options(DAY_ACTIVITY)} value={d.activity} onPick={(v) => set("activity", v)} />
      <Choices<Diet> name="diet" legend="Food preference" options={options(DIETS)} value={d.diet} onPick={(v) => set("diet", v)} />
      <Choices<DietPrefs["style"]> name="style" legend="What kind of food do you want?" options={options({ ...STYLES, modern: "Modern: bowls, wraps and pasta, with some Indian meals" })} value={d.style} onPick={(v) => set("style", v)} />
      <fieldset>
        <legend className="mb-2 font-bold">Any allergies? Tick all that apply.</legend>
        {saved.guessed && <p className="mb-2 text-mute">We ticked some from what you typed at signup. Please check them.</p>}
        <div className="grid grid-cols-2 gap-2">
          {options(ALLERGENS).map(([id, label]) => {
            const on = d.allergens.includes(id);
            return (
              <label key={id} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border-2 px-3 leading-tight has-focus-visible:outline-3 has-focus-visible:outline-blue ${on ? "border-ink bg-ink text-white" : "border-line bg-card"}`}>
                <input type="checkbox" className="size-5 shrink-0 accent-red" checked={on} onChange={() => tick(id)} />
                {label}
              </label>
            );
          })}
        </div>
      </fieldset>
      <label className="grid gap-1 font-bold">
        Other foods you avoid (optional)
        <input className="field font-normal" maxLength={200} placeholder="Such as karela, mutton" value={d.avoidText} onChange={(e) => set("avoidText", e.target.value)} />
      </label>
      {mayHaveWhey(d.diet, d.allergens) && (
        <div>
          <Choices<"no" | "yes">
            name="whey"
            legend="Do you want whey protein in your plan?"
            options={[["no", "No, just food"], ["yes", "Yes, one scoop a day"]]}
            value={d.whey === undefined ? undefined : d.whey ? "yes" : "no"}
            onPick={(v) => set("whey", v === "yes")}
          />
          <p className="mt-2 text-sm text-mute">It&apos;s optional. Most people can get enough protein from food. Whey is made from milk.</p>
        </div>
      )}
      <Choices<"no" | "yes">
        name="condition"
        legend="Are you pregnant or breastfeeding, or do you have diabetes, kidney disease or a diet set by a doctor?"
        options={[["no", "No, none of these"], ["yes", "Yes, at least one"]]}
        value={condition}
        onPick={setCondition}
      />
      {condition === "yes" ? (
        <div role="alert" className="card grid gap-3">
          <p className="font-bold">This plan isn&apos;t right for you.</p>
          <p>Our amounts are for healthy adults, and yours may need to be different. A doctor or dietitian can make a plan that&apos;s safe for you. We don&apos;t save this answer.</p>
          <Link href="/today" className="btn bg-ink text-white">Back to my workouts</Link>
        </div>
      ) : (
        <>
          <p className="-mt-4 text-sm text-mute">We don&apos;t save this answer. It only decides whether this plan is safe for you.</p>
          {error && <p role="alert" className="text-red">{error}</p>}
          <button disabled={stage === "saving"} className="btn bg-red text-white hover:bg-[#b91d32]">{stage === "saving" ? "Saving…" : "Make my diet plan"}</button>
        </>
      )}
    </form>
  );
}
