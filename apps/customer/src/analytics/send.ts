// Sends the funnel events collected by events.ts to POST /events: every 30
// seconds and when the app goes to the background. Release builds only, so
// development never fills the table.
import { AppState, Platform } from 'react-native';
import { apiRequest } from '../api/client';
import { APP_VERSION } from '../features/app-release/ReleaseGate';
import { putBack, takeBatch, track } from './events';

const FLUSH_EVERY_MS = 30_000;

// Random, made fresh at each launch and never saved: it joins the steps of one
// visit and can't identify a person or a phone. Not used for anything secret.
const sessionId = 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));

let sending = false;
export async function flush(): Promise<void> {
  if (sending) return;
  const events = takeBatch();
  if (!events.length) return;
  sending = true;
  try {
    await apiRequest('/events', { method: 'POST', auth: false, body: { events, session_id: sessionId, app_version: APP_VERSION ?? null, platform: Platform.OS } });
  } catch (error) {
    // Status 0 = never reached the server. Anything else is dropped: analytics
    // must not retry forever.
    if ((error as { status?: number }).status === 0) putBack(events);
  } finally {
    sending = false;
  }
}

let started = false;
/** Called once from App.tsx. */
export function startAnalytics(enabled = !__DEV__): void {
  if (started || !enabled) return;
  started = true;
  track('app_open');
  let wasInBackground = false;
  setInterval(() => void flush(), FLUSH_EVERY_MS);
  AppState.addEventListener('change', (state) => {
    // 'inactive' alone is iOS's control centre or a permission box, not leaving.
    if (state === 'background') { wasInBackground = true; void flush(); }
    else if (state === 'active' && wasInBackground) { wasInBackground = false; track('app_open'); }
  });
}
