// Single backend-drivable config schema for Home verticals (Glo Now, Meat &
// Seafood, Pooja & Flowers, Pre order, Send). Shared by the backend route
// (GET /home/verticals) and the customer app (useVerticals), so defaults
// ship inside the bundle for instant zero-latency switching and backend
// overrides apply cleanly without an app release or DB migration.

export const VERTICAL_IDS = ['glo-now', 'meat', 'puja', 'preorder', 'send'];
export const NAV_MODE_IDS = ['shop', 'schedule', 'send'];
export const NAV_ICON_IDS = ['home', 'categories', 'deal-zone', 'calendar', 'task', 'account', 'package'];
export const SLA_MODES = ['eta', 'slot', 'badge'];
export const VERTICALS_COPY_KEY = 'home.verticals';

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;
const IST_OFFSET_MS = 330 * 60_000;

export const DEFAULT_VERTICALS = [
  {
    id: 'glo-now',
    enabled: true,
    order: 0,
    label: 'Glo Now',
    shortLabel: 'glo NOW',
    palette: {
      header: '#D72620',
      pageHeader: null,
      card: '#FFF0E8',
      accent: '#D72620',
      ink: '#4A1F18',
      selected: ['#1E5B33', '#1E5B33'],
      pillInk: null,
    },
    hero: { kicker: null, title: null, accentTitle: null, body: null, badge: null },
    categories: { showQuickTabs: true, linkedContentKey: null, showSearch: true },
    hours: null,
    sla: { mode: 'eta', label: null, statusText: null },
    nav: {
      mode: 'shop',
      homeTab: null,
      callToOrder: true,
      cart: true,
      tabs: [
        { id: 'home', label: 'Home', icon: 'home' },
        { id: 'categories', label: 'Categories', icon: 'categories' },
        { id: 'deal-zone', label: 'Deal Zone', icon: 'deal-zone' },
      ],
    },
  },
  {
    id: 'meat',
    enabled: true,
    order: 1,
    label: 'Meat, Seafood and Poultry',
    shortLabel: 'Meat & Seafood',
    palette: {
      header: '#0B5E85',
      pageHeader: null,
      card: '#F2FAFC',
      accent: '#0B5E85',
      ink: '#123E4D',
      selected: ['#FFE042', '#FFD000'],
      pillInk: '#000000',
    },
    hero: { kicker: null, title: null, accentTitle: null, body: null, badge: null },
    categories: { showQuickTabs: false, linkedContentKey: 'meat', showSearch: true },
    hours: null,
    sla: { mode: 'eta', label: null, statusText: null },
    nav: {
      mode: 'shop',
      homeTab: null,
      callToOrder: true,
      cart: true,
      tabs: [
        { id: 'home', label: 'Home', icon: 'home' },
        { id: 'categories', label: 'Categories', icon: 'categories' },
        { id: 'deal-zone', label: 'Deal Zone', icon: 'deal-zone' },
      ],
    },
  },
  {
    id: 'puja',
    // Tile removed from Home (2026-12-22). Its products stay in the
    // catalogue, categories and search; only the header tile is hidden.
    enabled: false,
    order: 2,
    label: 'Pooja & Flowers',
    shortLabel: 'POOJA & FLOWERS',
    palette: {
      header: '#EEF6EA',
      pageHeader: '#EEF6EA',
      card: '#F4FAF1',
      accent: '#3B762D',
      ink: '#294C22',
      selected: ['#67A84B', '#3B762D'],
      pillInk: '#881337',
    },
    hero: { kicker: null, title: 'Mallige & Puja', accentTitle: null, body: 'From shops near you', badge: 'Picked fresh' },
    categories: { showQuickTabs: false, linkedContentKey: null, showSearch: true },
    hours: null,
    sla: { mode: 'eta', label: null, statusText: null },
    nav: {
      mode: 'shop',
      homeTab: null,
      callToOrder: true,
      cart: true,
      tabs: [
        { id: 'home', label: 'Home', icon: 'home' },
        { id: 'categories', label: 'Categories', icon: 'categories' },
        { id: 'deal-zone', label: 'Deal Zone', icon: 'deal-zone' },
      ],
    },
  },
  {
    id: 'preorder',
    enabled: true,
    order: 3,
    label: 'Pre order',
    shortLabel: 'preorder',
    palette: {
      header: '#E4F2F5',
      pageHeader: '#E4F2F5',
      card: '#F3FAFB',
      accent: '#0B5E6E',
      ink: '#10272C',
      selected: ['#168AA0', '#0B5E6E'],
      pillInk: null,
    },
    hero: {
      kicker: 'PLAN AHEAD',
      title: 'Order today,',
      accentTitle: 'get it on your day.',
      body: 'For festivals, functions and the weekly basics.',
      badge: null,
    },
    categories: { showQuickTabs: false, linkedContentKey: null, showSearch: true },
    hours: null,
    sla: { mode: 'slot', label: 'Scheduled delivery', statusText: null },
    nav: {
      mode: 'schedule',
      homeTab: 'schedule',
      callToOrder: false,
      cart: true,
      tabs: [
        { id: 'schedule', label: 'Schedule', icon: 'calendar' },
        { id: 'bookings', label: 'Bookings', icon: 'task' },
        { id: 'account', label: 'Account', icon: 'account' },
      ],
    },
  },
  {
    id: 'send',
    enabled: true,
    order: 4,
    label: 'Send, pick and drop',
    shortLabel: 'SEND',
    palette: {
      header: '#FFF1DF',
      pageHeader: '#FFF1DF',
      card: '#FFF8E3',
      accent: '#FFCC33',
      ink: '#382A08',
      selected: ['#FFBB79', '#EF772E'],
      pillInk: '#382A08',
    },
    hero: {
      kicker: null,
      title: "Pick, drop or shop. We've got it.",
      accentTitle: null,
      body: null,
      badge: 'Coming soon to Udupi, Manipal & Kaup',
    },
    categories: { showQuickTabs: false, linkedContentKey: null, showSearch: false },
    hours: null,
    sla: { mode: 'badge', label: 'Pick & drop', statusText: 'Coming soon' },
    nav: {
      mode: 'send',
      homeTab: 'send-home',
      callToOrder: false,
      cart: false,
      tabs: [
        { id: 'send-home', label: 'Home', icon: 'home' },
        { id: 'my-sends', label: 'My sends', icon: 'package' },
        { id: 'account', label: 'Account', icon: 'account' },
      ],
    },
  },
];

