import Link from "next/link";
import { redirect } from "next/navigation";
import { Barbell } from "@/components/barbell";
import { Submit } from "@/components/submit";
import { startDemo } from "@/lib/actions";
import { getSession } from "@/lib/auth";
import { nextStep } from "@/lib/store";

export default async function Home({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const session = await getSession();
  if (session) redirect(await nextStep(session.user.id));
  const { demo } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-between gap-10 px-5 py-8">
      <p className="font-display text-3xl font-semibold leading-none">SpotterAI</p>
      <div>
        <h1 className="font-display text-6xl font-semibold leading-[0.9] text-balance sm:text-7xl">
          Say your sets. Know your next weight.
        </h1>
        <p className="mt-4 max-w-md text-lg">
          Get a weekly plan built from published guidelines, log it in Hindi, English or both, and see what to lift next time.
        </p>
        <div className="card mt-8">
          <p className="text-lg">“Bench 60 kilo pe teen set, das das reps”</p>
          <div className="mt-3 flex items-end justify-between gap-4">
            <div>
              <p className="text-sm text-mute">Next session</p>
              <p className="font-display text-5xl font-semibold leading-none">62.5 kg</p>
            </div>
            <Barbell kg={62.5} caption={false} />
          </div>
        </div>
      </div>
      <div className="grid gap-3">
        {demo === "busy" && (
          <p role="alert" className="rounded-lg bg-card p-3">The demo couldn&apos;t start. Try again, or sign up instead.</p>
        )}
        <Link href="/signup" className="btn bg-ink text-white hover:bg-black">Sign up</Link>
        <form action={startDemo}>
          <Submit busy="Setting up your demo…" className="btn w-full bg-red text-white hover:bg-[#b91d32]">Try the demo</Submit>
        </form>
        <p className="text-center">
          Have an account? <Link href="/login" className="font-bold underline underline-offset-4">Log in</Link>
        </p>
      </div>
    </main>
  );
}
