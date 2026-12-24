// First screen after OTP for a store-less account: what setting up the store
// involves, as a numbered list, with Proceed on the first step. It only
// opens the existing wizard (StoreDetails onward); nothing is saved here.

import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../components/AppIcon';
import { colors } from '../../theme/tokens';
import type { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'OnboardingOverview'>;

const HERO = require('../../../assets/partner-welcome.webp');
const PAGE_BG = '#EEEFF3';

// The wizard's real order: StoreDetails → StoreLocation → OwnerDetails →
// BusinessDocuments → StoreHours → StoreReview.
const STEPS = [
  { title: 'Store details', detail: 'Store name, photo, category & phone' },
  { title: 'Store location', detail: 'Pin your shop on the map' },
  { title: 'Owner & documents', detail: 'Owner contact, PAN, FSSAI & GST' },
  { title: 'Hours & review', detail: 'Opening hours, then submit for approval' },
];

export function OnboardingOverviewScreen({ navigation }: Props) {
  return (
    <View className="flex-1" style={{ backgroundColor: PAGE_BG }}>
      <StatusBar style="light" />
      <ScrollView bounces={false} contentContainerClassName="pb-safe-offset-6">
        <View className="h-[300px] overflow-hidden">
          <Image source={HERO} contentFit="cover" contentPosition="bottom" style={StyleSheet.absoluteFill} />
          <LinearGradient colors={['rgba(16,28,16,0.15)', 'rgba(16,28,16,0.78)']} style={StyleSheet.absoluteFill} />
          <View className="flex-1 justify-end px-6 pb-12">
            <Text className="text-[32px] font-bold leading-[38px] text-white">Let’s set up{'\n'}your store!</Text>
            <Text className="mt-3 text-[16px] font-medium text-white/75">In about 10 minutes</Text>
          </View>
        </View>

        <View className="-mt-6 rounded-[24px] bg-white px-5 pb-4 pt-6">
          {STEPS.map((step, index) => {
            const current = index === 0;
            const last = index === STEPS.length - 1;
            return (
              <View key={step.title} className="flex-row gap-4">
                {/* Dot + dotted rail joining the steps. */}
                <View className="w-7 items-center">
                  <View
                    className="h-7 w-7 items-center justify-center rounded-full"
                    style={{ backgroundColor: current ? `${colors.primary}22` : 'transparent' }}
                  >
                    <View className="h-3 w-3 rounded-full" style={{ backgroundColor: current ? colors.primary : '#D4D6DC' }} />
                  </View>
                  {!last && <View className="flex-1 border-l border-dashed border-[#CDD0D6]" style={{ width: 0 }} />}
                </View>
                <View className={`flex-1 pb-5 ${last ? '' : 'border-b border-dashed border-[#DADCE1]'} ${index > 0 ? 'pt-4' : ''}`}>
                  <Text className="text-[12px] font-semibold tracking-[2px] text-ink/50">STEP {index + 1}</Text>
                  <Text className={`mt-1.5 text-[19px] text-ink ${current ? 'font-bold' : 'font-semibold text-ink/80'}`}>{step.title}</Text>
                  {current && <Text className="mt-1 text-[14px] text-ink/55">{step.detail}</Text>}
                  {current && (
                    <Pressable
                      onPress={() => navigation.navigate('StoreDetails')}
                      accessibilityRole="button"
                      accessibilityLabel="Proceed to store details"
                      className="mt-4 h-[54px] flex-row items-center justify-between rounded-2xl px-5 active:opacity-85"
                      style={{ backgroundColor: colors.primary }}
                    >
                      <Text className="text-[17px] font-semibold text-white">Proceed</Text>
                      <AppIcon icon={ArrowRight01Icon} size={22} color="#FFFFFF" />
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
