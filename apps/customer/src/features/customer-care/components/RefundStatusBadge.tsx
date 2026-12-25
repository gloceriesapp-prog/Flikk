import { View } from 'react-native';
import { LocalizedText as Text } from '../../language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import type { Refund } from '../api';
import { refundPresentation } from '../refundPresentation';

const styles = {
  queued: { backgroundColor: '#FCF0D1', color: '#B87414' },
  processing: { backgroundColor: '#FCF0D1', color: '#B87414' },
  completed: { backgroundColor: '#E7F6EE', color: '#1E8457' },
  manual_required: { backgroundColor: '#FDECEC', color: '#B42318' },
  failed: { backgroundColor: '#FDECEC', color: '#B42318' },
};

export function RefundStatusBadge({
  status,
  providerRefundId,
}: {
  status: Refund['status'];
  providerRefundId?: string | null;
}) {
  const { backgroundColor, color } = styles[status] ?? styles.queued;
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        borderRadius: 6,
        paddingHorizontal: 10,
        paddingVertical: 5,
        backgroundColor,
      }}
    >
      <Text
        style={{
          fontFamily: APP_FONT.semibold,
          fontSize: 12.5,
          lineHeight: 15,
          color,
          includeFontPadding: false,
        }}
      >
        {refundPresentation(status, providerRefundId).title}
      </Text>
    </View>
  );
}
