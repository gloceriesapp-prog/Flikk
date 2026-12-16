// Only a revision is broadcast. Credentials and account data stay out of storage/events.
export const SESSION_CHANGED = 'gloceries:session-changed';
export const SESSION_EXPIRED = 'gloceries:session-expired';
export const SESSION_REVISION = 'gloceries.web.session-revision';
export function notifySessionChanged() {
  window.dispatchEvent(new Event(SESSION_CHANGED));
  try {
    localStorage.setItem(SESSION_REVISION, String(Date.now()));
  } catch {}
}
