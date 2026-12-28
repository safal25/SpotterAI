import { withUser } from "@/lib/api";
import { heardAudio } from "@/lib/audio";
import { isDate } from "@/lib/dates";
import { expectedFor, loggableSlot, UserError } from "@/lib/store";
import { fixSoundAlikes } from "@/lib/voice/entries";
import { parseLog } from "@/lib/voice/parse-log";

export const maxDuration = 120;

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
    if (typeof text !== "string" || !text.trim())
      return Response.json({ transcript: await heardAudio(userId, form.get("audio"), day.exercises.map((e) => e.name)) });

    const transcript = text.trim().slice(0, 1500);
    const [parsed, expected] = await Promise.all([parseLog(userId, transcript, day.exercises), expectedFor(userId, day)]);
    // Typed text says exactly what was meant, so only speech gets corrected.
    const fixed = form.get("spoken") === "1" ? fixSoundAlikes(parsed.entries, expected) : { entries: parsed.entries, notes: [] };
    return Response.json({ transcript, entries: fixed.entries, unclear: parsed.unclear, notes: [...fixed.notes, ...parsed.notes] });
  });
