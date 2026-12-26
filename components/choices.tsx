"use client";

/** One answer from a few options, as large tap targets. */
export function Choices<T extends string | number>({ name, legend, options, value, onPick, columns = 1 }: {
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
