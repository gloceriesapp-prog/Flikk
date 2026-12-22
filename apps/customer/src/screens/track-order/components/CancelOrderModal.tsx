import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
// Lets a customer back out of an order before the rider has picked it up
// from the store (TrackOrderScreen.tsx's own cancel-eligibility check,
// mirroring backend/src/lib/orderStateMachine.ts's real isValidTransition
// — 'cancelled' only reachable from 'placed'/'packed', never once
// 'out_for_delivery'). Same reason-required, fixed-list pattern
// apps/rider's own CancelOrderModal already uses — a closed set is enough
// for a future support/dispute view to reason about, and faster to tap
// than to type.

import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { PrimaryButton } from '../../../components/PrimaryButton';

const CANCEL_REASONS = ['Ordered by mistake', 'Changed my mind', 'Taking too long', 'Found it cheaper elsewhere', 'Other'];

interface Props {
  visible: boolean;
  onDismiss: () => void;
  onConfirm: (reason: string) => void;
  confirming: boolean;
}

export function CancelOrderModal({ visible, onDismiss, onConfirm, confirming }: Props) {
  useLanguageRender();
  const [reason, setReason] = useState<string | null>(null);

  function handleConfirm() {
    if (!reason) return;
    onConfirm(reason);
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onDismiss}>
      <View className="flex-1 justify-end bg-black/50">
        <View className="gap-5 rounded-t-3xl bg-white px-6 pb-safe-offset-6 pt-6">
          <View className="h-1.5 w-12 self-center rounded-full bg-gray-200" />
          <View className="gap-1">
            <Text className="text-xl font-semibold text-ink">{translateUI("ui.f9c78a23cb43e1ef", undefined, "Cancel this order?")}</Text>
            <Text className="text-[14px] font-medium text-ink/55">
              {translateUI("ui.e11930497fb3472d", undefined, "If you already paid online, your refund will be queued after cancellation is confirmed.")}</Text>
          </View>

          <View className="gap-2">
            {CANCEL_REASONS.map((option) => (
              <Pressable
                key={option}
                onPress={() => setReason(option)}
                disabled={confirming}
                className={`rounded-2xl border px-4 py-3.5 ${reason === option ? 'border-gray-300 bg-gray-100' : 'border-gray-200'}`}
              >
                <Text className="text-[14px] font-semibold text-ink">{option}</Text>
              </Pressable>
            ))}
          </View>

          <View className="gap-3">
            <PrimaryButton label={translateUI("ui.040f7f9e4c206c6d", undefined, "Confirm cancellation")} onPress={handleConfirm} disabled={!reason} loading={confirming} variant="blue" />
            <Pressable onPress={onDismiss} disabled={confirming} className="items-center py-2">
              <Text className="text-[14px] font-semibold text-ink/50">{translateUI("ui.0c31118c04688fac", undefined, "Never mind, keep this order")}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
