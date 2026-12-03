/**
 * Built-in food table: calories and macros per 100 g (or per 100 ml for liquids).
 * Values are rounded USDA FoodData Central reference values (generic items).
 * Used to calculate "250g rice, 100g chicken" instantly without calling an LLM.
 *
 * To add a food: add a line below with every name people might type (lowercase).
 * Ambiguous names map to the most common form (e.g. "rice" = cooked white rice), stated in `note`.
 */

export interface Food {
  id: string;
  name: string;
  /** Lowercase names users may type. The first one doesn't need to equal `name`. */
  aliases: string[];
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** "g" = values per 100 g; "ml" = per 100 ml (drinks). */
  basis: "g" | "ml";
  /** Typical weight of one piece, enabling "2 eggs" or "1 slice of bread". */
  piece?: { grams: number; label: string };
  /** Shown to the user as the assumption behind the numbers. */
  note?: string;
  /** Alcohol supplies calories not covered by P/C/F (skips the macro consistency test). */
  alcohol?: boolean;
}

type Extra = Partial<Pick<Food, "piece" | "note" | "alcohol" | "basis">>;

function food(
  id: string,
  name: string,
  aliases: string[],
  kcal: number,
  protein: number,
  carbs: number,
  fat: number,
  extra: Extra = {},
): Food {
  return { id, name, aliases, kcal, protein, carbs, fat, basis: "g", ...extra };
}

const drink = (extra: Extra = {}): Extra => ({ basis: "ml", ...extra });
const pc = (grams: number, label: string) => ({ piece: { grams, label } });

