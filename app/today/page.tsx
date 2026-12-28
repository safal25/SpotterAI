import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/auth";
import { formatDay } from "@/lib/dates";
import { getExercise, imageUrls, loadType } from "@/lib/exercises";
import { getReview } from "@/lib/reviews";
import { getProfile, getSummary, getToday, nextStep } from "@/lib/store";
import { Done } from "./done";
import { StreakLine } from "./streak";
import { Workout, type Item } from "./workout";

export const metadata: Metadata = { title: "Today" };

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ early?: string }> }) {
  const user = await requireUser();
  const early = (await searchParams).early === "1";
  const [state, profile] = await Promise.all([getToday(user.id, early), getProfile(user.id)]);
  if (!state || !profile) redirect(await nextStep(user.id));
  const { date, streak, open, doneToday, burnedToday, next, slot } = state;

  if (open) {
    const items = open.slot.day.exercises.map((e): Item => {
      const t = open.targets[e.exerciseId];
      return {
        ...e,
        load: loadType(e.exerciseId),
        steps: getExercise(e.exerciseId)?.instructions ?? [],
        images: imageUrls(e.exerciseId),
        last: open.last[e.exerciseId].map(({ reps, weightKg }) => ({ reps, weightKg })),
        target: t ? { weightKg: t.weightKg, reps: t.reps, reason: t.reason, ruleId: t.ruleId } : null,
      };
    });
    return (
      <Shell user={user} tab="today">
        <p className="text-mute">{formatDay(date)}{open.slot.scheduledFor !== date && `, doing ${formatDay(open.slot.scheduledFor)}'s workout early`}</p>
        <h1 className="font-display text-5xl font-semibold leading-none">{open.slot.day.title}</h1>
        <StreakLine streak={streak} />
        <Workout key={open.slot.scheduledFor} scheduledFor={open.slot.scheduledFor} items={items} saved={open.logs} savedChanges={open.changes} minutes={open.slot.day.minutes} weightKg={profile.weightKg} burnedEarlier={burnedToday} />
      </Shell>
    );
  }

  const first = next?.day.exercises[0];
  return (
    <Shell user={user} tab="today">
      <p className="text-mute">{formatDay(date)}</p>
      {doneToday && burnedToday ? (
        <Done workout={doneToday} {...await getSummary(user.id, doneToday)} streak={streak} burned={burnedToday} several={state.finishedToday > 1} review={await getReview(doneToday.id)} />
      ) : (
        <>
          <h1 className="font-display text-5xl font-semibold leading-none">{slot || !next || next.plan.startDate! <= date ? "Rest day" : "You're all set"}</h1>
          <StreakLine streak={streak} />
          <p className="mt-4 text-lg">Take a brisk walk for about {state.restWalkMin} minutes if you can. It counts towards WHO&apos;s 150 minutes a week.</p>
        </>
      )}
      {next && (
        <section className="card mt-6">
          <p className="text-mute">Next workout, {formatDay(next.scheduledFor)}</p>
          <h2 className="font-display text-3xl font-semibold leading-none">{next.day.title}</h2>
          <p className="mt-1">{next.day.exercises.map((e) => e.name).join(", ")}</p>
          {!doneToday && first && (
            <p className="mt-3">
              <strong>Log it by voice.</strong> Open the workout, hold the red button and say “{first.name}, {loadType(first.exerciseId) === "bodyweight" ? "" : "20 kilo, "}3 set 8 reps”. English, Hindi and Hinglish all work.
            </p>
          )}
          <Link href="/today?early=1" className="btn mt-4 w-full border-2 border-ink">Do it today instead</Link>
        </section>
      )}
    </Shell>
  );
}
