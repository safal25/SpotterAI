import { AREAS, type Area } from "@/lib/profile";
import { NO_ANSWERS, type Answers } from "./answers";
import { listed } from "./review";

/** Word checks for spoken answers. They catch what the model misses, and lean towards asking. */

const AREA_WORDS: Record<Area, RegExp> = {
  shoulder: /\bshoulders?\b|\bkandh|कंध|कन्ध|शोल्डर/i,
  elbow: /\belbows?\b|\bkoh?ni|\bkuhni|कोहनी|एल्बो/i,
  wrist: /\bwrists?\b|\bkalaa?i|कलाई|रिस्ट/i,
  neck: /\bneck\b|\bgardan|गर्दन/i,
  lower_back: /\bback\b|\bkamar|\bpee?th\b|कमर|पीठ|बैक/i,
  hip: /\bhips?\b|\bkoo?lh|\bkulh|कूल्ह|हिप/i,
  knee: /\bknees?\b|\bghutn|घुटन/i,
  ankle: /\bankles?\b|\btakhn|टखन|एंकल/i,
};
const CHEST = "(?:chest|seene|sine|chh?aa?ti|सीने|छाती|चेस्ट)";
const HURTS = "(?:pain|hurt|ache|dard|tight|pressure|jakad|दर्द|जकड़|पेन)";
const GAP = "[^.,;।]{0,30}";
const RED_FLAGS = [
  new RegExp(`${CHEST}${GAP}${HURTS}|${HURTS}${GAP}${CHEST}`, "i"),
  /dizz|\bfaint|light[ -]?headed|black(ed|ing)? ?out|passed out|chakkar|behosh|चक्कर|बेहोश/i,
  /(trouble|hard|difficult\w*|struggl\w*|can'?t|couldn'?t|unable|short\w*)[^.,;।]{0,20}breath|breath\w*[^.,;।]{0,15}(trouble|problem|issue)|\bsaa?ns[^.,;।]{0,25}(nahi|takleef|taklif|dikkat|problem|ruk|phool|atak)|(साँ|सां)स[^.,;।]{0,25}(नहीं|तकलीफ|दिक्कत|रुक|फूल|अटक)/i,
];
const PAIN = /\b(pain\w*|hurt\w*|ach(e|es|ed|ing)|sore\w*|dard|dukh\w*|injur\w*|strain\w*|sprain\w*|twist\w*|moch|chot|khinch\w*)\b|दर्द|दुख|चोट|मोच|खिंच|पेन/i;
const DENIED_BEFORE = /\b(no|not|never|nothing|didn'?t|without|wasn'?t|zero)\b[^.,;।]{0,25}$/i;
const DENIED_AFTER = /^[^.,;।]{0,15}(\bnahi|\bnahin|नहीं)/i;

const FINE = /\b(theek|thik|fine|ok|okay|better|good|nahi|nahin|no|not|didn'?t)\b|ठीक|नहीं/i;
/** "Knee theek hai" and "knee didn't hurt" name a body part without saying it hurts. */
const calledFine = (text: string, area: Area) => text.split(/[.,;।]|\b(?:but|par|lekin|aur|and)\b/i).some((part) => AREA_WORDS[area].test(part) && FINE.test(part));

const denied = (text: string, hit: RegExpExecArray) =>
  DENIED_BEFORE.test(text.slice(0, hit.index)) || DENIED_AFTER.test(text.slice(hit.index + hit[0].length));

/** The answers to fill in, and what the person should check before going on. */
export type Heard = { answers: Answers; check: string[] };

/** Joins the model's reading with the word checks. Null means the model wasn't available. */
export function checkAnswers(text: string, read: Answers | null): Heard {
  const model = read ?? NO_ANSWERS;
  const red = RED_FLAGS.flatMap((r) => { const hit = r.exec(text); return hit ? [denied(text, hit)] : []; });
  const redFlag = model.redFlag || red.includes(false);
  const mentioned = (Object.keys(AREAS) as Area[]).filter((a) => AREA_WORDS[a].test(text));
  const missed = mentioned.filter((a) => !model.sore.includes(a));
  const unheard = model.sore.filter((a) => !mentioned.includes(a) || calledFine(text, a));
  const names = (areas: Area[]) => listed(areas.map((a) => AREAS[a].toLowerCase()));
  const pain = PAIN.exec(text);
  const check = [
    ...(read ? [] : ["We have your words, but couldn't work out the answers just now. Tap them below."]),
    ...(!redFlag && red.length ? ["You mentioned chest pain, dizziness or your breathing. Tap it below if it happened."] : []),
    ...(missed.length ? [`You mentioned your ${names(missed)}. Tap ${missed.length > 1 ? "them" : "it"} below if ${missed.length > 1 ? "they" : "it"} hurt.`] : []),
    ...(unheard.length ? [`We picked ${names(unheard)}, but aren't sure. Check it below.`] : []),
    ...(read && pain && !denied(text, pain) && !redFlag && !model.elsewhere && !model.sore.length && !missed.length ? ["You mentioned something hurting. Pick where below."] : []),
  ];
  // Chest pain is the red flag itself, not pain "somewhere else" as well.
  return { answers: { ...model, redFlag, elsewhere: model.elsewhere && !redFlag }, check };
}
