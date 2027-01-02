import { runReleaseMonitoringCheck } from './src/observability/releaseMonitoringCheck';
// Auth gate lives in RootNavigator now — see that file's own note on the
// four states an account can be in (loading / logged out / awaiting store
// setup / awaiting approval / the real app shell). This file's job is just
// the providers every state needs (fonts, safe area, query client) plus
// the order-alert machinery, which is deliberately gated to only run once
// there's a real, approved session — a store owner sitting on the Welcome
// or Waiting-for-approval screen has no orders to be alerted about, and
// priming a notification/audio session before there's anyone to notify is
// wasted work.

import { withCrashReporting } from './src/observability/crashReporting';
import './global.css';
import * as Sentry from '@sentry/react-native';
import { useCallback, useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { QueryClientProvider } from '@tanstack/react-query';
import { createAppQueryClient } from './src/network/queryClient';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootNavigator } from './src/navigation/RootNavigator';
import { onSessionReset } from './src/store/sessionScope';
import { useAuthStore } from './src/store/useAuthStore';
import { AEONIK_FONT_FILES } from './src/theme/fonts';
import { IncomingOrderAlert } from './src/features/incoming-order-alert/IncomingOrderAlert';
import { useOrderRing } from './src/features/order-ring';
import { primeOrderAlertSound } from './src/features/incoming-order-alert/playOrderAlertSound';
import { OrderReminderBanner } from './src/features/order-expiry/components/OrderReminderBanner';
import { useOrderExpiryWatcher } from './src/features/order-expiry/useOrderExpiryWatcher';
import { ReleaseGate } from './src/features/app-release/ReleaseGate';
import { AppUpdateGate } from './src/features/app-update/AppUpdateGate';
import { DeliveryEarnedBanner } from './src/features/delivery-earned-alert/DeliveryEarnedBanner';
import { useDeliveryEarnedWatcher } from './src/features/delivery-earned-alert/useDeliveryEarnedWatcher';
import { OfflineBanner } from './src/components/OfflineBanner';
import { NotificationsOffBanner } from './src/features/push-notifications/NotificationsOffBanner';
import { useForegroundRefresh } from './src/features/foreground-refresh/useForegroundRefresh';
import { initOnlineWiring } from './src/network/onlineWiring';
import { colors } from './src/theme/tokens';

void SplashScreen.preventAutoHideAsync();
void runReleaseMonitoringCheck().catch(() => {});

// Last-resort UI when a render/effect throws anywhere below the navigator.
// Without a boundary, a throw white-screens the whole tree — Sentry.wrap
// reports it but renders nothing. Sentry.ErrorBoundary still reports (it wraps
// componentDidCatch) and this branded fallback replaces the blank screen with a
// retry that resets the boundary and re-renders the navigator.
function AppErrorFallback({ resetError }: { resetError: () => void }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: '#FFFFFF' }}>
      <Text style={{ fontSize: 20, fontWeight: '600', color: colors.ink, textAlign: 'center' }}>
        Something went wrong
      </Text>
      <Text style={{ marginTop: 10, fontSize: 15, color: `${colors.ink}99`, textAlign: 'center' }}>
        The app hit an unexpected error. Try again — your progress is saved.
      </Text>
      <Pressable
        onPress={resetError}
        style={({ pressed }) => ({
          marginTop: 24,
          backgroundColor: colors.primary,
          paddingHorizontal: 28,
          paddingVertical: 14,
          borderRadius: 999,
          opacity: pressed ? 0.9 : 1,
        })}
      >
        <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '600' }}>Try again</Text>
      </Pressable>
    </View>
  );
}

// Shared TanStack Query config (packages/shared/src/query/queryClient.ts):
// staleTime 60s (same base partner already ran — payouts/order-history barely
// change minute to minute, so this skips the redundant automatic refetch for
// data that's still fresh) PLUS the retry fix partner's inline client was
// missing — queries retry only transient (network/5xx) failures twice instead
// of blindly 3x, mutations never auto-retry. One instance, created once.
const queryClient = createAppQueryClient();
onSessionReset(() => { void queryClient.cancelQueries(); queryClient.clear(); });