function cleanText(value, maxLen) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= maxLen ? trimmed : null;
}

function cleanColor(value) {
  return typeof value === 'string' && HEX_COLOR.test(value.trim()) ? value.trim().toUpperCase() : null;
}

function cleanHours(value) {
  if (!value || typeof value !== 'object') return null;
  const opens = Number(value.opensMinute);
  const closes = Number(value.closesMinute);
  if (!Number.isInteger(opens) || !Number.isInteger(closes)) return null;
  if (opens < 0 || opens >= closes || closes > 1440) return null;
  return { opensMinute: opens, closesMinute: closes };
}

function cleanTabs(rawTabs, fallback) {
  if (!Array.isArray(rawTabs) || rawTabs.length < 1 || rawTabs.length > 5) return fallback;
  const out = [];
  const seen = new Set();
  for (const item of rawTabs) {
    if (!item || typeof item !== 'object') continue;
    const id = cleanText(item.id, 32);
    const label = cleanText(item.label, 24);
    const icon = NAV_ICON_IDS.includes(item.icon) ? item.icon : null;
    if (!id || !label || !icon || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, label, icon });
  }
  return out.length >= 1 ? out : fallback;
}

function mergeVertical(base, raw) {
  if (!raw || typeof raw !== 'object') return base;
  const paletteRaw = raw.palette && typeof raw.palette === 'object' ? raw.palette : {};
  const heroRaw = raw.hero && typeof raw.hero === 'object' ? raw.hero : {};
  const catRaw = raw.categories && typeof raw.categories === 'object' ? raw.categories : {};
  const slaRaw = raw.sla && typeof raw.sla === 'object' ? raw.sla : {};
  const navRaw = raw.nav && typeof raw.nav === 'object' ? raw.nav : {};
  const selectedRaw = Array.isArray(paletteRaw.selected) && paletteRaw.selected.length === 2
    ? [cleanColor(paletteRaw.selected[0]), cleanColor(paletteRaw.selected[1])]
    : [null, null];

  return {
    id: base.id,
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : base.enabled,
    order: typeof raw.order === 'number' && Number.isFinite(raw.order) ? Math.max(0, Math.min(99, Math.round(raw.order))) : base.order,
    label: cleanText(raw.label, 48) ?? base.label,
    shortLabel: cleanText(raw.shortLabel, 24) ?? base.shortLabel,
    palette: {
      header: cleanColor(paletteRaw.header) ?? base.palette.header,
      pageHeader: paletteRaw.pageHeader === null ? null : (cleanColor(paletteRaw.pageHeader) ?? base.palette.pageHeader),
      card: cleanColor(paletteRaw.card) ?? base.palette.card,
      accent: cleanColor(paletteRaw.accent) ?? base.palette.accent,
      ink: cleanColor(paletteRaw.ink) ?? base.palette.ink,
      selected: selectedRaw[0] && selectedRaw[1] ? [selectedRaw[0], selectedRaw[1]] : base.palette.selected,
      pillInk: paletteRaw.pillInk === null ? null : (cleanColor(paletteRaw.pillInk) ?? base.palette.pillInk),
    },
    hero: {
      kicker: heroRaw.kicker === null ? null : (cleanText(heroRaw.kicker, 32) ?? base.hero.kicker),
      title: heroRaw.title === null ? null : (cleanText(heroRaw.title, 80) ?? base.hero.title),
      accentTitle: heroRaw.accentTitle === null ? null : (cleanText(heroRaw.accentTitle, 80) ?? base.hero.accentTitle),
      body: heroRaw.body === null ? null : (cleanText(heroRaw.body, 140) ?? base.hero.body),
      badge: heroRaw.badge === null ? null : (cleanText(heroRaw.badge, 80) ?? base.hero.badge),
    },
    categories: {
      showQuickTabs: typeof catRaw.showQuickTabs === 'boolean' ? catRaw.showQuickTabs : base.categories.showQuickTabs,
      linkedContentKey: catRaw.linkedContentKey === null ? null : (cleanText(catRaw.linkedContentKey, 48) ?? base.categories.linkedContentKey),
      showSearch: typeof catRaw.showSearch === 'boolean' ? catRaw.showSearch : base.categories.showSearch,
    },
    hours: raw.hours === null ? null : (cleanHours(raw.hours) ?? base.hours),
    sla: {
      mode: SLA_MODES.includes(slaRaw.mode) ? slaRaw.mode : base.sla.mode,
      label: slaRaw.label === null ? null : (cleanText(slaRaw.label, 40) ?? base.sla.label),
      statusText: slaRaw.statusText === null ? null : (cleanText(slaRaw.statusText, 40) ?? base.sla.statusText),
    },
    nav: {
      mode: NAV_MODE_IDS.includes(navRaw.mode) ? navRaw.mode : base.nav.mode,
      homeTab: navRaw.homeTab === null ? null : (cleanText(navRaw.homeTab, 32) ?? base.nav.homeTab),
      callToOrder: typeof navRaw.callToOrder === 'boolean' ? navRaw.callToOrder : base.nav.callToOrder,
      cart: typeof navRaw.cart === 'boolean' ? navRaw.cart : base.nav.cart,
      tabs: cleanTabs(navRaw.tabs, base.nav.tabs),
    },
  };
}

