import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { ArrowRight01Icon, AlertCircleIcon, CheckmarkCircle02Icon, Clock01Icon } from '@hugeicons/core-free-icons';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';
import { AppIcon } from '../../components/AppIcon';
import { IconlyArrowLeft } from '../../components/icons/iconly';
import { LocalizedText as Text } from '../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../features/language/translate';
import { APP_FONT } from '../../theme/fonts';
import { colors } from '../../theme/tokens';
import type { AppStackParamList } from '../../navigation/types';
import { DeliveryDetailsSection } from '../track-order/sections/delivery-details/DeliveryDetailsSection';
import { useOrderSummary } from './useOrderSummary';
import { OrderSummaryItemRow } from './components/OrderSummaryItemRow';
import { OrderSummaryBillCard } from './components/OrderSummaryBillCard';
import { OrderSummaryDetailsCard } from './components/OrderSummaryDetailsCard';
import { ReceiptSellerDetails } from './components/ReceiptSellerDetails';

type Props = NativeStackScreenProps<AppStackParamList, 'OrderSummary'>;

function summaryRefundMeta(status: string, providerRefundId?: string | null) {
  if (status === 'completed') {
    return {
      pill: 'Refunded',
      title: 'Refund completed',
      message: 'Credited to your original payment method.',
      pillBg: '#E7F6EE',
      pillText: '#1E8457',
      icon: CheckmarkCircle02Icon,
      accent: '#187B49',
    };
  }
  if (status === 'failed' || status === 'manual_required') {
    return {
      pill: status === 'failed' ? 'Needs help' : 'In review',
      title: status === 'failed' ? 'Refund needs attention' : 'Refund under review',
      message: 'Our team is checking this. No need to pay again.',
      pillBg: '#FDECEC',
      pillText: '#B42318',
      icon: AlertCircleIcon,
      accent: '#B42318',
    };
  }
  if (status === 'processing' && providerRefundId) {
    return {
      pill: 'Processing',
      title: 'Refund initiated',
      message: 'Usually arrives within 5–7 working days.',
      pillBg: '#FCF0D1',
      pillText: '#B87414',
      icon: Clock01Icon,
      accent: '#9E6210',
    };
  }
  return {
    pill: 'Refund queued',
    title: 'Refund requested',
    message: 'Going back to your original payment method soon.',
    pillBg: '#FCF0D1',
    pillText: '#B87414',
    icon: Clock01Icon,
    accent: '#9E6210',
  };
}

