import Link from "next/link";

type Props = { user: { firstName: string; isDemo?: boolean | null }; tab: "today" | "plan" | "diet" | "profile"; children: React.ReactNode };

export function Shell({ user, tab, children }: Props) {
  const item = (to: string, label: string, on: boolean) => (
    <Link
      href={to}
      aria-current={on ? "page" : undefined}
      className={`flex min-h-12 items-center border-b-4 px-3 font-display text-2xl leading-none whitespace-nowrap ${on ? "border-red" : "border-transparent text-mute"}`}
    >
      {label}
    </Link>
  );
  return (
    <div className="mx-auto max-w-xl px-4">
      <header className="pt-3">
        <div className="flex items-center justify-between">
          <Link href="/today" className="flex min-h-12 items-center font-display text-3xl font-semibold leading-none">SpotterAI</Link>
          <Link
            href="/profile"
            aria-label="Profile"
            aria-current={tab === "profile" ? "page" : undefined}
            className={`flex size-12 items-center justify-center rounded-full border-2 bg-card font-display text-2xl leading-none ${tab === "profile" ? "border-red" : "border-ink"}`}
          >
            <span aria-hidden className="pt-1">{[...user.firstName][0]?.toUpperCase()}</span>
          </Link>
        </div>
        <nav aria-label="Main" className="-mx-3 flex">
          {item("/today", "Today", tab === "today")}
          {item("/plan", "Workout Plan", tab === "plan")}
          {item("/diet", "Diet Plan", tab === "diet")}
        </nav>
      </header>
      {user.isDemo && (
        <p className="mt-3 rounded-lg bg-yellow px-3 py-2 text-sm">
          Demo account with three weeks of sample data. Change anything you like, it&apos;s only yours.
        </p>
      )}
      <main className="py-5">{children}</main>
    </div>
  );
}
