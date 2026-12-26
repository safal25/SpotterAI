import type { Parsed } from "./entries";

/** Number words in English, romanised Hindi and Devanagari. Speech to text mostly writes digits, so this covers the common ones. */
const WORDS = new Map<string, number>(
  Object.entries({
    1: "one once single ek एक", 2: "two twice double do दो", 3: "three teen tin तीन", 4: "four char chaar चार", 5: "five paanch panch पांच पाँच",
    6: "six che chhe chhah छह छः छे", 7: "seven saat sat सात", 8: "eight aath aat आठ", 9: "nine nau नौ", 10: "ten das dus दस",
    11: "eleven gyarah ग्यारह", 12: "twelve barah baarah बारह", 13: "thirteen terah तेरह", 14: "fourteen chaudah चौदह", 15: "fifteen pandrah पंद्रह पन्द्रह",
    16: "sixteen solah सोलह", 17: "seventeen satrah सत्रह", 18: "eighteen atharah अठारह", 19: "nineteen unnis उन्नीस", 20: "twenty bees bis बीस",
    22: "bais baais बाईस", 24: "chaubis चौबीस", 25: "pachees pachis पच्चीस", 30: "thirty tees tis तीस", 32: "battis बत्तीस", 35: "paintees paintis पैंतीस",
    40: "forty chalis chaalis चालीस", 45: "paintalis पैंतालीस", 50: "fifty pachas pachaas पचास", 55: "pachpan पचपन", 60: "sixty saath sath साठ",
    65: "paisath painsath पैंसठ", 70: "seventy sattar सत्तर", 75: "pachattar pachhattar पचहत्तर", 80: "eighty assi अस्सी", 85: "pachasi पचासी",
    90: "ninety nabbe नब्बे", 95: "pachanve पचानवे", 1.5: "dedh डेढ़", 2.5: "dhai ढाई",
  }).flatMap(([n, words]) => words.split(" ").map((w) => [w.normalize("NFC"), Number(n)] as const)),
);
const HUNDRED = new Set(["hundred", "sau", "सौ"]);
const HALF_MORE = new Set(["saadhe", "sadhe", "साढ़े"].map((w) => w.normalize("NFC")));
const ENGLISH_TENS = new Set(["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]);
/** Also ordinary words, so they count if the model used them but aren't missed if it didn't. */
const MAYBE = new Set(["one", "once", "single", "double", "twice", "do", "sat", "che", "char", "teen", "tin", "das", "bis"]);

type Said = { value: number; sure: boolean };

/** Every number in what was said, in order. */
export function numbersIn(said: string): Said[] {
  const latin = said.normalize("NFC").toLowerCase().replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966));
  const tokens = latin.match(/\d+(?:\.\d+)?|[\p{L}\p{M}]+/gu) ?? [];
  const out: Said[] = [];
  let joined = false; // the last token was part of a number
  tokens.forEach((t, i) => {
    const prev = tokens[i - 1] ?? "";
    const last = out.at(-1);
    let value = /^\d/.test(t) ? Number(t) : WORDS.get(t);
    if (HUNDRED.has(t)) {
      if (joined && last && last.value < 10) last.value *= 100;
      else out.push({ value: 100, sure: true });
      joined = true;
      return;
    }
    if (t === "half" && last) { last.value += 0.5; return; }
    if (value === undefined) { joined = false; return; }
    if (joined && last && ((ENGLISH_TENS.has(prev) && value < 10) || (HUNDRED.has(prev) && value < 100))) {
      last.value += value;
      last.sure = true;
      return;
    }
    if (prev === "point" && last) { last.value = Number(`${last.value}.${value}`); return; }
    if (HALF_MORE.has(prev)) value += 0.5;
    // "Set 2" can be a label and not a count.
    const label = (prev === "set" || prev === "सेट") && value <= 10;
    out.push({ value, sure: !MAYBE.has(t) && !label });
    joined = true;
  });
  return out;
}

export const mentionsNumber = (said: string) => numbersIn(said).length > 0;

export type Checked = {
  entries: Parsed["entries"];
  /** Phrases where the model gave a number that nobody said */
  doubtful: string[];
  /** Numbers that were said but left out */
  missed: number[];
};

/**
 * Holds the model's answer to what was actually said. It sometimes repeats a phrase or
 * invents a number, and a wrong weight would carry into the next target.
 */
export function checkAgainstSpeech(said: string, parsed: Parsed): Checked {
  const numbers = numbersIn(said);
  const pounds = /\b(lbs?|pounds?)\b|पाउंड|पौंड/i.test(said);
  // A less common number written as a word can't be checked.
  const canCheck = /[\d०-९]/.test(said);
  const count = (v: number) => numbers.filter((n) => n.value === v).length;
  const spent = new Map<string, number>();
  const entries: Parsed["entries"] = [];
  const doubtful: string[] = [];

  for (const raw of parsed.entries) {
    const e = { ...raw };
    const same = e.reps.length > 1 && e.reps.every((r) => r === e.reps[0]);
    // "3 sets of 8" sometimes comes back as 8, 8, 8.
    if (same && count(e.reps[0]) < e.reps.length && count(e.reps.length)) [e.setCount, e.reps] = [e.reps.length, [e.reps[0]]];
    // A set count nobody said doesn't overrule a list of reps.
    if (e.setCount !== null && e.reps.length > 1 && !count(e.setCount)) e.setCount = null;

    const need = new Map<number, number>();
    for (const r of e.reps) need.set(r, (need.get(r) ?? 0) + 1);
    const key = (r: number) => `${e.exerciseId} ${r}`;
    const repsLeft = [...need].every(([r, n]) => (spent.get(key(r)) ?? 0) + n <= count(r));
    const repsSaid = [...need].every(([r, n]) => n <= count(r));
    const usedBefore = e.reps.some((r) => spent.has(key(r)));
    if (!repsLeft && usedBefore) continue; // the same words again

    const weightSaid = e.weightKg === null || e.weightKg === 0 || pounds || count(e.weightKg) > 0;
    const countSaid = e.setCount === null || e.setCount === 1 || count(e.setCount) > 0 || count(e.reps[0]) === e.setCount;
    if (canCheck && !(repsSaid && weightSaid && countSaid)) {
      doubtful.push(e.heard.trim() || said);
      continue;
    }
    for (const [r, n] of need) spent.set(key(r), (spent.get(key(r)) ?? 0) + n);
    entries.push(e);
  }

  const weights = new Set(entries.map((e) => e.weightKg));
  const uses = (v: number) =>
    entries.reduce((n, e) => {
      const listed = e.reps.filter((r) => r === v).length;
      return n + Math.max(listed, listed && e.reps.length === 1 ? (e.setCount ?? 1) : 0) + (e.setCount === v ? 1 : 0);
    }, 0);
  const sure = new Map<number, number>();
  for (const n of numbers) if (n.sure) sure.set(n.value, (sure.get(n.value) ?? 0) + 1);
  const missed = [...sure].filter(([v, n]) => !weights.has(v) && !(pounds && v > 20) && uses(v) < n).map(([v]) => v);
  return { entries, doubtful: [...new Set(doubtful)], missed };
}
