import type { NutrientId } from "./nutrients";

/**
 * Dishes the diet plan may use, picked by hand. What a dish contains decides who can eat it,
 * so allergens and veg or non-veg are worked out from `has` and never tagged by hand.
 * Home measures are SpotterAI's own estimates.
 */
export const ALLERGENS = {
  milk: "Milk",
  wheat: "Wheat or gluten",
  peanuts: "Peanuts",
  tree_nuts: "Tree nuts",
  soya: "Soya",
  egg: "Egg",
  fish: "Fish",
} as const;
export type Allergen = keyof typeof ALLERGENS;
/** "mains" are vegetarian protein dishes that aren't dal, such as paneer, tofu and Greek yogurt */
export type FoodGroup = "cereals" | "pulses" | "mains" | "flesh" | "whey" | "greens" | "vegetables" | "roots" | "fruit" | "nuts" | "dairy";
export type Meal = "breakfast" | "lunch" | "snack" | "dinner";

type Kind = "dairy" | "egg" | "flesh";
/** Every ingredient we track, with the words people use for it. */
const INGREDIENT_LIST = {
  wheat: ["wheat, gehu, gehun, atta, maida, gluten, celiac, coeliac, suji, rava, sooji, गेहूं", "wheat"],
  // Oats are usually milled near wheat, so they count as wheat for allergies.
  oats: ["oats, oat", "wheat"],
  rice: ["rice, chawal, चावल"],
  ragi: ["ragi, nachni, finger millet"],
  jowar: ["jowar, sorghum, jola"],
  bajra: ["bajra, pearl millet, kambu"],
  foxtail: ["foxtail, foxtail millet, kangni, thinai"],
  little_millet: ["little millet, samai, kutki"],
  moong: ["moong, mung, moong dal, green gram"],
  toor: ["toor, tur, arhar, toor dal, arhar dal, red gram"],
  masoor: ["masoor, masoor dal, red lentil, red lentils"],
  chana: ["chana, channa, chole, chickpea, chickpeas, besan, gram flour, bengal gram, chana dal, sattu"],
  urad: ["urad, urad dal, black gram"],
  rajma: ["rajma, kidney bean, kidney beans"],
  lobia: ["lobia, cowpea, cowpeas, black eyed peas, chawli"],
  kulthi: ["kulthi, horse gram, ulavalu, kollu"],
  soya: ["soya, soy, soybean, soyabean, tofu, सोया", "soya"],
  egg: ["egg, eggs, anda, ande, अंडा, अंडे", "egg", "egg"],
  chicken: ["chicken, murga, murgi, poultry, चिकन", undefined, "flesh"],
  mutton: ["mutton, goat, lamb, gosht, red meat, keema, मटन", undefined, "flesh"],
  fish: ["fish, machli, machhli, machhi, meen, seafood, mackerel, bangda, sardine, tuna, मछली", "fish", "flesh"],
  bhindi: ["bhindi, okra, lady finger, ladies finger, भिंडी"],
  lauki: ["lauki, bottle gourd, dudhi, ghiya, लौकी"],
  gobi: ["gobi, gobhi, cauliflower, phool gobi, phool gobhi"],
  cabbage: ["cabbage, patta gobi, patta gobhi"],
  beans: ["beans, french beans, green beans"],
  baingan: ["baingan, brinjal, eggplant, aubergine, बैंगन"],
  turai: ["turai, tori, ridge gourd, beerakaya"],
  capsicum: ["capsicum, shimla mirch, bell pepper"],
  karela: ["karela, bitter gourd, करेला"],
  pumpkin: ["pumpkin, kaddu"],
  peas: ["peas, matar, mutter, मटर"],
  tomato: ["tomato, tomatoes, tamatar, टमाटर"],
  cucumber: ["cucumber, kheera"],
  drumstick: ["drumstick, moringa, sahjan, murungakkai"],
  ivy_gourd: ["ivy gourd, tindora, tendli, kundru, kovakkai"],
  snake_gourd: ["snake gourd, padwal, chichinda, pudalangai"],
  corn: ["corn, sweet corn, sweetcorn, makai, makki, bhutta, maize"],
  broccoli: ["broccoli"],
  zucchini: ["zucchini, courgette"],
  mushroom: ["mushroom, mushrooms"],
  lettuce: ["lettuce"],
  palak: ["palak, spinach, पालक"],
  methi: ["methi, fenugreek, मेथी"],
  sarson: ["sarson, mustard greens"],
  amaranth: ["amaranth, chaulai, keerai"],
  bathua: ["bathua"],
  gongura: ["gongura, ambadi, sorrel"],
  carrot: ["carrot, carrots, gajar, गाजर"],
  beetroot: ["beetroot, beet, chukandar"],
  radish: ["radish, mooli, muli, मूली"],
  sweet_potato: ["sweet potato, shakarkandi, shakarkand"],
  arbi: ["arbi, colocasia, taro"],
  yam: ["yam, suran, jimikand, senai"],
  banana: ["banana, bananas, kela, केला"],
  guava: ["guava, amrood, amrud"],
  papaya: ["papaya, papita"],
  apple: ["apple, apples, seb"],
  orange: ["orange, oranges, santra, citrus"],
  pomegranate: ["pomegranate, anar"],
  watermelon: ["watermelon, tarbooz"],
  chikoo: ["chikoo, sapota, chiku"],
  pear: ["pear, nashpati"],
  grapes: ["grapes, grape, angoor"],
  almond: ["almond, almonds, badam, बादाम", "tree_nuts"],
  walnut: ["walnut, walnuts, akhrot, अखरोट", "tree_nuts"],
  cashew: ["cashew, cashews, kaju, काजू", "tree_nuts"],
  pista: ["pista, pistachio, pistachios", "tree_nuts"],
  peanut: ["peanut, peanuts, groundnut, groundnuts, moongphali, mungfali, moongfali, singdana, मूंगफली", "peanuts"],
  sesame: ["sesame, til, तिल"],
  flax: ["flax, flaxseed, flaxseeds, alsi"],
  seeds: ["pumpkin seeds, sunflower seeds, sunflower"],
  milk: ["milk, doodh, दूध", "milk", "dairy"],
  curd: ["curd, dahi, yogurt, yoghurt, raita, chaas, buttermilk, दही", "milk", "dairy"],
  paneer: ["paneer, cottage cheese, cheese, पनीर", "milk", "dairy"],
  whey: ["whey, whey protein, protein powder, whey powder, protein shake", "milk", "dairy"],
  coconut: ["coconut, nariyal, नारियल"],
  // Never used in our dishes, so avoiding them needs nothing more.
  potato: ["potato, potatoes, aloo, alu, आलू"],
  pork: ["pork"],
  beef: ["beef"],
  shellfish: ["prawn, prawns, shrimp, crab, shellfish"],
} as const satisfies Record<string, readonly [words: string, allergen?: Allergen, kind?: Kind]>;
export type IngredientId = keyof typeof INGREDIENT_LIST;
export const INGREDIENTS = INGREDIENT_LIST as unknown as Record<IngredientId, readonly [string, Allergen?, Kind?]>;
export const INGREDIENT_IDS = Object.keys(INGREDIENT_LIST) as IngredientId[];

