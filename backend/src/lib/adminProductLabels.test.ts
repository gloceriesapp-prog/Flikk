import { beforeEach, describe, expect, it, vi } from 'vitest';

const update = vi.fn();
const eq = vi.fn();
vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: { from: () => ({ update }) } }));

const { saveProductIngredients } = await import('@/lib/catalogueSave');

beforeEach(() => {
  update.mockReset().mockReturnValue({ eq });
  eq.mockReset().mockResolvedValue({ error: null });
});

describe('saveProductIngredients', () => {
  it('writes only its own column, and nothing when not sent', async () => {
    await saveProductIngredients('p1', undefined);
    expect(update).not.toHaveBeenCalled();
    await saveProductIngredients('p1', 'Salt');
    expect(update).toHaveBeenCalledWith({ ingredients: 'Salt' });
    expect(eq).toHaveBeenCalledWith('id', 'p1');
  });

  it('says the database needs the update when the column is missing', async () => {
    eq.mockResolvedValue({ error: { code: 'PGRST204', message: 'missing' } });
    await expect(saveProductIngredients('p1', 'Salt')).rejects.toThrow(/needs the ingredients update/);
  });
});
