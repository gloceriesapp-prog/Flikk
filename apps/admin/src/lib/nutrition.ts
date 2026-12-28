// The product page's nutrition table. Values are typed from the pack label as text.
export interface NutritionRow { label: string; value: string }
export interface Nutrition { basis: string; rows: NutritionRow[] }

export const NUTRITION_BASES = ['Per 100 g', 'Per 100 ml', 'Per serving'];
export const USUAL_NUTRIENTS = ['Energy', 'Protein', 'Carbohydrate', 'Fiber', 'Sugars', 'Total Fat'];
export const NUTRITION_LIMITS = { rows: 20, label: 40, value: 30, basis: 30 };

/** undefined: leave as saved. null: remove it. Rows left completely blank are dropped. */
export function toNutrition(input: { nutrition?: Nutrition | null }): Nutrition | null | undefined {
  const value = input.nutrition;
  if (value === undefined || value === null) return value;
  if (typeof value !== 'object' || !Array.isArray(value.rows)) throw new Error('Nutrition info is not valid.');
  const rows = value.rows
    .map((row) => ({ label: String(row?.label ?? '').trim(), value: String(row?.value ?? '').trim() }))
    .filter((row) => row.label || row.value);
  if (!rows.length) return null;
  if (rows.length > NUTRITION_LIMITS.rows) throw new Error(`Nutrition info can have up to ${NUTRITION_LIMITS.rows} rows.`);
  for (const row of rows) {
    if (!row.label) throw new Error(`Name the nutrition row with the value "${row.value}".`);
    if (!row.value) throw new Error(`Enter a value for ${row.label}, or remove that nutrition row.`);
    if (row.label.length > NUTRITION_LIMITS.label) throw new Error(`Nutrient names can be up to ${NUTRITION_LIMITS.label} characters.`);
    if (row.value.length > NUTRITION_LIMITS.value) throw new Error(`Nutrition values can be up to ${NUTRITION_LIMITS.value} characters.`);
  }
  const basis = String(value.basis ?? '').trim();
  if (!basis) throw new Error('Choose what the nutrition values are for, such as Per 100 g.');
  if (basis.length > NUTRITION_LIMITS.basis) throw new Error(`The nutrition heading can be up to ${NUTRITION_LIMITS.basis} characters.`);
  return { basis, rows };
}

export const INGREDIENTS_LIMIT = 2000;

/** undefined: leave as saved. null or blank: remove them. Typed from the pack label, kept as written. */
export function toIngredients(input: { ingredients?: string | null }): string | null | undefined {
  const value = input.ingredients;
  if (value === undefined || value === null) return value;
  if (typeof value !== 'string') throw new Error('Ingredients are not valid.');
  const text = value.trim();
  if (text.length > INGREDIENTS_LIMIT) throw new Error(`Ingredients can be up to ${INGREDIENTS_LIMIT} characters.`);
  return text || null;
}
