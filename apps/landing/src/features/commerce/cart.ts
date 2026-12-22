import type { CartLine } from './types';
export const CART_STORAGE = 'gloceries.web.cart.v1';
export function lineKey(
  line: Pick<CartLine, 'product_id' | 'variant_id' | 'cut_size' | 'option_id' | 'serving'>,
) {
  return JSON.stringify([
    line.product_id,
    line.variant_id,
    line.cut_size ?? null,
    line.option_id ?? null,
    line.serving ?? null,
  ]);
}
export function checkoutItems(lines: CartLine[]) {
  return lines.map((line) => ({
    product_id: line.product_id,
    variant_id: line.variant_id,
    quantity: line.quantity,
    ...(line.cut_size ? { cut_size: line.cut_size } : {}),
    ...(line.option_id ? { option_id: line.option_id } : {}),
    ...(line.serving ? { serving: line.serving } : {}),
  }));
}
export function changeQuantity(lines: CartLine[], line: CartLine, delta: number): CartLine[] {
  const current = lines.find((item) => item.key === line.key);
  const quantity = Math.max(0, Math.min(999, (current?.quantity ?? 0) + delta));
  if (!quantity) return lines.filter((item) => item.key !== line.key);
  if (!current) return lines.length >= 100 ? lines : [...lines, { ...line, quantity }];
  return lines.map((item) => (item.key === line.key ? { ...item, quantity } : item));
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function restoreCart(value: string | null): CartLine[] {
  try {
    const data = JSON.parse(value ?? '[]');
    if (!Array.isArray(data)) return [];
    return data
      .slice(0, 100)
      .filter(
        (line: CartLine) =>
          line &&
          uuid.test(line.product_id) &&
          uuid.test(line.store_id) &&
          (line.variant_id === null || uuid.test(line.variant_id)) &&
          typeof line.name === 'string' &&
          typeof line.unit === 'string' &&
          Number.isFinite(line.price) &&
          line.price >= 0 &&
          Number.isInteger(line.quantity) &&
          line.quantity > 0 &&
          line.quantity <= 999 &&
          (!line.cut_size || ['small', 'medium', 'large'].includes(line.cut_size)) &&
          (!line.option_id || uuid.test(line.option_id)) &&
          (!line.serving || ['chilled', 'room_temperature'].includes(line.serving)),
      )
      .map((line: CartLine) => ({ ...line, key: lineKey(line) }))
      .filter(
        (line: CartLine, index: number, all: CartLine[]) =>
          all.findIndex((other) => other.key === line.key) === index,
      );
  } catch {
    return [];
  }
}
