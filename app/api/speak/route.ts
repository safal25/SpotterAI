import { z } from "zod";
import { withUser } from "@/lib/api";
import { speak } from "@/lib/sarvam";
import { UserError } from "@/lib/store";

export const maxDuration = 30;
const body = z.object({ text: z.string().trim().min(1).max(600) });

export const POST = (req: Request) =>
  withUser("The spoken reply isn't available right now.", async (userId) => {
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new UserError("There's nothing to say.");
    const audio = await speak(userId, parsed.data.text);
    return new Response(new Uint8Array(audio), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  });
