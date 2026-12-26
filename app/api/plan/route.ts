import { db, plans } from "@/db";
import { withUser } from "@/lib/api";
import { today, weekdayOf } from "@/lib/dates";
import { generatePlan } from "@/lib/plan/generate";
import { getPlan, getProfile, UserError } from "@/lib/store";

export const maxDuration = 120;

export const POST = () =>
  withUser("Your plan didn't finish. Try again.", async (userId) => {
    if (await getPlan(userId, "draft")) return Response.json({ ok: true });
    const profile = await getProfile(userId);
    if (!profile) throw new UserError("Answer the questions first, then we can build your plan.");
    const content = await generatePlan(userId, profile, weekdayOf(today()));
    // Two tabs can ask at once. The first plan saved wins.
    await db.insert(plans).values({ userId, status: "draft", content }).onConflictDoNothing();
    return Response.json({ ok: true });
  });