export type Food = {
  id: string;
  name: string;
  group: FoodGroup;
  meals: Meal[];
  style: "north" | "south" | "modern" | "any";
  has: IngredientId[];
  /** Raw grams (or ml of milk) in one home measure */
  per: number;
  unit: [one: string, many: string];
  /** What the raw amount is of, such as flour */
  raw: string;
  /** What one gram of the raw amount brings, if that isn't simply its first ingredient. See lib/diet/macros.ts. */
  mix?: Partial<Record<NutrientId, number>>;
  /** Paneer and tofu are shown by their own weight, which is a share of the milk they stand for */
  ratio?: number;
  grain?: "millet" | "whole" | "refined";
  /** Fine to eat every day */
  staple?: boolean;
  /** Stands in for dairy: 1 is soya, 2 is for people who can't have soya either */
  standIn?: 1 | 2;
  /** Extra words that mean this dish */
  aka?: string;
};

type Extra = Partial<Pick<Food, "ratio" | "grain" | "staple" | "standIn" | "aka" | "mix">>;
const LD: Meal[] = ["lunch", "dinner"];
const B: Meal[] = ["breakfast"];
const katori: Food["unit"] = ["katori", "katoris"];
const bowl: Food["unit"] = ["bowl", "bowls"];
const slice: Food["unit"] = ["slice", "slices"];
const food =
  (group: FoodGroup, meals: Meal[], raw: string) =>
  (id: string, name: string, style: Food["style"], has: IngredientId[], per: number, unit: Food["unit"] = katori, extra: Extra & { raw?: string; meals?: Meal[] } = {}): Food => ({
    id, name, group, meals, raw, style, has, per, unit, ...extra,
  });

