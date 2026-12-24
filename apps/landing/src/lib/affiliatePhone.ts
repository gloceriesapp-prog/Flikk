// Phone input rules for /join/<CODE>. Accepts what people paste:
// "+91 98765 43210", "919876543210", "09876543210" -> "9876543210".
export function tenDigits(raw: string): string {
  let d = raw.replace(/\D/g, "");
  if (d.length > 10 && d.startsWith("91")) d = d.slice(2);
  if (d.length > 10 && d.startsWith("0")) d = d.slice(1);
  return d.slice(0, 10);
}

export const isMobile = (d: string) => /^[6-9]\d{9}$/.test(d);

export const prettyPhone = (d: string) => (d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d);
