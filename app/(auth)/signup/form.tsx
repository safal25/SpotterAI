"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { passwordProblem } from "@/lib/profile";

const usernameProblem = (u: string) =>
  u.length < 3 ? "Use at least 3 characters" : /^[a-zA-Z0-9_.]+$/.test(u) ? null : "Use only letters, numbers, dots and underscores";

export function SignupForm() {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const get = (k: string) => String(form.get(k) ?? "").trim();
    const password = String(form.get("password") ?? "");
    const found: Record<string, string> = {};
    const name = usernameProblem(get("username"));
    const pass = passwordProblem(password);
    if (name) found.username = name;
    if (pass) found.password = pass;
    if (get("phone") && !/^\+?[\d\s-]{8,16}$/.test(get("phone"))) found.phone = "Enter a valid number, or leave it empty";
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    const res = await authClient.signUp
      .email({
        name: `${get("firstName")} ${get("lastName")}`,
        firstName: get("firstName"),
        lastName: get("lastName"),
        email: get("email"),
        username: get("username"),
        password,
        ...(get("phone") ? { phone: get("phone") } : {}),
      })
      .catch(() => null);
    if (res && !res.error) return router.push("/onboarding");
    setBusy(false);
    const code = res?.error?.code ?? "";
    if (code.startsWith("USERNAME_IS_ALREADY")) setErrors({ username: "That username is taken. Try another." });
    else if (code.startsWith("USER_ALREADY_EXISTS")) setErrors({ email: "This email already has an account. Log in instead." });
    else setErrors({ form: res?.error?.message ?? "We couldn't reach Spotter. Check your connection and try again." });
  }

  const input = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement>, hint?: string) => (
    <div className="grid gap-1">
      <label htmlFor={name} className="font-bold">{label}</label>
      <input
        id={name}
        name={name}
        className="field"
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] || hint ? `${name}-note` : undefined}
        {...props}
      />
      {errors[name] ? (
        <p id={`${name}-note`} role="alert" className="text-red">{errors[name]}</p>
      ) : (
        hint && <p id={`${name}-note`} className="text-sm text-mute">{hint}</p>
      )}
    </div>
  );

  return (
    <form onSubmit={submit} className="mt-6 grid gap-4">
      <div className="grid grid-cols-2 gap-3">
        {input("firstName", "First name", { required: true, autoComplete: "given-name", maxLength: 60 })}
        {input("lastName", "Last name", { required: true, autoComplete: "family-name", maxLength: 60 })}
      </div>
      {input("email", "Email", { type: "email", required: true, autoComplete: "email" })}
      {input("phone", "Phone (optional)", { type: "tel", autoComplete: "tel" })}
      {input("username", "Username", { required: true, autoComplete: "username", autoCapitalize: "none", maxLength: 30 })}
      {input("password", "Password", { type: "password", required: true, autoComplete: "new-password" }, "At least 8 characters, with a letter, a number and a special character.")}
      {errors.form && <p role="alert" className="text-red">{errors.form}</p>}
      <button disabled={busy} className="btn bg-ink text-white hover:bg-black">{busy ? "Creating your account…" : "Sign up"}</button>
    </form>
  );
}