// Accepts either an array of partial vertical configs or a JSON string (as
// stored in app_content.copy['home.verticals']). Always returns all known
// verticals merged with defaults, sorted by order.
export function normalizeVerticals(input) {
  let parsed = input;
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return DEFAULT_VERTICALS.map(v => cloneVertical(v));
    try { parsed = JSON.parse(trimmed); } catch { return DEFAULT_VERTICALS.map(v => cloneVertical(v)); }
  }
  const list = Array.isArray(parsed) ? parsed : (parsed && typeof parsed === 'object' && Array.isArray(parsed.verticals) ? parsed.verticals : []);
  const byId = new Map();
  for (const entry of list) {
    if (entry && typeof entry === 'object' && VERTICAL_IDS.includes(entry.id) && !byId.has(entry.id)) {
      byId.set(entry.id, entry);
    }
  }
  return DEFAULT_VERTICALS
    .map(base => mergeVertical(base, byId.get(base.id)))
    .sort((a, b) => a.order - b.order || VERTICAL_IDS.indexOf(a.id) - VERTICAL_IDS.indexOf(b.id));
}

function cloneVertical(v) {
  return {
    ...v,
    palette: { ...v.palette, selected: [v.palette.selected[0], v.palette.selected[1]] },
    hero: { ...v.hero },
    categories: { ...v.categories },
    hours: v.hours ? { ...v.hours } : null,
    sla: { ...v.sla },
    nav: { ...v.nav, tabs: v.nav.tabs.map(t => ({ ...t })) },
  };
}

export function findVertical(verticals, id) {
  return verticals.find(v => v.id === id) ?? DEFAULT_VERTICALS.find(v => v.id === id) ?? DEFAULT_VERTICALS[0];
}

export function istMinuteOfDay(nowMs = Date.now()) {
  const ist = new Date(nowMs + IST_OFFSET_MS);
  return ist.getUTCHours() * 60 + ist.getUTCMinutes();
}

export function isVerticalOpen(vertical, platformHours, nowMs = Date.now()) {
  const effective = vertical?.hours ?? platformHours;
  if (!effective || !Number.isInteger(effective.opensMinute) || !Number.isInteger(effective.closesMinute)) return true;
  if (effective.opensMinute === 0 && effective.closesMinute === 1440) return true;
  const minute = istMinuteOfDay(nowMs);
  return minute >= effective.opensMinute && minute < effective.closesMinute;
}
