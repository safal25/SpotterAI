const WAITS_MS = [1000, 2000, 4000];
const BUSY = new Set([429, 503]);

const dropped = (e: unknown) => e instanceof Error && /fetch failed|ECONNRESET|socket hang up/i.test(e.message);

type Failure = { statusCode?: number; rawResponse?: { headers?: { get(name: string): string | null } } };

/**
 * Tries again when the server says it is busy, never past `patienceMs`, and once when the
 * connection drops before any reply. Timeouts and real errors are not retried.
 * Sarvam allows 60 chat calls a minute on our plan. When refusing, it usually asks for a wait under 10 seconds.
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
      const wait = Math.max(WAITS_MS[i], asked) + Math.random() * 0.4 * WAITS_MS[i];
      if (waited + wait > patienceMs) throw e;
      waited += wait;
      await sleep(wait);
    }
  }
}

type Try<T> = { result: T } | { error: unknown };

/**
 * Runs something slow and unreliable up to twice, and returns the better result (lowest score, 0 is good).
 * The second try starts when the first isn't good, fails in a way worth trying again, or takes longer than `afterMs`.
 */
export async function bestOfTwo<T>(
  run: (attempt: 1 | 2) => Promise<T>,
  { score, afterMs, tryAgain }: { score: (result: T) => number; afterMs: number; tryAgain: (error: unknown) => boolean },
): Promise<T> {
  const start = (attempt: 1 | 2): Promise<Try<T>> => run(attempt).then((result) => ({ result }), (error) => ({ error }));
  const good = (t: Try<T>) => "result" in t && score(t.result) === 0;

  const first = start(1);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const early = await Promise.race([first, new Promise<null>((r) => { timer = setTimeout(() => r(null), afterMs); })]);
  clearTimeout(timer);
  if (early && "result" in early && good(early)) return early.result;
  if (early && "error" in early && !tryAgain(early.error)) throw early.error;

  const tries = [first, start(2)];
  const winner = await Promise.any(tries.map((p) => p.then((t) => (good(t) ? t : Promise.reject(t))))).catch(() => null);
  const results = (winner ? [winner] : await Promise.all(tries)).flatMap((t) => ("result" in t ? [t.result] : []));
  if (results.length) return results.reduce((a, b) => (score(b) < score(a) ? b : a));
  throw ((await first) as { error: unknown }).error;
}
