import Link from "next/link";
import { SignOut } from "./sign-out";

type Props = { user: { firstName: string; isDemo?: boolean | null }; tab: "today" | "plan"; children: React.ReactNode };

export function Shell({ user, tab, children }: Props) {
  const item = (to: string, label: string, on: boolean) => (
    <Link
      href={to}
      aria-current={on ? "page" : undefined}
      className={`flex min-h-12 items-center border-b-4 px-3 font-display text-2xl leading-none ${on ? "border-red" : "border-transparent text-mute"}`}
    >
      {label}
    </Link>
  );
  return (
    <div className="mx-auto max-w-xl px-4">
      <header className="flex items-center justify-between gap-3 pt-3">
        <nav aria-label="Main" className="-ml-3 flex">
          {item("/today", "Today", tab === "today")}
          {item("/plan", "Plan", tab === "plan")}
        </nav>
        <SignOut />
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
