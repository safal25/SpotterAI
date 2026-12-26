import { eq } from "drizzle-orm";
import { db, user } from "@/db";

process.env.AI_CALLS_PER_DAY ??= "500";

/** Runs a check as a temporary user, and removes that user afterwards. */
export async function withTempUser(run: (userId: string) => Promise<boolean>) {
  const id = `eval-${crypto.randomUUID()}`;
  await db.insert(user).values({ id, name: "Eval", firstName: "Eval", lastName: "User", email: `${id}@example.com` });
  let passed = false;
  try {
    passed = await run(id);
  } finally {
    await db.delete(user).where(eq(user.id, id));
  }
  process.exit(passed ? 0 : 1);
}

/** Starts one case every `gapMs`, because Sarvam allows about one call a second after a short burst. */
export const paced = <T, R>(cases: T[], gapMs: number, run: (c: T) => Promise<R>) =>
  Promise.all(cases.map((c, i) => new Promise((r) => setTimeout(r, i * gapMs)).then(() => run(c))));
