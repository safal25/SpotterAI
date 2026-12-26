import type { Metadata } from "next";
import Link from "next/link";
import { SignupForm } from "./form";

export const metadata: Metadata = { title: "Sign up" };

export default function Signup() {
  return (
    <>
      <h1 className="font-display text-5xl font-semibold leading-none">Sign up</h1>
      <SignupForm />
      <p className="mt-6">
        Have an account? <Link href="/login" className="font-bold underline underline-offset-4">Log in</Link>
      </p>
    </>
  );
}
