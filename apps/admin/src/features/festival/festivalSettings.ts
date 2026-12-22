export interface FestivalAppearance {
  tab_title: string;
  tab_header_color: string;
  tab_background_color: string;
  tab_header_image_url: string | null;
  tab_banner_image_url: string | null;
  tab_enabled: boolean;
}
export async function saveFestivalAppearance(patch: Partial<FestivalAppearance>): Promise<FestivalAppearance> {
  const response = await fetch('/api/festival-greeting');
  if (!response.ok) throw new Error('Could not reload the festival settings. Try saving again.');
  const current = await response.json();
  if (!current || typeof current.tab_title !== 'string') throw new Error('Configure the festival settings first.');
  const saved = await fetch('/api/festival-greeting', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...current, ...patch }) });
  const body = await saved.json();
  if (!saved.ok) throw new Error(body.error ?? 'The image uploaded, but its settings could not be saved. Retry Save.');
  return body as FestivalAppearance;
}
