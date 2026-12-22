import { LocalizedText as Text } from "../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../features/language/translate";
import { PAGE_TITLE_CLASS_NAME } from '../theme/typography';
// Verifies the code sent by LoginScreen, then persists the session and hands
// off to the app shell. See specs/00-foundation/auth-and-roles.md for the flow.
//
// No hero image anymore — the top header bg was removed per an explicit ask;
// the "Verify your number" title + OTP boxes now sit at the top of the screen
// directly. Back button is a plain top-left circle (no longer floating over a
// photo). The whole hero + keyboard-shrink animation setup Login shares was
// dropped here since there's no hero left to shrink. Same no-green rule
// (OtpBoxInput.tsx's active box border is black, not lime).

import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { ScreenStatusBar as StatusBar } from '../components/ScreenStatusBar';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { requestOtp, verifyOtp } from '../api/auth';
import { ApiError } from '../api/client';
import { OtpBoxInput } from '../components/OtpBoxInput';
import { PrimaryButton } from '../components/PrimaryButton';
import { useAuthStore } from '../store/useAuthStore';
import { colors } from '../theme/tokens';
import { roleMismatchMessage } from '../utils/roleGuard';
import type { AuthStackParamList } from '../navigation/types';
import { IconlyArrowLeft } from '../components/icons/iconly';

type Props = NativeStackScreenProps<AuthStackParamList, 'OtpVerification'>;

const RESEND_COOLDOWN_SECONDS = 30;

export function OtpVerificationScreen({ route, navigation }: Props) {
  useLanguageRender();
  const { phone } = route.params;
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_COOLDOWN_SECONDS);
  const setSession = useAuthStore((s) => s.setSession);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    timerRef.current = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const handleVerify = useCallback(
    async (otp: string) => {
      setError(null);
      setLoading(true);
      try {
        const { access_token, refresh_token, role } = await verifyOtp(phone, otp);
        // One phone number, one role — checked BEFORE setSession ever
        // persists anything, so a mismatched account (already an approved
        // Partner/Rider elsewhere) never gets into a half-working logged-in
        // state on this app (utils/roleGuard.ts's own note).
        const mismatch = roleMismatchMessage(role);
        if (mismatch) {
          setError(mismatch);
          setCode('');
          return;
        }
        await setSession(access_token, refresh_token);
        // RootNavigator swaps to the app shell automatically once accessToken is set
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Could not verify the code. Please try again.');
        // Only a wrong or expired code is cleared; after a sign-in or network
        // failure the same code still works, so keep it for another tap.
        if (err instanceof ApiError && err.code === 'OTP_INVALID') setCode('');
      } finally {
        setLoading(false);
      }
    },
    [phone, setSession],
  );

  // No auto-submit: the code is checked only when Continue is pressed.
  function handleCodeChange(digits: string) {
    setCode(digits);
    if (error) setError(null);
  }

  async function handleResend() {
    if (secondsLeft > 0) return;
    setError(null);
    setSecondsLeft(RESEND_COOLDOWN_SECONDS);
    try {
      await requestOtp(phone);
    } catch {
      setError('Could not resend code. Please try again.');
    }
  }

  return (
    <View className="flex-1 bg-white">
      <StatusBar style="dark" />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        <View className="flex-1 gap-5 px-6 pb-safe-offset-6 pt-safe-offset-4">
          {/* Header: plain back arrow on the left, title centred. */}
          <View className="h-11 flex-row items-center">
            <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.6aadac2f2b7a6b8e", undefined, "Go back")}
              onPress={() => navigation.goBack()}
              hitSlop={12}
              className="z-10 h-11 w-11 items-start justify-center"
            >
              <IconlyArrowLeft size={24} color={colors.ink} />
            </Pressable>
            <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
              <Text accessibilityRole="header" className={`${PAGE_TITLE_CLASS_NAME} text-ink`}>{translateUI("ui.d58a681b2c66032c", undefined, "OTP Verification")}</Text>
            </View>
          </View>

          {/* Where the code went, centred under the header. */}
          <View className="mt-4 items-center gap-1">
            <Text className="text-center text-[15px] leading-[21px] text-ink/60">{translateUI("ui.1b2bd5c48b08b4cd", undefined, "We have sent a verification code to")}</Text>
            <Text className="text-center text-[16px] font-bold leading-[22px] text-ink">{phone}</Text>
          </View>

          <OtpBoxInput value={code} onChangeText={handleCodeChange} autoFocus />
          {error && <Text className="text-center text-[13px] text-danger">{error}</Text>}

          <Pressable onPress={handleResend} disabled={secondsLeft > 0}>
            <Text className="text-center text-[13px] text-ink/55">
              {secondsLeft > 0
                ? translateUI("ui.adad1f5292c60eb4", {value1: String(secondsLeft).padStart(2, '0')}, "Didn't receive the code? Retry in 00:{value1}")
                : translateUI("ui.05c5014141ee45a0", undefined, "Didn't receive the code? Resend")}
            </Text>
          </Pressable>

          {/* Always visible now, not just once loading — this used to be
              auto-submit-only (fires the instant the 6th digit is typed),
              which is fine for anyone who fills all 6 boxes, but left no
              visible next step for someone who pastes a code, or just
              expects a button to press like every other form. Disabled
              until 6 digits are in; pressing it while auto-submit has
              already fired is harmless (handleVerify's own setLoading
              guards against a second request). */}
          <PrimaryButton
            label={loading ? translateUI("ui.63bbd08c916b4e99", undefined, "Verifying…") : translateUI("ui.31fbef162594de01", undefined, "Continue")}
            onPress={() => { if (!loading) handleVerify(code); }}
            disabled={code.length !== 6 || loading}
            loading={loading}
            variant="blue"
          />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
