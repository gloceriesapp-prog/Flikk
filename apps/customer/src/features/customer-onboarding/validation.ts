export const validCustomerName = (value: string) => !!value.trim() && value.trim().length <= 100 && !/[\u0000-\u001f\u007f]/.test(value);
export function customerAge(value: string): number | null {
  if (!/^\d{1,3}$/.test(value.trim())) return null;
  const age = Number(value.trim());
  return age >= 1 && age <= 120 ? age : null;
}
