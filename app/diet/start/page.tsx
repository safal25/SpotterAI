import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { startingAnswers } from "@/lib/diet/answers";
import { getDiet, getEater } from "@/lib/diet/store";
import { DietQuestions } from "./questions";

export const metadata: Metadata = { title: "Diet plan questions" };

export default async function DietStart() {
  const user = await requireUser();
  const [who, draft, active] = await Promise.all([getEater(user.id), getDiet(user.id, "draft"), getDiet(user.id, "active")]);
  if (!who) redirect("/onboarding");
  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 py-6">
      <DietQuestions saved={startingAnswers(who.profile, who.profile.dietPrefs, (draft ?? active)?.content ?? null)} />
    </main>
  );
}
