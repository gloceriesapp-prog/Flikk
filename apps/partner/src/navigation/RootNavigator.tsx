// Splits the app into the five states an account can be in — this is the
// "becomes a RootNavigator reading useAuthStore" App.tsx has been
// pointing at since before any of this existed:
//
// 1. Not hydrated yet (checking SecureStore), OR the fixed WELCOME_
//    DURATION_MS splash timer hasn't elapsed yet → WelcomeScreen, a real
//    timed brand gate shown on EVERY cold open regardless of how fast
//    hydration itself resolves — same pattern apps/customer's own
//    RootNavigator.tsx/WelcomeScreen.tsx already establish, not a
//    loading spinner with a logo slapped on. Whichever finishes last —
//    the timer or hydration/status-check — is what actually reveals the
//    real stack.
// 2. No session → AuthNavigator, starting at Login (no separate tappable
//    "Get Started" step anymore — per an explicit ask to drop it, this
//    screen's own timed gate above already IS the brand moment).
// 3. Session, no store, wizard not submitted yet → AuthNavigator again,
//    dropped straight onto Store Setup — a returning owner who closed the
//    app mid-registration shouldn't replay Welcome/Login/OTP.
// 4. Session, no store, but application_submitted → WaitingApprovalScreen,
//    standalone (no tab chrome — specs/00-foundation/auth-and-roles.md's
//    "full app-state gate," not endpoint-level filtering). A real `stores`
//    row only gets created at approval time now (backend's
//    storeOnboarding.ts's own note), so "no store yet" alone can't tell a
//    submitted application apart from an abandoned wizard anymore —
//    application_submitted is what actually distinguishes them.
// 5. Session + store (only ever true post-approval) → AppNavigator, the
//    real app shell. is_approved is still checked too, defense in depth —
//    a real store existing should always mean approved given how it's
//    created now, but this doesn't trust that invariant blindly.
//
// Also re-checks approval/store/application status after hydration when a
// token exists. A failed check never counts as "not approved": the last
// confirmed status is used, or a retry screen (statusGate.ts).

import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { checkAccountStatus } from '../api/auth';
import { ApiError } from '../api/client';
import {
  flushPendingNotificationTap,
  registerPushToken,
  watchNotificationTaps,
  watchPushTokenRotation,
} from '../features/push-notifications/registerPushToken';
import { WaitingApprovalScreen } from '../screens/onboarding/WaitingApprovalScreen';
import { PartnerSuspendedScreen } from '../screens/onboarding/PartnerSuspendedScreen';
import { WelcomeScreen } from '../screens/onboarding/WelcomeScreen';
import { useAuthStore } from '../store/useAuthStore';
import { colors } from '../theme/tokens';
import { navigationRef } from './navigationRef';
import { computeColdStartDone } from './coldStart';
import { statusGate } from './statusGate';
import { StatusUnavailableScreen } from '../screens/onboarding/StatusUnavailableScreen';
import { AuthNavigator } from './AuthNavigator';
import { AppNavigator } from './AppNavigator';

// Short brand floor, not a fixed wall: the splash is hydration-gated now —
// WelcomeScreen reveals the real stack the instant SecureStore hydration is
// done, as long as this minimum has elapsed so it never just flashes. Was a
// flat 2000ms imposed on every cold open regardless of how fast hydration
// resolved. computeColdStartDone (./coldStart, self-checked) is the gate; same
// shape as the fix going into apps/customer.
const WELCOME_MIN_MS = 650;

// Dev-only: flip to true to jump straight into the onboarding wizard
// (OnboardingIntro → StoreDetails → …) without a real token/no-store
// account. OnboardingIntro's draft fetch fails silently and falls back to
// an empty draft, so the whole flow is walkable with no backend. __DEV__
// guards it out of any production build. Set back to false when done.
// ponytail: a plain constant, not a settings toggle — it's a dev peek.
const DEV_FORCE_ONBOARDING = false;

