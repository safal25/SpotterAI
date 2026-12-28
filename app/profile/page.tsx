import type { Metadata } from "next";
import Link from "next/link";
import { Shell } from "@/components/shell";
import { SignOut } from "@/components/sign-out";
import { requireUser } from "@/lib/auth";
import { AREAS } from "@/lib/profile";
import { getProfile } from "@/lib/store";
import { Better } from "./better";
import { AccountForm } from "./form";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser();
  const demo = Boolean(user.isDemo);
  const sore = ((await getProfile(user.id))?.injuries ?? []).filter((i) => i.status === "sore");
  return (
    <Shell user={user} tab="profile">
      <h1 className="font-display text-5xl font-semibold leading-none">Profile</h1>
      <p className="mt-1 break-words text-mute">Username: {user.displayUsername ?? user.username}</p>
      <section className="card mt-4">
        <h2 className="font-display text-3xl font-semibold leading-none">Your details</h2>
        <AccountForm saved={{ firstName: user.firstName, lastName: user.lastName, email: user.email, phone: user.phone ?? "" }} demo={demo} />
      </section>
      {sore.length > 0 && (
        <section className="card mt-3">
          <h2 className="font-display text-3xl font-semibold leading-none">Sore areas</h2>
          <p className="mt-1 text-mute">Your plan leaves out exercises that load these heavily.</p>
          <ul className="mt-2 divide-y divide-line">{sore.map(({ area }) => <Better key={area} area={area} name={AREAS[area]} />)}</ul>
          <p className="mt-2 text-sm text-mute">Exercises that were swapped out don&apos;t come back by themselves. You can bring them back with &quot;Change this plan&quot; on the Workout Plan page.</p>
        </section>
      )}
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
