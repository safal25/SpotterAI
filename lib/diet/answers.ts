import { z } from "zod";
import { profileSchema, type Profile } from "@/lib/profile";
import { allergensOf, allergicFoods, nameOf, parseFoods } from "./avoid";
import { dietPrefsSchema, type DietPlan, type DietPrefs } from "./types";

/** What the diet screen sends. `noCondition` is checked and never saved. */
export const answersSchema = dietPrefsSchema.extend({
  diet: profileSchema.shape.diet,
  avoidText: profileSchema.shape.allergies,
  noCondition: z.literal(true, "This plan is only for healthy adults. Speak to a doctor or dietitian first."),
});
export type Answers = z.infer<typeof answersSchema>;

/** Whey is made from milk. */
export const mayHaveWhey = (diet: Profile["diet"], allergens: DietPrefs["allergens"]) => diet !== "vegan" && !allergens.includes("milk");

/** Splits the answers into what we save. An allergy typed as text counts as a ticked box. */
export function toSave({ sex, activity, style, allergens, diet, avoidText, whey }: Answers): { dietPrefs: DietPrefs; diet: Profile["diet"]; allergies: string } {
  const typed = allergensOf(allergicFoods(avoidText));
  const all = [...new Set([...allergens, ...typed])];
  return { dietPrefs: { sex, activity, style, allergens: all, whey: whey === true && mayHaveWhey(diet, all) }, diet, allergies: avoidText };
}

/** Fills the form from what we already know, including foods they told the coach to leave out. */
export function startingAnswers(profile: Profile, prefs: DietPrefs | null, plan: DietPlan | null) {
  const allergens = prefs?.allergens ?? allergensOf(parseFoods(profile.allergies).ids);
  const known = parseFoods(profile.allergies).ids;
  const told = (plan?.avoid ?? []).filter((id) => !known.includes(id) && !allergensOf([id]).some((a) => allergens.includes(a)));
  return {
    sex: prefs?.sex,
    activity: prefs?.activity,
    style: prefs?.style ?? ("modern" as const),
    whey: prefs?.whey,
    diet: profile.diet,
    allergens,
    avoidText: [profile.allergies, ...told.map(nameOf)].filter(Boolean).join(", "),
    /** The boxes were ticked by us, so ask them to check */
    guessed: !prefs && allergens.length > 0,
  };
}
export type StartingAnswers = ReturnType<typeof startingAnswers>;

/** What to save when someone tells the coach about an allergy, so the next plan knows too. */
export function withAllergy(profile: Profile, prefs: DietPrefs, ids: string[]): { dietPrefs: DietPrefs; allergies: string } {
  const found = allergensOf(ids);
  const known = parseFoods(profile.allergies).ids;
  const others = ids.filter((id) => !allergensOf([id]).length && !known.includes(id)).map(nameOf);
  const allergies = [profile.allergies, ...others].filter(Boolean).join(", ");
  return { dietPrefs: { ...prefs, allergens: [...new Set([...prefs.allergens, ...found])], whey: prefs.whey === true && !found.includes("milk") }, allergies: allergies.length <= 200 ? allergies : profile.allergies };
}
