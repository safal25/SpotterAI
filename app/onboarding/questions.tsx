"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveProfile } from "@/lib/actions";
import {
  AREAS, DIETS, EQUIPMENT, EXPERIENCE, GOALS, HOURS, profileSchema, type Area, type Profile,
} from "@/lib/profile";

type Draft = {
  age: string; heightCm: string; weightKg: string;
  goal?: Profile["goal"]; experience?: Profile["experience"]; equipment?: Profile["equipment"]; diet?: Profile["diet"];
  injuries: Profile["injuries"]; injuryNotes: string; allergies: string; daysPerWeek: number; hoursPerDay: number;
};
type Field = keyof Draft;

const STEPS: { title: string; fields: Field[] }[] = [
  { title: "About you", fields: ["age", "heightCm", "weightKg"] },
  { title: "Your goal", fields: ["goal", "experience"] },
  { title: "Where you train", fields: ["equipment", "daysPerWeek", "hoursPerDay"] },
  { title: "Any injuries?", fields: ["injuries", "injuryNotes"] },
  { title: "What you eat", fields: ["diet", "allergies"] },
];
const HOUR_LABEL: Record<number, string> = { 0.5: "30 min", 0.75: "45 min", 1: "1 hour", 1.5: "1½ hours", 2: "2 hours" };

