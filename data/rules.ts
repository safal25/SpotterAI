/**
 * The only facts Spotter is allowed to cite.
 * "source" rules paraphrase a published source and carry a page or link.
 * "house" rules are our own choices, and the app labels them that way.
 */
export type Rule = {
  id: string;
  basis: "source" | "house";
  title: string;
  text: string;
  source?: string;
  page?: string;
  url?: string;
};

const ACSM = {
  source: "ACSM Position Stand on resistance training, 2026",
  url: "https://doi.org/10.1249/MSS.0000000000003897",
};
const WHO = {
  source: "WHO, physical activity",
  url: "https://www.who.int/initiatives/behealthy/physical-activity",
};

const list = [
  {
    id: "ACSM_TWICE_WEEK",
    basis: "source",
    title: "Every major muscle, twice a week",
    text: "Healthy adults should train all major muscle groups at least twice a week, with high effort.",
    page: "p. 862",
    ...ACSM,
  },
  {
    id: "ACSM_TWO_SETS",
    basis: "source",
    title: "At least 2 sets",
    text: "Two sets beat one. For strength, the extra benefit tapers off after about 2 to 3 sets per exercise.",
    page: "p. 865",
    ...ACSM,
  },
  {
    id: "ACSM_VOLUME",
    basis: "source",
    title: "More weekly sets build more muscle",
    text: "Muscle growth improves with around 10 or more sets a week, and returns shrink near 18 to 20.",
    page: "pp. 860, 865",
    ...ACSM,
  },
  {
    id: "ACSM_RIR",
    basis: "source",
    title: "Stop 2 to 3 reps early",
    text: "You don't need to train to failure. Ending a set with 2 to 3 reps left is enough effort.",
    page: "p. 865",
    ...ACSM,
  },
  {
    id: "ACSM_ORDER",
    basis: "source",
    title: "Big lifts first",
    text: "Strength improves more in the lifts done at the start of a session.",
    page: "p. 860",
    ...ACSM,
  },
  {
    id: "ACSM_COVERAGE",
    basis: "source",
    title: "Push and pull, upper and lower",
    text: "Covering push and pull movements for the upper and lower body is enough to reach the major muscle groups.",
    page: "p. 866",
    ...ACSM,
  },
  {
    id: "ACSM_OVERLOAD",
    basis: "source",
    title: "Add a little over time",
    text: "To keep progressing over the long term, the work has to increase gradually, even if only slightly.",
    page: "pp. 862-863",
    ...ACSM,
  },
  {
    id: "WHO_STRENGTH",
    basis: "source",
    title: "Strength work on 2 or more days",
    text: "Adults should do muscle-strengthening work for the major muscle groups on at least 2 days a week.",
    ...WHO,
  },
  {
    id: "WHO_AEROBIC",
    basis: "source",
    title: "150 minutes of movement a week",
    text: "Aim for at least 150 minutes of moderate activity a week, or 75 minutes of vigorous activity. 300 minutes brings more benefit.",
    ...WHO,
  },
  {
    id: "WHO_BALANCE",
    basis: "source",
    title: "Balance work from age 65",
    text: "Adults over 65 with poor mobility should work on balance 3 or more days a week to help prevent falls.",
    ...WHO,
  },
  {
    id: "HOUSE_REPS",
    basis: "house",
    title: "Rep range for your goal",
    text: "Lower reps on big lifts for building muscle, slightly higher reps for fat loss and general fitness.",
  },
  {
    id: "HOUSE_REST",
    basis: "house",
    title: "Rest between sets",
    text: "About 2 minutes on big lifts and a little over a minute on smaller ones, shorter for fat loss.",
  },
  {
    id: "HOUSE_INJURY",
    basis: "house",
    title: "Work around the sore area",
    text: "Exercises that load an area you marked as still sore are left out. This is not medical advice.",
  },
  {
    id: "HOUSE_STEP_UP",
    basis: "house",
    title: "Earned more weight",
    text: "Every set reached the top of the rep range, so the weight goes up by 2.5 kg (upper body) or 5 kg (lower body).",
  },
  {
    id: "HOUSE_ADD_REP",
    basis: "house",
    title: "Same weight, one more rep",
    text: "You're inside the rep range. Add a rep before adding weight.",
  },
  {
    id: "HOUSE_HOLD",
    basis: "house",
    title: "Repeat this weight",
    text: "At least one set fell short of the range. Try the same weight again before changing it.",
  },
  {
    id: "HOUSE_DELOAD",
    basis: "house",
    title: "Step back 10%",
    text: "Two sessions in a row fell short of the range, so the weight drops by about 10% to rebuild.",
  },
  {
    id: "HOUSE_BODYWEIGHT",
    basis: "house",
    title: "Bodyweight progress",
    text: "With no weight to add, reps or seconds go up first. After that, ask your coach for a harder variation.",
  },
  {
    id: "MET_ESTIMATE",
    basis: "source",
    title: "Calorie estimate",
    text: "Uses standard energy costs for weight training (3.5 to 5 METs) times your body weight and session time. Real burn varies a lot from person to person.",
    source: "2024 Adult Compendium of Physical Activities, codes 02054 and 02052",
    url: "https://pacompendium.com/conditioning-exercise",
  },
] as const satisfies readonly Rule[];

export type RuleId = (typeof list)[number]["id"];
export const RULES = Object.fromEntries(list.map((r) => [r.id, r])) as Record<RuleId, Rule>;
export const RULE_LIST: readonly Rule[] = list;
