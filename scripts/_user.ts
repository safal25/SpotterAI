import { eq } from "drizzle-orm";
import { db, user } from "@/db";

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
