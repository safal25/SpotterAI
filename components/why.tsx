import { RULES, type RuleId } from "@/data/rules";

export function RuleNote({ id }: { id: RuleId }) {
  const r = RULES[id];
  return (
    <li className="border-l-4 pl-3" style={{ borderColor: r.basis === "source" ? "var(--color-blue)" : "var(--color-line)" }}>
      <p className="font-bold">{r.title}</p>
      <p>{r.text}</p>
      <p className="text-sm text-mute">
        {r.url ? (
          <a className="underline underline-offset-2" href={r.url} target="_blank" rel="noreferrer">
            {[r.source, r.page].filter(Boolean).join(", ")}
          </a>
        ) : (
          "SpotterAI's own rule"
        )}
      </p>
    </li>
  );
}

/** Published sources first, then our own rules. */
export function RuleList({ ids }: { ids: RuleId[] }) {
  const sorted = [...new Set(ids)].sort((a, b) => Number(RULES[a].basis === "house") - Number(RULES[b].basis === "house"));
  return <ul className="grid gap-3">{sorted.map((id) => <RuleNote key={id} id={id} />)}</ul>;
}
