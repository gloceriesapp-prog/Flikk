import { LocalizedText as Text, LocalizedTextInput as TextInput } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { ScreenSkeleton } from '../../../components/loading/ScreenSkeleton';
import { useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { PopularBanksGrid } from './PopularBanksGrid';
import { BankLogo } from './BankLogo';
import { AppIcon } from '../../../components/AppIcon';
import { fetchNetbankingBanks, type NetbankingBank } from '../../../api/payments';
import { IconlyArrowLeft } from '../../../components/icons/iconly';

const POPULAR_BANK_CODES = ['HDFC', 'SBIN', 'ICIC', 'UTIB', 'KKBK', 'IDFB'];

interface Props {
  visible: boolean;
  selectedCode?: string;
  onClose: () => void;
  onSelect: (bank: NetbankingBank) => void;
}

export function NetbankingBankPicker({ visible, selectedCode, onClose, onSelect }: Props) {
  useLanguageRender();
  const [search, setSearch] = useState('');
  const query = useQuery({ queryKey: ['netbanking-banks'], queryFn: fetchNetbankingBanks,
    enabled: visible, staleTime: 0, retry: false });
  const term = search.trim().toLocaleLowerCase();
  const banks = query.data?.banks.filter(bank => `${bank.name} ${bank.code}`.toLocaleLowerCase().includes(term)) ?? [];
  // Popularity only changes display order; every choice must exist in the
  // current provider response. Search includes every available bank once.
  const popular = POPULAR_BANK_CODES.flatMap(code => banks.filter(bank => bank.code === code));
  const remaining = banks.filter(bank => !POPULAR_BANK_CODES.includes(bank.code));
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} onShow={() => setSearch('')}>
      <View className="flex-1 bg-[#F2F2F7] pt-safe">
        <View className="w-full max-w-[520px] flex-1 self-center px-5">
          <View className="flex-row items-center gap-3 py-3">
            <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.5c7057e14c61d206", undefined, "Back to payment methods")} onPress={onClose}
              className="h-11 w-11 items-center justify-center rounded-full bg-white">
              <IconlyArrowLeft size={22} color="#171717" />
            </Pressable>
            <Text className="text-[19px] font-semibold text-[#171717]">{translateUI("ui.4bd227f09d26fdd8", undefined, "Choose your bank")}</Text>
          </View>
          <TextInput accessibilityLabel={translateUI("ui.ee532a68e5fb17f9", undefined, "Search banks")} placeholder={translateUI("ui.fb656b0f3fcc3123", undefined, "Search bank name")} value={search} onChangeText={setSearch}
            autoCorrect={false} autoCapitalize="none" placeholderTextColor="#8C8C93"
            className="mb-4 min-h-[48px] rounded-xl border border-[#E5E7EB] bg-white px-4 text-[15px] text-[#171717]" />
          {query.isPending ? <ScreenSkeleton layout="list" label={translateUI("ui.e8e68a089070a105", undefined, "Loading banks")} />
            : query.isError ? <View className="gap-3 rounded-2xl bg-white p-4">
              <Text className="text-[14px] text-[#525252]">{translateUI("ui.895bb495626cca66", undefined, "Couldn’t load available banks. Please try again.")}</Text>
              <Pressable accessibilityRole="button" onPress={() => void query.refetch()} className="min-h-11 justify-center">
                <Text className="font-semibold text-[#171717]">{translateUI("ui.ff5ed5e05a72d985", undefined, "Retry banks")}</Text>
              </Pressable>
            </View> : <FlatList data={term ? banks : remaining} keyExtractor={bank => bank.code} keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}
              ListHeaderComponent={<>
                {!term && popular.length > 0 && <PopularBanksGrid banks={popular} selectedCode={selectedCode} onSelect={onSelect} />}
                {(term ? banks.length > 0 : remaining.length > 0) && <Text accessibilityRole="header" className="mb-3 mt-1 px-1 text-[15px] font-semibold text-[#171717]">{term ? translateUI("ui.e978b00de465a271", undefined, "Search results") : popular.length ? translateUI("ui.fa19d6d957b4c760", undefined, "All other banks") : translateUI("ui.979e9438292bbb01", undefined, "All banks")}</Text>}
              </>}
              ListEmptyComponent={banks.length === 0 ? <Text className="px-2 py-6 text-[14px] text-[#737373]">{term ? translateUI("ui.0e4283d450c714b5", undefined, "No banks match your search.") : translateUI("ui.1b87e4781b4076b7", undefined, "Netbanking is unavailable right now. Choose another payment method.")}</Text> : null}
              renderItem={({ item }) => <Pressable onPress={() => onSelect(item)} accessibilityRole="button"
                accessibilityLabel={translateUI("ui.187be5793aa3c276", {value1: item.name}, "Select {value1}")} accessibilityState={{ selected: selectedCode === item.code }}
                className="mb-2 min-h-[68px] flex-row items-center gap-3 rounded-2xl bg-white px-4 py-3">
                <BankLogo code={item.code} />
                <Text className="flex-1 text-[14px] font-medium leading-5 text-[#171717]">{item.name}</Text>
                <AppIcon icon={ArrowRight01Icon} size={18} color="#737373" />
              </Pressable>} />}
        </View>
      </View>
    </Modal>
  );
}
