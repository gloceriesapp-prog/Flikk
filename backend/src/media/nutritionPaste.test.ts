import { describe, expect, it } from 'vitest';
import { toNutrition } from '../../../packages/product-form/src/lib/nutrition';
import { parseNutritionText } from '../../../packages/product-form/src/lib/nutritionPaste';

const cells = (text: string) => parseNutritionText(text).nutrition!.rows.map((r) => [r.label, r.value, ...(r.more ?? [])]);

describe('parseNutritionText', () => {
  it('reads a table copied as tabs, with heading and footnote', () => {
    const { nutrition, skipped } = parseNutritionText(
      'Nutritional Information\nNutrient\tPer 100 g\t%RDA\nEnergy (kcal)\t250\t12%\nProtein (g)\t8.5\t\n* %RDA based on a 2000 kcal diet');
    expect(skipped).toEqual([]);
    expect(nutrition).toMatchObject({ basis: 'Nutritional Information', columns: 3, note: '* %RDA based on a 2000 kcal diet' });
    expect(nutrition!.rows[0]).toEqual({ label: 'Nutrient', value: 'Per 100 g', more: ['%RDA'], bold: [true, true, true] });
    expect(nutrition!.rows[1]).toEqual({ label: 'Energy (kcal)', value: '250', more: ['12%'] });
    expect(toNutrition({ nutrition })).toBeTruthy();
  });

  it('reads a markdown table and keeps bold cells', () => {
    const { nutrition } = parseNutritionText('## Nutrition Facts (per 100 g)\n\n| Nutrient | Amount |\n|---|---:|\n| **Energy** | 250 kcal |\n| Protein | <0.5 g |');
    expect(nutrition!.basis).toBe('Nutrition Facts');
    expect(nutrition!.columns).toBe(2);
    expect(nutrition!.rows.map((r) => [r.label, r.value])).toEqual([['Nutrient', 'Amount'], ['Energy', '250 kcal'], ['Protein', '<0.5 g']]);
    expect(nutrition!.rows[1]!.bold).toEqual([true, false]);
  });

  it('reads plain lines in any of the usual shapes', () => {
    expect(cells('Energy: 250 kcal\n- Protein 8 g 12%\nTotal Fat - 3.2g\nVitamin B12 1 mcg\nServing size: 30 g\n4 servings per pack'))
      .toEqual([['Energy', '250 kcal'], ['Protein', '8 g', '12%'], ['Total Fat', '3.2g'], ['Vitamin B12', '1 mcg'], ['Serving size', '30 g'], ['4 servings per pack', '']]);
  });

  it('adds the amount line only when the pasted heading says it', () => {
    expect(cells('Nutritional values per 100 ml\nEnergy 60 kcal')[0]).toEqual(['Amount per 100 ml', '']);
    expect(cells('Energy 60 kcal')).toEqual([['Energy', '60 kcal']]);
  });

  it('reports what does not fit instead of dropping it silently', () => {
    const wide = parseNutritionText('A\t1\t2\t3\t4');
    expect(wide.nutrition!.columns).toBe(4);
    expect(wide.skipped).toEqual(['A: more than 4 columns, left out 4']);
    const long = parseNutritionText(Array.from({ length: 32 }, (_, i) => `Item${i} ${i} g`).join('\n'));
    expect(long.nutrition!.rows).toHaveLength(30);
    expect(long.skipped).toHaveLength(2);
    expect(parseNutritionText('Energy 1 g\nhello there').skipped).toEqual(['Not understood: hello there']);
  });

  it('returns nothing for text with no values', () => {
    expect(parseNutritionText('just some words').nutrition).toBeNull();
    expect(parseNutritionText('').nutrition).toBeNull();
  });
});
