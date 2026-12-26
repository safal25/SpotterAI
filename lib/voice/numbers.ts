import { UNKNOWN, type Lift } from "./entries";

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
const words = (list: string) => new Set(list.split(" ").map((w) => w.normalize("NFC")));
const HUNDRED = words("hundred sau सौ");
const HALF_MORE = words("saadhe sadhe साढ़े");
const ENGLISH_TENS = words("twenty thirty forty fifty sixty seventy eighty ninety");
const ENGLISH_NUMBER = /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)\b/i;
/** Also ordinary words, so they count if the model used them but aren't missed if it didn't. */
const MAYBE = words("one once single double twice do sat che char teen tin das bis");

const SET = words("set sets सेट times baar बार");
const BEFORE_SET = words("more working heavy light total warmup straight");
/** "The last 2" means sets. Also the words that say a number covers only some sets, or all of them. */
const WHICH = words("first last next other remaining final pehle pahle pehla pahla aakhri akhri baaki baki पहले पहला आखिरी बाकी");
const SCOPE = words("each every all then second third fourth fifth both har sab phir fir doosra dusra teesra chautha हर सब फिर दूसरा तीसरा चौथा");
const MORE = words("then phir fir plus after another फिर");
const UNIT = words("kg kgs kilo kilos kilogram kilograms rep reps second seconds sec secs lb lbs pound pounds किलो रेप रेप्स सेकंड");
const WEIGHT_UNIT = words("kg kgs kilo kilos kilogram kilograms lb lbs pound pounds किलो");
const NOT_A_SET = words("minute minutes min mins percent");

/**
 * amount: a weight or a rep count. sets: how many sets. either: "two at 60", which could be both.
 * maybe: probably not part of the log, such as "2" in "set 2".
 */
type Kind = "amount" | "sets" | "either" | "maybe";
export type Said = { value: number; kind: Kind; /** "The first 2 sets" is part of the total, not the total */ part?: true };
type Found = { value: number; from: number; to: number; maybe: boolean };

const isPosition = (t: string) => /^\d+(st|nd|rd|th)$/.test(t);
const tokensOf = (said: string) =>
  said.normalize("NFC").toLowerCase().replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966))
    .match(/\d+(?:st|nd|rd|th)(?![\p{L}\p{M}])|\d+(?:\.\d+)?|[\p{L}\p{M}]+/gu) ?? [];

function find(tokens: string[]): Found[] {
  const out: Found[] = [];
  tokens.forEach((t, i) => {
    if (isPosition(t)) return;
    const prev = tokens[i - 1] ?? "";
    const last = out.at(-1);
    const joined = last?.to === i - 1;
    let value = /^\d/.test(t) ? Number(t) : WORDS.get(t);
    if (HUNDRED.has(t)) {
      if (joined && last.value < 10) { last.value *= 100; last.to = i; last.maybe = false; }
      else out.push({ value: 100, from: i, to: i, maybe: false });
      return;
    }
    if (t === "half" && last) { last.value += 0.5; last.to = i; return; }
    if (value === undefined) return;
    if (joined && ((ENGLISH_TENS.has(prev) && value < 10) || (HUNDRED.has(prev) && value < 100))) {
      last.value += value;
      last.to = i;
      return;
    }
    if (prev === "point" && last) { last.value = Number(`${last.value}.${value}`); last.to = i; return; }
    if (HALF_MORE.has(prev)) value += 0.5;
    out.push({ value, from: i, to: i, maybe: MAYBE.has(t) });
  });
  return out;
}

/** Every number in what was said, in order, with what it is most likely about. "1st" and "2nd" are left out. */
export function numbersIn(said: string): Said[] {
  const tokens = tokensOf(said);
  const found = find(tokens);
  const at = (i: number) => tokens[i] ?? "";
  const numberEndsAt = (i: number) => found.some((n) => n.to === i);
  return found.map(({ value, from, to, maybe }): Said => {
    const prev = at(from - 1), next = at(to + 1);
    let kind: Kind = maybe && !UNIT.has(next) ? "maybe" : "amount";
    if (SET.has(next) || (BEFORE_SET.has(next) && SET.has(at(to + 2)))) kind = "sets";
    else if (WHICH.has(prev) && value <= 10 && !UNIT.has(next)) kind = "sets";
    else if (NOT_A_SET.has(next) || prev === "rpe" || prev === "rir") kind = "maybe";
    // "Set 2" is a label, but "3 set 8" and "last set 8" are reps.
    else if (SET.has(prev) && value <= 10 && !UNIT.has(next) && !numberEndsAt(from - 2) && !WHICH.has(at(from - 2)) && !SCOPE.has(at(from - 2)) && !isPosition(at(from - 2))) kind = "maybe";
    else if (value <= 6 && (next === "at" || next === "with")) kind = "either";
    return { value, kind, ...(kind === "sets" && WHICH.has(prev) ? { part: true as const } : {}) };
  });
}

