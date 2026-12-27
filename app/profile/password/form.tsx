"use client";
import { useState } from "react";
import { TextField } from "@/components/text-field";
import { authClient } from "@/lib/auth-client";
import { PASSWORD_HINT, passwordProblem, SAME_PASSWORD } from "@/lib/profile";

export function PasswordForm({ username }: { username: string }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const [old, next, again] = ["oldPassword", "newPassword", "confirmPassword"].map((k) => String(data.get(k) ?? ""));
    const found: Record<string, string> = {};
    const problem = passwordProblem(next) ?? (next === old ? SAME_PASSWORD : null);
    if (!old) found.oldPassword = "Enter your old password";
    if (problem) found.newPassword = problem;
    if (next !== again) found.confirmPassword = "The passwords don't match";
    setDone(false);
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    const res = await authClient.changePassword({ currentPassword: old, newPassword: next, revokeOtherSessions: true }).catch(() => null);
    setBusy(false);
    if (res && !res.error) {
      form.reset();
      return setDone(true);
    }
    if (res?.error?.code === "INVALID_PASSWORD") setErrors({ oldPassword: "Your old password isn't right" });
    else if (res?.error?.status === 429) setErrors({ form: "Too many tries. Wait a minute, then try again." });
    else if (res?.error?.status === 401) setErrors({ form: "You've been logged out. Log in again to change your password." });
    else setErrors({ form: res?.error?.message || "We couldn't reach SpotterAI. Check your connection and try again." });
  }

  return (
    <form onSubmit={submit} onChange={() => setDone(false)} noValidate className="grid gap-4">
      {/* Tells password managers which login to update */}
      <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
      <TextField name="oldPassword" label="Old password" type="password" autoComplete="current-password" error={errors.oldPassword} />
      <TextField name="newPassword" label="New password" type="password" autoComplete="new-password" error={errors.newPassword} hint={PASSWORD_HINT} />
      <TextField name="confirmPassword" label="Confirm new password" type="password" autoComplete="new-password" error={errors.confirmPassword} />
      {errors.form && <p role="alert" className="text-red">{errors.form}</p>}
      <button disabled={busy} className="btn bg-ink text-white hover:bg-black">{busy ? "Changing…" : "Change password"}</button>
      <p role="status" className="text-center font-bold text-green empty:hidden">{done ? "Password changed. Your other devices are logged out." : ""}</p>
    </form>
  );
}
