import { POOLS } from "@/data/pools";
import type { RuleId } from "@/data/rules";
import { loadType } from "@/lib/exercises";
import { alternatives, applyEdit, standIns, type Edit } from "@/lib/plan/edit";
import { candidatesFor, isAllowed } from "@/lib/plan/candidates";
import type { PlannedExercise, SlotId, WorkoutPlan } from "@/lib/plan/types";
import { MUSCLES, slotsFor, validatePlan, weeklySets } from "@/lib/plan/validate";
import { AREAS, type Area, type Profile } from "@/lib/profile";
import type { Answers, Effort } from "./answers";
import { workingWeight } from "./progression";

/** The after-workout review: code decides when the plan may need a change, and what is allowed. */

type SetLog = { exerciseId: string; reps: number; weightKg: number | null };
/** A finished workout. `at` is when it was finished. */
export type Session = { at: number; planned: PlannedExercise[]; logs: SetLog[]; effort: Effort | null };

export type Kind = "sore" | "skipped" | "short" | "fewer" | "stuck" | "top" | "hard" | "easy";
/** What they did with an earlier suggestion */
export type Decision = { kind: Kind; exerciseId: string | null; choice: "accepted" | "kept"; at: number };

export type Option = { edits: Edit[]; changes: string[] };
export type Finding = { kind: Kind; exerciseId: string | null; name: string; reason: string; ruleIds: RuleId[]; options: Option[]; sore: Area[] };
export type Suggestion = Omit<Finding, "options"> & Option & { id: string; choice: "accepted" | "kept" | null; decidedAt: number | null };

export type ReviewInput = {
  plan: WorkoutPlan;
  /** The day that was just trained */
  dayId: string;
  profile: Profile;
  answers: Answers;
  /** Newest first. The first one is the workout under review. */
  sessions: Session[];
  decisions: Decision[];
  now: number;
};

const KEPT_MS = 28 * 86_400_000;
const MOST_SUGGESTIONS = 2;
const MOST_SWAPS = 3;
const VOLUME_AIM = 10;

const area = (a: Area) => AREAS[a].toLowerCase();
export const listed = (words: string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);

export const withSore = (profile: Profile, areas: Area[]): Profile => ({
  ...profile,
  injuries: [...profile.injuries.filter((i) => !areas.includes(i.area)), ...areas.map((a) => ({ area: a, status: "sore" as const }))],
});

/** Applies several edits in order. All of them have to work. */
export function applyAll(plan: WorkoutPlan, profile: Profile, edits: Edit[]): { ok: true; plan: WorkoutPlan; changes: string[] } | { ok: false; error: string } {
  const changes: string[] = [];
  for (const edit of edits) {
    const done = applyEdit(plan, profile, edit);
    if (!done.ok) return done;
    plan = done.plan;
    changes.push(done.change);
  }
  return { ok: true, plan, changes };
}

/** The first few edits that give a valid plan. */
function usable(plan: WorkoutPlan, profile: Profile, tries: Edit[], most = 1): Option[] {
  const out: Option[] = [];
  for (const edit of tries) {
    if (out.length >= most) break;
    const done = applyEdit(plan, profile, edit);
    if (done.ok) out.push({ edits: [edit], changes: [done.change] });
  }
  return out;
}

