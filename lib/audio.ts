import "server-only";
import { transcribe } from "./sarvam";
import { UserError } from "./store";

const MAX_BYTES = 4_000_000;

/** Checks an uploaded recording and turns it into words. */
export async function heardAudio(userId: string, audio: FormDataEntryValue | null, keyterms: string[]): Promise<string> {
  if (!(audio instanceof Blob) || audio.size < 1000) throw new UserError("That was too short to hear. Hold the button while you talk.");
  if (audio.size > MAX_BYTES) throw new UserError("That recording is too long. Keep it under 30 seconds.");
  const ext = audio.type.includes("mp4") ? "m4a" : audio.type.includes("ogg") ? "ogg" : audio.type.includes("wav") ? "wav" : "webm";
  const transcript = await transcribe(userId, audio, `log.${ext}`, keyterms);
  if (!transcript) throw new UserError("We couldn't hear any words. Try again a little closer to the phone.");
  return transcript;
}