// We know every English number word but only the common Hindi ones, so a sentence with
// only Hindi number words may hold a number we can't read.
const canReadAll = (said: string) => /[\d०-९]/.test(said) || ENGLISH_NUMBER.test(said);

/** The numbers, written out for the model. Without them it can get stuck re-reading the sentence to be sure. */
export const numbersLine = (said: string) =>
  canReadAll(said)
    ? `The numbers they said, in order, already checked: ${numbersIn(said).map(({ value, kind, part }) => (part ? `${value} of the sets` : kind === "sets" ? `${value} sets` : kind === "maybe" ? `${value} (may not matter)` : value)).join(", ")}.`
    : "";

export const mentionsNumber = (said: string) => numbersIn(said).length > 0;

/** One lift with one weight, one rep count and one set count at most. Anything else needs reasoning. */
export function isSimple(said: string) {
  const tokens = tokensOf(said);
  const numbers = numbersIn(said);
  return (
    numbers.length <= 3 &&
    numbers.filter((n) => n.kind === "sets").length <= 1 &&
    tokens.filter((t) => WEIGHT_UNIT.has(t)).length <= 1 &&
    // In "40 second" it is a unit, in "second set" a position.
    !tokens.some((t, i) => isPosition(t) || WHICH.has(t) || (SCOPE.has(t) && !(t === "second" && find(tokens).some((n) => n.to === i - 1))))
  );
}

export type Checked = {
  lifts: Lift[];
  /** Phrases where the model gave a number that nobody said */
  doubtful: string[];
  /** Weights or reps that were said but left out */
  missed: number[];
  /** Set when the number of sets doesn't match what was said */
  count: { said: number; found: number } | null;
};

/** Holds the model's answer to what was actually said, because a wrong weight would carry into the next target. */
export function checkAgainstSpeech(said: string, answer: Lift[]): Checked {
  const numbers = numbersIn(said);
  const pounds = /\b(lbs?|pounds?)\b|पाउंड|पौंड/i.test(said);
  const canCheck = canReadAll(said);
  const amounts = new Set(numbers.filter((n) => n.kind !== "sets").map((n) => n.value));
  const doubtful = new Set<string>();

  const lifts = answer.map((lift) => {
    const sets = lift.sets.filter(({ reps, weightKg }) => {
      const ok = !canCheck || (amounts.has(reps) && (!weightKg || pounds || amounts.has(weightKg)));
      if (!ok) doubtful.add(lift.heard.trim() || said);
      return ok;
    });
    if (!lift.sets.length) doubtful.add(lift.heard.trim() || said);
    return { ...lift, sets };
  });

  const rows = lifts.flatMap((l) => l.sets);
  const uses = (v: number) => rows.filter((s) => s.weightKg === v).length + rows.filter((s) => s.reps === v).length;
  const isRun = (v: number) => lifts.some(({ sets }) => sets.length === v || (["reps", "weightKg"] as const).some((k) => runs(sets.map((s) => s[k])).includes(v)));
  const missed = [...new Set(numbers.filter((n) => n.kind === "amount" || (n.kind === "either" && !isRun(n.value))).map((n) => n.value))].filter((v) => {
    const times = numbers.filter((n) => n.value === v && n.kind === "amount").length || 1;
    return !(pounds && v > 20) && uses(v) < times;
  });

  // Rows already put aside as doubtful aren't also a wrong count.
  const given = answer.reduce((n, l) => n + l.sets.length, 0);
  const known = answer.reduce((n, l) => n + (l.exerciseId === UNKNOWN ? 0 : l.sets.length), 0);
  const totals = numbers.filter((n) => n.kind === "sets").map((n) => n.value);
  const most = Math.max(0, ...totals);
  let count: Checked["count"] = null;
  // "4 sets of bench ..." is the total, unless they go on to say "then" and more sets.
  const whole = numbers.filter((n) => (n.kind === "sets" && !n.part) || n.kind === "either");
  const total = answer.length === 1 && whole.length === 1 && whole[0] === numbers[0] && numbers[0].kind === "sets" && !tokensOf(said).some((t) => MORE.has(t)) ? whole[0].value : null;
  if (given && (given < most || (total !== null && given > total))) count = { said: total ?? most, found: given };
  else if (known && isSimple(said)) {
    // A simple sentence has one count, or one set per rep count.
    const unsure = numbers.some((n) => n.kind === "maybe" || n.kind === "either");
    const expected = most || (unsure ? known : Math.min(known, numbers.length));
    if (known !== expected) count = { said: expected, found: known };
  }
  return { lifts, doubtful: [...doubtful], missed, count };
}

/** Lengths of the stretches of equal values: 60, 60, 65 gives 2 and 1. */
function runs(values: (number | null)[]) {
  const out: number[] = [];
  values.forEach((v, i) => (i && v === values[i - 1] ? out[out.length - 1]++ : out.push(1)));
  return out;
}