/** Swaps everything that loads a sore area, for the whole week. Null if no valid week is left. */
export function workAround(plan: WorkoutPlan, profile: Profile, areas: Area[]): Option | null {
  const careful = withSore(profile, areas);
  const edits: Edit[] = [];
  const changes: string[] = [];
  let next = plan;
  for (const day of plan.days)
    for (const ex of day.exercises) {
      if (isAllowed(ex.exerciseId, ex.slot, careful)) continue;
      const at = { dayId: day.id, exerciseId: ex.exerciseId };
      const taken = new Set(next.days.find((d) => d.id === day.id)!.exercises.map((e) => e.exerciseId));
      const week = next.days.flatMap((d) => d.exercises.map((e) => e.exerciseId));
      /** Exercises the week has least of come first, so one lift doesn't fill every day. */
      const varied = <T extends { id: string }>(all: T[]) => {
        const times = (c: T) => week.filter((id) => id === c.id).length;
        return [...all].sort((a, b) => times(a) - times(b));
      };
      const instead = (toSlot: SlotId): Edit[] => varied(candidatesFor(toSlot, careful).filter((c) => !taken.has(c.id))).map((c) => ({ type: "swap", ...at, toExerciseId: c.id, toSlot }));
      const others = standIns(ex.slot);
      const tries: Edit[] = [
        ...varied(alternatives(next, careful, day.id, ex.exerciseId)).map((a) => ({ type: "swap" as const, ...at, toExerciseId: a.id })),
        ...others.filter((s) => s !== "core").flatMap(instead),
        { type: "remove", ...at },
        ...instead("core"),
      ];
      let done = null;
      for (const edit of tries) {
        const res = applyEdit(next, careful, edit);
        if (res.ok) { done = { edit, ...res }; break; }
      }
      if (!done) return null;
      next = done.plan;
      edits.push(done.edit);
      changes.push(done.change);
    }
  return validatePlan(next, careful).length ? null : { edits, changes };
}

/** One lift in one session, or null if it wasn't logged. */
function lift(session: Session, exerciseId: string) {
  const plan = session.planned.find((e) => e.exerciseId === exerciseId);
  const sets = session.logs.filter((l) => l.exerciseId === exerciseId);
  if (!plan || !sets.length) return null;
  const weight = workingWeight(sets);
  return { plan, count: sets.length, weight, lowest: Math.min(...sets.filter((s) => (s.weightKg || null) === weight).map((s) => s.reps)) };
}
type Lift = NonNullable<ReturnType<typeof lift>>;

const NEEDS = ["none", "bar", "db", "gym"];
const isHarder = (ex: PlannedExercise, toId: string) => {
  const from = POOLS[ex.slot].find((p) => p.id === ex.exerciseId);
  const to = POOLS[ex.slot].find((p) => p.id === toId);
  return Boolean(from && to && (to.level > from.level || (NEEDS.indexOf(to.needs) > NEEDS.indexOf(from.needs) && loadType(toId) !== "bodyweight")));
};

