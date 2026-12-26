import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./form";

export const metadata: Metadata = { title: "Log in" };

export default function Login() {
  return (
    <>
      <h1 className="font-display text-5xl font-semibold leading-none">Log in</h1>
      <LoginForm />
      <p className="mt-6">
        New here? <Link href="/signup" className="font-bold underline underline-offset-4">Sign up</Link>
      </p>
    </>
  );
}
