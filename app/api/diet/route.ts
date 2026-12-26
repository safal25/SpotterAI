import { db, dietPlans } from "@/db";
import { withUser } from "@/lib/api";
import { generateDiet } from "@/lib/diet/generate";
import { getDiet, getEater } from "@/lib/diet/store";
import { validateDiet } from "@/lib/diet/validate";
import { UserError } from "@/lib/store";

export const maxDuration = 120;

export const POST = () =>
  withUser("Your diet plan didn't finish. Try again.", async (userId) => {
    if (await getDiet(userId, "draft")) return Response.json({ ok: true });
    const eater = (await getEater(userId))?.eater;
    if (!eater) throw new UserError("Answer the questions first, then we can build your diet plan.");
    const content = await generateDiet(userId, eater);
    // Answers can change in another tab while this builds, so check against the latest ones.
    const now = (await getEater(userId))?.eater;
    if (!now || validateDiet(content, now).length) throw new UserError("Your answers changed while we were building. Try again.");
    await db.insert(dietPlans).values({ userId, status: "draft", content }).onConflictDoNothing();
    return Response.json({ ok: true });
  });
