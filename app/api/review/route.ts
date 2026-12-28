import { z } from "zod";
import { withUser } from "@/lib/api";
import { EFFORTS, type Effort } from "@/lib/coach/answers";
import { AREAS, type Area } from "@/lib/profile";
import { reviewWorkout } from "@/lib/reviews";
import { UserError } from "@/lib/store";

export const maxDuration = 60;
const body = z.object({
  workoutId: z.uuid(),
  answers: z.object({
    effort: z.enum(Object.keys(EFFORTS) as [Effort, ...Effort[]]).nullable(),
    sore: z.array(z.enum(Object.keys(AREAS) as [Area, ...Area[]])).max(8).transform((a) => [...new Set(a)]),
    elsewhere: z.boolean(),
    redFlag: z.boolean(),
  }),
});

export const POST = (req: Request) =>
  withUser("We couldn't review your workout just now. Try again in a minute.", async (userId) => {
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new UserError("Refresh the page and try again.");
    return Response.json(await reviewWorkout(userId, parsed.data.workoutId, parsed.data.answers));
  });
