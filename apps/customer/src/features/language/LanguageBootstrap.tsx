import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { catalogueTargets } from './content/cataloguePrefetch';
import { useQueryClient } from '@tanstack/react-query';
import { isLocale, type Locale } from '../../../../../packages/localization/config.cjs';
import { apiRequest } from '../../api/client';
import { useAuthStore } from '../../store/useAuthStore';
import { useLanguageStore } from './store';
import {
  configureContentTranslations,
  hydrateContentTranslations,
  requestContent,
  activateContentLocale,
  type ContentTranslation,
} from './content/cache';

const syncing = new Map<string, Promise<void>>();
function syncSelection(owner: string, epoch: number) {
  const key = `${owner}:${epoch}`;
  const existing = syncing.get(key);
  if (existing) return existing;
  const task = (async () => {
    while (
      useAuthStore.getState().customerId === owner &&
      useAuthStore.getState().sessionEpoch === epoch
    ) {
      const state = useLanguageStore.getState();
      if (!state.dirty || (state.pendingOwner !== null && state.pendingOwner !== owner)) return;
      const revision = state.revision;
      await apiRequest('/localization/preference', {
        method: 'PATCH',
        body: { locale: state.locale },
      });
      if (
        useAuthStore.getState().customerId !== owner ||
        useAuthStore.getState().sessionEpoch !== epoch
      )
        return;
      useLanguageStore.getState().markSynced(revision);
    }
  })().finally(() => {
    syncing.delete(key);
  });
  syncing.set(key, task);
  return task;
}
export function LanguageBootstrap() {
  const client = useQueryClient();
  const locale = useLanguageStore((s) => s.locale),
    revision = useLanguageStore((s) => s.revision),
    dirty = useLanguageStore((s) => s.dirty);
  const owner = useAuthStore((s) => s.customerId),
    epoch = useAuthStore((s) => s.sessionEpoch),
    signedIn = useAuthStore((s) => !!s.accessToken && !s.isGuest);
  const [hydrated, setHydrated] = useState(useLanguageStore.persist.hasHydrated());
  const [foregroundTick, setForegroundTick] = useState(0);
  useEffect(() => {
    let active = true;
    void Promise.resolve(useLanguageStore.persist.rehydrate()).finally(() => {
      if (active) setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setForegroundTick((t) => t + 1);
    });
    return () => subscription.remove();
  }, []);
  useEffect(
    () =>
      configureContentTranslations(
        async (code, targets) =>
          (
            await apiRequest<{ items: ContentTranslation[] }>('/localization/content', {
              method: 'POST',
              auth: false,
              body: { locale: code, targets },
            })
          ).items,
      ),
    [],
  );
  useEffect(() => {
    activateContentLocale(locale);
    if(locale==='en')return;
    const timer=setTimeout(()=>{
      let remaining=600;
      const recent=client.getQueryCache().getAll().sort((a,b)=>b.state.dataUpdatedAt-a.state.dataUpdatedAt);
      for(const query of recent){if(remaining<=0)break;const targets=catalogueTargets(query.state.data,remaining);requestContent(locale,targets,true);remaining-=targets.length;}
    },0);
    const stop=client.getQueryCache().subscribe(event=>{
      if(event.type==='updated'&&event.action.type==='success')requestContent(locale,catalogueTargets(event.query.state.data),true);
    });
    return()=>{clearTimeout(timer);stop();};
  }, [client, locale]);
  useEffect(() => {
    void hydrateContentTranslations(locale);
  }, [locale]);
  useEffect(() => {
    if (!hydrated || !signedIn || !owner) return;
    const controller = new AbortController(),
      started = useLanguageStore.getState().revision;
    const state = useLanguageStore.getState();
    if (state.dirty && (state.pendingOwner === null || state.pendingOwner === owner)) return;
    void apiRequest<{ locale: Locale }>('/localization/preference', { signal: controller.signal })
      .then((remote) => {
        if (
          !controller.signal.aborted &&
          useAuthStore.getState().customerId === owner &&
          useAuthStore.getState().sessionEpoch === epoch &&
          isLocale(remote.locale)
        )
          useLanguageStore.getState().acceptRemote(remote.locale, started, owner);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [hydrated, signedIn, owner, epoch]);
  useEffect(() => {
    if (!hydrated || !signedIn || !owner || !dirty) return;
    const timer = setTimeout(() => {
      void syncSelection(owner, epoch).catch(() => {});
    }, 300);
    return () => clearTimeout(timer);
  }, [hydrated, signedIn, owner, epoch, locale, revision, dirty, foregroundTick]);
  return null;
}
