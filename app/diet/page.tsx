import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Coach } from "@/components/coach";
import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/auth";
import { getDiet, getDietMessages, getEater } from "@/lib/diet/store";
import { STYLES } from "@/lib/diet/types";
import { isOld, misfits, validateDiet } from "@/lib/diet/validate";
import { DIETS } from "@/lib/profile";
import { ConfirmDiet, ReviseDiet } from "./confirm";
import { DietWeek } from "./week";

export const metadata: Metadata = { title: "Diet plan" };

const Again = () => (
  <Link href="/diet/start" className="mt-2 flex min-h-11 w-fit items-center font-bold underline underline-offset-4">Answer the questions again</Link>
);

export default async function DietPage() {
  const user = await requireUser();
  const [who, draft, active] = await Promise.all([getEater(user.id), getDiet(user.id, "draft"), getDiet(user.id, "active")]);
  if (!who) redirect("/onboarding");
  const row = draft ?? active;
  if (!row || !who.eater) {
    return (
      <Shell user={user} tab="diet">
        <h1 className="font-display text-5xl font-semibold leading-none">You have not generated a diet plan yet</h1>
        <p className="mt-3">Get a week of meals with calories and protein for your body and goal. Pick modern food, Indian food or both.</p>
        <Link href="/diet/start" className="btn mt-5 w-full bg-red text-white hover:bg-[#b91d32]">Generate One Now</Link>
      </Shell>
    );
  }

  const { eater } = who;
  const about = `${DIETS[eater.diet]}. ${STYLES[eater.style]}.`;
  const old = isOld(row.content);
  const [problem] = old ? [] : validateDiet(row.content, eater);
  const wrong = misfits(row.content, eater);
  const messages = draft ? await getDietMessages(draft.id) : [];
  return (
    <Shell user={user} tab="diet">
      <h1 className="font-display text-5xl font-semibold leading-none">{!draft ? "Your week of meals" : active ? "Change your diet plan" : "Do these meals work for you?"}</h1>
      <p className="mt-1 text-mute">
        {about}{draft ? (active ? " Your current plan stays until you save." : " Swap any dish, or ask the coach below.") : ""}
      </p>
      {old && (
        <div className="mt-4 rounded-xl border-2 border-ink bg-card p-4">
          <p className="font-bold">Diet plans now match your calories and protein.</p>
          <p className="mt-1">This one was made before that. Make a new one to get portions that fit your target, and modern meals if you like. {active ? "You keep this plan until you save the new one." : ""}</p>
          {wrong.length > 0 && <p role="alert" className="mt-1 font-bold text-red">Don&apos;t eat these from it: {wrong.slice(0, 5).join("; ")}.</p>}
          <Link href="/diet/start" className="btn mt-3 bg-ink text-white">Make a new plan</Link>
        </div>
      )}
      {problem && (
        <div role="alert" className="mt-4 rounded-xl border-2 border-red bg-card p-4">
          <p className="font-bold">Your answers have changed, and this plan no longer fits them.</p>
          <p className="mt-1">
            {wrong.length > 0 ? `Don't eat these from it: ${wrong.slice(0, 5).join("; ")}${wrong.length > 5 ? `; and ${wrong.length - 5} more` : ""}.` : problem}
          </p>
          <Link href="/diet/start" className="btn mt-3 bg-ink text-white">Make a new plan</Link>
        </div>
      )}
      <DietWeek plan={row.content} who={eater} editable={Boolean(draft) && !old} />
      {old ? null : draft ? (
        <>
          <Coach
            api="/api/diet-chat"
            ideas={["Paneer mat do", "No non-veg on Tuesday", "How much protein is this?"].filter((_, i) => i !== 1 || eater.diet === "nonveg" || eater.diet === "egg")}
            messages={messages.map(({ id, role, content, changes }) => ({ id, role, content, changes }))}
          />
          <ConfirmDiet revising={Boolean(active)} />
        </>
      ) : (
        <div className="mt-6"><ReviseDiet /></div>
      )}
      <Again />
    </Shell>
  );
}
