import { LocalizedText as Text } from "../language/LocalizedText";
import { translateUI, useLanguageRender } from "../language/translate";
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../../store/useAuthStore';
import { apiRequest } from '../../api/client';

type Preferences = { sms: boolean; push: boolean; email: boolean };
const CHANNELS: { key: keyof Preferences; label: string; description: string }[] = [
  { key: 'sms', get label() { return translateUI("ui.d1053283041a2fe1", undefined, "Promotional SMS"); }, get description() { return translateUI("ui.6596183266e1aecc", undefined, "Offers and savings by text message"); } },
  { key: 'push', get label() { return translateUI("ui.53f004f15a5fd2c8", undefined, "Promotional notifications"); }, get description() { return translateUI("ui.5d1fbc8e03026899", undefined, "Offers and new arrivals on your phone"); } },
  { key: 'email', get label() { return translateUI("ui.cd4685adc074c1f4", undefined, "Promotional emails"); }, get description() { return translateUI("ui.e63a0e419303e7f3", undefined, "Offers and updates in your inbox"); } },
];

export function PromotionalPreferencesCard() {
  useLanguageRender();
  const customerId = useAuthStore(s => s.customerId);
  const client = useQueryClient();
  const key = ['notification-preferences', customerId];
  const [message, setMessage] = useState('');
  const query = useQuery({ queryKey: key, queryFn: () => apiRequest<Preferences>('/notifications/preferences'), enabled: !!customerId });
  const save = useMutation({
    mutationFn: (preferences: Preferences) => apiRequest<Preferences>('/notifications/preferences', { method: 'PATCH', body: preferences }),
    onSuccess: preferences => { client.setQueryData(key, preferences); setMessage('Preferences saved.'); },
    onError: () => setMessage('Could not save your preferences. Please try again.'),
  });
  return (
    <View className="mx-5 mb-4 rounded-[24px] border border-[#E6E8EC] bg-white p-5">
      <Text accessibilityRole="header" className="text-[17px] font-bold text-ink">{translateUI("ui.91c02352a5af1cd9", undefined, "Offers & updates")}</Text>
      <Text className="mb-2 mt-2 text-[15px] leading-[22px] text-ink/70">{translateUI("ui.078b8fd427808898", undefined, "Choose how you hear about promotions. Order updates stay separate.")}</Text>
      {CHANNELS.map(channel => (
        <View key={channel.key} className="flex-row items-center gap-3 py-3">
          <View className="flex-1">
            <Text className="text-[15px] font-semibold text-ink">{channel.label}</Text>
            <Text className="mt-1 text-[13px] leading-5 text-ink/65">{channel.description}</Text>
          </View>
          <Switch accessibilityLabel={channel.label} value={query.data?.[channel.key] ?? true}
            disabled={!query.data || save.isPending} trackColor={{ false: '#D1D5DB', true: '#155DFC' }} thumbColor="#FFFFFF"
            onValueChange={value => {
              if (!query.data || save.isPending) return;
              setMessage('');
              save.mutate({ ...query.data, [channel.key]: value });
            }} />
        </View>
      ))}
      {query.isError && <Text onPress={() => void query.refetch()} className="text-sm text-red-600">{translateUI("ui.704888993ff20d06", undefined, "Could not load preferences. Tap to retry.")}</Text>}
      {save.isPending && <Text className="text-sm text-gray-500">{translateUI("ui.23e39291d6135814", undefined, "Saving…")}</Text>}
      {!!message && <Text accessibilityLiveRegion="polite" className="text-sm text-gray-600">{message}</Text>}
    </View>
  );
}
