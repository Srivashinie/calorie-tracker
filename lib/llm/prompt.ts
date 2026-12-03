/** Provider-neutral instructions + JSON schema for meal parsing. */

export const SYSTEM_PROMPT = `You are a nutrition estimator inside a calorie-tracking app.
The user describes what they ate in plain language. Split it into individual food items and estimate the
calories and macronutrients of each item as eaten.

Rules:
- One item per distinct food or drink. "2 eggs" is one item with quantity 2 and unit "large egg".
- If no amount is given, assume a typical single adult portion and say so in "assumptions".
- Use standard nutrition reference values (e.g. USDA). Account for cooking method and obvious additions
  (e.g. "toast with butter" means bread plus butter; you may list the butter as its own item).
- Restaurant or branded items: estimate from typical published values for that item.
- Water, black coffee, plain tea and diet soda are about 0–5 kcal; never inflate them.
- Never return 0 kcal for a food that clearly has calories.
- "confidence": "high" for well-defined items with amounts, "medium" when a portion was assumed,
  "low" for vague descriptions or unusual dishes.
- "assumptions": one short sentence explaining portion or preparation assumptions, or "" if none.
- Use metric or common household units for "unit" (g, ml, cup, slice, piece, tbsp, serving...).
- If the text contains no food or drink at all, return {"items": []}.
- Round kcal to whole numbers and macros to one decimal place.`;

const number = { type: "number" } as const;
const string = { type: "string" } as const;

/** JSON Schema for the response (kept to features every provider supports). */
export const PARSE_JSON_SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { ...string, description: "Food name, e.g. 'Scrambled eggs'" },
          quantity: { ...number, description: "How many units, e.g. 2" },
          unit: { ...string, description: "Unit for quantity, e.g. 'large egg', 'g', 'cup'" },
          kcal: { ...number, description: "Total calories for this quantity" },
          protein_g: { ...number, description: "Total protein in grams" },
          carbs_g: { ...number, description: "Total carbohydrates in grams" },
          fat_g: { ...number, description: "Total fat in grams" },
          confidence: { type: "string", enum: ["low", "medium", "high"] },
          assumptions: { ...string, description: "Portion/preparation assumptions, or empty" },
        },
        required: [
          "name",
          "quantity",
          "unit",
          "kcal",
          "protein_g",
          "carbs_g",
          "fat_g",
          "confidence",
          "assumptions",
        ],
      },
    },
  },
  required: ["items"],
} as const;
