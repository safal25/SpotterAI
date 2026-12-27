import { getFood, type Food } from "./foods";

/**
 * Modern meals, picked by hand. Each is only a name for dishes in data/foods.ts, so allergens, portions and
 * macros always come from the dishes. The rest of the meal, such as fruit or curd, is picked separately.
 */
export type NamedMeal = { id: string; name: string; at: "breakfast" | "main"; grain: string; protein: string; vegetable?: string };

const breakfast = (id: string, name: string, grain: string, protein: string): NamedMeal => ({ id, name, at: "breakfast", grain, protein });
const main = (id: string, name: string, grain: string, protein: string, vegetable: string): NamedMeal => ({ id, name, at: "main", grain, protein, vegetable });

export const NAMED_MEALS: readonly NamedMeal[] = [
  breakfast("oats_yogurt", "Overnight oats with Greek yogurt", "overnight_oats", "greek_yogurt"),
  breakfast("oats_peanut", "Peanut butter overnight oats", "overnight_oats", "peanut_butter"),
  breakfast("muesli_yogurt", "Muesli and Greek yogurt bowl", "muesli", "greek_yogurt"),
  breakfast("toast_omelette", "Masala omelette on toast", "toast", "masala_omelette"),
  breakfast("toast_eggs", "Scrambled eggs on toast", "toast", "scrambled_eggs"),
  breakfast("toast_paneer", "Paneer bhurji on toast", "toast", "paneer_bhurji"),
  breakfast("toast_tofu", "Tofu scramble on toast", "toast", "tofu_scramble"),
  breakfast("toast_hummus", "Hummus on toast", "toast", "hummus_breakfast"),
  breakfast("toast_peanut", "Peanut butter toast", "toast", "peanut_butter"),
  breakfast("wrap_egg", "Egg bhurji breakfast wrap", "breakfast_wrap", "egg_bhurji"),
  breakfast("wrap_paneer", "Paneer breakfast wrap", "breakfast_wrap", "paneer_bhurji"),
  breakfast("wrap_tofu", "Tofu breakfast wrap", "breakfast_wrap", "tofu_scramble"),
  breakfast("pancakes_yogurt", "Ragi pancakes with Greek yogurt", "ragi_pancakes", "greek_yogurt"),
  breakfast("pancakes_peanut", "Ragi pancakes with peanut butter", "ragi_pancakes", "peanut_butter"),
  breakfast("pancakes_eggs", "Ragi pancakes with scrambled eggs", "ragi_pancakes", "scrambled_eggs"),
  breakfast("pancakes_hummus", "Savoury ragi pancakes with hummus", "ragi_pancakes", "hummus_breakfast"),
  breakfast("porridge_peanut", "Peanut butter millet porridge", "millet_porridge", "peanut_butter"),
  breakfast("porridge_yogurt", "Millet porridge with Greek yogurt", "millet_porridge", "greek_yogurt"),
  breakfast("porridge_sprouts", "Savoury millet bowl with sprouts", "millet_porridge", "moong_sprouts"),

  main("burrito_chicken", "Chicken burrito bowl", "herb_rice", "chicken_strips", "pepper_corn_salsa"),
  main("burrito_beans", "Mexican bean burrito bowl", "herb_rice", "mexican_beans", "pepper_corn_salsa"),
  main("wrap_paneer_tikka", "Paneer tikka wrap", "wrap", "grilled_paneer", "lettuce_cucumber"),
  main("wrap_peri_chicken", "Peri-peri chicken wrap", "wrap", "peri_chicken", "lettuce_cucumber"),
  main("wrap_falafel", "Baked falafel wrap", "wrap", "baked_falafel", "lettuce_cucumber"),
  main("sandwich_chicken", "Grilled chicken sandwich", "sandwich_bread", "chicken_strips", "lettuce_cucumber"),
  main("sandwich_tuna", "Tuna salad sandwich", "sandwich_bread", "tuna_salad", "lettuce_cucumber"),
  main("sandwich_egg", "Egg and salad sandwich", "sandwich_bread", "boiled_eggs", "lettuce_cucumber"),
  main("sandwich_hummus", "Hummus and grilled veg sandwich", "sandwich_bread", "hummus", "grilled_zucchini"),
  main("rice_chicken", "Peri-peri chicken rice bowl", "herb_rice", "peri_chicken", "broccoli_peppers"),
  main("rice_paneer", "Garlic paneer rice bowl", "herb_rice", "garlic_paneer", "broccoli_peppers"),
  main("rice_tofu", "Garlic tofu rice bowl", "herb_rice", "garlic_tofu", "broccoli_peppers"),
  main("rice_egg", "Egg and broccoli rice bowl", "herb_rice", "boiled_eggs", "broccoli_peppers"),
  main("rice_fish", "Grilled fish rice bowl", "herb_rice", "herb_fish", "broccoli_peppers"),
  main("pasta_chicken", "Chicken bolognese pasta", "pasta", "chicken_bolognese", "mushroom_sauce"),
  main("pasta_lentil", "Lentil bolognese pasta", "pasta", "lentil_bolognese", "grilled_zucchini"),
  main("pasta_paneer", "Paneer and mushroom pasta", "pasta", "garlic_paneer", "mushroom_sauce"),
  main("pasta_tofu", "Tofu and mushroom pasta", "pasta", "garlic_tofu", "mushroom_sauce"),
  main("tacos_chicken", "Chicken tacos", "jowar_tortilla", "chicken_strips", "pepper_corn_salsa"),
  main("tacos_fish", "Fish tacos", "jowar_tortilla", "herb_fish", "lettuce_cucumber"),
  main("tacos_beans", "Mexican bean tacos", "jowar_tortilla", "mexican_beans", "pepper_corn_salsa"),
  main("tacos_soya", "Soya keema tacos", "jowar_tortilla", "soya_keema", "pepper_corn_salsa"),
  main("millet_chickpea", "Chickpea and millet salad bowl", "millet_salad", "roasted_chickpeas", "lettuce_cucumber"),
  main("millet_paneer", "Paneer tikka millet bowl", "millet_salad", "grilled_paneer", "grilled_zucchini"),
  main("millet_tofu", "Grilled tofu millet bowl", "millet_salad", "grilled_tofu", "grilled_zucchini"),
];

export const partsOf = (m: NamedMeal): Food[] => [m.grain, m.protein, m.vegetable].flatMap((id) => (id ? (getFood(id) ?? []) : []));
export const getMeal = (id: string | undefined) => NAMED_MEALS.find((m) => m.id === id);