export function RootNavigator() {
  const {
    accessToken,
    sessionEpoch,
    isApproved,
    hasStore,
    applicationSubmitted,
    isHydrated,
    hydrate,
    setApproved,
    setHasStore,
    setApplicationSubmitted,
    setRejection,
    partnerSuspended,
    setPartnerSuspension,
    clear,
    statusKnown,
    confirmStatus,
  } = useAuthStore();
  const hasSession = !!accessToken;
  const [checkedSessionEpoch, setCheckedSessionEpoch] = useState<number | null>(null);
  const [failedSessionEpoch, setFailedSessionEpoch] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [failures, setFailures] = useState(0);
  // A short brand floor, flipped by a one-shot timer so the gate re-evaluates
  // once the floor passes even if hydration finished first. Boolean-flag
  // pattern (same as apps/customer's RootNavigator) — never read a ref's
  // .current during render (react-hooks/refs forbids it).
  const [minElapsed, setMinElapsed] = useState(false);

  useEffect(() => {
    if (!accessToken || !isApproved || !hasStore || partnerSuspended) return;
    const timer = setTimeout(flushPendingNotificationTap, 0);
    return () => clearTimeout(timer);
  }, [accessToken, isApproved, hasStore, partnerSuspended]);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    const id = setTimeout(() => setMinElapsed(true), WELCOME_MIN_MS);
    return () => clearTimeout(id);
  }, []);

  // Registered once per session identity, same as the
  // status recheck below — a pending owner still gets their token saved
  // now (backend's POST /auth/push-token is requireAuth only, not
  // requireApproved) so admin's approve action can reach them the instant
  // it happens, not only after this app is reopened.
  useEffect(() => {
    if (!isHydrated || !hasSession) return;
    void registerPushToken();
  }, [isHydrated, hasSession, sessionEpoch]);

  useEffect(() => {
    if (!isHydrated || !hasSession) return;
    const stopRotation = watchPushTokenRotation();
    const stopTaps = watchNotificationTaps();
    return () => {
      stopRotation();
      stopTaps();
    };
  }, [isHydrated, hasSession, sessionEpoch]);

  useEffect(() => {
    if (!isHydrated || !hasSession) return;

    let cancelled = false;
    checkAccountStatus()
      .then(({ is_approved, has_store, application_submitted, is_rejected, rejection_reason, partner_suspended, partner_suspended_reason }) => {
        if (cancelled) return;
        setApproved(is_approved);
        setHasStore(has_store);
        setApplicationSubmitted(application_submitted);
        setRejection(!!is_rejected, rejection_reason ?? null);
        setPartnerSuspension(partner_suspended === true, partner_suspended_reason ?? null);
        setFailedSessionEpoch(null);
        confirmStatus();
      })
      .catch((err) => {
        // A 401 here means the stored token is genuinely invalid (expired,
        // or a leftover devAuthFallback "dev:<phone>" token from before a
        // real backend existed — see StoreReviewScreen.tsx's own note on
        // that exact failure mode) — the backend rejected it outright,
        // it's not coming back on its own. Left uncleared, this token
        // stays in SecureStore forever: accessToken keeps looking
        // "logged in" to RootNavigator's own branch below, so the app
        // never falls back to Welcome/Login and just gets stuck wherever
        // hasStore/isApproved's stale local defaults happen to point.
        // Any other failure (network blip, backend genuinely down) is
        // left alone — a possibly-still-valid session shouldn't be logged
        // out just because one status check didn't get through.
        if (err instanceof ApiError && err.status === 401) {
          void clear();
        } else if (!cancelled) {
          setFailedSessionEpoch(sessionEpoch);
          setFailures((value) => value + 1);
        }
      })
      .finally(() => {
        if (!cancelled) setCheckedSessionEpoch(sessionEpoch);
      });

    return () => {
      cancelled = true;
    };
    // Recheck on login/account change, not token rotation or this effect's
    // own approval/store updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHydrated, hasSession, sessionEpoch, attempt]);

  // Keep trying after a failed check, so the app recovers on its own.
  const checkFailed = failedSessionEpoch === sessionEpoch;
  useEffect(() => {
    if (!hasSession || !checkFailed) return;
    // Counted when a check fails, so a slow one is never cut off by the next.
    const timer = setTimeout(() => setAttempt((value) => value + 1), 5000);
    return () => clearTimeout(timer);
  }, [hasSession, checkFailed, failures]);

  // The branded splash is cold-start only. Login/account changes have their
  // own status gate; silent token refresh keeps both the gate and stack intact.
  const isColdStart = !computeColdStartDone({
    hydrated: isHydrated,
    elapsedMs: minElapsed ? WELCOME_MIN_MS : 0,
    minMs: WELCOME_MIN_MS,
  });

  if (isColdStart) {
    return <WelcomeScreen />;
  }

  // Past cold start, but this account's status is not known yet.
  const gate = hasSession ? statusGate({ statusKnown, checkSettled: checkedSessionEpoch === sessionEpoch, checkFailed }) : 'ready';

  if (gate === 'unavailable') {
    return <StatusUnavailableScreen onRetry={() => setAttempt((value) => value + 1)} onLogOut={() => void clear()} />;
  }

  if (gate === 'checking') {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }

  return (
    <NavigationContainer ref={navigationRef} onReady={flushPendingNotificationTap}>
      {__DEV__ && DEV_FORCE_ONBOARDING ? (
        <AuthNavigator key="dev-onboarding" initialRouteName="OnboardingOverview" />
      ) : !accessToken ? (
        // Separate from the authenticated session so a session clear (missing/expired token —
        // see api/client.ts's own note on the exact bug this fixes) always
        // gets a genuinely fresh AuthNavigator instance. Without this key,
        // this branch and the OnboardingIntro one below are the *same*
        // component type at the *same* tree position — React reuses the
        // existing instance across a re-render instead of remounting it,
        // and React Navigation's `initialRouteName` prop only applies on a
        // navigator's first mount. So a session that goes from "has token,
        // dropped on OnboardingIntro, user has since navigated deeper" to
        // "token cleared" silently left the user stuck deep in the wizard —
        // same screen, now with no token, instead of actually bouncing to
        // Welcome. A distinct key per accessToken value forces the remount
        // React Navigation's own reset needs.
        <AuthNavigator key="anon" />
      ) : hasStore && isApproved && partnerSuspended ? (
        <PartnerSuspendedGate />
      ) : hasStore && isApproved ? (
        <AppNavigator />
      ) : applicationSubmitted ? (
        <WaitingApprovalGate />
      ) : (
        <AuthNavigator key={`partner-onboarding-${sessionEpoch}`} initialRouteName="OnboardingOverview" />
      )}
    </NavigationContainer>
  );
}

// A NavigationContainer needs at least one navigator inside it — this
// wraps WaitingApprovalScreen in a bare single-screen stack rather than
// rendering it as a plain sibling, so the "exactly one navigator per
// container" rule (see App.tsx's own note) still holds even for the one
// state that has no tabs or chrome to navigate between.
const WaitingStack = createNativeStackNavigator();

// Same single-screen wrapper for an admin-suspended partner account.
function PartnerSuspendedGate() {
  return (
    <WaitingStack.Navigator screenOptions={{ headerShown: false }}>
      <WaitingStack.Screen name="PartnerSuspended" component={PartnerSuspendedScreen} />
    </WaitingStack.Navigator>
  );
}

function WaitingApprovalGate() {
  return (
    <WaitingStack.Navigator screenOptions={{ headerShown: false }}>
      <WaitingStack.Screen name="WaitingApproval" component={WaitingApprovalScreen} />
    </WaitingStack.Navigator>
  );
}
