"use client";
import { useFormStatus } from "react-dom";

export function Submit({ children, busy, className }: { children: React.ReactNode; busy: string; className: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? busy : children}
    </button>
  );
}
