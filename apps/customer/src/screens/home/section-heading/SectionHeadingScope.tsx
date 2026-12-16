import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useAppConfig } from '../../../api/appConfig';
import { sectionHeading } from '../../../../../../packages/home-content/sectionHeadings.js';

type Snapshot = { hasTitle: boolean; action?: () => void };
const EMPTY: Snapshot = { hasTitle: false };
function createHeadingStore() {
  let titles = 0;
  let snapshot: Snapshot = EMPTY;
  const actions = new Map<symbol, () => void>();
  const listeners = new Set<() => void>();
  const update = () => {
    const action = actions.values().next().value;
    if (snapshot.hasTitle === titles > 0 && snapshot.action === action) return;
    snapshot = { hasTitle: titles > 0, action };
    listeners.forEach((listener) => listener());
  };
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
    title() {
      titles++;
      update();
      return () => {
        titles--;
        update();
      };
    },
    action(callback: () => void) {
      const key = Symbol();
      actions.set(key, callback);
      update();
      return () => {
        actions.delete(key);
        update();
      };
    },
  };
}
const Context = createContext<{
  store: ReturnType<typeof createHeadingStore>;
  settings: ReturnType<typeof sectionHeading>;
} | null>(null);
const subscribeEmpty = () => () => {};
const emptySnapshot = () => EMPTY;

export function SectionHeadingScope({
  scope,
  id,
  children,
  actionPlacement = 'heading',
}: {
  scope: string;
  id: string;
  children: ReactNode;
  actionPlacement?: 'heading' | 'footer';
}) {
  const { copy } = useAppConfig();
  const [store] = useState(createHeadingStore);
  const settings = useMemo(() => {
    const heading = sectionHeading(copy, scope, id);
    return actionPlacement === 'footer' ? { ...heading, showSeeAll: false } : heading;
  }, [copy, scope, id, actionPlacement]);
  const context = useMemo(() => ({ store, settings }), [store, settings]);
  return <Context.Provider value={context}>{children}</Context.Provider>;
}
export function useSectionHeading() {
  const context = useContext(Context);
  const snapshot = useSyncExternalStore(
    context?.store.subscribe ?? subscribeEmpty,
    context?.store.getSnapshot ?? emptySnapshot,
  );
  useLayoutEffect(() => context?.store.title(), [context?.store]);
  return {
    settings: context?.settings,
    action: context?.settings.showSeeAll ? snapshot.action : undefined,
  };
}
// Register the existing destination in this section’s heading. Explicit footer
// placement remains available for screens without a section-title action.
export function useActionInSectionHeading(onPress: (() => void) | undefined) {
  const context = useContext(Context);
  const latest = useRef(onPress);
  useLayoutEffect(() => {
    latest.current = onPress;
  });
  const enabled = Boolean(onPress);
  useLayoutEffect(() => {
    if (enabled) return context?.store.action(() => latest.current?.());
  }, [context?.store, enabled]);
  const snapshot = useSyncExternalStore(
    context?.store.subscribe ?? subscribeEmpty,
    context?.store.getSnapshot ?? emptySnapshot,
  );
  return Boolean(context?.settings.showSeeAll && snapshot.hasTitle);
}
