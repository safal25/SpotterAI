import { withUser } from "@/lib/api";
import { isDate } from "@/lib/dates";
import { transcribe } from "@/lib/sarvam";
import { expectedFor, loggableSlot, UserError } from "@/lib/store";
import { fixSoundAlikes } from "@/lib/voice/entries";
import { parseLog } from "@/lib/voice/parse-log";

export const maxDuration = 120;
const MAX_BYTES = 4_000_000;

/**
 * Two steps, so people see their own words while the sets are worked out:
 * a recording returns its transcript, then the transcript (or typed text) returns the sets.
 */
export const POST = (req: Request) =>
  withUser("Voice logging isn't working right now. You can still tap to log your sets.", async (userId) => {
    const form = await req.formData();
    const date = form.get("scheduledFor");
    if (!isDate(date)) throw new UserError("Refresh the page and try again.");
    const { day } = await loggableSlot(userId, date);

    const text = form.get("text");
    const audio = form.get("audio");
    if (typeof text !== "string" || !text.trim()) {
      if (!(audio instanceof Blob) || audio.size < 1000) throw new UserError("That was too short to hear. Hold the button while you talk.");
      if (audio.size > MAX_BYTES) throw new UserError("That recording is too long. Keep it under 30 seconds.");
      const ext = audio.type.includes("mp4") ? "m4a" : audio.type.includes("ogg") ? "ogg" : audio.type.includes("wav") ? "wav" : "webm";
      const transcript = await transcribe(userId, audio, `log.${ext}`, day.exercises.map((e) => e.name));
      if (!transcript) throw new UserError("We couldn't hear any words. Try again a little closer to the phone.");
      return Response.json({ transcript });
    }

    const transcript = text.trim().slice(0, 1500);
    const [parsed, expected] = await Promise.all([parseLog(userId, transcript, day.exercises), expectedFor(userId, day)]);
    // Typed text says exactly what was meant, so only speech gets corrected.
    const fixed = form.get("spoken") === "1" ? fixSoundAlikes(parsed.entries, expected) : { entries: parsed.entries, notes: [] };
    return Response.json({ transcript, entries: fixed.entries, unclear: parsed.unclear, notes: [...fixed.notes, ...parsed.notes] });
  });
