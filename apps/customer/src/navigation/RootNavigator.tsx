import { LocalizedText as Text } from "../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../features/language/translate";
// Splits the app in two: AuthNavigator while logged out, AppNavigator once a
// session token exists — OR once the person has explicitly chosen to browse
// as a guest (LoginScreen.tsx's own Skip button, useAuthStore's own isGuest
// flag). Waits on SecureStore hydration first (cold-start session check —
// PRD screen C1's "cold start / returning user" variant) so a returning
// user never flashes the wrong stack before landing on the right one.
// isGuest is in-memory only (see useAuthStore.ts's own note) so it doesn't
// need to wait on hydration the way accessToken does.
//
// Also hydrates useLocationStore here, before AppNavigator ever mounts —
// AppNavigator picks its initial route (LocationPermission vs. Home) off that
// store synchronously on mount, so it needs to already be hydrated by then.

import { useDeliverySettingsSync } from '../api/deliverySettings';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { onAccountBlocked } from '../api/accountBlocked';
import { NavigationContainer } from '@react-navigation/native';
import { useAuthStore } from '../store/useAuthStore';
import { useLocationStore } from '../store/useLocationStore';
import { useCartStore } from '../store/useCartStore';
import { useWishlistStore } from '../store/useWishlistStore';
import { AuthNavigator } from './AuthNavigator';
import { StartupWelcome } from '../components/StartupWelcome';
import { AppNavigator } from './AppNavigator';
import { linking } from './linking';
import { useNotifications } from '../features/notifications/useNotifications';
import { notificationNavigation, flushOrderNotification, setNotificationNavigationAllowed } from '../features/notifications/navigation';
import { useCustomerOnboarding } from '../features/customer-onboarding/useCustomerOnboarding';
import { CustomerAccountGate } from '../features/customer-onboarding/CustomerAccountGate';
import { navigationIntegration } from '../observability/crashReporting';

export const ONBOARDING_STALL_MS = 12_000;
export function RootNavigator() {
  useLanguageRender();
  useDeliverySettingsSync();
  useNotifications();
  const { accessToken, customerId, isHydrated: authHydrated, hydrationError: authError, hydrate: hydrateAuth } = useAuthStore();
  // Starts loading during the welcome. SessionNavigation reads the result.
  useCustomerOnboarding();
  const { isHydrated: locationHydrated, hydrationError: locationError, hydrate: hydrateLocation } = useLocationStore();
  const [welcomeFinished, setWelcomeFinished] = useState(false);
  const finishWelcome = useCallback(() => setWelcomeFinished(true), []);
  const [cartReady, setCartReady] = useState(false);
  const [cartError, setCartError] = useState(false);
  const [cartRetry, setCartRetry] = useState(0);

  useEffect(() => {
    hydrateAuth();
    hydrateLocation();
  }, [hydrateAuth, hydrateLocation]);

  // Admin blocked this account: api/client.ts already signed it out.
  useEffect(() => onAccountBlocked((message) => Alert.alert('Account blocked', message)), []);

  useEffect(() => {
    if (!authHydrated || authError) return;
    let mounted = true;
    const stop = useCartStore.persist.onFinishHydration(() => { if (mounted) setCartReady(true); });
    Promise.resolve(useCartStore.persist.rehydrate()).then(() => {
      if (mounted && !useCartStore.persist.hasHydrated()) { setCartError(true); setCartReady(true); }
    }).catch(() => { if (mounted) { setCartError(true); setCartReady(true); } });
    return () => { mounted = false; stop(); };
  }, [authHydrated, authError, cartRetry]);

  const hydrated = authHydrated && locationHydrated && (cartReady || !!authError);

  // Wishlist is account-backed now (useWishlistStore's own note) — loaded
  // once per fresh login same as the push-token registration above, and
  // reset back to empty on logout so one device signing out of account A
  // and into account B never shows A's hearts before B's own load()
  // resolves.
  useEffect(() => {
    if (!authHydrated) return;
    if (accessToken) {
      void useWishlistStore.getState().load();
    } else {
      useWishlistStore.getState().reset();
    }
  }, [authHydrated, accessToken]);

  // Keep the artwork visible briefly (StartupWelcome WELCOME_MS) after display,
  // while restoring the session, location and cart in parallel. Later sign-ins
  // do not replay it.
  if (!hydrated || !welcomeFinished) return <StartupWelcome onFinished={finishWelcome} />;

  if (authError || locationError || cartError) {
    return <View className="flex-1 items-center justify-center gap-5 bg-white px-8">
      <Text className="text-center text-xl font-bold text-ink">{translateUI("ui.e618b8c7ec815ef6", undefined, "Let’s try that again")}</Text>
      <Text className="text-center text-base text-ink/60">{authError || locationError || 'Couldn’t restore your saved cart. Please retry.'}</Text>
      <Pressable accessibilityRole="button" onPress={() => { void hydrateAuth(); void hydrateLocation(); setCartReady(false); setCartError(false); setCartRetry(v => v + 1); }} className="rounded-xl bg-primary px-7 py-3">
        <Text className="font-bold text-white">{translateUI("ui.6cee182b14945eec", undefined, "Retry startup")}</Text>
      </Pressable>
    </View>;
  }

  // Keyed by account: sign-in swaps in a new query cache (accountCache.ts), and
  // a query only follows it when the component that reads it remounts.
  return <SessionNavigation key={customerId ?? 'guest'} />;
}

function SessionNavigation() {
  useLanguageRender();
  const { accessToken, customerId, isGuest } = useAuthStore();
  const onboarding = useCustomerOnboarding();
  // Never spin forever on "Getting your account ready": if the account isn't
  // loaded within 12 s (a request that hangs instead of failing), show Retry
  // and Sign out instead.
  const [accountRetry, setAccountRetry] = useState(0);
  const [stalledAttempt, setStalledAttempt] = useState<string | null>(null);
  const waitingForAccount = !!accessToken && !onboarding.data && !onboarding.isError;
  const accountAttempt = `${customerId}:${onboarding.dataUpdatedAt}:${onboarding.errorUpdatedAt}:${accountRetry}`;
  const onboardingStalled = waitingForAccount && stalledAttempt === accountAttempt;
  useEffect(() => {
    if (!waitingForAccount) return;
    const timer = setTimeout(() => setStalledAttempt(accountAttempt), ONBOARDING_STALL_MS);
    return () => clearTimeout(timer);
  }, [waitingForAccount, accountAttempt]);
  const canEnterApp = !!accessToken ? onboarding.data?.required === false : isGuest;
  useLayoutEffect(() => {
    setNotificationNavigationAllowed(canEnterApp);
    return () => setNotificationNavigationAllowed(false);
  }, [canEnterApp]);
  return (
    <NavigationContainer
      linking={linking}
      ref={notificationNavigation}
      onReady={() => {
        // Hook Sentry route-change tracing to the real container (issue #31).
        // onReady re-fires when the container remounts on login/logout (the
        // `key` change), which re-registers against the new container — safe.
        navigationIntegration.registerNavigationContainer(notificationNavigation);
        if (canEnterApp) void flushOrderNotification();
      }}
    >
      {accessToken
        ? <CustomerAccountGate state={onboarding.data} failed={onboarding.isError || onboardingStalled}
            onRetry={() => { setAccountRetry(value => value + 1); void onboarding.refetch({ cancelRefetch: true }); }}
            onSignOut={() => { void useAuthStore.getState().clear(); }}><AppNavigator /></CustomerAccountGate>
        : isGuest ? <AppNavigator /> : <AuthNavigator />}
    </NavigationContainer>
  );
}
