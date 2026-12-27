import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Coach } from "@/components/coach";
import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/auth";
import { addDays, formatDay, today } from "@/lib/dates";
import { EQUIPMENT, EXPERIENCE, GOALS } from "@/lib/profile";
import { getMessages, getPlan, getProfile } from "@/lib/store";
import { Building } from "./building";
import { Confirm, ReviseButton } from "./confirm";
import { Week } from "./week";

export const metadata: Metadata = { title: "Workout plan" };

export default async function PlanPage() {
  const user = await requireUser();
  const [profile, draft, active] = await Promise.all([
    getProfile(user.id), getPlan(user.id, "draft"), getPlan(user.id, "active"),
  ]);
  if (!profile) redirect("/onboarding");
  if (!draft && !active) {
    return (
      <main className="mx-auto max-w-md px-5 py-10">
        <Building days={profile.daysPerWeek} />
      </main>
    );
  }

  const row = draft ?? active!;
  const about = `${GOALS[profile.goal]}, ${profile.daysPerWeek} days a week. ${EQUIPMENT[profile.equipment]}. ${EXPERIENCE[profile.experience]}.`;
  if (!draft) {
    return (
      <Shell user={user} tab="plan">
        <h1 className="font-display text-5xl font-semibold leading-none">Your week</h1>
        <p className="mt-1 text-mute">{about} {active!.startDate! > today() ? "Starts" : "Started"} {formatDay(active!.startDate!)}.</p>
        <Week plan={row.content} editable={false} weightKg={profile.weightKg} />
        <div className="mt-6"><ReviseButton /></div>
      </Shell>
    );
  }

  const messages = await getMessages(draft.id);
  return (
    <Shell user={user} tab="plan">
      <h1 className="font-display text-5xl font-semibold leading-none">{active ? "Change your plan" : "Does this week work for you?"}</h1>
      <p className="mt-1 text-mute">
        {about} {active ? "Your current plan stays in use until you save this one." : "Swap anything you don't like, or ask the coach below."}
      </p>
      <Week plan={row.content} editable weightKg={profile.weightKg} />
      <Coach
        api="/api/plan-chat"
        ideas={["Swap squats for something easier", "Sunday ko gym band hai", "Why only 2 to 3 sets?"]}
        messages={messages.map(({ id, role, content, changes }) => ({ id, role, content, changes }))}
      />
      <Confirm revising={Boolean(active)} min={today()} max={addDays(today(), 60)} />
    </Shell>
  );
}
