import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/auth";
import { PasswordForm } from "./form";

export const metadata: Metadata = { title: "Change password" };

export default async function PasswordPage() {
  const user = await requireUser();
  if (user.isDemo) redirect("/profile");
  return (
    <Shell user={user} tab="profile">
      <Link href="/profile" className="inline-flex min-h-12 items-center font-bold underline underline-offset-4">Back to profile</Link>
      <h1 className="font-display text-5xl font-semibold leading-none">Change password</h1>
      <section className="card mt-4"><PasswordForm username={user.username ?? ""} /></section>
    </Shell>
  );
}
