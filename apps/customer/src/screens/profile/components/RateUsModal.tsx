import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { useEffect, useRef, useState } from 'react';
import { StarIcon } from '@hugeicons/core-free-icons';
import * as Haptics from 'expo-haptics';
import * as StoreReview from 'expo-store-review';
import { Linking, Modal, Platform, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import { AppIcon } from '../../../components/AppIcon';
import { colors } from '../../../theme/tokens';
import { useAuthStore } from '../../../store/useAuthStore';
import { apiRequest } from '../../../api/client';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const STAR_INDICES = [1, 2, 3, 4, 5];
const PLAY_LISTING = 'market://details?id=com.gloceries.customer';
// Stores never accept a rating from an app: the best we can do is open their
// own review sheet (or, on Android, the Play listing) so the customer can
// leave the same stars there.
const OPENS_STORE_FROM = 4;

function Star({ filled, onPress, bounce }: { filled: boolean; onPress: () => void; bounce: ReturnType<typeof useSharedValue<number>> }) {
  useLanguageRender();
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: bounce.value }] }));
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={filled ? translateUI("ui.b2fbd70d9175dea6", undefined, "Selected star") : translateUI("ui.40ac7ffb265ffc8b", undefined, "Rate star")} onPress={onPress} hitSlop={6}>
      <Animated.View style={animatedStyle}>
        <AppIcon
          icon={StarIcon}
          size={38}
          color={filled ? colors.gold : `${colors.ink}33`}
          fill={filled ? colors.gold : undefined}
          strokeWidth={filled ? 0 : 1.6}
        />
      </Animated.View>
    </Pressable>
  );
}

export function RateUsModal({ visible, onClose }: Props) {
  useLanguageRender();
  const sessionEpoch = useAuthStore(state => state.sessionEpoch);
  // Each visible account session starts with fresh feedback state. Closing
  // unmounts the body and invalidates pending acknowledgements.
  return visible ? <RateUsContent key={sessionEpoch} onClose={onClose} /> : null;
}

function RateUsContent({ onClose }: Omit<Props, 'visible'>) {
  useLanguageRender();
  const [rating, setRating] = useState(0);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sending = useRef(false);
  const generation = useRef(0);
  useEffect(() => {
    const current = generation.current;
    return () => { generation.current = current + 1; };
  }, []);

  // One shared scale value per star — indices below map 1:1 to STAR_INDICES.
  const bounce1 = useSharedValue(1);
  const bounce2 = useSharedValue(1);
  const bounce3 = useSharedValue(1);
  const bounce4 = useSharedValue(1);
  const bounce5 = useSharedValue(1);
  const bounces = [bounce1, bounce2, bounce3, bounce4, bounce5];

  function reset() {
    setRating(0);
    setHasSubmitted(false);
  }

  function handleDismiss() {
    generation.current++;
    sending.current = false;
    onClose();
    reset();
  }

  async function handleSelect(score: number) {
    if (sending.current) return;
    setRating(score);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    // Every star up to and including the tapped one pops — reads as one
    // continuous "fill up" gesture instead of only the last star reacting.
    bounces.forEach((bounce, i) => {
      if (i < score) bounce.value = withSequence(withSpring(1.35, { damping: 6 }), withSpring(1, { damping: 8 }));
    });

    sending.current = true;
    setError(null);
    const current = generation.current;
    try {
      await apiRequest('/reviews/app', { method: 'POST', body: { rating: score } });
      if (current !== generation.current) return;
      setHasSubmitted(true);
      if (score >= OPENS_STORE_FROM) void handleStoreReview();
    } catch { if (current === generation.current) setError('Could not save your rating. Tap a star to retry.'); }
    finally { if (current === generation.current) sending.current = false; }

  }

  async function handleStoreReview() {
    const current = generation.current;
    try {
      if (!await StoreReview.isAvailableAsync()) {
        // Not installed from Play (sideload/dev build): open the listing.
        if (Platform.OS === 'android' && await Linking.canOpenURL(PLAY_LISTING)) { await Linking.openURL(PLAY_LISTING); return; }
        if (current === generation.current) setError('Store reviews are unavailable right now.');
        return;
      }
      if (current === generation.current) await StoreReview.requestReview();
    } catch {
      if (current === generation.current) setError('Store reviews are unavailable right now.');
    }
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={handleDismiss}>
      <View className="flex-1 justify-end bg-black/40">
        <View className="items-center rounded-t-[32px] bg-white px-6 pb-safe pt-7">
          {!hasSubmitted ? (
            <>
              <Text className="text-[20px] font-bold leading-6 text-ink">{translateUI("ui.93b81f87e0a0665a", undefined, "Enjoying Gloceries?")}</Text>
              <Text className="mt-2 text-center text-[15px] leading-[22px] text-ink/70">{translateUI("ui.31d71b3b5994f3e3", undefined, "Tap a star to rate your experience")}</Text>

              {!!error && <Text className="mt-2 text-center text-red-600">{error}</Text>}
              <View className="mt-6 flex-row gap-2 pb-2">
                {STAR_INDICES.map((score, i) => (
                  <Star key={score} filled={score <= rating} onPress={() => handleSelect(score)} bounce={bounces[i]} />
                ))}
              </View>
            </>
          ) : (
            <View className="items-center py-4">
              <Text className="text-[20px] font-bold leading-6 text-ink">
                {rating >= 4 ? translateUI("ui.535aa7de5c7e9a62", undefined, "Thank you! 🎉") : translateUI("ui.b0b247947b914859", undefined, "Thanks for the feedback")}
              </Text>
              <Text className="mt-2 text-center text-[15px] leading-[22px] text-ink/70">
                {rating >= 4 ? translateUI("ui.2c0702ad0f99a405", undefined, "We're so glad you're loving Gloceries.") : translateUI("ui.2b25b23450fcff31", undefined, "We'll use this to keep improving.")}
              </Text>
            </View>
          )}

          {hasSubmitted && (
            <>
              <Pressable accessibilityRole="button" className="mt-3" onPress={() => void handleStoreReview()}>
                <Text className="text-[15px] font-semibold text-primary">{translateUI("ui.76078e8fad97e699", undefined, "Review us on the app store")}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" className="py-4" onPress={handleDismiss}>
                <Text className="text-[15px] font-semibold text-ink">{translateUI("ui.11a6767d5674c7e4", undefined, "Done")}</Text>
              </Pressable>
              {!!error && <Text accessibilityRole="alert" className="text-sm text-danger">{error}</Text>}
            </>
          )}
          {!hasSubmitted && (
            <Pressable accessibilityRole="button" onPress={handleDismiss} hitSlop={8} className="mt-5 pb-2">
              <Text className="text-[15px] font-semibold text-ink/65">{translateUI("ui.2ac741e6203af759", undefined, "Maybe later")}</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}