export function OrderSummaryScreen({ navigation, route }: Props) {
  useLanguageRender();
  const { summary, isLoading, isError, refetch } = useOrderSummary(route.params.orderId, !!route.params.isTrip);
  const [refreshing, setRefreshing] = useState(false);
  const focused = useIsFocused();

  return (
    <View style={styles.screen} className="pt-safe">
      {focused && <StatusBar style="dark" />}
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel={translateUI('ui.6aadac2f2b7a6b8e', undefined, 'Go back')}
          hitSlop={8}
          style={styles.backButton}
          className="active:opacity-70"
        >
          <IconlyArrowLeft size={21} color={colors.ink} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.headerTitle}>
          {translateUI('ui.6c200a8a390e2b61', undefined, 'Order summary')}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {isLoading && !summary ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.success} />
        </View>
      ) : !summary ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>
            {translateUI('ui.3bd81ebb4af641a2', undefined, 'Couldn’t load your order')}
          </Text>
          <Text style={styles.emptyBody}>
            {translateUI('ui.fa62102a716f6eaf', undefined, 'Please try again to see your order details.')}
          </Text>
          <Pressable
            onPress={() => void refetch()}
            accessibilityRole="button"
            style={styles.retryButton}
            className="active:opacity-85"
          >
            <Text style={styles.retryText}>
              {translateUI('ui.d8b8392e2c542950', undefined, 'Try again')}
            </Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={summary.items}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => (
            <OrderSummaryItemRow
              item={item}
              first={index === 0}
              last={index === summary.items.length - 1}
            />
          )}
          showsVerticalScrollIndicator={false}
          contentContainerClassName="pb-safe-offset-6"
          contentInsetAdjustmentBehavior="never"
          ListHeaderComponent={
            <>
              {isError && (
                <Text style={styles.staleNote}>
                  {translateUI('ui.30cc67dfea4b4e22', undefined, 'Showing saved details. Pull down to refresh.')}
                </Text>
              )}
              <View style={styles.itemsHeaderCard}>
                <Text accessibilityRole="header" style={styles.itemsHeaderTitle}>
                  {translateUI('ui.75120ab63ca285e0', undefined, 'In your order')}
                </Text>
              </View>
            </>
          }
          ListEmptyComponent={
            <View style={styles.emptyItemsCard}>
              <Text style={styles.emptyItemsText}>
                {translateUI('ui.27303d7fac593477', undefined, 'Item details unavailable.')}
              </Text>
            </View>
          }
          ListFooterComponent={
            <View style={styles.footerStack}>
              {summary.refunds?.map((refund) => {
                const meta = summaryRefundMeta(refund.status, refund.providerRefundId);
                return (
                  <View
                    key={`${refund.kind}:${refund.targetId}`}
                    accessibilityLiveRegion="polite"
                    style={styles.refundCard}
                  >
                    <View style={styles.refundTopRow}>
                      <View style={styles.refundTitleRow}>
                        <AppIcon icon={meta.icon} size={16} color={meta.accent} strokeWidth={2} />
                        <Text style={styles.refundTitle}>{meta.title}</Text>
                      </View>
                      <View style={[styles.refundPill, { backgroundColor: meta.pillBg }]}>
                        <Text style={[styles.refundPillText, { color: meta.pillText }]}>
                          {meta.pill}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.refundMessage}>{meta.message}</Text>
                    <Pressable
                      accessibilityRole="button"
                      hitSlop={6}
                      onPress={() =>
                        navigation.navigate('RefundDetail', {
                          kind: refund.kind,
                          refundId: refund.targetId,
                        })
                      }
                      style={styles.refundLink}
                      className="active:opacity-70"
                    >
                      <Text style={styles.refundLinkText}>
                        {translateUI('ui.de0dabbc8aed37ec', undefined, 'View refund details')}
                      </Text>
                      <AppIcon icon={ArrowRight01Icon} size={14} color="#1C1F26" strokeWidth={2.2} />
                    </Pressable>
                  </View>
                );
              })}

              <OrderSummaryBillCard summary={summary} />
              <OrderSummaryDetailsCard summary={summary} />
              <ReceiptSellerDetails sellers={summary.sellers} />
              <DeliveryDetailsSection address={summary.address} titleInside />
            </View>
          }
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            try {
              await refetch();
            } finally {
              setRefreshing(false);
            }
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F1F2F4',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 14,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#101828',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontFamily: APP_FONT.bold,
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: -0.25,
    color: '#1C1F26',
    includeFontPadding: false,
  },
  headerSpacer: {
    width: 42,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 10,
  },
  emptyTitle: {
    textAlign: 'center',
    fontFamily: APP_FONT.bold,
    fontSize: 18,
    color: '#1C1F26',
    includeFontPadding: false,
  },
  emptyBody: {
    textAlign: 'center',
    fontFamily: APP_FONT.regular,
    fontSize: 14,
    lineHeight: 20,
    color: '#6E727B',
    includeFontPadding: false,
  },
  retryButton: {
    marginTop: 6,
    borderRadius: 12,
    backgroundColor: '#1C1F26',
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  retryText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 14,
    color: '#FFFFFF',
    includeFontPadding: false,
  },
  staleNote: {
    marginHorizontal: 18,
    marginBottom: 10,
    fontFamily: APP_FONT.medium,
    fontSize: 12.5,
    color: '#6E727B',
    includeFontPadding: false,
  },
  itemsHeaderCard: {
    marginHorizontal: 18,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 6,
  },
  itemsHeaderTitle: {
    fontFamily: APP_FONT.bold,
    fontSize: 16.5,
    lineHeight: 21,
    letterSpacing: -0.2,
    color: '#1C1F26',
    includeFontPadding: false,
  },
  emptyItemsCard: {
    marginHorizontal: 18,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 20,
  },
  emptyItemsText: {
    fontFamily: APP_FONT.regular,
    fontSize: 13.5,
    color: '#6E727B',
    includeFontPadding: false,
  },
  footerStack: {
    marginHorizontal: 18,
    marginTop: 14,
    gap: 14,
  },
  refundCard: {
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 8,
    shadowColor: '#101828',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  refundTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  refundTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
    minWidth: 0,
  },
  refundTitle: {
    fontFamily: APP_FONT.semibold,
    fontSize: 15.5,
    lineHeight: 20,
    color: '#1C1F26',
    includeFontPadding: false,
  },
  refundPill: {
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 4,
    flexShrink: 0,
  },
  refundPillText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 11.5,
    lineHeight: 14,
    includeFontPadding: false,
  },
  refundMessage: {
    fontFamily: APP_FONT.regular,
    fontSize: 13.5,
    lineHeight: 19,
    color: '#5B606B',
    includeFontPadding: false,
  },
  refundLink: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingTop: 4,
  },
  refundLinkText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 13,
    lineHeight: 17,
    color: '#1C1F26',
    includeFontPadding: false,
  },
});
