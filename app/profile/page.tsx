import type { Metadata } from "next";
import Link from "next/link";
import { Shell } from "@/components/shell";
import { SignOut } from "@/components/sign-out";
import { requireUser } from "@/lib/auth";
import { AccountForm } from "./form";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser();
  const demo = Boolean(user.isDemo);
  return (
    <Shell user={user} tab="profile">
      <h1 className="font-display text-5xl font-semibold leading-none">Profile</h1>
      <p className="mt-1 break-words text-mute">Username: {user.displayUsername ?? user.username}</p>
      <section className="card mt-4">
        <h2 className="font-display text-3xl font-semibold leading-none">Your details</h2>
        <AccountForm saved={{ firstName: user.firstName, lastName: user.lastName, email: user.email, phone: user.phone ?? "" }} demo={demo} />
      </section>
      <section className="card mt-3">
        <h2 className="font-display text-3xl font-semibold leading-none">Password</h2>
        {demo ? (
          <p className="mt-2">Demo accounts can&apos;t change their email or password. Log out and sign up to make your own account.</p>
        ) : (
          <Link href="/profile/password" className="btn mt-3 w-full border border-ink">Change password</Link>
        )}
      </section>
      <SignOut />
    </Shell>
  );
}
