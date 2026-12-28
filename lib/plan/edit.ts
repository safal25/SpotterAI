import { WEEKDAYS } from "@/lib/dates";
import type { Profile } from "@/lib/profile";
import { toPlanned } from "./assemble";
import { candidatesFor, SUBSTITUTES } from "./candidates";
import { dayMinutes } from "./minutes";
import { SLOTS, type PlanDay, type PlannedExercise, type SlotId, type WorkoutPlan } from "./types";
import { validatePlan } from "./validate";

/** Every way a plan can change, used by both the coach's tools and the buttons. */
export type Edit =
  /** `toSlot` is for when nothing safe is left for the same movement. Only its stand-ins are allowed. */
  | { type: "swap"; dayId: string; exerciseId: string; toExerciseId: string; toSlot?: SlotId }
  | { type: "move"; dayId: string; weekday: number }
  | { type: "sets"; dayId: string; exerciseId: string; sets: number }
  | { type: "remove"; dayId: string; exerciseId: string };

/** What can take a movement's place when nothing safe is left for it. Core is the last resort, so a day never ends up empty. */
export const standIns = (slot: SlotId): SlotId[] => [...new Set<SlotId>([...(SUBSTITUTES[slot] ?? []), "core"])].filter((s) => s !== slot);

export type EditResult = { ok: true; plan: WorkoutPlan; change: string } | { ok: false; error: string };

export const alternatives = (plan: WorkoutPlan, profile: Profile, dayId: string, exerciseId: string) => {
  const day = plan.days.find((d) => d.id === dayId);
  const ex = day?.exercises.find((e) => e.exerciseId === exerciseId);
  if (!day || !ex) return [];
  const taken = new Set(day.exercises.map((e) => e.exerciseId));
  return candidatesFor(ex.slot, profile)
    .filter((c) => !taken.has(c.id))
    .map((c) => ({ id: c.id, name: c.exercise.name, equipment: c.exercise.equipment ?? "" }));
};

const withExercises = (day: PlanDay, exercises: PlannedExercise[]): PlanDay => ({
  ...day,
  exercises,
  minutes: dayMinutes(exercises),
});

export function applyEdit(plan: WorkoutPlan, profile: Profile, edit: Edit): EditResult {
  const day = plan.days.find((d) => d.id === edit.dayId);
  if (!day) return { ok: false, error: `No training day "${edit.dayId}". Days: ${plan.days.map((d) => d.id).join(", ")}.` };
  let next: PlanDay[];
  let change: string;

  if (edit.type === "move") {
    if (!Number.isInteger(edit.weekday) || edit.weekday < 0 || edit.weekday > 6)
      return { ok: false, error: "Pick a day from Monday to Sunday." };
    if (day.weekday === edit.weekday) return { ok: false, error: `${day.title} is already on ${WEEKDAYS[edit.weekday]}.` };
    const other = plan.days.find((d) => d.weekday === edit.weekday);
    next = plan.days.map((d) =>
      d.id === day.id ? { ...d, weekday: edit.weekday } : d.id === other?.id ? { ...d, weekday: day.weekday } : d,
    );
    change = other
      ? `Swapped days: ${day.title} is now ${WEEKDAYS[edit.weekday]}, ${other.title} is ${WEEKDAYS[day.weekday]}`
      : `Moved ${day.title} from ${WEEKDAYS[day.weekday]} to ${WEEKDAYS[edit.weekday]}`;
  } else {
    const ex = day.exercises.find((e) => e.exerciseId === edit.exerciseId);
    if (!ex) return { ok: false, error: `${edit.exerciseId} isn't in ${day.title}.` };
    let exercises: PlannedExercise[];
    if (edit.type === "swap") {
      const slot = edit.toSlot && standIns(ex.slot).includes(edit.toSlot) ? edit.toSlot : ex.slot;
      const c = candidatesFor(slot, profile).find((x) => x.id === edit.toExerciseId);
      if (!c)
        return {
          ok: false,
          error: `${edit.toExerciseId} isn't suitable for ${SLOTS[ex.slot].label.toLowerCase()} with your equipment and injuries. Options: ${alternatives(plan, profile, day.id, ex.exerciseId).map((a) => a.id).join(", ") || "none"}.`,
        };
      const base = plan.days.flatMap((d) => d.exercises).find((e) => SLOTS[e.slot].kind === SLOTS[slot].kind && e.unit === "reps");
      const reps = ex.unit === "reps" && SLOTS[slot].kind === SLOTS[ex.slot].kind ? ex : { repLow: base?.repLow ?? 10, repHigh: base?.repHigh ?? 15 };
      const swapped = toPlanned({ ...ex, slot, repLow: reps.repLow, repHigh: reps.repHigh }, c, profile);
      if (profile.injuries.some((i) => i.status === "sore") && !swapped.ruleIds.includes("HOUSE_INJURY")) swapped.ruleIds = [...swapped.ruleIds, "HOUSE_INJURY"];
      exercises = day.exercises.map((e) => (e === ex ? swapped : e));
      change = `${day.title}: ${ex.name} → ${swapped.name}`;
    } else if (edit.type === "sets") {
      if (ex.sets === edit.sets) return { ok: false, error: `${ex.name} already has ${ex.sets} sets.` };
      exercises = day.exercises.map((e) => (e === ex ? { ...e, sets: edit.sets } : e));
      change = `${day.title}: ${ex.name} from ${ex.sets} to ${edit.sets} sets`;
    } else {
      exercises = day.exercises.filter((e) => e !== ex);
      change = `${day.title}: removed ${ex.name}`;
    }
    next = plan.days.map((d) => (d.id === day.id ? withExercises(d, exercises) : d));
  }

  const updated = { ...plan, days: [...next].sort((a, b) => plan.days.findIndex((d) => d.id === a.id) - plan.days.findIndex((d) => d.id === b.id)) };
  const before = new Set(validatePlan(plan, profile));
  const problem = validatePlan(updated, profile).find((p) => !before.has(p));
  return problem ? { ok: false, error: problem } : { ok: true, plan: updated, change };
}
