import { Pressable, View } from 'react-native';
import { useAppConfig, resolveCopy } from '../../api/appConfig';
import { LocalizedText as Text } from '../language/LocalizedText';
import { translateUI } from '../language/translate';
import { openLink } from '../../utils/openLink';
import { CONSUMER_POLICY } from '../../../../../packages/home-content/consumerPolicy.js';

export function GrievanceContact() {
  const { copy } = useAppConfig();
  const name = resolveCopy(copy, 'legal.grievanceOfficer.name');
  const email = resolveCopy(copy, 'legal.grievanceOfficer.email');
  return <View className="gap-2 rounded-2xl bg-[#F5F7F8] p-4">
    <Text className="text-base font-semibold text-ink">{translateUI('policy.grievanceOfficer', undefined, 'Grievance Officer')}</Text>
    <Text className="text-[15px] text-ink">{name}</Text>
    <Pressable accessibilityRole="link" onPress={() => openLink(`mailto:${email}`)} className="min-h-11 justify-center">
      <Text className="text-[15px] text-[#155DFC]">{email}</Text>
    </Pressable>
    <Text className="text-[14px] leading-5 text-ink/65">{translateUI('policy.grievance', undefined, CONSUMER_POLICY.grievance)}</Text>
  </View>;
}