/** Everything worth suggesting, most important first. */
export function findChanges({ plan, dayId, profile, answers, sessions, decisions, now }: ReviewInput): Finding[] {
  if (answers.redFlag) return [];
  // After any pain, only pain is dealt with. Nothing here should add work.
  if (answers.sore.length || answers.elsewhere) {
    const known = profile.injuries.filter((i) => i.status === "sore").map((i) => i.area);
    const sore = answers.sore.filter((a) => !known.includes(a));
    const around = sore.length ? workAround(plan, profile, sore) : null;
    if (!around) return [];
    const names = listed(sore.map(area));
    return [{
      kind: "sore", exerciseId: null, name: names, sore, options: [around], ruleIds: ["HOUSE_REVIEW_SORE"],
      reason: around.edits.length
        ? `You said your ${names} hurt. This marks ${sore.length > 1 ? "them" : "it"} as sore and changes every exercise in your week that loads ${sore.length > 1 ? "them" : "it"} heavily.`
        : `You said your ${names} hurt. Nothing in your week loads ${sore.length > 1 ? "them" : "it"} heavily, so this only marks ${sore.length > 1 ? "them" : "it"} as sore for later changes.`,
    }];
  }

  const day = plan.days.find((d) => d.id === dayId);
  if (!day || !sessions.length) return [];
  const kept = decisions.filter((d) => d.choice === "kept" && now - d.at < KEPT_MS);
  const quiet = (id: string) => kept.some((d) => d.exerciseId === id);
  const found: Finding[] = [];
  const add = (kind: Kind, ex: PlannedExercise, reason: string, ruleIds: RuleId[], options: Option[]) => {
    if (options.length) found.push({ kind, exerciseId: ex.exerciseId, name: ex.name, reason, ruleIds, options, sore: [] });
  };

  const byKind: Record<Exclude<Kind, "sore" | "hard" | "easy">, (() => void)[]> = { skipped: [], short: [], fewer: [], stuck: [], top: [] };
  for (const ex of day.exercises) {
    const id = ex.exerciseId;
    if (quiet(id) || !sessions[0].planned.some((e) => e.exerciseId === id)) continue;
    const since = Math.max(0, ...decisions.filter((d) => d.choice === "accepted" && d.exerciseId === id).map((d) => d.at));
    const mine = sessions.filter((s) => s.at > since && s.planned.some((e) => e.exerciseId === id));
    const lifts = mine.map((s) => lift(s, id)).filter((l) => l !== null);
    const at = { dayId, exerciseId: id };
    const swapsTo = (ids: string[]) => usable(plan, profile, ids.map((toExerciseId) => ({ type: "swap", ...at, toExerciseId })), MOST_SWAPS);
    const others = () => alternatives(plan, profile, dayId, id).map((a) => a.id);
    const sets = (by: number) => usable(plan, profile, [{ type: "sets", ...at, sets: ex.sets + by }]);
    const word = ex.unit === "sec" ? "seconds" : "reps";
    const last = <T>(n: number, all: T[], ok: (x: T) => boolean) => all.length >= n && all.slice(0, n).every(ok);

    if (last(2, mine, (s) => !lift(s, id) && s.logs.length * 2 >= s.planned.reduce((n, e) => n + e.sets, 0)))
      byKind.skipped.push(() => add("skipped", ex, `You did most of your last 2 workouts with ${ex.name} in them, but skipped it both times.`, ["HOUSE_REVIEW_SKIPPED"], [...swapsTo(others()), ...usable(plan, profile, [{ type: "remove", ...at }])]));
    else if (last(3, lifts, (l) => l.lowest < l.plan.repLow))
      byKind.short.push(() => add("short", ex, `Your lowest sets in the last 3 sessions were ${listed(lifts.slice(0, 3).reverse().map((l) => String(l.lowest)))} ${word}. The range starts at ${ex.repLow}.`, ["HOUSE_REVIEW_SHORT"], [...swapsTo(others()), ...sets(-1)]));
    else if (last(2, lifts, (l) => l.count < l.plan.sets && l.count < ex.sets))
      byKind.fewer.push(() => add("fewer", ex, `You did ${listed(lifts.slice(0, 2).reverse().map((l) => String(l.count)))} sets in your last 2 sessions. The plan has ${ex.sets}.`, ["HOUSE_REVIEW_FEWER"], sets(-1)));
    else if (last(2, lifts, (l) => l.weight === null && loadType(id) === "bodyweight" && l.count >= l.plan.sets && l.lowest >= l.plan.repHigh))
      byKind.top.push(() => add("top", ex, `Every set reached ${ex.repHigh} ${word} or more, twice in a row.`, ["HOUSE_REVIEW_TOP"], [...swapsTo(others().filter((to) => isHarder(ex, to))), ...sets(1)]));
    else if (last(4, lifts, (l) => l.weight === lifts[0].weight && l.lowest === lifts[0].lowest))
      byKind.stuck.push(() => add("stuck", ex, `Your lowest set has been ${lifts[0].lowest} ${word}${lifts[0].weight ? ` at ${lifts[0].weight} kg` : ""} for 4 sessions.`, ["HOUSE_REVIEW_STUCK", "ACSM_OVERLOAD"], [...sets(1), ...swapsTo(others())]));
  }
  for (const kind of ["skipped", "short", "fewer", "stuck", "top"] as const) byKind[kind].forEach((run) => run());

  const effortTwice = (effort: "easy" | "hard") => {
    const since = Math.max(0, ...decisions.filter((d) => d.kind === effort && d.choice === "accepted").map((d) => d.at));
    return !kept.some((d) => d.kind === effort) && sessions.length > 1 && sessions.slice(0, 2).every((s) => s.effort === effort && s.at > since);
  };
  const free = (id: string) => !quiet(id) && !found.some((f) => f.exerciseId === id);
  if (effortTwice("hard")) {
    const room = (l: Lift) => l.lowest / l.plan.repLow;
    const tired = day.exercises
      .flatMap((ex) => { const l = lift(sessions[0], ex.exerciseId); return l && free(ex.exerciseId) ? [{ ex, l }] : []; })
      .sort((a, b) => room(a.l) - room(b.l));
    for (const { ex, l } of tired) {
      const options = usable(plan, profile, [{ type: "sets", dayId, exerciseId: ex.exerciseId, sets: ex.sets - 1 }]);
      if (!options.length) continue;
      const word = ex.unit === "sec" ? "seconds" : "reps";
      add("hard", ex, `Your last 2 workouts felt too hard. ${ex.name} ${l.lowest < l.plan.repLow ? "fell furthest short of its range" : "came closest to the bottom of its range"}, with a lowest set of ${l.lowest} ${word}.`, ["HOUSE_REVIEW_HARD"], options);
      break;
    }
  }
  const allDone = (s: Session) => s.planned.every((e) => (lift(s, e.exerciseId)?.count ?? 0) >= e.sets);
  if (effortTwice("easy") && sessions.slice(0, 2).every(allDone)) {
    const weekly = weeklySets(plan);
    const low = MUSCLES.filter((m) => weekly[m] < VOLUME_AIM).sort((a, b) => weekly[a] - weekly[b]);
    search: for (const muscle of low)
      for (const d of plan.days)
        for (const ex of d.exercises) {
          if (!slotsFor(muscle).includes(ex.slot) || !free(ex.exerciseId)) continue;
          const options = usable(plan, profile, [{ type: "sets", dayId: d.id, exerciseId: ex.exerciseId, sets: ex.sets + 1 }]);
          if (!options.length) continue;
          add("easy", ex, `Your last 2 workouts felt too easy, and you did every set. ${muscle} gets ${weekly[muscle]} sets a week, and around ${VOLUME_AIM} is the guide.`, ["ACSM_VOLUME", "HOUSE_REVIEW_EASY"], options);
          break search;
        }
  }
  return found.slice(0, MOST_SUGGESTIONS);
}

