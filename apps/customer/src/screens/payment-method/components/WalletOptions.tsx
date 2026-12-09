import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { ScreenSkeleton } from '../../../components/loading/ScreenSkeleton';
import { InlinePayButton } from './paymentChoice';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { CreditCardIcon } from '@hugeicons/core-free-icons';
import { fetchAvailableWallets, type WalletOption } from '../../../api/payments';
import { AppIcon } from '../../../components/AppIcon';
import { AppImage } from '../../../components/AppImage';
import type { PaymentMethod } from '../../../payments/paymentMethod';
import { WalletAccountForm } from './WalletAccountForm';
import { brandColors, colors, minTouchTarget } from '../../../theme/tokens';

function WalletLogo({ code }: { code: WalletOption['code'] }) {
  useLanguageRender();
  const [failed, setFailed] = useState(false);
  return <View className="h-12 w-12 items-center justify-center rounded-xl border border-gray-100 bg-white">
    {failed ? <AppIcon icon={CreditCardIcon} size={24} color={colors.ink} />
      : <AppImage source={{ uri: `https://cdn.razorpay.com/wallet/${code}.png` }}
        style={{ width: 34, height: 34 }} contentFit="contain" accessible={false} onError={() => setFailed(true)} />}
  </View>;
}

export function WalletOptions({ method, onSelect }: {
  method: PaymentMethod | null; onSelect: (method: PaymentMethod, contact: string) => void;
}) {
  useLanguageRender();
  const [expanded, setExpanded] = useState<WalletOption['code'] | null>(null);
  const query = useQuery({ queryKey: ['available-wallets'], queryFn: fetchAvailableWallets, retry: false, staleTime: 0 });
  const wallets = (query.data?.wallets ?? []).filter(wallet => wallet.code === 'mobikwik' || wallet.code === 'olamoney');
  return <View>
    <Text className="mb-2 px-1 text-[17px] font-semibold text-ink/90">{translateUI("ui.e7fd629133a10cf6", undefined, "Wallets")}</Text>
    <View className="rounded-[20px] bg-white p-4">
      {query.isPending ? <ScreenSkeleton layout="list" rows={1} label={translateUI("ui.865b270fc1b821f9", undefined, "Loading wallets")} />
        : query.isError ? <View>
          <Text className="text-[13px] text-ink/60">{translateUI("ui.0f6f411efde1a32f", undefined, "Couldn’t load wallets. Please try again.")}</Text>
          <Pressable onPress={() => void query.refetch()} accessibilityRole="button" style={{ minHeight: minTouchTarget, justifyContent: 'center' }}>
            <Text className="text-[14px] font-semibold text-ink">{translateUI("ui.09aa6ef97265db2d", undefined, "Retry wallets")}</Text>
          </Pressable>
        </View>
          : wallets.length === 0 ? <Text className="text-[13px] text-ink/60">{translateUI("ui.f285fbd862926567", undefined, "Wallets are unavailable right now. Choose another payment method.")}</Text>
            : wallets.map((wallet, index) => {
              const value = `wallet:${wallet.code}` as PaymentMethod;
              const selected = value === method;
              const open = expanded === wallet.code;
              return <View key={wallet.code} className={index < wallets.length - 1 ? 'mb-3 border-b border-dashed border-gray-100 pb-3' : ''}>
                <View className="flex-row items-center gap-3" style={{ minHeight: minTouchTarget }}>
                  <WalletLogo code={wallet.code} />
                  <Text className="flex-1 text-[15px] font-medium text-ink">{wallet.name}</Text>
                  <Pressable onPress={() => setExpanded(open ? null : wallet.code)} accessibilityRole="button"
                    accessibilityLabel={translateUI("ui.846c67d06e2102ac", {value1: wallet.name}, "Link {value1} account")} accessibilityState={{ expanded: open, selected }}
                    className="min-h-11 justify-center pl-2">
                    <Text className="text-[13px] font-semibold" style={{ color: brandColors.fill }}>{open ? translateUI("ui.19766ed6ccb2f4a3", undefined, "Cancel") : translateUI("ui.040ec364eebaaaf1", undefined, "Link account")}</Text>
                  </Pressable>
                </View>
                {open && <WalletAccountForm key={wallet.code} walletName={wallet.name}
                  onContinue={contact => { setExpanded(null); onSelect(value, contact); }} />}
                <InlinePayButton selected={selected && !open} />

              </View>;
            })}
    </View>
  </View>;
}
