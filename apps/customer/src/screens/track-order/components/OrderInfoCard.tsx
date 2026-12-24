import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  AlertCircleIcon,
  ArrowRight01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  InformationCircleIcon,
} from '@hugeicons/core-free-icons';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import { formatDeliveryWindow } from '../../../store/preorder';
import type { ApiOrder } from '../../../api/orders';
import { AppIcon } from '../../../components/AppIcon';
import { APP_FONT } from '../../../theme/fonts';
import { colors } from '../../../theme/tokens';
import { estimateDeliveryTime } from '../../../utils/estimateDelivery';
import { usePurchaseClock } from '../../purchase/usePurchaseClock';
import {
  getOrderOutcomeCopy,
  getOrderRefundSummary,
  type RefundTone,
} from '../cancelPresentation';

interface Props {
  order: ApiOrder;
  hideRefund?: boolean;
  onViewRefund?: () => void;
  onContactSupport?: () => void;
}

const ARRIVAL_GREEN = '#187B49';

const TONE_STYLES: Record<
  RefundTone,
  {
    pillBg: string;
    pillText: string;
    boxBg: string;
    boxBorder: string;
    accent: string;
    icon: typeof Clock01Icon;
  }
> = {
  amber: {
    pillBg: '#FCF0D1',
    pillText: '#B87414',
    boxBg: '#FDF9F0',
    boxBorder: '#F2E4C4',
    accent: '#9E6210',
    icon: Clock01Icon,
  },
  green: {
    pillBg: '#E7F6EE',
    pillText: '#1E8457',
    boxBg: '#F2F9F5',
    boxBorder: '#D2EBDD',
    accent: '#187B49',
    icon: CheckmarkCircle02Icon,
  },
  red: {
    pillBg: '#FDECEC',
    pillText: '#B42318',
    boxBg: '#FEF5F5',
    boxBorder: '#F8D7D7',
    accent: '#B42318',
    icon: AlertCircleIcon,
  },
  neutral: {
    pillBg: '#F2F4F7',
    pillText: '#52555C',
    boxBg: '#F6F7F9',
    boxBorder: '#E7EAEF',
    accent: '#4B505A',
    icon: InformationCircleIcon,
  },
};

function clockTime(date: Date): string {
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}

export function arrivalDeadline(order: ApiOrder): number | null {
  const deadline = estimateDeliveryTime(
    order.placed_at,
    order.estimated_delivery_minutes,
    order.estimated_delivery_at,
  ).getTime();

  return Number.isFinite(deadline) ? deadline : null;
}