const breakfast = food("cereals", B, "dry");
const grain = food("cereals", LD, "raw");
const pulse = food("pulses", LD, "dry");
const flesh = food("flesh", LD, "raw");
const main = food("mains", LD, "");
const veg = food("vegetables", LD, "raw");
const green = food("greens", ["dinner"], "raw");
const root = food("roots", ["lunch"], "raw");
const fruit = food("fruit", ["snack"], "");
const nut = food("nuts", ["snack"], "");
const milk = food("dairy", B, "milk");

const millet: Extra = { grain: "millet" };
const whole: Extra = { grain: "whole" };
const refined: Extra = { grain: "refined" };

export const FOODS: readonly Food[] = [
  // Grains at breakfast
  breakfast("dalia", "Vegetable dalia", "any", ["wheat", "peas", "carrot"], 50, katori, whole),
  breakfast("paratha", "Plain paratha, little oil", "north", ["wheat"], 40, ["paratha", "parathas"], { ...whole, raw: "flour", aka: "paratha, parantha" }),
  breakfast("methi_thepla", "Methi thepla", "north", ["wheat", "chana", "methi"], 30, ["thepla", "theplas"], { ...whole, mix: { wheat: 0.85, besan: 0.15 }, raw: "flour", aka: "thepla" }),
  breakfast("masala_oats", "Homemade masala oats", "any", ["oats", "peas", "carrot"], 45, katori, whole),
  breakfast("ragi_roti", "Ragi roti with onion", "any", ["ragi"], 40, ["roti", "rotis"], { ...millet, raw: "flour", aka: "ragi roti" }),
  breakfast("ragi_dosa", "Ragi dosa", "south", ["ragi", "rice", "urad"], 35, ["dosa", "dosas"], { ...millet, raw: "flour", mix: { ragi: 0.6, rice: 0.2, urad: 0.2 } }),
  breakfast("millet_upma", "Foxtail millet upma", "south", ["foxtail", "beans", "carrot"], 50, katori, millet),
  breakfast("jowar_chilla", "Jowar chilla", "north", ["jowar", "tomato"], 35, ["chilla", "chillas"], { ...millet, raw: "flour" }),
  breakfast("broken_wheat_upma", "Broken wheat upma", "south", ["wheat", "beans", "carrot"], 50, katori, whole),
  breakfast("poha", "Vegetable poha", "north", ["rice", "peas"], 50, katori, { ...refined, aka: "poha" }),
  breakfast("idli", "Idli", "south", ["rice", "urad"], 25, ["idli", "idlis"], { ...refined, mix: { rice: 0.75, urad: 0.25 }, raw: "rice and dal", aka: "idli, idly" }),
  breakfast("dosa", "Plain dosa", "south", ["rice", "urad"], 35, ["dosa", "dosas"], { ...refined, mix: { rice: 0.75, urad: 0.25 }, raw: "rice and dal", aka: "dosa" }),
  breakfast("rava_upma", "Vegetable rava upma", "south", ["wheat", "peas", "carrot"], 50, katori, { ...refined, mix: { semolina: 1 }, aka: "upma" }),
  // Grains at lunch and dinner
  grain("roti", "Roti", "any", ["wheat"], 30, ["roti", "rotis"], { ...whole, staple: true, raw: "flour", aka: "roti, chapati, phulka" }),
  grain("rice", "Steamed rice", "any", ["rice"], 50, katori, { ...refined, staple: true, raw: "raw rice", aka: "white rice, steamed rice" }),
  grain("brown_rice", "Brown rice", "any", ["rice"], 50, katori, { ...whole, mix: { brown_rice: 1 }, raw: "raw rice", aka: "brown rice" }),
  grain("red_rice", "Red rice", "south", ["rice"], 50, katori, { ...whole, mix: { brown_rice: 1 }, raw: "raw rice", aka: "red rice" }),
  grain("bajra_roti", "Bajra roti", "north", ["bajra"], 40, ["roti", "rotis"], { ...millet, raw: "flour" }),
  grain("jowar_roti", "Jowar roti", "any", ["jowar"], 40, ["roti", "rotis"], { ...millet, raw: "flour", aka: "bhakri" }),
  grain("ragi_mudde", "Ragi mudde", "south", ["ragi"], 60, ["ball", "balls"], { ...millet, raw: "flour", aka: "mudde, ragi ball" }),
  grain("foxtail_rice", "Foxtail millet, cooked like rice", "any", ["foxtail"], 45, katori, { ...millet, raw: "raw millet" }),
  grain("little_millet_rice", "Little millet, cooked like rice", "south", ["little_millet"], 45, katori, { ...millet, raw: "raw millet" }),
  grain("lemon_rice", "Lemon rice", "south", ["rice", "peanut"], 50, katori, { ...refined, mix: { rice: 1, peanut: 0.1 }, raw: "raw rice", aka: "lemon rice" }),
  grain("curd_rice", "Curd rice", "south", ["rice", "curd"], 45, katori, { ...refined, mix: { rice: 1, curd: 1 }, raw: "raw rice", aka: "curd rice" }),
  // Pulses at breakfast
  pulse("moong_sprouts", "Steamed moong sprouts", "any", ["moong"], 30, katori, { meals: B, aka: "sprouts" }),
  pulse("kala_chana_chaat", "Boiled kala chana chaat", "any", ["chana", "tomato"], 30, katori, { meals: B }),
  pulse("lobia_salad", "Boiled lobia salad", "any", ["lobia", "cucumber"], 30, katori, { meals: B }),
  pulse("besan_chilla", "Besan chilla", "north", ["chana", "tomato"], 30, ["chilla", "chillas"], { meals: B, mix: { besan: 1 }, raw: "besan", aka: "chilla, cheela" }),
  pulse("moong_chilla", "Moong dal chilla", "north", ["moong"], 30, ["chilla", "chillas"], { meals: B, raw: "dal" }),
  pulse("breakfast_sambar", "Sambar", "south", ["toor", "carrot", "drumstick"], 30, katori, { meals: B, raw: "dal" }),
  pulse("pesarattu", "Pesarattu", "south", ["moong"], 35, ["pesarattu", "pesarattus"], { meals: B, raw: "whole moong", aka: "pesarattu" }),
  pulse("chana_sundal", "Chana sundal", "south", ["chana", "coconut"], 30, katori, { meals: B, aka: "sundal" }),
  // Pulses at lunch and dinner
  pulse("toor_dal", "Toor dal", "any", ["toor", "tomato"], 30),
  pulse("moong_dal", "Moong dal", "any", ["moong"], 30),
  pulse("mixed_dal", "Mixed dal", "any", ["toor", "moong", "masoor"], 30, katori, { mix: { toor: 0.34, moong: 0.33, masoor: 0.33 } }),
  pulse("whole_moong", "Whole moong curry", "any", ["moong", "tomato"], 30),
  pulse("lobia_curry", "Lobia curry", "any", ["lobia", "tomato"], 30),
  pulse("soya_curry", "Soya chunk curry", "any", ["soya", "tomato"], 30, katori, { mix: { soya_chunks: 1 } }),
  pulse("masoor_dal", "Masoor dal", "north", ["masoor", "tomato"], 30),
  pulse("chana_dal", "Chana dal with lauki", "north", ["chana", "lauki"], 30),
  pulse("rajma_curry", "Rajma", "north", ["rajma", "tomato"], 30),
  pulse("chole", "Chole", "north", ["chana", "tomato"], 30),
  pulse("sambar", "Sambar", "south", ["toor", "carrot", "drumstick"], 30, katori, { raw: "dal", aka: "sambar, sambhar" }),
  pulse("pappu", "Tomato pappu", "south", ["toor", "tomato"], 30),
  pulse("kootu", "Moong dal kootu", "south", ["moong", "coconut", "cabbage"], 30),
  pulse("horse_gram_curry", "Horse gram curry", "south", ["kulthi"], 30),
  // Eggs, meat and fish
  flesh("boiled_eggs", "Boiled eggs", "any", ["egg"], 50, ["egg", "eggs"], { meals: ["breakfast", ...LD], raw: "" }),
  flesh("egg_bhurji", "Egg bhurji, little oil", "any", ["egg", "tomato"], 50, ["egg", "eggs"], { meals: B, raw: "" }),
  flesh("masala_omelette", "Masala omelette", "any", ["egg"], 50, ["egg", "eggs"], { meals: B, raw: "", aka: "omelette, omelet" }),
  flesh("egg_curry", "Egg curry", "any", ["egg", "tomato"], 50, ["egg", "eggs"], { raw: "" }),
  flesh("chicken_curry", "Home-style chicken curry", "any", ["chicken", "tomato"], 100),
  flesh("grilled_chicken", "Grilled chicken with lemon", "any", ["chicken"], 100, ["palm-sized piece", "palm-sized pieces"], { mix: { chicken_breast: 1 } }),
  flesh("chicken_stew", "Chicken stew", "south", ["chicken", "coconut", "carrot"], 100),
  flesh("tandoori_chicken", "Tandoori chicken", "north", ["chicken", "curd"], 100, ["palm-sized piece", "palm-sized pieces"], { aka: "tandoori" }),
  flesh("mutton_curry", "Lean mutton curry", "any", ["mutton", "tomato"], 100),
  flesh("mackerel_curry", "Mackerel curry", "any", ["fish", "tomato"], 100, ["medium piece", "medium pieces"]),
  flesh("grilled_mackerel", "Grilled mackerel", "any", ["fish"], 100, ["medium piece", "medium pieces"]),
  flesh("sardine_curry", "Sardine curry", "south", ["fish", "coconut"], 100),
  // Vegetables
  veg("bhindi_sabzi", "Bhindi sabzi", "any", ["bhindi"], 100),
  veg("beans_sabzi", "French beans sabzi", "any", ["beans"], 100),
  veg("cabbage_peas", "Cabbage with peas", "any", ["cabbage", "peas"], 100),
  veg("baingan_bharta", "Baingan bharta", "north", ["baingan", "tomato"], 100),
  veg("lauki_sabzi", "Lauki sabzi", "north", ["lauki", "tomato"], 100),
  veg("gobi_matar", "Gobi matar", "north", ["gobi", "peas"], 100),
  veg("turai_sabzi", "Turai sabzi", "any", ["turai"], 100),
  veg("capsicum_tomato", "Capsicum and tomato sabzi", "any", ["capsicum", "tomato"], 100),
  veg("karela_sabzi", "Karela sabzi", "any", ["karela"], 100),
  veg("pumpkin_sabzi", "Pumpkin sabzi", "any", ["pumpkin"], 100),
  veg("beans_poriyal", "Beans poriyal", "south", ["beans", "coconut"], 100),
  veg("ivy_gourd_fry", "Ivy gourd, lightly fried", "south", ["ivy_gourd"], 100),
  veg("snake_gourd_poriyal", "Snake gourd poriyal", "south", ["snake_gourd", "coconut"], 100),
  veg("drumstick_curry", "Drumstick curry", "south", ["drumstick", "tomato"], 100),
  // Leafy greens
  green("palak_sabzi", "Palak sabzi", "any", ["palak"], 100, ["small katori, cooked", "small katoris, cooked"]),
  green("methi_sabzi", "Methi sabzi", "any", ["methi"], 100, ["small katori, cooked", "small katoris, cooked"]),
  green("amaranth_stir_fry", "Amaranth leaves (chaulai)", "any", ["amaranth"], 100, ["small katori, cooked", "small katoris, cooked"]),
  green("sarson_saag", "Sarson saag, no butter", "north", ["sarson", "palak"], 100, ["small katori, cooked", "small katoris, cooked"]),
  green("bathua_saag", "Bathua saag", "north", ["bathua"], 100, ["small katori, cooked", "small katoris, cooked"]),
  green("keerai_masiyal", "Keerai masiyal", "south", ["amaranth"], 100, ["small katori, cooked", "small katoris, cooked"]),
  green("moringa_poriyal", "Drumstick leaf poriyal", "south", ["drumstick", "coconut"], 100, ["small katori, cooked", "small katoris, cooked"], { mix: { drumstick_leaf: 0.95, coconut: 0.05 } }),
  green("gongura_curry", "Gongura curry", "south", ["gongura"], 100, ["small katori, cooked", "small katoris, cooked"]),
  // Roots
  root("carrot_salad", "Carrot salad", "any", ["carrot"], 100),
  root("beetroot_salad", "Beetroot salad", "any", ["beetroot"], 100),
  root("radish_salad", "Radish salad", "any", ["radish"], 100),
  root("carrot_beet_salad", "Carrot and beetroot salad", "any", ["carrot", "beetroot"], 100),
  root("sweet_potato", "Boiled sweet potato", "any", ["sweet_potato"], 100, ["small one", "small ones"]),
  root("arbi_sabzi", "Arbi sabzi, little oil", "north", ["arbi"], 100),
  root("yam_curry", "Yam curry", "south", ["yam"], 100),
  // Fruit
  fruit("banana", "Banana", "any", ["banana"], 100, ["banana", "bananas"]),
  fruit("guava", "Guava", "any", ["guava"], 100, ["guava", "guavas"]),
  fruit("papaya", "Papaya", "any", ["papaya"], 100),
  fruit("apple", "Apple", "any", ["apple"], 100, ["small apple", "small apples"]),
  fruit("orange", "Orange", "any", ["orange"], 100, ["orange", "oranges"]),
  fruit("pomegranate", "Pomegranate", "any", ["pomegranate"], 100, ["small katori", "small katoris"]),
  fruit("watermelon", "Watermelon", "any", ["watermelon"], 100),
  fruit("chikoo", "Chikoo", "any", ["chikoo"], 50, ["chikoo", "chikoos"]),
  fruit("pear", "Pear", "any", ["pear"], 100, ["small pear", "small pears"]),
  fruit("grapes", "Grapes", "any", ["grapes"], 100, ["small katori", "small katoris"]),
  // Nuts and seeds
  nut("almonds_walnuts", "Almonds and walnuts", "any", ["almond", "walnut"], 30, ["handful", "handfuls"]),
  nut("roasted_peanuts", "Roasted peanuts, no salt", "any", ["peanut"], 30, ["handful", "handfuls"]),
  nut("walnuts_flax", "Walnuts and roasted flaxseed", "any", ["walnut", "flax"], 30, ["handful", "handfuls"]),
  nut("peanuts_sesame", "Peanuts and roasted til", "any", ["peanut", "sesame"], 30, ["handful", "handfuls"]),
  nut("mixed_nuts", "Almonds, cashews and pista", "any", ["almond", "cashew", "pista"], 30, ["handful", "handfuls"]),
  nut("mixed_seeds", "Pumpkin, sunflower and flax seeds", "any", ["seeds", "flax"], 10, ["tablespoon", "tablespoons"]),
  nut("sesame_flax", "Roasted til and flaxseed", "any", ["sesame", "flax"], 10, ["tablespoon", "tablespoons"]),
  // Dairy, and what stands in for it
  milk("milk", "Milk, no sugar", "any", ["milk"], 150, ["small glass", "small glasses"], { staple: true }),
  milk("breakfast_curd", "Plain curd", "any", ["curd"], 150, katori, { staple: true, raw: "curd" }),
  milk("curd", "Plain curd", "any", ["curd"], 150, katori, { staple: true, raw: "curd", meals: ["lunch"] }),
  milk("raita", "Cucumber raita", "any", ["curd", "cucumber"], 150, katori, { raw: "curd", meals: ["lunch"] }),
  milk("chaas", "Chaas, made from curd", "any", ["curd"], 150, ["glass", "glasses"], { raw: "curd", meals: ["lunch"] }),
  milk("paneer_cubes", "Paneer, added to your sabzi", "any", ["paneer"], 50, ["small cube", "small cubes"], { ratio: 0.2, raw: "paneer", meals: ["lunch"] }),
  milk("soya_milk", "Soya milk, no sugar", "any", ["soya"], 150, ["small glass", "small glasses"], { mix: { soya_milk: 1 }, staple: true, standIn: 1, raw: "soya milk" }),
  milk("soya_curd", "Soya curd", "any", ["soya"], 150, katori, { mix: { soya_milk: 1 }, standIn: 1, raw: "soya curd", meals: ["lunch"] }),
  milk("tofu", "Tofu, added to your sabzi", "any", ["soya"], 30, ["small cube", "small cubes"], { mix: { tofu: 1 }, ratio: 0.5, standIn: 1, raw: "tofu", meals: ["lunch"] }),
  milk("coconut_drink", "Coconut milk drink with added calcium", "any", ["coconut"], 150, ["small glass", "small glasses"], { mix: { coconut_drink: 1 }, staple: true, standIn: 2, raw: "drink", meals: ["breakfast", "lunch"] }),
  milk("rice_drink", "Rice drink with added calcium", "any", ["rice"], 150, ["small glass", "small glasses"], { mix: { rice_drink: 1 }, staple: true, standIn: 2, raw: "drink", meals: ["breakfast", "lunch"] }),

  // Modern: quick to cook, with things most Indian supermarkets sell. data/meals.ts puts them together.
  breakfast("overnight_oats", "Overnight oats", "modern", ["oats"], 45, bowl, { ...whole, raw: "oats" }),
  breakfast("muesli", "Homemade muesli, no sugar", "modern", ["oats", "seeds"], 45, bowl, { ...whole, raw: "oats and seeds", mix: { oats: 0.85, seeds: 0.15 }, aka: "muesli, granola" }),
  breakfast("toast", "Whole wheat toast", "modern", ["wheat"], 30, slice, { ...whole, raw: "bread", mix: { bread: 1 }, aka: "toast, bread" }),
  breakfast("breakfast_wrap", "Whole wheat wrap", "modern", ["wheat"], 40, ["wrap", "wraps"], { ...whole, raw: "wrap", mix: { wrap: 1 }, aka: "wrap" }),
  breakfast("ragi_pancakes", "Ragi pancakes, no sugar", "modern", ["ragi"], 35, ["pancake", "pancakes"], { ...millet, raw: "flour" }),
  breakfast("millet_porridge", "Foxtail millet porridge", "modern", ["foxtail"], 45, bowl, { ...millet, raw: "raw millet", aka: "porridge" }),
  grain("wrap", "Whole wheat wrap", "modern", ["wheat"], 40, ["wrap", "wraps"], { ...whole, raw: "wrap", mix: { wrap: 1 }, aka: "wrap" }),
  grain("pasta", "Whole wheat pasta", "modern", ["wheat"], 50, bowl, { ...whole, raw: "dry pasta", mix: { pasta: 1 }, aka: "pasta" }),
  grain("herb_rice", "Lemon herb brown rice", "modern", ["rice"], 50, bowl, { ...whole, raw: "raw rice", mix: { brown_rice: 1 } }),
  grain("sandwich_bread", "Whole wheat sandwich bread", "modern", ["wheat"], 30, slice, { ...whole, raw: "bread", mix: { bread: 1 }, aka: "sandwich, bread" }),
  grain("jowar_tortilla", "Jowar tortillas", "modern", ["jowar"], 30, ["tortilla", "tortillas"], { ...millet, raw: "flour", aka: "tortilla, tacos, taco" }),
  grain("millet_salad", "Herbed foxtail millet", "modern", ["foxtail"], 45, bowl, { ...millet, raw: "raw millet" }),
  main("greek_yogurt", "Greek yogurt, no sugar", "modern", ["curd"], 100, bowl, { meals: B, raw: "yogurt", mix: { greek_yogurt: 1 }, aka: "greek yogurt" }),
  main("peanut_butter", "Peanut butter, no sugar", "modern", ["peanut"], 15, ["tablespoon", "tablespoons"], { meals: B, mix: { peanut_butter: 1 } }),
  main("paneer_bhurji", "Paneer bhurji, little oil", "modern", ["paneer", "tomato"], 50, ["small katori", "small katoris"], { meals: B, raw: "paneer" }),
  main("tofu_scramble", "Tofu scramble", "modern", ["soya", "capsicum"], 75, ["small katori", "small katoris"], { meals: B, raw: "tofu", mix: { tofu: 1 } }),
  main("grilled_paneer", "Grilled paneer tikka", "modern", ["paneer", "curd", "capsicum"], 25, ["large cube", "large cubes"], { raw: "paneer", aka: "paneer tikka" }),
  main("garlic_paneer", "Garlic pepper paneer", "modern", ["paneer", "capsicum"], 25, ["large cube", "large cubes"], { raw: "paneer" }),
  main("grilled_tofu", "Grilled tofu", "modern", ["soya"], 25, ["large cube", "large cubes"], { raw: "tofu", mix: { tofu: 1 } }),
  main("garlic_tofu", "Garlic pepper tofu", "modern", ["soya", "capsicum"], 25, ["large cube", "large cubes"], { raw: "tofu", mix: { tofu: 1 } }),
  pulse("hummus_breakfast", "Homemade hummus", "modern", ["chana", "sesame"], 30, ["small bowl", "small bowls"], { meals: B, raw: "dry chickpeas", mix: { chana: 1, sesame: 0.15 }, aka: "hummus" }),
  pulse("hummus", "Homemade hummus", "modern", ["chana", "sesame"], 30, ["small bowl", "small bowls"], { raw: "dry chickpeas", mix: { chana: 1, sesame: 0.15 }, aka: "hummus" }),
  pulse("mexican_beans", "Mexican-style beans", "modern", ["rajma", "tomato"], 30),
  pulse("roasted_chickpeas", "Roasted spiced chickpeas", "modern", ["chana"], 30),
  pulse("baked_falafel", "Baked falafel", "modern", ["chana"], 15, ["piece", "pieces"], { raw: "dry chickpeas", aka: "falafel" }),
  pulse("lentil_bolognese", "Lentil bolognese", "modern", ["masoor", "tomato"], 30),
  pulse("soya_keema", "Soya keema", "modern", ["soya", "tomato"], 30, katori, { raw: "dry soya", mix: { soya_chunks: 1 } }),
  flesh("scrambled_eggs", "Scrambled eggs, little oil", "modern", ["egg"], 50, ["egg", "eggs"], { meals: B, raw: "" }),
  flesh("chicken_strips", "Grilled chicken strips", "modern", ["chicken"], 100, ["palm-sized piece", "palm-sized pieces"], { mix: { chicken_breast: 1 } }),
  flesh("peri_chicken", "Peri-peri chicken", "modern", ["chicken"], 100, ["palm-sized piece", "palm-sized pieces"], { mix: { chicken_breast: 1 } }),
  flesh("chicken_bolognese", "Chicken bolognese", "modern", ["chicken", "tomato"], 100, katori, { raw: "raw mince" }),
  flesh("tuna_salad", "Tuna salad, no mayo", "modern", ["fish"], 100, ["small bowl", "small bowls"], { raw: "drained tuna", mix: { tuna: 1 } }),
  flesh("herb_fish", "Lemon herb grilled mackerel", "modern", ["fish"], 100, ["medium piece", "medium pieces"]),
  veg("pepper_corn_salsa", "Pepper, corn and tomato salsa", "modern", ["capsicum", "corn", "tomato"], 100),
  veg("lettuce_cucumber", "Lettuce, cucumber and tomato", "modern", ["lettuce", "cucumber", "tomato"], 100, bowl),
  veg("broccoli_peppers", "Garlic broccoli and peppers", "modern", ["broccoli", "capsicum"], 100),
  veg("grilled_zucchini", "Grilled zucchini and peppers", "modern", ["zucchini", "capsicum"], 100),
  veg("mushroom_sauce", "Mushroom and tomato sauce", "modern", ["mushroom", "tomato"], 100),
  green("green_salad", "Spinach and lettuce salad", "modern", ["palak", "lettuce"], 100, ["large bowl", "large bowls"]),
  green("garlic_spinach", "Garlic spinach", "modern", ["palak"], 100, ["small katori, cooked", "small katoris, cooked"]),
  green("spinach_soup", "Spinach soup, no cream", "modern", ["palak"], 100, bowl),
  root("carrot_sticks", "Carrot sticks", "modern", ["carrot"], 100, ["small bowl", "small bowls"]),
  root("roast_beetroot", "Roasted beetroot", "modern", ["beetroot"], 100, ["small bowl", "small bowls"]),
  root("sweet_potato_wedges", "Baked sweet potato wedges", "modern", ["sweet_potato"], 100, ["small bowl", "small bowls"]),
  nut("trail_mix", "Almond and seed trail mix", "modern", ["almond", "seeds"], 30, ["handful", "handfuls"]),
  milk("milk_coffee", "Milk coffee or tea, no sugar", "modern", ["milk"], 150, ["cup", "cups"], { staple: true }),
  milk("yogurt_dip", "Greek yogurt dip", "modern", ["curd"], 100, ["small bowl", "small bowls"], { ratio: 1, raw: "yogurt", mix: { greek_yogurt: 1 }, meals: ["lunch"], aka: "greek yogurt" }),
  // Only for people who ask for it
  food("whey", ["snack"], "powder")("whey_shake", "Whey protein, mixed with water", "any", ["whey"], 30, ["scoop", "scoops"], { staple: true }),
];

const byId = new Map(FOODS.map((f) => [f.id, f]));
export const getFood = (id: string): Food | undefined => byId.get(id);

export const allergensIn = (f: Food): Allergen[] => [...new Set(f.has.flatMap((i) => INGREDIENTS[i][1] ?? []))];
const RANK = { vegan: 0, veg: 1, egg: 2, nonveg: 3 } as const;
/** The strictest diet a dish fits */
export const dietOf = (f: Food): keyof typeof RANK => {
  const kinds = f.has.map((i) => INGREDIENTS[i][2]);
  return kinds.includes("flesh") ? "nonveg" : kinds.includes("egg") ? "egg" : kinds.includes("dairy") ? "veg" : "vegan";
};
export const fitsDiet = (f: Food, diet: keyof typeof RANK) => RANK[dietOf(f)] <= RANK[diet];
