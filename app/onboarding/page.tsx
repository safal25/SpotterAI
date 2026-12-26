import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getPlan, getProfile } from "@/lib/store";
import { Questions } from "./questions";

export const metadata: Metadata = { title: "About you" };

export default async function Onboarding() {
  const user = await requireUser();
  if (await getPlan(user.id, "active")) redirect("/today");
  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 py-6">
      <Questions firstName={user.firstName} saved={await getProfile(user.id)} />
    </main>
  );
}