function Choices<T extends string | number>({ name, legend, options, value, onPick, columns = 1 }: {
  name: string; legend: string; options: [T, string][]; value?: T; onPick: (v: T) => void; columns?: 1 | 3 | 5;
}) {
  const grid = { 1: "grid-cols-1", 3: "grid-cols-3", 5: "grid-cols-5" }[columns];
  return (
    <fieldset>
      <legend className="mb-2 font-bold">{legend}</legend>
      <div className={`grid gap-2 ${grid}`}>
        {options.map(([v, label]) => (
          <label
            key={v}
            className={`flex min-h-12 cursor-pointer items-center rounded-lg border-2 px-4 has-focus-visible:outline-3 has-focus-visible:outline-blue ${columns > 1 ? "justify-center px-2 text-center" : ""} ${value === v ? "border-ink bg-ink text-white" : "border-line bg-card"}`}
          >
            <input type="radio" name={name} className="sr-only" checked={value === v} onChange={() => onPick(v)} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Questions({ firstName, saved }: { firstName: string; saved: Profile | null }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [d, setD] = useState<Draft>(() => ({
    age: saved ? String(saved.age) : "",
    heightCm: saved ? String(saved.heightCm) : "",
    weightKg: saved ? String(saved.weightKg) : "",
    goal: saved?.goal, experience: saved?.experience, equipment: saved?.equipment, diet: saved?.diet,
    injuries: saved?.injuries ?? [], injuryNotes: saved?.injuryNotes ?? "", allergies: saved?.allergies ?? "",
    daysPerWeek: saved?.daysPerWeek ?? 4, hoursPerDay: saved?.hoursPerDay ?? 1,
  }));
  const set = <K extends Field>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const last = step === STEPS.length - 1;

  const problem = (fields: Field[]) => {
    for (const f of fields) {
      const raw = d[f];
      const r = profileSchema.shape[f].safeParse(raw === "" && ["age", "heightCm", "weightKg"].includes(f) ? undefined : raw);
      if (!r.success) return r.error.issues[0].message;
    }
    return "";
  };

  async function next(e: React.FormEvent) {
    e.preventDefault();
    const p = problem(STEPS[step].fields);
    setError(p);
    if (p) return;
    if (!last) return setStep(step + 1);
    setBusy(true);
    const res = await saveProfile(d).catch(() => null);
    if (res?.ok) return router.push("/plan");
    setBusy(false);
    setError(res && !res.ok ? res.error : "We couldn't save that. Check your connection and try again.");
  }

  const number = (k: "age" | "heightCm" | "weightKg", label: string, unit: string, mode: "numeric" | "decimal") => (
    <label className="grid gap-1 font-bold">
      {label}
      <span className="flex items-center gap-3">
        <input className="field font-display text-3xl font-semibold" inputMode={mode} value={d[k]} onChange={(e) => set(k, e.target.value)} />
        <span className="w-12 font-normal text-mute">{unit}</span>
      </span>
    </label>
  );

  const injury = (area: Area) => d.injuries.find((i) => i.area === area)?.status;
  const setInjury = (area: Area, status: "sore" | "healed" | null) =>
    set("injuries", [...d.injuries.filter((i) => i.area !== area), ...(status ? [{ area, status }] : [])]);

  return (
    <form onSubmit={next} className="grid gap-6">
      <div>
        <div className="flex gap-1.5" aria-hidden>
          {STEPS.map((s, i) => <span key={s.title} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-red" : "bg-line"}`} />)}
        </div>
        <p className="mt-4 text-mute">{step === 0 ? `Hi ${firstName}. Five quick steps.` : `Step ${step + 1} of ${STEPS.length}`}</p>
        <h1 className="font-display text-5xl font-semibold leading-none">{STEPS[step].title}</h1>
      </div>

      {step === 0 && (
        <>
          {number("age", "Age", "years", "numeric")}
          {number("heightCm", "Height", "cm", "decimal")}
          {number("weightKg", "Weight", "kg", "decimal")}
        </>
      )}
      {step === 1 && (
        <>
          <Choices name="goal" legend="What do you want most?" options={Object.entries(GOALS) as [Profile["goal"], string][]} value={d.goal} onPick={(v) => set("goal", v)} />
          <Choices name="experience" legend="How long have you trained with weights?" options={Object.entries(EXPERIENCE) as [Profile["experience"], string][]} value={d.experience} onPick={(v) => set("experience", v)} />
        </>
      )}
      {step === 2 && (
        <>
          <Choices name="equipment" legend="What can you use?" options={Object.entries(EQUIPMENT) as [Profile["equipment"], string][]} value={d.equipment} onPick={(v) => set("equipment", v)} />
          <Choices name="days" legend="Days a week" columns={5} options={[2, 3, 4, 5, 6].map((n) => [n, String(n)] as [number, string])} value={d.daysPerWeek} onPick={(v) => set("daysPerWeek", v)} />
          <Choices name="hours" legend="Time per workout" columns={3} options={HOURS.map((h) => [h, HOUR_LABEL[h]] as [number, string])} value={d.hoursPerDay} onPick={(v) => set("hoursPerDay", v)} />
        </>
      )}
      {step === 3 && (
        <>
          <p>Mark any area you&apos;ve hurt. We leave out exercises that load a sore area. Skip this if there are none.</p>
          <ul className="grid gap-2">
            {(Object.entries(AREAS) as [Area, string][]).map(([area, label]) => (
              <li key={area} className="flex items-center justify-between gap-2 rounded-lg bg-card py-2 pl-4 pr-2">
                <span className="font-bold">{label}</span>
                <span className="flex gap-1.5">
                  {(["healed", "sore"] as const).map((s) => {
                    const on = injury(area) === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={on}
                        aria-label={`${label}: ${s === "sore" ? "still sore" : "healed"}`}
                        onClick={() => setInjury(area, on ? null : s)}
                        className={`min-h-11 cursor-pointer rounded-lg border-2 px-3 ${on ? (s === "sore" ? "border-red bg-red text-white" : "border-ink bg-ink text-white") : "border-line"}`}
                      >
                        {s === "sore" ? "Still sore" : "Healed"}
                      </button>
                    );
                  })}
                </span>
              </li>
            ))}
          </ul>
          <label className="grid gap-1 font-bold">
            Anything else we should know? (optional)
            <textarea className="field py-2 font-normal" rows={2} maxLength={300} value={d.injuryNotes} onChange={(e) => set("injuryNotes", e.target.value)} />
          </label>
          <p className="text-sm text-mute">This isn&apos;t medical advice. If something hurts, check with a doctor or physio first.</p>
        </>
      )}
      {step === 4 && (
        <>
          <Choices name="diet" legend="Food preference" options={Object.entries(DIETS) as [Profile["diet"], string][]} value={d.diet} onPick={(v) => set("diet", v)} />
          <label className="grid gap-1 font-bold">
            Allergies or foods you avoid (optional)
            <input className="field font-normal" maxLength={200} value={d.allergies} onChange={(e) => set("allergies", e.target.value)} />
          </label>
        </>
      )}

      {error && <p role="alert" className="text-red">{error}</p>}
      <div className="flex gap-3">
        {step > 0 && (
          <button type="button" className="btn border-2 border-line bg-card" onClick={() => { setError(""); setStep(step - 1); }}>Back</button>
        )}
        <button disabled={busy} className="btn flex-1 bg-ink text-white hover:bg-black">
          {busy ? "Saving…" : last ? "Build my plan" : "Next"}
        </button>
      </div>
    </form>
  );
}
