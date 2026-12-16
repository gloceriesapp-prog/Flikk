import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { LOCALES, isLocale, type Locale } from '../../../../../packages/localization/config.cjs';
// The customer app offers English and Kannada only. Tulu (Kannada script)
// maps to Kannada; anything else (Hindi, older saved choices) to English.
export const CUSTOMER_LOCALES = LOCALES.filter((row) => row.code === 'en' || row.code === 'kn');
export function customerLocale(value: unknown): Locale {
  return value === 'kn' || value === 'tcy' ? 'kn' : 'en';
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
      locale: 'en',
      uiRevision: 0,
      bumpUiRevision: () => set((state) => ({ uiRevision: state.uiRevision + 1 })),
      chosen: false,
      revision: 0,
      pendingOwner: null,
      dirty: false,
      select: (requested, owner = null) => {
        if (!isLocale(requested)) return;
        const locale = customerLocale(requested);
        if (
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
      acceptRemote: (locale, startedAtRevision, owner) => {
        if (
          isLocale(locale) &&
          get().revision === startedAtRevision &&
          (!get().dirty || (get().pendingOwner !== null && get().pendingOwner !== owner))
        )
          set({ locale: customerLocale(locale), dirty: false, pendingOwner: owner });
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
          : p && isLocale(p.locale)
            ? {
                ...current,
                locale: customerLocale(p.locale),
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
