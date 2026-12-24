import { actionColors } from '../../../theme/tokens';
import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
// Cart footer for a guest (not signed in): the bill above is already priced,
// so this only asks for the phone number. Tapping it opens sign-in; the cart
// is kept (accountCache keepGuestDraft) and priced again for the account.
import { SmartPhone01Icon } from '@hugeicons/core-free-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/AppIcon';

export function GuestCheckoutBar({ onProceed }: { onProceed: () => void }) {
  useLanguageRender();
  return (
    <View className="gap-3 bg-white px-4 pb-safe-offset-3 pt-3">
      <View>
        <Text className="text-[17px] font-bold text-ink">{translateUI("ui.750a358a4affcdd2", undefined, "Almost there")}</Text>
        <Text className="mt-0.5 text-[14px] font-medium text-ink/55">{translateUI("ui.bd1b0c02ee15363e", undefined, "Login or sign up to place your order")}</Text>
      </View>
      <Pressable onPress={onProceed} accessibilityRole="button" accessibilityLabel={translateUI("ui.f4a663c045a0b4ab", undefined, "Proceed with phone number")}
        className="active:opacity-85"
        style={styles.button}>
        <AppIcon icon={SmartPhone01Icon} size={21} color="#FFFFFF" strokeWidth={2} />
        <Text className="text-[16px] font-semibold text-white">{translateUI("ui.f4a663c045a0b4ab", undefined, "Proceed with phone number")}</Text>
      </Pressable>
    </View>
  );
}

// Keep native dimensions and colour explicit, as in CartPaymentBar. NativeWind
// must not lose the background while merging a Pressable style callback.
const styles = StyleSheet.create({
  button: {
    width: '100%', minHeight: 54, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 8, borderRadius: 16, paddingHorizontal: 16,
    backgroundColor: actionColors.fill,
  },
});
