import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { LocalizedText as Text } from '../../language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import type { Refund } from '../api';
import { refundReason } from '../refundPresentation';

const INK = '#1C1F26';
const BODY = '#52555C';
const MUTED = '#6E727B';
const BORDER = '#EBEDF0';
const DONE_GREEN = '#4EA376';
const PENDING_AMBER = '#C0812C';
const ERROR_RED = '#B42318';
const IDLE_GREY = '#C5C9D2';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatRefundDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '—';
  return `${date.getDate()} ${MONTHS[date.getMonth()]}, ${date.getFullYear()}`;
}

function addDaysFormatted(iso: string | null | undefined, days: number): string {
  if (!iso) return '5–7 working days';
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '5–7 working days';
  date.setDate(date.getDate() + days);
  return `${date.getDate()} ${MONTHS[date.getMonth()]}, ${date.getFullYear()}`;
}

function formatRupees(amount: number): string {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '0';
  return Number.isInteger(num) ? `${num}.0` : num.toFixed(2);
}

function statusMeta(refund: Refund) {
  if (refund.status === 'completed') {
    return { label: 'Completed', bg: '#E7F6EE', color: '#1E8457' };
  }
  if (refund.status === 'failed' || refund.status === 'manual_required') {
    return {
      label: refund.status === 'failed' ? 'Needs Help' : 'In Review',
      bg: '#FDECEC',
      color: ERROR_RED,
    };
  }
  if (refund.status === 'processing' && refund.provider_refund_id) {
    return { label: 'Processing', bg: '#FCF0D1', color: '#B87414' };
  }
  return { label: 'Initiated', bg: '#FCF0D1', color: '#B87414' };
}

