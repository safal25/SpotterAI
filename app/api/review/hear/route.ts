import { withUser } from "@/lib/api";
import { heardAudio } from "@/lib/audio";
import { readFeedback } from "@/lib/coach/feedback";

export const maxDuration = 60;

/** Two steps, like voice logging: a recording returns its words, then the words return the answers. Neither is saved. */
export const POST = (req: Request) =>
  withUser("Voice isn't working right now. You can still tap your answers.", async (userId) => {
    const form = await req.formData();
    const text = form.get("text");
    if (typeof text !== "string" || !text.trim()) return Response.json({ transcript: await heardAudio(userId, form.get("audio"), ["knee", "shoulder", "wrist", "lower back", "ghutna", "kandha", "kamar"]) });
    const said = text.trim().slice(0, 1500);
    return Response.json({ transcript: said, ...(await readFeedback(userId, said)) });
  });
