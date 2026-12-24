// Hosts next/image may load (next.config.ts). An admin image elsewhere would
// make next/image throw and break the page, so such images are dropped.
export const IMAGE_HOSTS = ["images.gloceries.com", "cdnfpaolzkpqetmmpyzh.supabase.co"];

export function allowedImage(url: string | null | undefined): string | null {
  try {
    const u = new URL(url ?? "");
    return u.protocol === "https:" && IMAGE_HOSTS.includes(u.hostname) ? u.href : null;
  } catch {
    return null;
  }
}
