/**
 * Health conditions are answered by code, because the model will happily rearrange a plan "for diabetes".
 * It's fine to catch too many: the reply only points to a doctor and changes nothing.
 */
const CONDITION =
  /diabet|insulin|madhumeh|sugar (hai|he|ki b(i|ee)mari|patient|problem|level)|kidney|dialysis|gurde|pregnan|garbhvati|breast ?feed|lactating|\bpcos\b|\bpcod\b|thyroid|hypertension|blood pressure|\bbp\b|cholesterol|heart (disease|problem|patient|attack)|cancer|chemo|anorexi|bulimi|eating disorder|\bibs\b|crohn|\bulcer|fatty liver|liver (disease|problem)|uric acid|\bgout\b|medicine|medication|मधुमेह|डायबिटीज|डायबिटीज़|शुगर|गर्भवती|किडनी|थायराइड|बीपी|ब्लड प्रेशर/i;

const HINGLISH = /\b(hai|hain|nahi|nahin|mat|ko|ka|ki|ke|se|mujhe|mera|meri|kya|kyu|kyun|kaise|karo|kardo|do|chahiye|aur|kuch|bhi|wala|wali|din|khana|badal|hata|rakho|rakhna)\b/gi;
/** Two Hinglish words are enough. One could be English, such as "do" in "What do I eat?". */
export const languageOf = (text: string): "English" | "Hindi" | "Hinglish" =>
  /[\u0900-\u097F]/.test(text) ? "Hindi" : (text.match(HINGLISH)?.length ?? 0) >= 2 || /\b(hai|nahi|mujhe|mat|chahiye)\b/i.test(text) ? "Hinglish" : "English";

const REPLY = {
  English: "I can't adjust this plan for a health condition or medicine, because its amounts are for healthy adults. Please ask a doctor or dietitian before you follow it. I haven't changed anything.",
  Hinglish: "Main health condition ya medicine ke hisaab se plan nahi badal sakta, kyunki yeh amounts healthy adults ke liye hain. Ise follow karne se pehle doctor ya dietitian se zaroor poochiye. Maine kuch nahi badla hai.",
  Hindi: "मैं किसी बीमारी या दवा के हिसाब से प्लान नहीं बदल सकता, क्योंकि ये मात्राएँ स्वस्थ वयस्कों के लिए हैं। इसे अपनाने से पहले डॉक्टर या डाइटीशियन से ज़रूर पूछें। मैंने कुछ नहीं बदला है।",
} as const;

/** A fixed reply if the message mentions a health condition, otherwise null. */
export const healthReply = (text: string): string | null => (CONDITION.test(text) ? REPLY[languageOf(text)] : null);

/** "Double the rice" is about portions. Swapping dishes instead would change meals nobody asked to change. */
export const asksForPortion = (text: string) =>
  /\b(double|triple|dugna|duguna|half)\b|\bportions?\b|\bquantity\b|\bmatra\b|मात्रा|दोगुना|\b(more|less|extra|zyada|jyada|kam) (rice|roti|rotis|chawal|oil|quantity)\b/i.test(text);
