import "server-only";
import { z } from "zod";
import { UserError } from "./store";

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

/** Turns expected problems into messages, and hides unexpected ones. */
export async function attempt<T extends object>(run: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, ...(await run()) };
  } catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.message };
    if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Check what you entered." };
    console.error(e);
    return { ok: false, error: "That didn't save. Check your connection and try again." };
  }
}
