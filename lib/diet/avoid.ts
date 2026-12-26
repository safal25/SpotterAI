import { allergensIn, FOODS, getFood, INGREDIENT_IDS, INGREDIENTS, type Allergen, type Food, type IngredientId } from "@/data/foods";

const clean = (s: string) => s.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
const ingredientsWhere = (test: (i: IngredientId) => boolean) => INGREDIENT_IDS.filter(test);
const withAllergen = (...a: Allergen[]) => ingredientsWhere((i) => a.includes(INGREDIENTS[i][1]!));

/** Words for a whole family of foods */
const FAMILIES: [string, IngredientId[]][] = [
  ["dairy, lactose, milk products, dairy products", withAllergen("milk")],
  ["nuts, nut, dry fruits, dryfruits, mewa", withAllergen("peanuts", "tree_nuts")],
  ["tree nuts, tree nut", withAllergen("tree_nuts")],
  ["millet, millets", ["ragi", "jowar", "bajra", "foxtail", "little_millet"]],
  ["meat, non veg, nonveg, non vegetarian, maas", ingredientsWhere((i) => INGREDIENTS[i][2] === "flesh")],
];

const PHRASES = new Map<string, string[]>();
const learn = (words: string, ids: string[]) => {
  for (const w of words.split(",").map(clean).filter(Boolean)) PHRASES.set(w, [...new Set([...(PHRASES.get(w) ?? []), ...ids])]);
};
for (const id of INGREDIENT_IDS) learn(INGREDIENTS[id][0], [id]);
for (const [words, ids] of FAMILIES) learn(words, ids);
/** A dish name must never hide its ingredients: "almonds and walnuts" means both nuts, not one dish. */
const plainName = (f: Food) => (/ (and|with) /.test(f.name) ? "" : f.name.split(",")[0]);
const INGREDIENT_WORDS = new Set(PHRASES.keys());
for (const f of FOODS) for (const w of `${f.aka ?? ""},${plainName(f)}`.split(",").map(clean)) if (!INGREDIENT_WORDS.has(w)) learn(w, [f.id]);

const FILLER = new Set(
  ("a an the i im i'm m am is are to my me of in on and or also any all some very no not none nil na n nothing nope dont don t do does can cant cannot wont like love hate prefer eat eating eats have take " +
    "allergic allergy allergies allergen intolerant intolerance intolerances avoid avoiding avoids without except food foods item items stuff things thing please only just products product based because it them " +
    "aur ya nahi nahin mat mujhe mera meri mere hai hain se ko ka ki ke kuch koi bhi khana khata khati khate karo kar rakho do chahiye pasand allergy hoti hota").split(" "),
);

/** Turns "no paneer, allergic to moongphali" into ids, and lists words we don't know. */
export function parseFoods(text: string): { ids: string[]; unknown: string[] } {
  const tokens = clean(text).split(" ").filter(Boolean);
  const ids = new Set<string>();
  const unknown: string[] = [];
  for (let i = 0; i < tokens.length; ) {
    let used = 0;
    for (let n = Math.min(4, tokens.length - i); n > 0 && !used; n--) {
      const phrase = tokens.slice(i, i + n).join(" ");
      const found = PHRASES.get(phrase) ?? PHRASES.get(phrase.replace(/e?s$/, "")) ?? PHRASES.get(phrase.replace(/s$/, ""));
      if (!found) continue;
      found.forEach((id) => ids.add(id));
      used = n;
    }
    if (!used && !FILLER.has(tokens[i]) && !/^\d+$/.test(tokens[i])) unknown.push(tokens[i]);
    i += used || 1;
  }
  return { ids: [...ids], unknown: [...new Set(unknown)] };
}

const ALLERGY = /allerg\w*|elerg\w*|intoleran\w*|एलर्जी/i;
const DENIED = /\b(not|no|never|don'?t have( any)?|without)\s+(an?y?\s+)?(allerg|intoleran)|(allerg\w*|एलर्जी)\s+(nahi|nahin|नहीं)/i;
const NEXT_REQUEST = /\b(so|can|could|what|which|please|pls|replace|instead|swap|give|add|no|don'?t|avoid|without|hate|like)\b/i;

/**
 * The foods someone says they are allergic to, so this never depends on the model.
 * "Allergic to peanuts, no paneer" is only about peanuts. If it's unclear, every food named counts.
 */
export function allergicFoods(text: string): string[] {
  const ids = text.split(/[.?!;\n]|\b(?:but|lekin|magar|par)\b/i).flatMap((clause) => {
    const word = ALLERGY.exec(clause);
    if (!word || DENIED.test(clause)) return [];
    const after = clause.slice(word.index + word[0].length);
    const named = parseFoods(/^\s+(to|of|with|from)\b/i.test(after) ? after.split(NEXT_REQUEST)[0] : clause.slice(0, word.index)).ids;
    return named.length ? named : parseFoods(clause).ids;
  });
  return [...new Set(ids)];
}

const isIngredient = (id: string): id is IngredientId => id in INGREDIENTS;
/** The allergens a set of ingredients points to, so "milk" also covers curd and paneer. */
export const allergensOf = (ids: string[]): Allergen[] => [
  ...new Set(ids.flatMap((id) => (isIngredient(id) ? (INGREDIENTS[id][1] ?? []) : getFood(id) ? allergensIn(getFood(id)!) : []))),
];
/** For an allergy, every ingredient with the same allergen goes too. */
export const widenForAllergy = (ids: string[]): string[] => [...new Set([...ids, ...withAllergen(...allergensOf(ids))])];

export const isAvoided = (f: Food, avoid: readonly string[]) => avoid.includes(f.id) || f.has.some((i) => avoid.includes(i));
/** A name to show for an id, such as "paneer" */
export const nameOf = (id: string) => getFood(id)?.name ?? (isIngredient(id) ? INGREDIENTS[id][0].split(",")[0] : id);
