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
  // Footer placement: Admin's "See all" switch decides whether the button
  // under the shelf shows at all.
  footerSeeAll: boolean;
  footer: boolean;
} | null>(null);
const subscribeEmpty = () => () => {};
const emptySnapshot = () => EMPTY;

export function SectionHeadingScope({
  scope,
  id,
  children,
  // Footer by default: the "See all products" button sits under the shelf.
  // 'heading' moves it to a View All link in the section title instead.
  actionPlacement = 'footer',
}: {
  scope: string;
  id: string;
  children: ReactNode;
  actionPlacement?: 'heading' | 'footer';
}) {
  const { copy } = useAppConfig();
  const [store] = useState(createHeadingStore);
  const context = useMemo(() => {
    const heading = sectionHeading(copy, scope, id);
    const footer = actionPlacement === 'footer';
    return { store, footer, settings: footer ? { ...heading, showSeeAll: false } : heading, footerSeeAll: footer && heading.showSeeAll };
  }, [store, copy, scope, id, actionPlacement]);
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
// Register the existing destination in this section’s heading. True means the
// footer button must not render: the heading owns the action, or (footer
// placement) Admin switched See all off for this section.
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
  if (!context) return false;
  return context.footer ? !context.footerSeeAll : Boolean(context.settings.showSeeAll && snapshot.hasTitle);
}
