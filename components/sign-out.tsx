"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function SignOut() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      className="min-h-12 cursor-pointer px-1 text-mute underline underline-offset-4 disabled:opacity-50"
      onClick={async () => {
        setBusy(true);
        await authClient.signOut().catch(() => null);
        router.push("/");
        router.refresh();
      }}
    >
      Log out
    </button>
  );
}