export const FOODS: Food[] = [
  // ── Grains, bread & starches ──────────────────────────────────────────────
  food("rice_white_cooked", "Cooked white rice", ["rice", "white rice", "cooked rice", "cooked white rice", "boiled rice", "steamed rice", "plain rice", "basmati rice", "cooked basmati rice", "basmati", "jasmine rice", "sona masoori rice"], 130, 2.7, 28.2, 0.3, { note: "Cooked white rice (raw rice is ~365 kcal/100 g; say \"raw rice\" for that)." }),
  food("rice_white_raw", "White rice (raw)", ["raw rice", "uncooked rice", "dry rice", "raw white rice", "uncooked white rice", "raw basmati rice", "uncooked basmati rice"], 365, 7.1, 80, 0.7, { note: "Uncooked weight." }),
  food("rice_brown_cooked", "Cooked brown rice", ["brown rice", "cooked brown rice"], 123, 2.7, 25.6, 1.0),
  food("rice_brown_raw", "Brown rice (raw)", ["raw brown rice", "uncooked brown rice"], 367, 7.5, 76.2, 3.2, { note: "Uncooked weight." }),
  food("pasta_cooked", "Cooked pasta", ["pasta", "cooked pasta", "spaghetti", "cooked spaghetti", "penne", "macaroni", "fusilli"], 158, 5.8, 30.9, 0.9, { note: "Cooked weight (dry pasta is ~371 kcal/100 g)." }),
  food("pasta_dry", "Pasta (dry)", ["dry pasta", "uncooked pasta", "raw pasta", "dry spaghetti", "uncooked spaghetti"], 371, 13, 74.7, 1.5, { note: "Uncooked weight." }),
  food("noodles_cooked", "Cooked egg noodles", ["noodles", "egg noodles", "cooked noodles"], 138, 4.5, 25.2, 2.1),
  food("oats_dry", "Rolled oats (dry)", ["oats", "rolled oats", "oatmeal", "porridge oats", "dry oats", "quick oats"], 389, 16.9, 66.3, 6.9, { note: "Dry weight before cooking." }),
  food("oatmeal_cooked", "Cooked oatmeal", ["cooked oats", "cooked oatmeal", "porridge"], 71, 2.5, 12, 1.5, { note: "Cooked with water." }),
  food("quinoa_cooked", "Cooked quinoa", ["quinoa", "cooked quinoa"], 120, 4.4, 21.3, 1.9),
  food("couscous_cooked", "Cooked couscous", ["couscous", "cooked couscous"], 112, 3.8, 23.2, 0.2),
  food("bread_white", "White bread", ["bread", "white bread", "toast", "sandwich bread", "slice of bread"], 265, 9, 49, 3.2, pc(30, "slice")),
  food("bread_wholewheat", "Whole wheat bread", ["whole wheat bread", "brown bread", "wholemeal bread", "whole grain bread", "wheat bread", "multigrain bread"], 252, 12.4, 42.7, 3.5, pc(32, "slice")),
  food("roti", "Roti / chapati", ["roti", "chapati", "chapathi", "phulka", "rotis", "chapatis"], 297, 9.8, 46.4, 7.5, pc(40, "roti")),
  food("naan", "Naan", ["naan", "nan bread"], 291, 9.6, 50.4, 5.7, pc(90, "naan")),
  food("tortilla", "Flour tortilla", ["tortilla", "flour tortilla", "wrap"], 304, 8.1, 50, 7.7, pc(45, "tortilla")),
  food("bagel", "Bagel", ["bagel", "plain bagel"], 257, 10, 50.5, 1.6, pc(105, "bagel")),
  food("idli", "Idli", ["idli", "idly"], 146, 4.5, 30, 0.4, pc(40, "idli")),
  food("dosa", "Plain dosa", ["dosa", "plain dosa"], 168, 3.9, 29, 3.7, pc(80, "dosa")),
  food("cornflakes", "Corn flakes", ["cornflakes", "corn flakes"], 357, 7.5, 84, 0.4),
  food("granola", "Granola", ["granola", "muesli"], 471, 10, 64, 20),
  food("potato_boiled", "Boiled potato", ["potato", "potatoes", "boiled potato", "boiled potatoes", "cooked potato"], 87, 1.9, 20.1, 0.1, pc(170, "medium potato")),
  food("potato_baked", "Baked potato", ["baked potato", "jacket potato"], 93, 2.5, 21, 0.1, pc(170, "medium potato")),
  food("sweet_potato", "Sweet potato (baked)", ["sweet potato", "sweet potatoes", "baked sweet potato"], 90, 2, 20.7, 0.2, pc(130, "medium sweet potato")),
  food("french_fries", "French fries", ["fries", "french fries"], 312, 3.4, 41, 15),

  // ── Meat, fish & eggs ─────────────────────────────────────────────────────
  food("chicken_breast_cooked", "Chicken breast (cooked)", ["chicken", "chicken breast", "chicken breasts", "cooked chicken", "cooked chicken breast", "boneless chicken", "skinless chicken breast"], 165, 31, 0, 3.6, { note: "Cooked, skinless chicken breast, no added oil." }),
  food("chicken_breast_raw", "Chicken breast (raw)", ["raw chicken", "raw chicken breast", "uncooked chicken", "uncooked chicken breast"], 120, 22.5, 0, 2.6, { note: "Raw weight." }),
  food("chicken_thigh_cooked", "Chicken thigh (cooked)", ["chicken thigh", "chicken thighs", "cooked chicken thigh"], 209, 26, 0, 10.9, { note: "Cooked, skinless." }),
  food("turkey_breast", "Turkey breast (cooked)", ["turkey", "turkey breast"], 135, 30, 0, 1),
  food("beef_ground", "Ground beef 85% lean (cooked)", ["ground beef", "minced beef", "beef mince", "mince", "keema"], 250, 26, 0, 15, { note: "85% lean, cooked." }),
  food("beef_steak", "Beef steak (cooked)", ["steak", "beef steak", "sirloin", "beef", "sirloin steak"], 217, 29.6, 0, 10.1, { note: "Lean sirloin, cooked." }),
  food("pork_chop", "Pork chop (cooked)", ["pork", "pork chop", "pork chops"], 231, 26, 0, 13.3),
  food("bacon", "Bacon (cooked)", ["bacon"], 541, 37, 1.4, 42, pc(8, "slice")),
  food("ham", "Ham", ["ham", "sliced ham"], 145, 21, 1.5, 5.5),
  food("lamb", "Lamb / mutton (cooked)", ["lamb", "mutton", "goat meat"], 258, 25.5, 0, 16.5),
  food("salmon", "Salmon (cooked)", ["salmon", "salmon fillet"], 206, 22, 0, 12.4),
  food("tuna_canned", "Tuna, canned in water", ["tuna", "canned tuna", "tuna in water"], 116, 25.5, 0, 0.8),
  food("white_fish", "White fish (cod, cooked)", ["fish", "cod", "white fish", "fish fillet"], 105, 22.8, 0, 0.9),
  food("tilapia", "Tilapia (cooked)", ["tilapia"], 128, 26, 0, 2.7),
  food("shrimp", "Shrimp / prawns (cooked)", ["shrimp", "prawns", "prawn"], 99, 24, 0.2, 0.3),
  food("egg", "Egg", ["egg", "eggs", "whole egg", "whole eggs", "boiled egg", "boiled eggs", "hard boiled egg", "hard boiled eggs", "poached egg", "poached eggs", "large egg", "large eggs"], 143, 12.6, 0.7, 9.5, pc(50, "large egg")),
  food("egg_white", "Egg white", ["egg white", "egg whites"], 52, 10.9, 0.7, 0.2, pc(33, "egg white")),
  food("egg_fried", "Fried egg", ["fried egg", "fried eggs"], 196, 13.6, 0.8, 15, pc(46, "fried egg")),
  food("egg_scrambled", "Scrambled eggs", ["scrambled egg", "scrambled eggs"], 149, 10, 1.6, 11, pc(61, "egg, scrambled"), ),

  // ── Vegetarian protein & legumes ──────────────────────────────────────────
  food("tofu", "Tofu (firm)", ["tofu", "firm tofu"], 144, 17.3, 2.8, 8.7),
  food("paneer", "Paneer", ["paneer", "cottage cheese indian"], 321, 21.4, 3.6, 25),
  food("dal", "Cooked lentils / dal", ["dal", "daal", "dhal", "lentils", "cooked lentils", "masoor dal", "toor dal", "moong dal", "lentil", "plain dal"], 116, 9, 20.1, 0.4, { note: "Plain boiled lentils (tadka/ghee adds more)." }),
  food("chickpeas", "Chickpeas (cooked)", ["chickpeas", "chickpea", "chana", "garbanzo beans", "boiled chickpeas"], 164, 8.9, 27.4, 2.6),
  food("kidney_beans", "Kidney beans (cooked)", ["kidney beans", "rajma", "red beans"], 127, 8.7, 22.8, 0.5),
  food("black_beans", "Black beans (cooked)", ["black beans"], 132, 8.9, 23.7, 0.5),
  food("edamame", "Edamame", ["edamame", "soybeans"], 121, 11.9, 8.9, 5.2),
  food("whey", "Whey protein powder", ["whey", "whey protein", "protein powder", "protein"], 400, 80, 8, 6, pc(30, "scoop")),

  // ── Dairy ─────────────────────────────────────────────────────────────────
  food("milk_whole", "Whole milk", ["milk", "whole milk", "full fat milk", "full cream milk"], 61, 3.2, 4.8, 3.3, drink()),
  food("milk_semi", "Low-fat milk (2%)", ["2% milk", "semi skimmed milk", "low fat milk", "toned milk", "reduced fat milk"], 50, 3.3, 4.8, 2.0, drink()),
  food("milk_skim", "Skim milk", ["skim milk", "skimmed milk", "fat free milk", "nonfat milk", "double toned milk"], 34, 3.4, 5, 0.1, drink()),
  food("soy_milk", "Soy milk", ["soy milk", "soya milk"], 54, 3.3, 6.3, 1.8, drink()),
  food("almond_milk", "Almond milk (unsweetened)", ["almond milk", "unsweetened almond milk"], 15, 0.6, 0.3, 1.2, drink()),
  food("greek_yogurt_nonfat", "Greek yogurt (nonfat)", ["greek yogurt", "greek yoghurt", "nonfat greek yogurt", "fat free greek yogurt", "0% greek yogurt"], 59, 10.2, 3.6, 0.4),
  food("greek_yogurt_full", "Greek yogurt (full fat)", ["full fat greek yogurt", "whole milk greek yogurt"], 97, 9, 4, 5),
  food("yogurt", "Plain yogurt / curd", ["yogurt", "yoghurt", "curd", "dahi", "plain yogurt", "curds"], 61, 3.5, 4.7, 3.3),
  food("cheddar", "Cheddar cheese", ["cheese", "cheddar", "cheddar cheese"], 403, 25, 1.3, 33, pc(20, "slice")),
  food("mozzarella", "Mozzarella", ["mozzarella", "mozzarella cheese"], 280, 28, 3.1, 17),
  food("cottage_cheese", "Cottage cheese", ["cottage cheese"], 98, 11.1, 3.4, 4.3),
  food("butter", "Butter", ["butter"], 717, 0.9, 0.1, 81),
  food("ghee", "Ghee", ["ghee", "clarified butter"], 900, 0, 0, 100),
  food("cream", "Heavy cream", ["cream", "heavy cream", "whipping cream"], 340, 2.8, 2.7, 36, drink()),
  food("ice_cream", "Vanilla ice cream", ["ice cream", "vanilla ice cream"], 207, 3.5, 23.6, 11),

  // ── Fruit ─────────────────────────────────────────────────────────────────
  food("banana", "Banana", ["banana", "bananas"], 89, 1.1, 22.8, 0.3, pc(118, "medium banana")),
  food("apple", "Apple", ["apple", "apples"], 52, 0.3, 13.8, 0.2, pc(182, "medium apple")),
  food("orange", "Orange", ["orange", "oranges"], 47, 0.9, 11.8, 0.1, pc(131, "medium orange")),
  food("grapes", "Grapes", ["grapes", "grape"], 69, 0.7, 18.1, 0.2),
  food("strawberries", "Strawberries", ["strawberries", "strawberry"], 32, 0.7, 7.7, 0.3),
  food("blueberries", "Blueberries", ["blueberries", "blueberry"], 57, 0.7, 14.5, 0.3),
  food("mango", "Mango", ["mango", "mangoes", "mangos"], 60, 0.8, 15, 0.4, pc(200, "mango (flesh)")),
  food("watermelon", "Watermelon", ["watermelon"], 30, 0.6, 7.6, 0.2),
  food("pineapple", "Pineapple", ["pineapple"], 50, 0.5, 13.1, 0.1),
  food("papaya", "Papaya", ["papaya"], 43, 0.5, 10.8, 0.3),
  food("pear", "Pear", ["pear", "pears"], 57, 0.4, 15.2, 0.1, pc(178, "medium pear")),
  food("avocado", "Avocado", ["avocado", "avocados"], 160, 2, 8.5, 14.7, pc(150, "avocado")),
  food("dates", "Dates", ["dates", "date", "medjool dates"], 282, 2.5, 75, 0.4, pc(8, "date")),
  food("raisins", "Raisins", ["raisins", "kishmish"], 299, 3.1, 79, 0.5),
  food("kiwi", "Kiwi", ["kiwi", "kiwis", "kiwifruit"], 61, 1.1, 14.7, 0.5, pc(75, "kiwi")),
  food("peach", "Peach", ["peach", "peaches"], 39, 0.9, 9.5, 0.3, pc(150, "medium peach")),
  food("pomegranate", "Pomegranate seeds", ["pomegranate", "pomegranate seeds"], 83, 1.7, 18.7, 1.2),
  food("guava", "Guava", ["guava", "guavas"], 68, 2.6, 14.3, 1, pc(55, "guava")),

  // ── Vegetables ────────────────────────────────────────────────────────────
  food("broccoli", "Broccoli", ["broccoli"], 34, 2.8, 6.6, 0.4),
  food("spinach", "Spinach", ["spinach", "palak"], 23, 2.9, 3.6, 0.4),
  food("carrot", "Carrot", ["carrot", "carrots"], 41, 0.9, 9.6, 0.2, pc(61, "medium carrot")),
  food("tomato", "Tomato", ["tomato", "tomatoes"], 18, 0.9, 3.9, 0.2, pc(123, "medium tomato")),
  food("cucumber", "Cucumber", ["cucumber", "cucumbers"], 15, 0.7, 3.6, 0.1),
  food("onion", "Onion", ["onion", "onions"], 40, 1.1, 9.3, 0.1, pc(110, "medium onion")),
  food("lettuce", "Lettuce / mixed greens", ["lettuce", "mixed greens", "salad greens", "green salad"], 15, 1.4, 2.9, 0.2),
  food("bell_pepper", "Bell pepper", ["bell pepper", "bell peppers", "capsicum", "red pepper", "green pepper"], 31, 1, 6, 0.3),
  food("mushrooms", "Mushrooms", ["mushrooms", "mushroom"], 22, 3.1, 3.3, 0.3),
  food("green_beans", "Green beans", ["green beans", "beans", "french beans"], 31, 1.8, 7, 0.2),
  food("peas", "Green peas", ["peas", "green peas", "matar"], 81, 5.4, 14.5, 0.4),
  food("sweet_corn", "Sweet corn (cooked)", ["corn", "sweet corn", "sweetcorn"], 96, 3.4, 21, 1.5),
  food("cauliflower", "Cauliflower", ["cauliflower", "gobi"], 25, 1.9, 5, 0.3),
  food("cabbage", "Cabbage", ["cabbage"], 25, 1.3, 5.8, 0.1),
  food("zucchini", "Zucchini", ["zucchini", "courgette"], 17, 1.2, 3.1, 0.3),
  food("eggplant", "Eggplant", ["eggplant", "brinjal", "aubergine"], 25, 1, 5.9, 0.2),
  food("okra", "Okra", ["okra", "bhindi", "ladies finger"], 33, 1.9, 7.5, 0.2),

  // ── Nuts, seeds, fats & sweeteners ────────────────────────────────────────
  food("almonds", "Almonds", ["almonds", "almond", "badam"], 579, 21.2, 21.6, 49.9, pc(1.2, "almond")),
  food("peanuts", "Peanuts", ["peanuts", "peanut", "groundnuts"], 567, 25.8, 16.1, 49.2),
  food("peanut_butter", "Peanut butter", ["peanut butter", "pb"], 588, 25, 20, 50),
  food("cashews", "Cashews", ["cashews", "cashew", "kaju"], 553, 18.2, 30.2, 43.9),
  food("walnuts", "Walnuts", ["walnuts", "walnut"], 654, 15.2, 13.7, 65.2),
  food("chia", "Chia seeds", ["chia seeds", "chia"], 486, 16.5, 42.1, 30.7),
  food("flaxseed", "Flaxseed", ["flaxseed", "flax seeds", "flaxseeds", "linseed"], 534, 18.3, 28.9, 42.2),
  food("olive_oil", "Oil (olive/vegetable)", ["olive oil", "oil", "cooking oil", "vegetable oil", "sunflower oil", "canola oil", "mustard oil"], 884, 0, 0, 100),
  food("coconut_oil", "Coconut oil", ["coconut oil"], 892, 0, 0, 99),
  food("mayonnaise", "Mayonnaise", ["mayonnaise", "mayo"], 680, 1, 0.6, 75),
  food("honey", "Honey", ["honey"], 304, 0.3, 82.4, 0),
  food("sugar", "Sugar", ["sugar", "white sugar", "brown sugar"], 387, 0, 100, 0),
  food("jam", "Jam", ["jam", "jelly", "fruit jam"], 278, 0.4, 68.9, 0.1),
  food("dark_chocolate", "Dark chocolate (70%)", ["dark chocolate"], 598, 7.8, 45.9, 42.6),
  food("milk_chocolate", "Milk chocolate", ["chocolate", "milk chocolate"], 535, 7.6, 59.4, 29.7),
  food("hummus", "Hummus", ["hummus", "houmous"], 166, 7.9, 14.3, 9.6),

  // ── Drinks (per 100 ml) ───────────────────────────────────────────────────
  food("coffee_black", "Black coffee", ["coffee", "black coffee", "americano", "espresso", "filter coffee"], 1, 0.1, 0, 0, drink()),
  food("tea_plain", "Tea (no milk/sugar)", ["tea", "black tea", "green tea", "plain tea"], 1, 0, 0.3, 0, drink()),
  food("water", "Water", ["water", "sparkling water"], 0, 0, 0, 0, drink()),
  food("orange_juice", "Orange juice", ["orange juice", "oj"], 45, 0.7, 10.4, 0.2, drink()),
  food("apple_juice", "Apple juice", ["apple juice"], 46, 0.1, 11.3, 0.1, drink()),
  food("cola", "Cola", ["cola", "coke", "coca cola", "pepsi", "soda", "soft drink"], 42, 0, 10.6, 0, drink()),
  food("diet_cola", "Diet cola", ["diet coke", "coke zero", "diet cola", "diet soda", "pepsi max"], 1, 0, 0.1, 0, drink()),
  food("coconut_water", "Coconut water", ["coconut water", "tender coconut water"], 19, 0.7, 3.7, 0.2, drink()),
  food("beer", "Beer", ["beer", "lager"], 43, 0.5, 3.6, 0, drink({ alcohol: true })),
  food("wine", "Wine", ["wine", "red wine", "white wine"], 83, 0.1, 2.7, 0, drink({ alcohol: true })),

  // ── Snacks & common dishes ────────────────────────────────────────────────
  food("pizza", "Cheese pizza", ["pizza", "cheese pizza", "margherita pizza"], 266, 11, 33, 10, pc(107, "slice")),
  food("potato_chips", "Potato chips / crisps", ["potato chips", "crisps", "chips"], 536, 7, 53, 35),
  food("popcorn", "Popcorn (air-popped)", ["popcorn"], 387, 13, 78, 4.5),
  food("cookie", "Chocolate chip cookie", ["cookie", "cookies", "chocolate chip cookie", "biscuit", "biscuits"], 488, 5.4, 64, 24, pc(16, "cookie")),
];

/** alias → food (built once). Later duplicates never override earlier ones. */
export const FOOD_BY_ALIAS: ReadonlyMap<string, Food> = (() => {
  const map = new Map<string, Food>();
  for (const f of FOODS) for (const a of f.aliases) if (!map.has(a)) map.set(a, f);
  return map;
})();
