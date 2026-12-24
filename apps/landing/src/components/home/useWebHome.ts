'use client';
// The home layout the founder set in admin. Fetched once per page load and
// shared; if it cannot load, the built-in default layout is used.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { commerceApi } from '@/features/commerce/api';
import { readWebHome, type WebDevice, type WebHome } from '../../../../../packages/home-content/webHome.js';

let request: Promise<WebHome> | null = null;
function load() {
  request ??= commerceApi<unknown>('/app-config/web-home')
    .then(readWebHome)
    .catch(() => {
      request = null;
      return readWebHome(null);
    });
  return request;
}

/** null until loaded. Also publishes the category colour as a CSS variable. */
export function useWebHome(): WebHome | null {
  const [home, setHome] = useState<WebHome | null>(null);
  useEffect(() => {
    let active = true;
    void load().then((value) => {
      if (!active) return;
      document.documentElement.style.setProperty('--shop-category-bg', value.categoryBg);
      setHome(value);
    });
    return () => {
      active = false;
    };
  }, []);
  return home;
}

const PHONE = '(max-width: 767px)';
function subscribe(onChange: () => void) {
  const query = window.matchMedia(PHONE);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** Which of the two layouts applies; null while rendering on the server. */
export function useDevice(): WebDevice | null {
  return useSyncExternalStore<WebDevice | null>(
    subscribe,
    () => (window.matchMedia(PHONE).matches ? 'mobile' : 'desktop'),
    () => null,
  );
}
