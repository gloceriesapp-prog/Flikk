import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';
import { IconlyArrowLeft } from '../../components/icons/iconly';
import { LocalizedText as Text } from '../language/LocalizedText';
import { translateUI, useLanguageRender } from '../language/translate';
import { APP_FONT } from '../../theme/fonts';
import type { AppStackParamList } from '../../navigation/types';
import { getRefund, type RefundUpdate } from './api';
import { useCareDetail } from './useCareQuery';
import { CareButton, QueryNotice } from './components/CareLayout';
import { RefundTimelineCard, formatRefundDate } from './components/RefundTimelineCard';
import { REFUND_LABELS } from './refundPresentation';

type Props = NativeStackScreenProps<AppStackParamList, 'RefundDetail'>;

const CANVAS = '#F0F0F4';
const INK = '#1C1F26';
const MUTED = '#6E727B';

function RefundDetails({ navigation, route }: Props) {
  useLanguageRender();
  const insets = useSafeAreaInsets();
  const { kind, refundId } = route.params;
  const query = useCareDetail(`refund:${kind}:${refundId}`, () => getRefund(kind, refundId));
  const [older, setOlder] = useState<RefundUpdate[]>([]);
  const [offset, setOffset] = useState(0);
  const [more, setMore] = useState(true);
  const [busy, setBusy] = useState(false);

  const refund = query.data?.refund;
  const updates = [
    ...new Map([...(query.data?.updates ?? []), ...older].map((update) => [update.id, update])).values(),
  ].sort((a, b) => b.created_at.localeCompare(a.created_at));

  async function loadOlder() {
    if (busy) return;
    setBusy(true);
    try {
      const page = await getRefund(kind, refundId, offset + 25);
      setOlder((current) => [...current, ...page.updates]);
      setOffset(offset + 25);
      setMore(page.updates.length === 25);
    } catch (error) {
      Alert.alert('Could not load updates', error instanceof Error ? error.message : 'Please retry.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />

      <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) + 4 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          className="active:opacity-70"
        >
          <IconlyArrowLeft size={21} color={INK} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.headerTitle}>
          {translateUI('ui.f828ab9ffd6b5f18', undefined, 'Refund Details')}
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 28 }]}
      >
        <QueryNotice
          loading={query.isPending}
          error={query.error}
          hasData={Boolean(query.data)}
          retry={() => void query.refetch()}
        />

        {refund ? (
          <>
            <RefundTimelineCard refund={refund} showReferenceHintDefault={false} />

            <View style={styles.actionRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  navigation.navigate('OrderSummary', {
                    orderId: refund.target_id,
                    isTrip: refund.kind === 'trip',
                  })
                }
                style={styles.primaryAction}
                className="active:opacity-85"
              >
                <Text style={styles.primaryActionText}>
                  {translateUI('ui.7847976ae4c8e012', undefined, 'View order summary')}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  navigation.navigate('Support', {
                    target: { orderId: refund.target_id, isTrip: refund.kind === 'trip' },
                    category: 'payment',
                  })
                }
                style={styles.secondaryAction}
                className="active:bg-[#F7F7FA]"
              >
                <Text style={styles.secondaryActionText}>
                  {translateUI('ui.b66bba8b5c646f75', undefined, 'Get help')}
                </Text>
              </Pressable>
            </View>

            <View style={styles.historySection}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>
                {translateUI('ui.0cdcc12f4c9c0709', undefined, 'Activity log')}
              </Text>
              <View style={styles.historyCard}>
                {updates.length > 0 ? (
                  updates.map((update, index) => (
                    <View key={update.id}>
                      <View style={styles.historyRow}>
                        <Text style={styles.historyLabel}>
                          {REFUND_LABELS[update.status as keyof typeof REFUND_LABELS] ?? update.status}
                        </Text>
                        <Text style={styles.historyDate}>{formatRefundDate(update.created_at)}</Text>
                      </View>
                      {index < updates.length - 1 ? <View style={styles.historyDivider} /> : null}
                    </View>
                  ))
                ) : (
                  <Text style={styles.historyEmpty}>
                    {translateUI(
                      'ui.96eb46bb6ffe67d2',
                      undefined,
                      'The latest status is shown above. No earlier events were recorded.',
                    )}
                  </Text>
                )}
              </View>
            </View>

            {more && (query.data?.updates.length ?? 0) >= 25 ? (
              <CareButton
                label={translateUI('ui.87ddf109fb2bd56e', undefined, 'Earlier updates')}
                onPress={() => void loadOlder()}
                disabled={busy}
              />
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

export function RefundDetailScreen(props: Props) {
  useLanguageRender();
  return <RefundDetails key={`${props.route.params.kind}:${props.route.params.refundId}`} {...props} />;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: CANVAS,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  backButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: APP_FONT.bold,
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: -0.2,
    color: INK,
    includeFontPadding: false,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 18,
    gap: 18,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryAction: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: INK,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  primaryActionText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 14,
    color: '#FFFFFF',
    includeFontPadding: false,
  },
  secondaryAction: {
    height: 48,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E1E3E8',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  secondaryActionText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 14,
    color: INK,
    includeFontPadding: false,
  },
  historySection: {
    gap: 10,
  },
  sectionTitle: {
    fontFamily: APP_FONT.bold,
    fontSize: 16,
    lineHeight: 21,
    color: INK,
    paddingHorizontal: 2,
    includeFontPadding: false,
  },
  historyCard: {
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  historyLabel: {
    flex: 1,
    fontFamily: APP_FONT.semibold,
    fontSize: 14,
    color: INK,
    includeFontPadding: false,
  },
  historyDate: {
    fontFamily: APP_FONT.medium,
    fontSize: 13,
    color: MUTED,
    includeFontPadding: false,
  },
  historyDivider: {
    marginHorizontal: 16,
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#EBEDF0',
  },
  historyEmpty: {
    padding: 16,
    fontFamily: APP_FONT.regular,
    fontSize: 13.5,
    lineHeight: 19,
    color: MUTED,
  },
});
