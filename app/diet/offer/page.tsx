import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDiet } from "@/lib/diet/store";
import { getPlan } from "@/lib/store";

export const metadata: Metadata = { title: "Want a diet plan too?" };

/** Shown once, right after someone confirms their first workout plan. */
export default async function DietOffer() {
  const user = await requireUser();
  const [workout, draft, active] = await Promise.all([getPlan(user.id, "active"), getDiet(user.id, "draft"), getDiet(user.id, "active")]);
  if (!workout) redirect("/plan");
  if (draft || active) redirect("/today");
  return (
    <main className="mx-auto max-w-md px-5 py-10">
      <p className="font-bold text-green">Your workout plan is ready.</p>
      <h1 className="mt-2 font-display text-5xl font-semibold leading-none">Want a diet plan too?</h1>
      <p className="mt-3">A week of home-style meals with amounts for your body and goal, based on India&apos;s national dietary guideline. It takes a few quick questions.</p>
      <div className="mt-6 grid gap-3">
        <Link href="/diet/start" className="btn bg-red text-white hover:bg-[#b91d32]">Yes, make my diet plan</Link>
        <Link href="/today" className="btn border-2 border-line bg-card">Not now</Link>
      </div>
      <p className="mt-3 text-mute">You can make one later from the Diet Plan tab.</p>
    </main>
  );
}
