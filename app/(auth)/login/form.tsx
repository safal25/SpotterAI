"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    const res = await authClient.signIn
      .username({ username: String(form.get("username")).trim(), password: String(form.get("password")) })
      .catch(() => null);
    if (res && !res.error) return router.push("/");
    setBusy(false);
    if (!res || !res.error?.status) setError("We couldn't reach SpotterAI. Check your connection and try again.");
    else if (res.error.status === 429) setError("Too many tries. Wait a minute, then try again.");
    else setError("That username and password don't match.");
  }

  return (
    <form onSubmit={submit} className="mt-6 grid gap-4">
      <label className="grid gap-1 font-bold">
        Username
        <input name="username" required autoComplete="username" autoCapitalize="none" className="field font-normal" />
      </label>
      <label className="grid gap-1 font-bold">
        Password
        <input name="password" type="password" required autoComplete="current-password" className="field font-normal" />
      </label>
      {error && <p role="alert" className="text-red">{error}</p>}
      <button disabled={busy} className="btn bg-ink text-white hover:bg-black">{busy ? "Logging in…" : "Log in"}</button>
    </form>
  );
}
