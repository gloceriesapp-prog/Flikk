import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { ArrowDownLeft01Icon, ArrowUpRight01Icon, File01Icon, HeadphonesIcon, Wallet01Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../components/AppIcon';
import { StoreAvatar } from '../../../components/StoreAvatar';
import { colors } from '../../../theme/tokens';
import type { PayoutEarningsReport, PayoutPeriod } from '../../../api/payouts';
import { PAYOUT_PERIOD_OPTIONS, payoutReportDisplay } from '../data';

interface Props {
  period: PayoutPeriod;
  onPeriodChange: (period: PayoutPeriod) => void;
  report?: PayoutEarningsReport;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  storeName: string;
  storeCode: string;
  onOrders: () => void;
  onPayoutDetails: () => void;
  onHelp: () => void;
}

export function PayoutBalanceCard(props: Props) {
  const amounts = payoutReportDisplay(props.report, props.period);
  const [whole, fraction] = amounts.balance.split('.');
  const caption = PAYOUT_PERIOD_OPTIONS.find(option => option.value === props.period)!.caption;
  const actions = [
    { label: 'Orders', icon: File01Icon, onPress: props.onOrders },
    { label: 'Payout details', icon: Wallet01Icon, onPress: props.onPayoutDetails, primary: true },
    { label: 'Help', icon: HeadphonesIcon, onPress: props.onHelp },
  ];

  return (
    <View className="rounded-[34px] p-5" style={{ backgroundColor: colors.charcoal }}>
      <View className="mb-6 flex-row items-center gap-3">
        <StoreAvatar size={38} />
        <View className="min-w-0 flex-1 gap-0.5">
          <Text numberOfLines={1} className="text-[14px] font-semibold text-white">{props.storeName || 'Your store'}</Text>
          <Text className="text-[11px] font-medium text-white/45">Store earnings</Text>
        </View>
        {props.storeCode ? <Text className="text-[11px] font-medium text-white/50">{props.storeCode}</Text> : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-1.5 pb-5">
        {PAYOUT_PERIOD_OPTIONS.map(option => {
          const selected = option.value === props.period;
          return (
            <Pressable key={option.value} onPress={() => props.onPeriodChange(option.value)}
              accessibilityRole="tab" accessibilityState={{ selected }} accessibilityLabel={option.label}
              className="min-h-11 items-center justify-center rounded-full px-2.5"
              style={{ backgroundColor: selected ? '#FFFFFF' : colors.charcoalRaised }}>
              <Text className="text-[12px] font-semibold" style={{ color: selected ? colors.ink : '#FFFFFF99' }}>{option.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View className="items-center gap-1 pb-5 pt-1">
        <Text className="text-[13px] font-medium text-white/50">Total balance</Text>
        <View className="min-h-[62px] w-full items-center justify-center">
          {props.loading && !props.report ? <ActivityIndicator color="#FFFFFF" accessibilityLabel="Loading earnings" /> : (
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}
              accessibilityLabel={`Total unpaid balance ${amounts.balance}`}
              className="text-center text-[46px] font-semibold text-white" style={{ fontVariant: ['tabular-nums'] }}>
              {whole}{fraction !== undefined ? <Text className="text-white/40">.{fraction}</Text> : null}
            </Text>
          )}
        </View>
        <Text className="text-[11px] font-medium text-white/40">Unpaid earnings · all time</Text>
        {props.error && (
          <Pressable onPress={props.onRetry} accessibilityRole="button" accessibilityLabel="Retry earnings" className="min-h-11 justify-center px-2">
            <Text className="text-center text-[12px] font-medium" style={{ color: colors.coral }}>Couldn’t refresh earnings · Tap to retry</Text>
          </Pressable>
        )}
      </View>

      <View className="mb-6 flex-row justify-around">
        {actions.map(action => (
          <Pressable key={action.label} onPress={action.onPress} accessibilityRole="button" accessibilityLabel={action.label} className="w-[88px] items-center gap-2">
            <View className="h-12 w-12 items-center justify-center rounded-full" style={{ backgroundColor: action.primary ? '#FFFFFF' : colors.charcoalRaised }}>
              <AppIcon icon={action.icon} size={21} color={action.primary ? colors.ink : '#FFFFFFCC'} />
            </View>
            <Text numberOfLines={1} className="text-[11px] font-medium text-white/80">{action.label}</Text>
          </Pressable>
        ))}
      </View>

      <Text className="mb-2 px-1 text-[11px] font-medium text-white/45">{caption} · India time</Text>
      <View className="flex-row gap-2.5">
        {[
          { label: 'Sales', amount: amounts.sales, color: colors.success, icon: ArrowDownLeft01Icon },
          { label: 'Paid out', amount: amounts.paid, color: colors.coral, icon: ArrowUpRight01Icon },
        ].map(item => (
          <View key={item.label} className="min-w-0 flex-1 gap-5 rounded-[24px] p-4" style={{ backgroundColor: colors.charcoalRaised }}>
            <View className="flex-row items-center gap-2">
              <View className="h-7 w-7 items-center justify-center rounded-full" style={{ backgroundColor: `${item.color}1A` }}>
                <AppIcon icon={item.icon} size={16} color={item.color} />
              </View>
              <Text className="text-[12px] font-medium text-white/65">{item.label}</Text>
            </View>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}
              accessibilityLabel={`${caption} ${item.label} ${item.amount}`}
              className="text-[23px] font-semibold text-white" style={{ fontVariant: ['tabular-nums'] }}>{item.amount}</Text>
          </View>
        ))}
      </View>
      <Text className="mt-3 text-center text-[10px] font-medium text-white/35">Sales are delivered order totals before deductions and refunds.</Text>
    </View>
  );
}
