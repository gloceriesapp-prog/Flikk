import { ReceiptSellerDetails } from './components/ReceiptSellerDetails';
import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
import { PAGE_TITLE_CLASS_NAME } from '../../theme/typography';
import { refundPresentation } from '../../features/customer-care/refundPresentation';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../navigation/types';
import { colors } from '../../theme/tokens';
import { DeliveryDetailsSection } from '../track-order/sections/delivery-details/DeliveryDetailsSection';
import { useOrderSummary } from './useOrderSummary';
import { OrderSummaryItemRow } from './components/OrderSummaryItemRow';
import { OrderSummaryBillCard } from './components/OrderSummaryBillCard';
import { OrderSummaryDetailsCard } from './components/OrderSummaryDetailsCard';
import { IconlyArrowLeft } from '../../components/icons/iconly';

type Props = NativeStackScreenProps<AppStackParamList, 'OrderSummary'>;

export function OrderSummaryScreen({ navigation, route }: Props) {
  useLanguageRender();
  const { summary, isLoading, isError, refetch } = useOrderSummary(route.params.orderId, !!route.params.isTrip);
  const [refreshing, setRefreshing] = useState(false);
  const focused = useIsFocused();

  return (
    <View className="flex-1 bg-[#F5F7F8] pt-safe">
      {focused && <StatusBar style="dark" />}
      <View className="flex-row items-center px-5 pb-3 pt-2">
        <Pressable onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel={translateUI("ui.6aadac2f2b7a6b8e", undefined, "Go back")} hitSlop={8} className="h-11 w-11 items-center justify-center rounded-full border border-ink/5 bg-white">
          <IconlyArrowLeft size={22} color={colors.ink} />
        </Pressable>
        <Text accessibilityRole="header" className={`${PAGE_TITLE_CLASS_NAME} flex-1 text-center text-ink`}>{translateUI("ui.6c200a8a390e2b61", undefined, "Order summary")}</Text>
        <View className="w-11" />
      </View>
      {isLoading && !summary ? (
        <View className="flex-1 items-center justify-center"><ActivityIndicator color={colors.success} /></View>
      ) : !summary ? (
        <View className="flex-1 items-center justify-center gap-3 px-8">
          <Text className="text-center text-[18px] font-bold text-ink">{translateUI("ui.3bd81ebb4af641a2", undefined, "Couldn’t load your order")}</Text>
          <Text className="text-center text-[14px] text-ink/55">{translateUI("ui.fa62102a716f6eaf", undefined, "Please try again to see your order details.")}</Text>
          <Pressable onPress={() => void refetch()} accessibilityRole="button" className="rounded-xl bg-[#172B24] px-6 py-3"><Text className="font-semibold text-white">{translateUI("ui.d8b8392e2c542950", undefined, "Try again")}</Text></Pressable>
        </View>
      ) : (
        <FlatList
          data={summary.items}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => <OrderSummaryItemRow item={item} first={index === 0} last={index === summary.items.length - 1} />}
          showsVerticalScrollIndicator={false}
          contentContainerClassName="pb-safe-offset-6"
          contentInsetAdjustmentBehavior="never"
          ListHeaderComponent={
            <>
              {isError && <Text className="mx-5 mb-4 text-[12px] text-ink/55">{translateUI("ui.30cc67dfea4b4e22", undefined, "Showing saved details. Pull down to refresh.")}</Text>}
              <View className="mx-5 rounded-t-3xl bg-white px-4 pb-1 pt-5"><Text accessibilityRole="header" className="text-[18px] font-bold text-ink">{translateUI("ui.75120ab63ca285e0", undefined, "In your order")}</Text></View>
            </>
          }
          ListEmptyComponent={<View className="mx-5 rounded-b-3xl bg-white p-5"><Text className="text-[13px] text-ink/55">{translateUI("ui.27303d7fac593477", undefined, "Item details unavailable.")}</Text></View>}
          ListFooterComponent={
            <>
              <View className="mx-5 mt-4 gap-4">
                {summary.refunds?.map(refund => <View key={`${refund.kind}:${refund.targetId}`} accessibilityLiveRegion="polite" className="gap-2 rounded-3xl bg-white p-5">
                  <Text className="text-[16px] font-semibold text-ink">{refund.amount != null ? `Item refund · ₹${refund.amount.toFixed(2)} · ` : ''}{refundPresentation(refund.status, refund.providerRefundId).title}</Text>
                  <Text className="text-[13px] leading-5 text-ink/65">{refundPresentation(refund.status, refund.providerRefundId).message}</Text>
                  <Pressable accessibilityRole="button" onPress={() => navigation.navigate('RefundDetail', { kind: refund.kind, refundId: refund.targetId })} className="min-h-11 justify-center">
                    <Text className="text-[13px] font-semibold text-[#155DFC]">{translateUI("ui.de0dabbc8aed37ec", undefined, "View refund details")}</Text>
                  </Pressable>
                </View>)}
                <OrderSummaryBillCard summary={summary} />
                <OrderSummaryDetailsCard summary={summary} />
                <ReceiptSellerDetails sellers={summary.sellers} />
                <DeliveryDetailsSection address={summary.address} titleInside />
              </View>
            </>
          }
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            try { await refetch(); } finally { setRefreshing(false); }
          }}
        />
      )}
    </View>
  );
}
