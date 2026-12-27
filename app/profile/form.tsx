"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TextField } from "@/components/text-field";
import { saveAccount } from "@/lib/actions";
import { accountSchema, type Account } from "@/lib/profile";

export function AccountForm({ saved, demo }: { saved: Account; demo: boolean }) {
  const router = useRouter();
  const [errors, setErrors] = useState<Partial<Record<keyof Account | "form", string>>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const input = { email: saved.email, ...Object.fromEntries(new FormData(e.currentTarget)) };
    setDone(false);
    const parsed = accountSchema.safeParse(input);
    setErrors(parsed.success ? {} : Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message]).reverse()));
    if (!parsed.success) return;
    setBusy(true);
    const res = await saveAccount(parsed.data).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setErrors({ form: res?.error ?? "We couldn't reach SpotterAI. Check your connection and try again." });
    setDone(true);
    router.refresh();
  }

  return (
    <form onSubmit={submit} onChange={() => setDone(false)} noValidate className="mt-4 grid gap-4">
      <div className="grid grid-cols-2 gap-3">
        <TextField name="firstName" label="First name" defaultValue={saved.firstName} error={errors.firstName} autoComplete="given-name" maxLength={60} />
        <TextField name="lastName" label="Last name" defaultValue={saved.lastName} error={errors.lastName} autoComplete="family-name" maxLength={60} />
      </div>
      {!demo && <TextField name="email" label="Email" type="email" defaultValue={saved.email} error={errors.email} autoComplete="email" />}
      <TextField name="phone" label="Phone (optional)" type="tel" defaultValue={saved.phone} error={errors.phone} autoComplete="tel" />
      {errors.form && <p role="alert" className="text-red">{errors.form}</p>}
      <button disabled={busy} className="btn bg-ink text-white hover:bg-black">{busy ? "Saving…" : "Save"}</button>
      <p role="status" className="text-center font-bold text-green empty:hidden">{done ? "Your details are saved." : ""}</p>
    </form>
  );
}
