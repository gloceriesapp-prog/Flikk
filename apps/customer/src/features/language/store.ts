import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { isLocale, type Locale } from '../../../../../packages/localization/config.cjs';

// The customer app offers English and Kannada. Tulu (Kannada script) reads as
// Kannada; Hindi falls back to English (older saved or account preferences).
export const CUSTOMER_LOCALES: readonly Locale[] = ['en', 'kn'];
export function customerLocale(value: unknown): Locale | null {
  if (value === 'tcy') return 'kn';
  if (value === 'hi') return 'en';
  return isLocale(value) && CUSTOMER_LOCALES.includes(value) ? value : null;
}

// First launch, before any choice: Kannada when the phone is set to Kannada,
// else English. Intl is built into Hermes, so no native module is needed.
export function deviceLocale(read: () => string | undefined = () => Intl.DateTimeFormat().resolvedOptions().locale): Locale {
  try {
    return read()?.toLowerCase().split(/[-_]/)[0] === 'kn' ? 'kn' : 'en';
  } catch {
    return 'en';
  }
}
interface LanguageState {
  locale: Locale;
  uiRevision: number;
  bumpUiRevision: () => void;
  chosen: boolean;
  revision: number;
  pendingOwner: string | null;
  dirty: boolean;
  select: (locale: Locale, owner?: string | null) => void;
  acceptRemote: (locale: Locale, startedAtRevision: number, owner: string) => void;
  markSynced: (revision: number) => void;
}
export const useLanguageStore = create<LanguageState>()(
  persist(
    (set, get) => ({
      locale: deviceLocale(),
      uiRevision: 0,
      bumpUiRevision: () => set((state) => ({ uiRevision: state.uiRevision + 1 })),
      chosen: false,
      revision: 0,
      pendingOwner: null,
      dirty: false,
      select: (requested, owner = null) => {
        const locale = customerLocale(requested);
        if (
          !locale ||
          (get().locale === locale && get().chosen && get().pendingOwner === owner)
        )
          return;
        set({
          locale,
          chosen: true,
          revision: get().revision + 1,
          pendingOwner: owner,
          dirty: true,
        });
      },
      acceptRemote: (remote, startedAtRevision, owner) => {
        const locale = customerLocale(remote);
        if (
          locale &&
          get().revision === startedAtRevision &&
          (!get().dirty || (get().pendingOwner !== null && get().pendingOwner !== owner))
        )
          set({ locale, dirty: false, pendingOwner: owner });
      },
      markSynced: (revision) => {
        if (get().revision === revision) set({ dirty: false });
      },
    }),
    {
      name: 'gloceries-language-v1',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      skipHydration: true,
      partialize: ({ locale, chosen, revision, pendingOwner, dirty }) => ({
        locale,
        chosen,
        revision,
        pendingOwner,
        dirty,
      }),
      merge: (persisted, current) => {
        const p = persisted as Partial<LanguageState> | null;
        return current.chosen
          ? current
          : p && customerLocale(p.locale)
            ? {
                ...current,
                locale: customerLocale(p.locale)!,
                chosen: p.chosen === true,
                revision: Number.isSafeInteger(p.revision) ? p.revision! : 0,
                pendingOwner: typeof p.pendingOwner === 'string' ? p.pendingOwner : null,
                dirty: p.dirty === true,
              }
            : current;
      },
    },
  ),
);
export function useLocale(): Locale {
  return useLanguageStore((state) => state.locale);
}