/**
 * Turns findings into suggestions, using the picked option or the first one that works.
 * -1 leaves a finding out. Together, the suggestions must still make a valid plan.
 */
export function settle(plan: WorkoutPlan, profile: Profile, findings: Finding[], picks: number[] = []): Suggestion[] {
  const out: Suggestion[] = [];
  findings.forEach(({ options, ...finding }, i) => {
    if (picks[i] === -1) return;
    const picked = options[picks[i] ?? 0];
    const careful = withSore(profile, finding.sore);
    const option = [picked, ...options.filter((o) => o !== picked)].filter(Boolean).find((o) => applyAll(plan, careful, [...out.flatMap((s) => s.edits), ...o.edits]).ok);
    if (option) out.push({ ...finding, ...option, id: String(i + 1), choice: null, decidedAt: null });
  });
  return out;
}

/** What the review says above the suggestions. Written here so it is always true. */
export function plainNote(answers: Answers, session: Session, suggestions: Suggestion[], findings = suggestions.length): string {
  if (answers.redFlag) return "Your plan hasn't been changed.";
  const planned = session.planned.reduce((n, e) => n + e.sets, 0);
  const did = `You logged ${session.logs.length} ${session.logs.length === 1 ? "set" : "sets"}, and ${planned} were planned.`;
  if (suggestions.some((s) => s.kind === "sore")) return `${did} Let's look after what hurt.`;
  if (answers.sore.length) return `${did} ${answersKnown(answers)}`;
  if (answers.elsewhere) return `${did} We can't tell which exercises load that spot, so your plan stays the same.`;
  if (suggestions.length) return `${did} ${suggestions.length === 1 ? "One thing in your plan may need" : "Two things in your plan may need"} a change.`;
  return findings ? `${did} We looked at ${findings === 1 ? "one possible change" : "a few possible changes"}, but your plan is fine to keep for now.` : `${did} Nothing in your plan needs changing.`;
}
const answersKnown = (a: Answers) => `We have no swaps to suggest for your ${listed(a.sore.map(area))}, so your plan stays the same. Leave out anything that hurts.`;

