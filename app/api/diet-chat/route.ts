import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, dietMessages, dietPlans, profiles } from "@/db";
import { withUser } from "@/lib/api";
import { withAllergy } from "@/lib/diet/answers";
import { dietChat } from "@/lib/diet/chat";
import { getDiet, getDietMessages, getEater } from "@/lib/diet/store";
import { UserError } from "@/lib/store";

export const maxDuration = 120;
const body = z.object({ message: z.string().trim().min(1).max(600) });

export const POST = (req: Request) =>
  withUser("The coach isn't reachable right now. You can still swap dishes with the buttons.", async (userId) => {
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new UserError("Type a message of up to 600 characters.");
    const [plan, who] = await Promise.all([getDiet(userId, "draft"), getEater(userId)]);
    if (!plan || !who?.eater) throw new UserError("There's no draft plan to talk about. Refresh the page.");
    const history = (await getDietMessages(plan.id)).slice(-8).map(({ role, content }) => ({ role, content }));
    const said = { role: "user" as const, content: parsed.data.message };
    const result = await dietChat(userId, plan.content, who.eater, [...history, said]);
    const now = Date.now();
    await db.transaction(async (tx) => {
      if (result.changes.length) await tx.update(dietPlans).set({ content: result.plan }).where(eq(dietPlans.id, plan.id));
      // An allergy outlives this plan, so it's saved with their answers.
      if (result.allergicTo.length) await tx.update(profiles).set(withAllergy(who.profile, who.profile.dietPrefs!, result.allergicTo)).where(eq(profiles.userId, userId));
      await tx.insert(dietMessages).values([
        { planId: plan.id, ...said, createdAt: new Date(now) },
        { planId: plan.id, role: "assistant", content: result.reply, changes: result.changes, createdAt: new Date(now + 1) },
      ]);
    });
    return Response.json({ reply: result.reply, changes: result.changes });
  });
