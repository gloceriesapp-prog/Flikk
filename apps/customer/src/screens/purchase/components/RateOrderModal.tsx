import { LocalizedText as Text, LocalizedTextInput as TextInput } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { IconlyDeliveryBox } from '../../../components/icons/IconlyDeliveryBox';
import { useOrderRating } from '../../../features/order-rating/useOrderRating';
import { OrderRatingStars } from './OrderRatingStars';

interface Props {
  orderId: string;
  storeName: string;
  // Star tapped on the dock's rate card, so that tap isn't lost.
  initialScore?: number;
  onClose: () => void;
}

export function RateOrderModal({ orderId, storeName, initialScore = 0, onClose }: Props) {
  useLanguageRender();
  const [score, setScore] = useState(initialScore);
  const [comment, setComment] = useState('');
  const rating = useOrderRating(orderId, true);
  if (!rating.visible) return null;

  function dismiss() {
    if (!rating.isSaving) onClose();
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={dismiss}>
      <KeyboardAvoidingView
        className="flex-1 justify-center bg-black/40 px-5"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View className="max-h-[85%] w-full max-w-[420px] self-center rounded-[28px] bg-white" accessibilityViewIsModal>
          <ScrollView style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 p-6">
            <View className="items-center">
              <View className="mb-3 h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF3FF]">
                <IconlyDeliveryBox size={26} color="#155DFC" active />
              </View>
              <Text accessibilityRole="header" className="text-center text-[23px] font-bold tracking-tight text-ink">
                {translateUI("ui.29f2f1ed9d912f43", undefined, "How was your delivery?")}</Text>
              <Text className="mt-1.5 text-center text-sm leading-5 text-ink/65">
                {translateUI("ui.d0dc08280ccd64f3", undefined, "Rate your order from ")}{storeName}.
              </Text>
            </View>

            <OrderRatingStars rating={score} onChange={setScore} disabled={rating.isSaving} />

            <TextInput
              value={comment}
              onChangeText={setComment}
              accessibilityLabel={translateUI("ui.6a4e196df420bd58", undefined, "Add an optional comment")}
              placeholder={translateUI("ui.d173c968793c24eb", undefined, "Add a comment (optional)")}
              placeholderTextColor="#68707B"
              editable={!rating.isSaving}
              maxLength={2000}
              multiline
              className="min-h-[72px] rounded-2xl bg-[#F3F4F6] px-3.5 py-3 text-sm text-ink"
              textAlignVertical="top"
            />

            {rating.error && <Text accessibilityRole="alert" className="text-sm text-danger">{rating.error}</Text>}

            <View className="flex-row gap-3">
              <Pressable
                accessibilityRole="button"
                onPress={dismiss}
                disabled={rating.isSaving}
                className="flex-1 items-center rounded-2xl bg-[#F3F4F6] px-2 py-3.5"
              >
                <Text className="text-center text-sm font-semibold text-ink">{translateUI("ui.73b6e48a1b552d11", undefined, "Later")}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => void rating.rate(score, comment.trim())}
                disabled={score === 0 || rating.isSaving}
                className="flex-1 items-center rounded-2xl bg-primary px-2 py-3.5 disabled:opacity-40"
              >
                <Text className="text-center text-sm font-semibold text-white">{rating.isSaving ? translateUI("ui.b8ed5279e897be5d", undefined, "Sending…") : translateUI("ui.32944f26fb95eefb", undefined, "Submit rating")}</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
