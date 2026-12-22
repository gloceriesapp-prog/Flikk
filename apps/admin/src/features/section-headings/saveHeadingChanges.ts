import type { AppContent } from '@/lib/appContentValidation';

// Apply only this editor's changed heading keys to a fresh snapshot. Existing
// legal/support copy and headings edited elsewhere are retained. A revision
// fence rejects a concurrent change rather than overwriting it.
export async function saveHeadingChanges(
  changes: Record<string, string>,
  request: typeof fetch = fetch,
): Promise<void> {
  if (!Object.keys(changes).length) return;
  const currentResponse = await request('/api/app-content', { cache: 'no-store' });
  const current = (await currentResponse.json()) as AppContent & { error?: string };
  if (!currentResponse.ok)
    throw new Error(current.error || 'Could not load the latest heading settings.');
  const copy = { ...current.copy };
  for (const [key, value] of Object.entries(changes)) {
    if (value.trim()) copy[key] = value;
    else delete copy[key];
  }
  const response = await request('/api/app-content', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Content-Revision': current.updatedAt ?? 'new',
    },
    body: JSON.stringify({ ...current, copy }),
  });
  if (!response.ok) {
    const body = await response.json();
    throw new Error(body.error || 'Could not save heading settings.');
  }
}
