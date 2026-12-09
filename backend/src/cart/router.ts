// PUT /cart — the signed-in customer's cart, mirrored for cart reminders
// (migration 20261207090000). Product IDs and quantities only: names and
// prices always come from the products table, never from the app.
import { Router } from 'express';
import { supabase } from '../db/supabase.js';
import { requireAuth, requireRole, type AuthedRequest } from '../middleware/auth.js';
import { AppError } from '../lib/errors.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MAX_CART_LINES = 100;

export function cartItems(body: unknown): { productId: string; quantity: number }[] {
  const items = (body as { items?: unknown } | null)?.items;
  if (!Array.isArray(items) || items.length > MAX_CART_LINES)
    throw new AppError(400, 'INVALID_CART', 'Invalid cart.');
  return items.map((item) => {
    const { productId, quantity } = (item ?? {}) as Record<string, unknown>;
    if (typeof productId !== 'string' || !UUID.test(productId) || !Number.isSafeInteger(quantity) || (quantity as number) < 1 || (quantity as number) > 9999)
      throw new AppError(400, 'INVALID_CART', 'Invalid cart.');
    return { productId, quantity: quantity as number };
  });
}

export const cartRouter = Router();
cartRouter.use(requireAuth, requireRole('customer'));
cartRouter.put('/', async (req: AuthedRequest, res, next) => {
  try {
    const { data, error } = await supabase.rpc('save_customer_cart', { p_customer_id: req.user!.id, p_items: cartItems(req.body) });
    if (error) throw error;
    res.json({ itemCount: data ?? 0 });
  } catch (error) {
    next(error);
  }
});
