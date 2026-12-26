import "server-only";
import { getSession } from "./auth";
import { SarvamError } from "./sarvam";
import { UserError } from "./store";

const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Wraps a JSON route: signed-in users only, with readable errors. */
export async function withUser(busy: string, run: (userId: string) => Promise<Response>): Promise<Response> {
  const session = await getSession();
  if (!session) return fail(401, "Your session ended. Log in again.");
  try {
    return await run(session.user.id);
  } catch (e) {
    if (e instanceof UserError) return fail(400, e.message);
    if (e instanceof SarvamError) return fail(e.kind === "limit" ? 429 : 503, e.kind === "limit" ? e.message : busy);
    console.error(e);
    return fail(500, busy);
  }
}
