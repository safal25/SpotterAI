import { BAR_KG, PLATES, platesPerSide } from "@/lib/plates";

const look = (kg: number) => PLATES.find((p) => p.kg === kg)!;

/** One end of a loaded bar, showing exactly which plates to put on. */
export function Barbell({ kg, caption = true }: { kg: number; caption?: boolean }) {
  const plates = platesPerSide(kg);
  if (!plates) return null;
  const words = plates.length ? `${plates.join(" + ")} kg each side` : "empty bar";
  return (
    <figure className="min-w-0">
      <div className="flex h-16 items-center" role="img" aria-label={`${kg} kg on a ${BAR_KG} kg bar: ${words}`}>
        <div className="h-1.5 w-10 rounded-l-sm bg-[#9aa3ad]" />
        <div className="h-5 w-1.5 rounded-sm bg-[#7d8791]" />
        {plates.map((p, i) => (
          <div
            key={i}
            className="plate ml-0.5 w-3 rounded-[3px] border border-black/25"
            style={{ height: `${look(p).size * 100}%`, background: look(p).color, animationDelay: `${i * 70}ms` }}
          />
        ))}
        <div className="ml-0.5 h-2.5 w-10 rounded-r-sm bg-[#9aa3ad]" />
      </div>
      {caption && <figcaption className="text-sm text-mute">20 kg bar, {words}</figcaption>}
    </figure>
  );
}
