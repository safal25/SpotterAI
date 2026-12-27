"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TextField } from "@/components/text-field";
import { authClient } from "@/lib/auth-client";
import { accountSchema, PASSWORD_HINT, passwordProblem } from "@/lib/profile";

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
    if (password !== String(form.get("confirmPassword") ?? "")) found.confirmPassword = "The passwords don't match";
    const phone = accountSchema.shape.phone.safeParse(get("phone"));
    if (!phone.success) found.phone = phone.error.issues[0].message;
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
    else setErrors({ form: res?.error?.message ?? "We couldn't reach SpotterAI. Check your connection and try again." });
  }

  const input = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement>, hint?: string) => (
    <TextField name={name} label={label} error={errors[name]} hint={hint} {...props} />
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
      {input("password", "Password", { type: "password", required: true, autoComplete: "new-password" }, PASSWORD_HINT)}
      {input("confirmPassword", "Confirm password", { type: "password", required: true, autoComplete: "new-password" })}
      {errors.form && <p role="alert" className="text-red">{errors.form}</p>}
      <button disabled={busy} className="btn bg-ink text-white hover:bg-black">{busy ? "Creating your account…" : "Sign up"}</button>
    </form>
  );
}
