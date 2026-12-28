/**
 * The only facts SpotterAI is allowed to cite.
 * "source" rules paraphrase a published source and carry a page or link.
 * "house" rules are our own choices, and the app labels them that way.
 */
export type Rule = {
  id: string;
  basis: "source" | "house";
  /** Leave out for training rules. Each coach only sees its own topic. */
  topic?: "food";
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
/** Its copyright page allows use of the data but not copying the text, so these are in our own words. */
const NIN = {
  topic: "food",
  basis: "source",
  source: "ICMR-NIN, Dietary Guidelines for Indians, 2024",
  url: "https://nin.res.in/dietaryguidelines/pdfjs/locale/DGI_2024.pdf",
} as const;
const food = { topic: "food", basis: "source" } as const;
const ISSN_PROTEIN = { ...food, source: "ISSN position stand on protein and exercise, 2017", url: "https://doi.org/10.1186/s12970-017-0177-8" } as const;
const ISSN_DIETS = { ...food, source: "ISSN position stand on diets and body composition, 2017", url: "https://doi.org/10.1186/s12970-017-0174-y" } as const;
/** All rights reserved, so these are in our own words and the PDF stays out of the repo. */
const NAP = {
  ...food,
  source: "Dietitians of Canada, Academy of Nutrition and Dietetics and ACSM, Nutrition and Athletic Performance, 2016",
  url: "https://www.dietitians.ca/DietitiansOfCanada/media/Documents/Resources/noap-position-paper.pdf?ext=.pdf",
} as const;
const HOUSE_FOOD = { topic: "food", basis: "house" } as const;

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
    title: "Extra calories",
    text: "Uses standard energy costs for weight training (3.5 to 5 METs), your body weight and the planned time. We leave out the 1 MET your body burns at rest anyway. Real burn varies a lot from person to person.",
    source: "2024 Adult Compendium of Physical Activities, codes 02054 and 02052",
    url: "https://pacompendium.com/conditioning-exercise",
  },
  {
    id: "HOUSE_BURN_SHARE",
    basis: "house",
    title: "Every set counts the same",
    text: "We split a workout's extra calories equally between its planned sets. Weight and reps don't change the figure, because we have no reliable source for that.",
  },
  { id: "HOUSE_REVIEW_SORE", basis: "house", title: "A joint hurt", text: "We mark it as sore and leave out exercises that load it heavily, until you say it's better. This is not medical advice." },
  { id: "HOUSE_REVIEW_SKIPPED", basis: "house", title: "Skipped twice in a row", text: "If you skip the same exercise twice in a row but do at least half of each workout, something else may suit you better." },
  { id: "HOUSE_REVIEW_SHORT", basis: "house", title: "Short 3 times in a row", text: "If a lift falls under its rep range 3 sessions in a row, we suggest another exercise or one set fewer." },
  { id: "HOUSE_REVIEW_FEWER", basis: "house", title: "Fewer sets than planned", text: "If you do fewer sets than planned twice in a row, we suggest matching the plan more closely to what you do." },
  { id: "HOUSE_REVIEW_STUCK", basis: "house", title: "No change for 4 sessions", text: "The same weight and reps for 4 sessions means it's time to try something different." },
  { id: "HOUSE_REVIEW_TOP", basis: "house", title: "Outgrown a bodyweight exercise", text: "If every set reaches the top of the range twice in a row, we suggest a harder version or one more set." },
  { id: "HOUSE_REVIEW_HARD", basis: "house", title: "Too hard twice in a row", text: "After two workouts in a row that felt too hard, we suggest one set fewer." },
  { id: "HOUSE_REVIEW_EASY", basis: "house", title: "Too easy twice in a row", text: "After two workouts in a row that felt too easy, with every set done, we add one set where your week has the least." },
  { id: "NIN_AMOUNTS", title: "Daily amounts for you", text: "The guideline lists how much of each food group adults need, by sex, body weight and activity, with separate amounts after 60. We start from these, then adjust portions to your calories and protein.", page: "pp. 11, 129", ...NIN },
  { id: "NIN_GROUPS", title: "Many food groups a day", text: "Eat from at least 5 to 7 different food groups every day.", page: "p. 5", ...NIN },
  { id: "NIN_SPLIT", title: "How a day is divided", text: "The guideline's example days put the most grain and pulses at breakfast and lunch, and a little less at dinner.", page: "pp. 63, 65", ...NIN },
  { id: "NIN_GRAINS", title: "Whole grains and millets", text: "At least half your grains should be whole, and 20 to 30% of them should be millets such as ragi, jowar or bajra.", page: "pp. 6, 11", ...NIN },
  { id: "NIN_PAIR", title: "Grain and pulses together", text: "About 3 parts grain to 1 part pulses, weighed raw, covers all the essential amino acids. That works for vegans too.", page: "pp. 58-59", ...NIN },
  { id: "NIN_VEG", title: "500 g of vegetables and fruit", text: "That's the daily advice for vegetables and fruit together. Most people in India eat 100 to 200 g.", page: "p. 47", ...NIN },
  { id: "NIN_FLESH", title: "Eggs, chicken, fish or meat", text: "These can take the place of about 30 g of pulses a day. For people who eat them, 700 to 900 g a week is advised.", page: "pp. 11, 58-60", ...NIN },
  { id: "NIN_FISH", title: "Sea fish each week", text: "About 200 g a week of sea fish such as mackerel is a good source of omega-3 fats.", page: "p. 56", ...NIN },
  { id: "NIN_NUTS", title: "Nuts and seeds", text: "They bring good fats. Walnuts and flaxseed also have plant omega-3, which vegetarians can run short of.", page: "pp. 2, 56", ...NIN },
  { id: "NIN_MILK", title: "Milk or curd", text: "About 250 ml of milk a day improves the protein quality of a grain and pulse diet.", page: "p. 58", ...NIN },
  { id: "NIN_LIMITS", title: "Salt, sugar and oil", text: "Keep salt to 5 g a day and added sugar under 5% of your energy. Cooking oil is counted in your daily amounts.", page: "pp. 11, 73", ...NIN },
  { id: "NIN_WATER", title: "About 2 litres of water", text: "Around 8 glasses a day, counting other drinks. You need more in hot weather and when you train hard.", page: "p. 89", ...NIN },
  { id: "NIN_NO_POWDER", title: "Protein powder is optional", text: "The guideline says food alone can give most athletes enough protein, and that using a lot of powder for a long time can harm your health. Above about 1.6 g per kg of body weight a day, more protein adds no extra muscle.", page: "pp. 60-61", ...NIN },
  { id: "ISSN_WHEY", title: "Whey can fill a gap", text: "Supplements are a practical way to get enough good protein. Whey is digested quickly and is rich in leucine, which helps start muscle building. Whole foods still come first.", ...ISSN_PROTEIN },
  { id: "ISSN_PROTEIN", title: "Protein for people who train", text: "1.4 to 2.0 g per kg of body weight a day is enough for most people who exercise.", ...ISSN_PROTEIN },
  { id: "ISSN_SPREAD", title: "Protein at every meal", text: "Spread protein over the day, every 3 to 4 hours, with about 20 to 40 g at a time.", ...ISSN_PROTEIN },
  { id: "ISSN_DIETS", title: "Many ways of eating work", text: "Very different diets, from low-fat to low-carb, can improve body composition about equally well. The calories matter most, so choose food you'll keep eating.", ...ISSN_DIETS },
  { id: "NAP_PROTEIN", title: "1.2 to 2.0 g of protein per kg", text: "That's the usual daily range for active people. The higher end helps protect muscle while you eat less.", page: "p. 17", ...NAP },
  { id: "NAP_FAT", title: "Fat at 20 to 35% of calories", text: "This is the usual range for active people. Going below 20% doesn't improve performance.", page: "p. 36", ...NAP },
  { id: "NAP_DEFICIT", title: "A moderate cut", text: "Eating about 250 to 500 kcal a day less than you need brings steady progress.", page: "p. 11", ...NAP },
  { id: "MIFFLIN", title: "Calories you burn at rest", text: "The Mifflin-St Jeor formula uses your sex, weight, height and age. It was built from 498 healthy adults aged 19 to 78, and one person can still differ from it.", source: "Mifflin and others, American Journal of Clinical Nutrition, 1990", page: "pp. 241-247", url: "https://doi.org/10.1093/ajcn/51.2.241", ...food },
  { id: "FAO_ACTIVITY", title: "Calories with your activity", text: "Daily needs are resting calories multiplied by an activity level: 1.40 to 1.69 for light days and 1.70 to 1.99 for active ones.", source: "FAO, WHO and UNU, Human energy requirements, 2001", page: "Table 5.3", url: "https://www.fao.org/4/y5686e/y5686e07.htm", ...food },
  { id: "USDA", title: "Where the calories and macros come from", text: "Worked out from the raw weight of each dish's main ingredients. Your cooking, brands and portions will change them, so treat them as estimates. For a few Indian foods we use the closest match.", source: "U.S. Department of Agriculture, FoodData Central, 2018", url: "https://fdc.nal.usda.gov", ...food },
  { id: "NIN_SLOW_LOSS", title: "Lose weight slowly", text: "Half a kilo a week is considered safe. Cut back on refined grains and cooking oil, and never go below 1,000 kcal a day.", page: "pp. 64, 66", ...NIN },
  { id: "NIN_B12", title: "Vitamin B12", text: "Getting enough vitamin B12 is hard without animal foods. Milk has a little.", page: "p. 2", ...NIN },
  { id: "HOUSE_ROW", title: "Which activity level we use", text: "The guideline describes sedentary and moderate activity. We use moderate if you're on your feet a lot or train 4 or more days a week.", ...HOUSE_FOOD },
  { id: "HOUSE_WEIGHT", title: "Adjusted for your weight", text: "Between and around the published body weights, we adjust grains and pulses in even steps, using a healthy weight for your height.", ...HOUSE_FOOD },
  { id: "HOUSE_ACTIVITY", title: "Your activity level", text: "We use 1.5 if you mostly sit and 1.7 if you're on your feet a lot, plus 0.1 if you train 4 or more days a week. The ranges are published, and the exact numbers are our choice.", ...HOUSE_FOOD },
  { id: "HOUSE_CUT", title: "How much less for fat loss", text: "20% less than you burn, kept between 250 and 500 kcal, and never below what you burn at rest.", ...HOUSE_FOOD },
  { id: "HOUSE_SURPLUS", title: "How much more for muscle", text: "10% more than you burn, up to 300 kcal. Research says eating extra helps but doesn't agree on how much, so the size is our choice.", ...HOUSE_FOOD },
  { id: "HOUSE_PROTEIN", title: "Your protein target", text: "We aim for 1.6 g per kg, and at least 1.2. If you're heavier, we use the weight for a BMI of 25, because body fat needs little protein.", ...HOUSE_FOOD },
  { id: "HOUSE_MODERN", title: "Modern meals", text: "We put these meals together from everyday foods. They still follow the guideline's vegetables, fruit and whole grains.", ...HOUSE_FOOD },
  { id: "HOUSE_DAIRY", title: "In place of dairy", text: "The guideline's amounts assume milk or curd. Replacing it with soya or a drink with added calcium is our choice.", ...HOUSE_FOOD },
  { id: "HOUSE_MEASURES", title: "Home measures", text: "Rotis, katoris and handfuls are our estimates. The raw weights are what the plan is built on.", ...HOUSE_FOOD },
  { id: "HOUSE_ALLERGY", title: "Allergies and foods you avoid", text: "Dishes with an ingredient you marked are left out. Always check labels and tell whoever cooks. This is not medical advice.", ...HOUSE_FOOD },
] as const satisfies readonly Rule[];

export type RuleId = (typeof list)[number]["id"];
export const RULES = Object.fromEntries(list.map((r) => [r.id, r])) as Record<RuleId, Rule>;
export const RULE_LIST: readonly Rule[] = list;
export const TRAINING_RULES = RULE_LIST.filter((r) => r.topic !== "food");
export const FOOD_RULES = RULE_LIST.filter((r) => r.topic === "food");