/** Crisp circular arrow + rupee emblem matching the top notice card. */
export function RefundReturnIcon() {
  return (
    <View style={styles.noticeIconCircle} accessible={false}>
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path
          d="M4.5 12a7.5 7.5 0 0 1 12.9-5.2L19 8.5M19.5 12a7.5 7.5 0 0 1-12.9 5.2L5 15.5"
          stroke="#4B4F59"
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M19 4.8V8.6h-3.8M5 19.2v-3.8h3.8"
          stroke="#4B4F59"
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M9.7 9.2h4.6M9.7 11.4h4.6M11.6 9.2c1.1 0 1.8.6 1.8 1.5s-.7 1.6-1.8 1.6h-1.8l3.1 3.3"
          stroke="#4B4F59"
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

interface Props {
  refund: Refund;
  onPress?: () => void;
  showReferenceHintDefault?: boolean;
}

export function RefundTimelineCard({ refund, onPress, showReferenceHintDefault = false }: Props) {
  const [showRefInfo, setShowRefInfo] = useState(showReferenceHintDefault);
  const meta = statusMeta(refund);

  const isCompleted = refund.status === 'completed';
  const isIssue = refund.status === 'failed' || refund.status === 'manual_required';
  const isBankProcessing = refund.status === 'processing' && Boolean(refund.provider_refund_id);
  const isQueued = !isCompleted && !isIssue && !isBankProcessing;
  const referenceId = refund.provider_refund_id?.trim() || null;

  const initiatedDate = formatRefundDate(refund.order_placed_at);
  const bankDate = formatRefundDate(refund.updated_at ?? refund.order_placed_at);
  const expectedDate = isCompleted
    ? formatRefundDate(refund.updated_at ?? refund.order_placed_at)
    : addDaysFormatted(refund.order_placed_at, 7);

  const step1Color = isQueued ? PENDING_AMBER : DONE_GREEN;
  const step2Color = isCompleted || isBankProcessing ? DONE_GREEN : isIssue ? ERROR_RED : IDLE_GREY;
  const step3Color = isCompleted ? DONE_GREEN : isIssue ? ERROR_RED : PENDING_AMBER;

  const step2LineColors: [string, string] = isCompleted
    ? [DONE_GREEN, DONE_GREEN]
    : isIssue
      ? [DONE_GREEN, ERROR_RED]
      : isQueued
        ? [IDLE_GREY, PENDING_AMBER]
        : [DONE_GREEN, PENDING_AMBER];

  const cardBody = (
    <View style={styles.card}>
      {/* Top summary */}
      <View style={styles.headerBlock}>
        <View style={styles.titleRow}>
          <Text style={styles.brandTitle}>Gloceries</Text>
          <View style={[styles.statusPill, { backgroundColor: meta.bg }]}>
            <Text style={[styles.statusText, { color: meta.color }]}>{meta.label}</Text>
          </View>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLine} numberOfLines={1}>
            <Text style={styles.metaLabel}>To: </Text>
            {refund.destination || 'Original payment method'}
          </Text>
        </View>

        <View style={styles.amountRow}>
          <Text style={styles.metaLine} numberOfLines={1}>
            <Text style={styles.metaLabel}>{isCompleted ? 'Credited on: ' : 'Expected by: '}</Text>
            {expectedDate}
          </Text>
          <Text style={styles.amount}>₹{formatRupees(refund.amount)}</Text>
        </View>
      </View>

      {/* Order ID strip */}
      <View style={styles.orderStrip}>
        <Text style={styles.orderIdText} numberOfLines={1}>
          <Text style={styles.metaLabel}>Order ID: </Text>
          #{refund.reference.replace(/^#/, '')}
        </Text>
      </View>

      {/* 3-step vertical progress timeline */}
      <View style={styles.timeline}>
        {/* Step 1 */}
        <View style={styles.stepRow}>
          <View style={styles.railCol}>
            <View style={[styles.dot, { borderColor: step1Color }]} />
            <View style={[styles.lineSolid, { backgroundColor: step1Color }]} />
          </View>
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>
              {referenceId || isCompleted
                ? 'Gloceries has started your refund'
                : 'Refund request received by Gloceries'}
            </Text>
            <Text style={styles.stepMeta}>{initiatedDate}</Text>
            <Text style={styles.stepSubStatus}>
              {isQueued ? 'In progress' : 'Completed'}
            </Text>
          </View>
        </View>

        {/* Step 2 */}
        <View style={styles.stepRow}>
          <View style={styles.railCol}>
            <View style={[styles.dot, { borderColor: step2Color }]} />
            <LinearGradient
              colors={step2LineColors}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={styles.lineGradient}
            />
          </View>
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>
              {isIssue
                ? 'Our team is checking your refund'
                : isCompleted
                  ? 'Your bank has processed the refund'
                  : isBankProcessing
                    ? 'Your bank is processing the refund'
                    : 'Sending refund to your bank'}
            </Text>
            <Text style={styles.stepMeta}>{bankDate}</Text>
            <Text style={styles.stepDescription}>
              {isIssue
                ? 'We noticed a delay while sending this back. Our team is resolving it and you do not need to pay again.'
                : isCompleted
                  ? `Reason: ${refundReason(refund.reason)}. Your payment partner has completed this transfer to your source account.`
                  : isBankProcessing
                    ? 'We are coordinating with your bank to release the amount. Credits usually arrive within 5–7 working days.'
                    : 'Your request is queued and will be forwarded to your bank shortly. Credits usually arrive within 5–7 working days once initiated.'}
            </Text>

            {referenceId ? (
              <View style={styles.refBlock}>
                <Text style={styles.refLabel}>Your Reference ID:</Text>
                <Text style={styles.refValue} selectable>
                  {referenceId}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setShowRefInfo((open) => !open)}
                  style={styles.refHelpButton}
                  className="active:opacity-70"
                >
                  <Text style={styles.refHelpText}>What is this reference?</Text>
                </Pressable>
                {showRefInfo ? (
                  <Text style={styles.refHelpBody}>
                    This tracking ID is issued by our payment partner. You can share it with your
                    bank if a refund takes longer than 7 working days to appear.
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>

        {/* Step 3 */}
        <View style={styles.stepRow}>
          <View style={styles.railCol}>
            <View style={[styles.dot, { borderColor: step3Color }]} />
          </View>
          <View style={styles.stepContentLast}>
            <Text style={styles.stepTitle}>Amount credited to your account</Text>
            <Text
              style={[
                styles.stepSubStatus,
                isCompleted && { color: DONE_GREEN },
                isIssue && { color: ERROR_RED },
              ]}
            >
              {isCompleted ? 'Completed' : isIssue ? 'Action needed' : 'Pending'}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );

  if (onPress) {
    return (
      <Pressable accessibilityRole="button" onPress={onPress} className="active:opacity-95">
        {cardBody}
      </Pressable>
    );
  }
  return cardBody;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    shadowColor: '#101828',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  noticeIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerBlock: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  brandTitle: {
    fontFamily: APP_FONT.bold,
    fontSize: 17,
    lineHeight: 22,
    color: INK,
    includeFontPadding: false,
  },
  statusPill: {
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statusText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 12.5,
    lineHeight: 15,
    includeFontPadding: false,
  },
  metaRow: {
    marginTop: 10,
  },
  amountRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  metaLine: {
    flex: 1,
    fontFamily: APP_FONT.regular,
    fontSize: 14,
    lineHeight: 19,
    color: BODY,
    includeFontPadding: false,
  },
  metaLabel: {
    fontFamily: APP_FONT.semibold,
    color: INK,
  },
  amount: {
    fontFamily: APP_FONT.bold,
    fontSize: 15,
    lineHeight: 20,
    color: INK,
    includeFontPadding: false,
  },
  orderStrip: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: BORDER,
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
  },
  orderIdText: {
    fontFamily: APP_FONT.regular,
    fontSize: 14,
    lineHeight: 19,
    color: BODY,
    includeFontPadding: false,
  },
  timeline: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 20,
  },
  stepRow: {
    flexDirection: 'row',
    gap: 14,
  },
  railCol: {
    width: 14,
    alignItems: 'center',
    paddingTop: 4,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2.5,
    backgroundColor: '#FFFFFF',
  },
  lineSolid: {
    flex: 1,
    width: 2.2,
    minHeight: 36,
    marginTop: 2,
    marginBottom: 2,
  },
  lineGradient: {
    flex: 1,
    width: 2.2,
    minHeight: 72,
    marginTop: 2,
    marginBottom: 2,
  },
  stepContent: {
    flex: 1,
    paddingBottom: 18,
  },
  stepContentLast: {
    flex: 1,
  },
  stepTitle: {
    fontFamily: APP_FONT.bold,
    fontSize: 15,
    lineHeight: 20,
    color: INK,
    includeFontPadding: false,
  },
  stepMeta: {
    marginTop: 4,
    fontFamily: APP_FONT.medium,
    fontSize: 13.5,
    lineHeight: 18,
    color: MUTED,
    includeFontPadding: false,
  },
  stepSubStatus: {
    marginTop: 8,
    fontFamily: APP_FONT.medium,
    fontSize: 13.5,
    lineHeight: 18,
    color: MUTED,
    includeFontPadding: false,
  },
  stepDescription: {
    marginTop: 8,
    fontFamily: APP_FONT.regular,
    fontSize: 13.5,
    lineHeight: 20,
    color: MUTED,
    includeFontPadding: false,
  },
  refBlock: {
    marginTop: 6,
    gap: 2,
  },
  refLabel: {
    fontFamily: APP_FONT.regular,
    fontSize: 13.5,
    lineHeight: 19,
    color: MUTED,
    includeFontPadding: false,
  },
  refValue: {
    fontFamily: APP_FONT.bold,
    fontSize: 14,
    lineHeight: 20,
    color: INK,
    includeFontPadding: false,
  },
  refHelpButton: {
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  refHelpText: {
    fontFamily: APP_FONT.bold,
    fontSize: 12.5,
    lineHeight: 16,
    color: INK,
    includeFontPadding: false,
  },
  refHelpBody: {
    marginTop: 4,
    fontFamily: APP_FONT.regular,
    fontSize: 12.5,
    lineHeight: 18,
    color: BODY,
    includeFontPadding: false,
  },
});
