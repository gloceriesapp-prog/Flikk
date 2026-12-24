import { CommonActions, StackActions, type NavigationState } from '@react-navigation/native';

export type ShoppingTabRoute = 'Home' | 'Store' | 'Categories' | 'Reorder' | 'PreOrder' | 'Purchase' | 'DealZone';

// These are destinations, not new browse sessions. React Navigation 7's plain
// navigate() appends another route when a matching screen is behind this one.
// Reuse the original destination, also removing duplicates from older sessions.
export function shoppingTabAction(state: Pick<NavigationState, 'index' | 'routes' | 'key'>, name: ShoppingTabRoute) {
  if (state.routes[state.index]?.name === name) return null;
  const existing = state.routes.findIndex(route => route.name === name);
  const action = existing >= 0 && existing < state.index
    ? StackActions.pop(state.index - existing)
    : CommonActions.navigate(name, undefined, { pop: true });
  return { ...action, target: state.key };
}