export function OrderInfoCard({
  order,
  hideRefund = false,
  onViewRefund,
  onContactSupport,
}: Props) {
  useLanguageRender();
  const isCancelled = order.status === 'cancelled';
  const isFailed = order.status === 'failed';
  const isDelivered = order.status === 'delivered';
  const isActive = !isCancelled && !isFailed && !isDelivered;
  const isOutForDelivery = order.status === 'out_for_delivery';
  const hasArrived = isOutForDelivery && !!order.rider_arrived_at;

  const [isDeliveredDetailOpen, setIsDeliveredDetailOpen] = useState(false);

  const deadline = isOutForDelivery && !hasArrived ? arrivalDeadline(order) : null;
  const deadlines = useMemo(() => (deadline === null ? [] : [deadline]), [deadline]);
  const now = usePurchaseClock(deadlines);

  const minutes = deadline === null ? 0 : Math.ceil((deadline - now) / 60_000);
  const scheduledWindow =
    order.deliver_from && order.deliver_until
      ? formatDeliveryWindow(order.deliver_from, order.deliver_until)
      : null;

  let heading = 'Order getting packed';
  let subtitle = scheduledWindow
    ? `Scheduled delivery · ${scheduledWindow}`
    : 'The store is preparing your order.';
  if (hasArrived) {
    heading = 'Arrived at location';
    subtitle = `${order.riders?.name?.trim() || 'Your rider'} has reached your location`;
  } else if (isOutForDelivery) {
    heading = minutes > 0 ? `Arriving in ${minutes} minute${minutes === 1 ? '' : 's'}` : 'Out for delivery';
    subtitle = 'Your order is on its way.';
  }

  if (isActive) {
    return (
      <View className="w-full rounded-3xl bg-[#F3FAF5] p-5" accessibilityLiveRegion="polite">
        <Text
          className="mt-2 text-[26px] font-bold leading-[33px] tracking-[-0.5px]"
          style={{
            color: ARRIVAL_GREEN,
            fontVariant: ['tabular-nums'],
          }}
        >
          {heading}
        </Text>
        <Text className="mt-1 text-[14px] font-medium text-[#64766B]">{subtitle}</Text>
      </View>
    );
  }

  if (isCancelled || isFailed) {
    const outcome = getOrderOutcomeCopy(order.cancel_reason, isCancelled ? 'cancelled' : 'failed');
    const refund = getOrderRefundSummary(order);
    const tone = TONE_STYLES[refund.tone];
    const showRefundBlock = !hideRefund;
    const showViewRefund = showRefundBlock && refund.canViewRefund && Boolean(onViewRefund);
    const showSupport = showRefundBlock && refund.needsSupport && Boolean(onContactSupport);

    return (
      <View style={styles.outcomeCard} accessibilityLiveRegion="polite">
        <View style={styles.outcomeHeader}>
          <View style={styles.outcomeIconCircle} accessible={false}>
            <AppIcon icon={Cancel01Icon} size={17} color="#C93636" strokeWidth={2.2} />
          </View>
          <View style={styles.outcomeTitleCol}>
            <Text style={styles.outcomeTitle}>
              {isCancelled
                ? translateUI('ui.order_cancelled_title', undefined, 'Order Cancelled')
                : translateUI('ui.delivery_failed_title', undefined, 'Delivery Failed')}
            </Text>
            <Text style={styles.outcomeHeadline} numberOfLines={1}>
              {outcome.headline}
            </Text>
          </View>
          {showRefundBlock ? (
            <View style={[styles.statusPill, { backgroundColor: tone.pillBg }]}>
              <Text style={[styles.statusPillText, { color: tone.pillText }]}>
                {refund.pillLabel}
              </Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.outcomeDetail} numberOfLines={2}>
          {outcome.detail}
        </Text>

        {showRefundBlock ? (
          <View
            style={[
              styles.refundBox,
              { backgroundColor: tone.boxBg, borderColor: tone.boxBorder },
            ]}
          >
            <View style={styles.refundHeaderRow}>
              <View style={styles.refundTitleRow}>
                <AppIcon icon={tone.icon} size={15} color={tone.accent} strokeWidth={2} />
                <Text style={styles.refundTitle} numberOfLines={1}>
                  {refund.title}
                </Text>
              </View>
              {showViewRefund ? (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={onViewRefund}
                  style={styles.inlineAction}
                  className="active:opacity-70"
                >
                  <Text style={styles.inlineActionText}>
                    {translateUI('ui.view_status_short', undefined, 'View status')}
                  </Text>
                  <AppIcon icon={ArrowRight01Icon} size={14} color="#1C1F26" strokeWidth={2.2} />
                </Pressable>
              ) : showSupport ? (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={onContactSupport}
                  style={styles.inlineAction}
                  className="active:opacity-70"
                >
                  <Text style={styles.supportLinkText}>
                    {translateUI('ui.get_help', undefined, 'Get help')}
                  </Text>
                  <AppIcon icon={ArrowRight01Icon} size={14} color="#B42318" strokeWidth={2.2} />
                </Pressable>
              ) : null}
            </View>

            <Text style={styles.refundMessage} numberOfLines={2}>
              {refund.message}
            </Text>

            {showViewRefund && showSupport ? (
              <Pressable
                accessibilityRole="button"
                hitSlop={6}
                onPress={onContactSupport}
                style={styles.secondarySupportLink}
                className="active:opacity-70"
              >
                <Text style={styles.supportLinkText}>
                  {translateUI('ui.get_help', undefined, 'Get help')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  }

  const deliveredAt = order.delivered_at ? new Date(order.delivered_at) : null;
  const timeText =
    deliveredAt && Number.isFinite(deliveredAt.getTime()) ? clockTime(deliveredAt) : '—';

  return (
    <>
      <View className="w-full rounded-3xl bg-white p-5">
        <Text className="text-[15.5px] font-medium text-ink">Delivered At</Text>
        <View className="mt-2 flex-row items-center gap-2.5">
          <Text className="text-[18px] font-semibold text-black">{timeText}</Text>
          <Pressable
            onPress={() => setIsDeliveredDetailOpen((open) => !open)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={translateUI('ui.2b58e769257cdf09', undefined, 'Order status details')}
            accessibilityState={{ expanded: isDeliveredDetailOpen }}
            className="h-6 w-6 items-center justify-center"
          >
            <AppIcon icon={InformationCircleIcon} size={18} color={colors.ink + '80'} />
          </Pressable>
        </View>
      </View>

      {isDeliveredDetailOpen ? (
        <View className="w-full rounded-3xl bg-white p-5">
          <View className="flex-row items-center justify-between">
            <Text className="flex-1 text-[15px] font-semibold text-ink">Delivered</Text>
            <AppIcon icon={CheckmarkCircle02Icon} size={20} color={ARRIVAL_GREEN} />
          </View>
          <Text className="mt-1.5 text-[14.5px] font-medium leading-5 text-ink/70">
            This order has already been delivered.
          </Text>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  outcomeCard: {
    width: '100%',
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 11,
    shadowColor: '#101828',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  outcomeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  outcomeIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FDECEC',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  outcomeTitleCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  outcomeTitle: {
    fontFamily: APP_FONT.semibold,
    fontSize: 16,
    lineHeight: 20,
    color: '#1C1F26',
    includeFontPadding: false,
  },
  outcomeHeadline: {
    fontFamily: APP_FONT.medium,
    fontSize: 13,
    lineHeight: 17,
    color: '#6B707A',
    includeFontPadding: false,
  },
  statusPill: {
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexShrink: 0,
  },
  statusPillText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 11.5,
    lineHeight: 14,
    includeFontPadding: false,
  },
  outcomeDetail: {
    fontFamily: APP_FONT.regular,
    fontSize: 13.5,
    lineHeight: 18,
    color: '#52555C',
    includeFontPadding: false,
  },
  refundBox: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 4,
  },
  refundHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  refundTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  refundTitle: {
    fontFamily: APP_FONT.semibold,
    fontSize: 13.5,
    lineHeight: 17,
    color: '#1C1F26',
    includeFontPadding: false,
  },
  refundMessage: {
    fontFamily: APP_FONT.regular,
    fontSize: 12.5,
    lineHeight: 17,
    color: '#5B606B',
    includeFontPadding: false,
  },
  inlineAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  },
  inlineActionText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 12.5,
    lineHeight: 16,
    color: '#1C1F26',
    includeFontPadding: false,
  },
  secondarySupportLink: {
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  supportLinkText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 12.5,
    lineHeight: 16,
    color: '#B42318',
    includeFontPadding: false,
  },
});
