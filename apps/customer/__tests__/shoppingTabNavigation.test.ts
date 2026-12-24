import { StackRouter } from '@react-navigation/routers';
import { shoppingTabAction, type ShoppingTabRoute } from '../src/navigation/home/shoppingTabAction';

const routeNames: ShoppingTabRoute[] = ['Home', 'Store', 'Categories', 'Reorder', 'PreOrder', 'Purchase'];
const options = { routeNames, routeParamList: {}, routeGetIdList: {} };

it('keeps repeated bottom-tab switches bounded and preserves the original Home route', () => {
  const router = StackRouter({ initialRouteName: 'Home' });
  let state = router.getInitialState(options);
  const homeKey = state.routes[0]!.key;
  for (let cycle = 0; cycle < 20; cycle++) {
    for (const name of ['Store', 'Home', 'Categories', 'Home', 'Reorder', 'Home', 'PreOrder', 'Home', 'Purchase', 'Home'] as const) {
      const action = shoppingTabAction(state, name);
      if (action) {
        const next = router.getStateForAction(state, action, options);
        expect(next).not.toBeNull();
        state = router.getRehydratedState(next!, options);
      }
      expect(state.routes.length).toBeLessThanOrEqual(2);
      expect(state.routes[state.index]!.name).toBe(name);
      expect(state.routes[0]!.key).toBe(homeKey);
    }
  }
  expect(shoppingTabAction(state, 'Home')).toBeNull();
});

it('removes old duplicate browse screens when returning to an existing tab', () => {
  const router = StackRouter({ initialRouteName: 'Home' });
  const initial = router.getInitialState(options);
  const routes = ['Home', 'Store', 'Home', 'Store', 'Home'].map((name, i) => ({ name, key: `${name}-${i}` }));
  const state = { ...initial, index: routes.length - 1, routes };
  const action = shoppingTabAction(state, 'Store')!;
  const next = router.getStateForAction(state, action, options)!;
  expect(next.routes.map(route => route.key)).toEqual(['Home-0', 'Store-1']);
});
