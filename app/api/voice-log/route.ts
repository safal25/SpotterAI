import { withUser } from "@/lib/api";
import { isDate } from "@/lib/dates";
import { transcribe } from "@/lib/sarvam";
import { loggableSlot, UserError } from "@/lib/store";
import { parseLog } from "@/lib/voice/parse-log";

export const maxDuration = 60;
const MAX_BYTES = 4_000_000;

export const POST = (req: Request) =>
  withUser("Voice logging isn't working right now. You can still tap to log your sets.", async (userId) => {
    const form = await req.formData();
    const date = form.get("scheduledFor");
    if (!isDate(date)) throw new UserError("Refresh the page and try again.");
    const { day } = await loggableSlot(userId, date);

    const typed = form.get("text");
    const audio = form.get("audio");
    let transcript = typeof typed === "string" ? typed.trim() : "";
    if (!transcript) {
      if (!(audio instanceof Blob) || audio.size < 1000) throw new UserError("That was too short to hear. Hold the button while you talk.");
      if (audio.size > MAX_BYTES) throw new UserError("That recording is too long. Keep it under 30 seconds.");
      const ext = audio.type.includes("mp4") ? "m4a" : audio.type.includes("ogg") ? "ogg" : audio.type.includes("wav") ? "wav" : "webm";
      transcript = await transcribe(userId, audio, `log.${ext}`, day.exercises.map((e) => e.name));
    }
    if (!transcript) throw new UserError("We couldn't hear any words. Try again a little closer to the phone.");
    return Response.json({ transcript, ...(await parseLog(userId, transcript, day.exercises)) });
  });
