const WAITS_MS = [1000, 2000, 4000];
const BUSY = new Set([429, 503]);

const dropped = (e: unknown) => e instanceof Error && /fetch failed|ECONNRESET|socket hang up/i.test(e.message);

type Failure = { statusCode?: number; rawResponse?: { headers?: { get(name: string): string | null } } };

/**
 * Tries again when the server says it is busy, never past `patienceMs`, and once when the
 * connection drops before any reply. Timeouts and real errors are not retried.
 * Sarvam allows about 10 calls at once and then one a second, so short waits are enough.
 */
export async function retryWhenBusy<T>(
  run: () => Promise<T>,
  patienceMs: number,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<T> {
  let waited = 0;
  let reconnected = false;
  for (let i = 0; ; i++) {
    try {
      return await run();
    } catch (e) {
      const { statusCode, rawResponse } = (e ?? {}) as Failure;
      if (!statusCode && dropped(e) && !reconnected) {
        reconnected = true;
        await sleep(300);
        continue;
      }
      if (!statusCode || !BUSY.has(statusCode) || i >= WAITS_MS.length) throw e;
      const asked = Number(rawResponse?.headers?.get("retry-after") ?? 0) * 1000 || 0;
      // Spread retries out so calls refused together don't all come back together.
      const wait = Math.max(WAITS_MS[i], asked) * (1 + Math.random() * 0.4);
      if (waited + wait > patienceMs) throw e;
      waited += wait;
      await sleep(wait);
    }
  }
}
