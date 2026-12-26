import "server-only";
import { sql } from "drizzle-orm";
import { SarvamAIClient, type SarvamAI } from "sarvamai";
import { z } from "zod";
import { aiUsage, db } from "@/db";
import { today } from "./dates";
import { retryWhenBusy } from "./retry";

/** Every Sarvam call goes through this file. */
export class SarvamError extends Error {
  constructor(
    message: string,
    readonly kind: "limit" | "unavailable",
  ) {
    super(message);
  }
}

const DAILY_CALLS = Number(process.env.AI_CALLS_PER_DAY ?? 120);
/** The lowest Sarvam tier caps a reply at 4,096 tokens, reasoning included. */
const MAX_TOKENS = 4096;

let client: SarvamAIClient | undefined;
const sarvam = () => {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new SarvamError("SARVAM_API_KEY is not set", "unavailable");
  // SARVAM_BASE_URL points at a stand-in server during tests.
  return (client ??= new SarvamAIClient({ apiSubscriptionKey: key, ...(process.env.SARVAM_BASE_URL ? { baseUrl: process.env.SARVAM_BASE_URL } : {}) }));
};

/** Counts calls before making them, and refuses once the day's limit is used up. */
async function spend(userId: string, calls = 1) {
  const [row] = await db
    .insert(aiUsage)
    .values({ userId, day: today(), calls })
    .onConflictDoUpdate({ target: [aiUsage.userId, aiUsage.day], set: { calls: sql`${aiUsage.calls} + ${calls}` } })
    .returning({ calls: aiUsage.calls });
  if (row.calls > DAILY_CALLS)
    throw new SarvamError("You've used today's coach requests. Logging by tap still works.", "limit");
}

async function guarded<T>(what: string, run: () => Promise<T>, patienceMs = 6000): Promise<T> {
  try {
    return await retryWhenBusy(run, patienceMs);
  } catch (e) {
    if (e instanceof SarvamError) throw e;
    console.error(`Sarvam ${what} failed:`, e instanceof Error ? e.message.replace(/\s+/g, " ").slice(0, 300) : e);
    throw new SarvamError(`Sarvam ${what} failed`, "unavailable");
  }
}

export type Message = SarvamAI.ChatCompletionRequestMessage;
export type Tool = SarvamAI.ChatCompletionTool;

type ChatInput = {
  userId: string;
  messages: Message[];
  /** false turns reasoning off, for quick extraction work */
  think: boolean;
  tools?: Tool[];
  schema?: { name: string; shape: z.ZodType };
  timeoutSec?: number;
  maxTokens?: number;
  /** How long to keep retrying while Sarvam is busy */
  patienceMs?: number;
};

async function chat({ userId, messages, think, tools, schema, timeoutSec = 30, maxTokens = MAX_TOKENS, patienceMs }: ChatInput) {
  await spend(userId);
  return guarded("chat", async () => {
    const res = await sarvam().chat.completionsV2(
      {
        model: "sarvam-105b",
        messages,
        max_tokens: maxTokens,
        temperature: think ? 0.5 : 0,
        // The docs turn reasoning off with null, which the SDK's types leave out.
        reasoning_effort: (think ? "low" : null) as SarvamAI.ReasoningEffort,
        ...(tools ? { tools, tool_choice: "auto" as const } : {}),
        ...(schema
          ? {
              response_format: {
                type: "json_schema" as const,
                json_schema: {
                  name: schema.name,
                  strict: true,
                  schema: z.toJSONSchema(schema.shape, { target: "draft-7" }) as Record<string, unknown>,
                },
              },
            }
          : {}),
        stream: false,
      },
      { timeoutInSeconds: timeoutSec, maxRetries: 0 },
    );
    const choice = res.choices[0];
    if (!choice) throw new Error("empty response");
    return choice;
  }, patienceMs);
}

/** Asks for JSON and checks it against the schema before returning it. */
export async function askJson<T extends z.ZodType>(
  input: Omit<ChatInput, "tools" | "schema"> & { name: string; shape: T },
): Promise<z.infer<T>> {
  const { name, shape, ...rest } = input;
  const ask = async () => {
    const { message, finish_reason } = await chat({ ...rest, schema: { name, shape } });
    try {
      return shape.safeParse(JSON.parse(message.content ?? ""));
    } catch {
      return { success: false as const, error: new Error(`invalid JSON, finish reason ${finish_reason}`) };
    }
  };
  // The model occasionally returns a broken reply. A second try nearly always works.
  let reply = await ask();
  if (!reply.success) reply = await ask();
  if (reply.success) return reply.data;
  console.error(`Sarvam ${name} reply was unusable:`, reply.error.message.slice(0, 300));
  throw new SarvamError("Sarvam returned an unusable reply", "unavailable");
}

export async function askWithTools(input: Omit<ChatInput, "schema" | "tools"> & { tools: Tool[] }) {
  return (await chat(input)).message;
}

/** Speech to text for up to 30 seconds of audio. */
export async function transcribe(userId: string, audio: Blob, filename: string, keyterms: string[]) {
  await spend(userId);
  return guarded("speech to text", async () => {
    const res = await sarvam().speechToText.transcribe(
      {
        file: { data: Buffer.from(await audio.arrayBuffer()), filename, contentType: audio.type.split(";")[0] },
        model: "saaras:v4",
        mode: "codemix",
        language_code: "unknown",
        keyterms,
      },
      { timeoutInSeconds: 20, maxRetries: 0 },
    );
    return res.transcript.trim();
  });
}

/** Text to speech. Returns MP3 bytes. */
export async function speak(userId: string, text: string) {
  await spend(userId);
  return guarded("text to speech", async () => {
    const res = await sarvam().textToSpeech.convert(
      { text: text.slice(0, 600), language_code: "en-IN", model: "bulbul:v4-flash", speaker: "ishita_enhi_companion", output_audio_codec: "mp3" },
      { timeoutInSeconds: 15, maxRetries: 0 },
    );
    return Buffer.from(res.audios.join(""), "base64");
  });
}