function AppContent() {
  // Loading the weights here registers them with the OS by font-family
  // name (e.g. "Figtree-Regular") — the actual app-wide default is
  // applied via global.css's `@layer base { * { font-family: ... } }` and
  // its font-weight-utility mapping, not from this hook or any React
  // defaultProps mechanism. Same split as apps/customer/App.tsx's own
  // Figtree setup — see that file's own note on why defaultProps doesn't
  // work with NativeWind's cssInterop-wrapped Text.
  //
  // #28: we deliberately DON'T block the first paint on this. useFonts
  // re-renders when the weights resolve and the system-font fallback swaps to
  // Aeonik on its own — rendering nothing until then (the old `return null`)
  // left the app stuck behind the splash, and bricked it entirely if the font
  // load ever hung. Not destructured: the values aren't read anywhere now.
  useFonts(AEONIK_FONT_FILES);
  const hasFullAccess = useAuthStore((s) => !!s.accessToken && s.hasStore && s.isApproved);
  const sessionEpoch = useAuthStore((s) => s.sessionEpoch);
  const isLoggedIn = useAuthStore((s) => !!s.accessToken);

  // Hide the splash on the first real layout (#28) — no longer waits for fonts,
  // so the UI shows immediately in the system fallback and swaps when Aeonik loads.
  const onRootLayout = useCallback(() => {
    void SplashScreen.hideAsync();
  }, []);

  // Teach react-query's onlineManager AND the offline-banner store about the
  // network from one NetInfo subscription (src/network/onlineWiring.ts). Set up
  // once at app root; torn down on unmount.
  useEffect(() => initOnlineWiring(), []);

  // Single app-root AppState listener: refetch the queue on return-to-foreground
  // (only when a real approved session is polling) and re-check push permission.
  useForegroundRefresh(hasFullAccess, isLoggedIn);

  // Grace-phase enforcer for the two-phase accept window (see
  // features/order-expiry/orderExpiry.ts). Called unconditionally — hooks
  // can't be conditional — but its visible effects (the alert, the
  // reminder banner) are gated below via hasFullAccess, so nothing shows
  // before a store is real and approved even though this keeps ticking in
  // the background regardless.
  useOrderExpiryWatcher();
  // Same "hooks can't be conditional, visible effects are" split as
  // useOrderExpiryWatcher above — the watcher keeps running regardless,
  // DeliveryEarnedBanner below is what's actually gated by hasFullAccess.
  useDeliveryEarnedWatcher();
  // Stops the closed-app ring once the app is open (features/order-ring).
  useOrderRing(hasFullAccess);

  // Warms up the alert sound's audio session + buffers the file itself
  // well before any real order arrives — see playOrderAlertSound.ts's own
  // note on why a lazily-created player risks going silent on the exact
  // first alert after a cold start. Only primed once fully inside the app,
  // not on every cold launch regardless of auth state.
  useEffect(() => {
    if (hasFullAccess) void primeOrderAlertSound();
  }, [hasFullAccess]);

  return (
    // SafeAreaProvider is what powers NativeWind's pt-safe/pb-safe utilities
    // used throughout src/screens — without it those classes resolve to 0.
    <SafeAreaProvider onLayout={onRootLayout}>
        {/* RootNavigator owns its own NavigationContainer — see that
            file's own note on why the auth split lives there now instead
            of here, same shape as apps/customer/App.tsx. */}
        {/* Admin App settings: maintenance / required update replace the
            whole app (features/app-release/ReleaseGate.tsx). */}
        <AppUpdateGate>
        <ReleaseGate>
          {/* Boundary around the navigator subtree so a render/effect throw
              shows the branded fallback above instead of a white screen. */}
          <Sentry.ErrorBoundary fallback={({ resetError }) => <AppErrorFallback resetError={resetError} />}>
            <RootNavigator key={sessionEpoch} />
            {hasFullAccess && (
              <>
                {/* Mounted outside AppNavigator's own tree — a new order
                    needs to interrupt whichever tab is focused. See
                    src/features/incoming-order-alert/IncomingOrderAlert.tsx's
                    own note. */}
                <IncomingOrderAlert key={sessionEpoch} />
                <OrderReminderBanner />
                <DeliveryEarnedBanner />
              </>
            )}
            {/* App-wide, not gated to hasFullAccess — connectivity loss and
                notifications-off both matter on any screen (a store owner stuck
                on Waiting-for-approval still needs to know push is off before
                their first order ever lands). Last in the tree = painted on top. */}
            <OfflineBanner />
            <NotificationsOffBanner />
          </Sentry.ErrorBoundary>
        </ReleaseGate>
        </AppUpdateGate>
        <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}

// Query-aware lifecycle hooks run below this provider. A provider returned
// by the same component cannot provide context to that component's hooks.
function App() {
  return <QueryClientProvider client={queryClient}><AppContent /></QueryClientProvider>;
}

export default withCrashReporting(App);
