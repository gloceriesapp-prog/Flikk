'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { commerceApi, CommerceError } from '../api';
import type { Account, Onboarding } from '../types';
import {
  SESSION_CHANGED,
  SESSION_EXPIRED,
  SESSION_REVISION,
  notifySessionChanged,
} from './sessionEvents';
interface Session {
  account: Account | null;
  profile: Onboarding | null;
  loading: boolean;
  error: string;
  reload: () => Promise<void>;
  signOut: () => Promise<void>;
}
const Context = createContext<Session | null>(null);
export function WebSessionProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null),
    [profile, setProfile] = useState<Onboarding | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  const epoch = useRef(0);
  const flight = useRef<Promise<void> | null>(null);
  const reload = useCallback(() => {
    if (flight.current) return flight.current;
    const revision = epoch.current;
    const work = (async () => {
      try {
        const customer = await commerceApi<Account>('/auth/me');
        const onboarding = await commerceApi<Onboarding>('/auth/customer-onboarding');
        if (epoch.current === revision) {
          setAccount(customer);
          setProfile(onboarding.required ? onboarding : null);
          setError('');
        }
      } catch (e) {
        if (epoch.current === revision) {
          if (e instanceof CommerceError && e.status === 401) {
            setAccount(null);
            setProfile(null);
            setError('');
          } else setError('We could not check your account. Please retry.');
        }
      } finally {
        if (epoch.current === revision) setLoading(false);
      }
    })().finally(() => {
      if (flight.current === work) flight.current = null;
    });
    flight.current = work;
    return work;
  }, []);
  useEffect(() => {
    void reload();
    const changed = () => {
      epoch.current++;
      flight.current = null;
      void reload();
    };
    const expired = () => {
      epoch.current++;
      flight.current = null;
      setAccount(null);
      setProfile(null);
      setLoading(false);
    };
    const storage = (event: StorageEvent) => {
      if (event.key === SESSION_REVISION) changed();
    };
    window.addEventListener(SESSION_CHANGED, changed);
    window.addEventListener(SESSION_EXPIRED, expired);
    window.addEventListener('storage', storage);
    return () => {
      // This is a session generation counter, not a DOM-node reference.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      epoch.current++;
      flight.current = null;
      window.removeEventListener(SESSION_CHANGED, changed);
      window.removeEventListener(SESSION_EXPIRED, expired);
      window.removeEventListener('storage', storage);
    };
  }, [reload]);
  async function signOut() {
    await commerceApi('/session', { method: 'DELETE' });
    epoch.current++;
    setAccount(null);
    setProfile(null);
    setError('');
    setLoading(false);
    notifySessionChanged();
  }
  return (
    <Context.Provider value={{ account, profile, loading, error, reload, signOut }}>
      {children}
    </Context.Provider>
  );
}
export function useWebSession() {
  const value = useContext(Context);
  if (!value) throw new Error('WebSessionProvider missing');
  return value;
}
