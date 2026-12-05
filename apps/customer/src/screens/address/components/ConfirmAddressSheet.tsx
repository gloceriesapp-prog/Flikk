import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
// One last look before it's saved for real — a genuine confirm step, not
// decoration: once Confirm is tapped this becomes the address every future
// order reuses automatically (AddressFormScreen's own note), so catching a
// typo here is cheaper than catching it after a rider is already standing
// at the wrong door. RN-core Modal + slide, not a third-party
// bottom-sheet dependency.

import { Home01Icon, Briefcase01Icon, Location04Icon } from '@hugeicons/core-free-icons';
import { Modal, Pressable, View } from 'react-native';
import { AppIcon } from '../../../components/AppIcon';

const LABEL_ICON: Record<string, typeof Home01Icon> = { Home: Home01Icon, Work: Briefcase01Icon };
const ACCENT = '#1447E6';

interface Props {
  visible: boolean;
  label: string;
  fullAddress: string;
  recipientName: string;
  recipientPhone: string;
  // Whatever was typed into AddressFormScreen's "Any instructions for the
  // rider?" field — shown here too, not just saved silently. Someone
  // reviewing "is this address right before I save it" should also be
  // able to catch a typo'd instruction, not just a typo'd address line.
  instructions: string;
  saving: boolean;
  onEdit: () => void;
  onConfirm: () => void;
}

export function ConfirmAddressSheet({
  visible,
  label,
  fullAddress,
  recipientName,
  recipientPhone,
  instructions,
  saving,
  onEdit,
  onConfirm,
}: Props) {
  useLanguageRender();
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onEdit}>
      <View className="flex-1 justify-end bg-black/50">
        <View className="gap-4 rounded-t-3xl bg-white px-6 pb-safe-offset-6 pt-6">
          <View className="h-1.5 w-12 self-center rounded-full bg-gray-200" />

          <Text className="text-xl font-medium text-ink">{translateUI("ui.521f531a84069d4b", undefined, "Save this address?")}</Text>

          <View className="gap-3 rounded-2xl p-4" style={{ backgroundColor: '#FAFAFA' }}>
            <View className="flex-row items-center gap-2">
              <AppIcon icon={LABEL_ICON[label] ?? Location04Icon} size={16} color={ACCENT} />
              <Text className="text-[14px] font-semibold text-black">{label}</Text>
            </View>
            <Text className="text-[15px] text-ink font-medium">{fullAddress}</Text>
            <View className="h-px bg-gray-200" />
            <Text className="text-[15px] font-medium text-ink">
              {recipientName} <Text className="font-medium text-ink">· {recipientPhone.replace(/^\+91/, '')}</Text>
            </Text>

            {instructions.trim() ? (
              <>
                <View className="h-px bg-gray-200" />
                <View className="flex-row items-start gap-2">
                  <Text className="flex-1 text-base text-ink/70">{translateUI("ui.8cdd835d14f48a99", undefined, "Floor & entrance: ")}{instructions.trim()}</Text>
                </View>
              </>
            ) : null}
          </View>

          <View className="flex-row gap-3">
            <Pressable onPress={onEdit} disabled={saving} className="flex-1 items-center rounded-2xl border border-gray-200 py-4">
              <Text className="text-lg font-medium text-ink">{translateUI("ui.fd9c61ac500e5118", undefined, "Edit details")}</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              disabled={saving}
              className="flex-1 items-center rounded-2xl py-4"
              style={{ backgroundColor: ACCENT, opacity: saving ? 0.6 : 1 }}
            >
              <Text className="text-lg font-medium text-white">{saving ? translateUI("ui.23e39291d6135814", undefined, "Saving…") : translateUI("ui.7599ee1a9440e745", undefined, "Confirm & save")}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
