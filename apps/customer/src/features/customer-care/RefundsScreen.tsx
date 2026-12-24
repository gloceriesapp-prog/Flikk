import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';
import { IconlyArrowLeft } from '../../components/icons/iconly';
import { LocalizedText as Text } from '../language/LocalizedText';
import { translateUI, useLanguageRender } from '../language/translate';
import { APP_FONT } from '../../theme/fonts';
import type { AppStackParamList } from '../../navigation/types';
import { getRefunds } from './api';
import { useCareList, uniqueRows } from './useCareQuery';
import { CareButton, QueryNotice } from './components/CareLayout';
import { RefundReturnIcon, RefundTimelineCard } from './components/RefundTimelineCard';

type Props = NativeStackScreenProps<AppStackParamList, 'MyRefunds'>;

const CANVAS = '#F0F0F4';
const INK = '#1C1F26';
const BODY = '#52555C';

export function RefundsScreen({ navigation }: Props) {
  useLanguageRender();
  const insets = useSafeAreaInsets();
  const query = useCareList('refunds', getRefunds);
  const rows = uniqueRows(query.data?.pages);

  const activeRefunds = rows.filter((item) => item.status !== 'completed');
  const pastRefunds = rows.filter((item) => item.status === 'completed');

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
          {translateUI('ui.d8b8e797bc647856', undefined, 'Refund Status')}
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 24 }]}
      >
        {/* Top explanatory notice card */}
        <View style={styles.noticeCard}>
          <Text style={styles.noticeText}>
            All Gloceries refunds are returned safely to your{' '}
            <Text style={styles.noticeBold}>original payment source.</Text>
          </Text>
          <RefundReturnIcon />
        </View>

        <QueryNotice
          loading={query.isPending}
          error={query.error}
          hasData={Boolean(query.data)}
          retry={() => void query.refetch()}
        />

        {/* Active Refunds */}
        {activeRefunds.length > 0 ? (
          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              Active Refunds
            </Text>
            <View style={styles.cardStack}>
              {activeRefunds.map((refund) => (
                <RefundTimelineCard
                  key={refund.id}
                  refund={refund}
                  onPress={() =>
                    navigation.navigate('RefundDetail', {
                      kind: refund.kind,
                      refundId: refund.target_id,
                    })
                  }
                />
              ))}
            </View>
          </View>
        ) : !query.isPending && !query.error && !pastRefunds.length ? (
          <View style={styles.emptyBlock}>
            <Text style={styles.emptyTitle}>No active refunds right now</Text>
            <Text style={styles.emptyBody}>
              When a payment is reversed or an order is cancelled, live refund progress will show
              up right here.
            </Text>
          </View>
        ) : null}

        {/* Past Refunds */}
        {pastRefunds.length > 0 ? (
          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              Past Refunds
            </Text>
            <View style={styles.cardStack}>
              {pastRefunds.map((refund) => (
                <RefundTimelineCard
                  key={refund.id}
                  refund={refund}
                  onPress={() =>
                    navigation.navigate('RefundDetail', {
                      kind: refund.kind,
                      refundId: refund.target_id,
                    })
                  }
                />
              ))}
            </View>
          </View>
        ) : !query.isPending && !query.error ? (
          <Text style={styles.noPastText}>You don&apos;t have any past refunds</Text>
        ) : null}

        {query.hasNextPage ? (
          <CareButton
            label={translateUI('ui.533f3586a4ed2ea7', undefined, 'Load more refunds')}
            onPress={() => void query.fetchNextPage()}
            disabled={query.isFetchingNextPage}
          />
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('Support', { category: 'payment' })}
          style={styles.helpButton}
          className="active:opacity-75"
        >
          <Text style={styles.helpText}>
            {translateUI('ui.e3ba595641fe7dd9', undefined, 'Need help with a payment?')}
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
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
    gap: 20,
  },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 16,
    shadowColor: '#101828',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  noticeText: {
    flex: 1,
    fontFamily: APP_FONT.regular,
    fontSize: 14,
    lineHeight: 20,
    color: BODY,
    includeFontPadding: false,
  },
  noticeBold: {
    fontFamily: APP_FONT.bold,
    color: INK,
  },
  section: {
    gap: 12,
  },
  sectionTitle: {
    fontFamily: APP_FONT.bold,
    fontSize: 16,
    lineHeight: 21,
    color: INK,
    paddingHorizontal: 2,
    includeFontPadding: false,
  },
  cardStack: {
    gap: 14,
  },
  emptyBlock: {
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 26,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontFamily: APP_FONT.bold,
    fontSize: 15.5,
    color: INK,
    includeFontPadding: false,
  },
  emptyBody: {
    fontFamily: APP_FONT.regular,
    fontSize: 13.5,
    lineHeight: 19,
    color: BODY,
    textAlign: 'center',
    includeFontPadding: false,
  },
  noPastText: {
    paddingVertical: 8,
    textAlign: 'center',
    fontFamily: APP_FONT.medium,
    fontSize: 16,
    lineHeight: 22,
    color: '#86898F',
    includeFontPadding: false,
  },
  helpButton: {
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  helpText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 13.5,
    color: INK,
    includeFontPadding: false,
  },
});
