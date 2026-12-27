import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { nextStep } from "@/lib/store";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (session) redirect(await nextStep(session.user.id));
  return (
    <main className="mx-auto max-w-md px-5 py-8">
      <Link href="/" className="font-display text-3xl font-semibold leading-none">SpotterAI</Link>
      <div className="mt-8">{children}</div>
    </main>
  );
}
