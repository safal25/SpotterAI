import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, planMessages, plans } from "@/db";
import { withUser } from "@/lib/api";
import { reviewChat } from "@/lib/plan/chat";
import { getMessages, getPlan, getProfile, UserError } from "@/lib/store";

export const maxDuration = 120;
const body = z.object({ message: z.string().trim().min(1).max(600) });

export const POST = (req: Request) =>
  withUser("The coach isn't reachable right now. You can still swap exercises with the buttons.", async (userId) => {
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new UserError("Type a message of up to 600 characters.");
    const [plan, profile] = await Promise.all([getPlan(userId, "draft"), getProfile(userId)]);
    if (!plan || !profile) throw new UserError("There's no draft plan to talk about. Refresh the page.");
    const history = (await getMessages(plan.id)).slice(-8).map(({ role, content }) => ({ role, content }));
    const said = { role: "user" as const, content: parsed.data.message };
    const result = await reviewChat(userId, plan.content, profile, [...history, said]);
    const now = Date.now();
    await db.transaction(async (tx) => {
      if (result.changes.length) await tx.update(plans).set({ content: result.plan }).where(eq(plans.id, plan.id));
      await tx.insert(planMessages).values([
        { planId: plan.id, ...said, createdAt: new Date(now) },
        { planId: plan.id, role: "assistant", content: result.reply, changes: result.changes, createdAt: new Date(now + 1) },
      ]);
    });
    return Response.json({ reply: result.reply, changes: result.changes });
  });
