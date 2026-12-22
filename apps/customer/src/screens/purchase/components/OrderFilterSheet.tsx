import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
// Bottom sheet opened by PurchaseSearchBar's Filter button — two real,
// independent filters, not one combined picker: Order status (a real
// subset of orders.status — 'placed'/'packed' are folded out since
// nobody filters their history by those, only by the states that matter
// once an order's out the door) and Order time (Last 30 days, then one
// entry per calendar year back to the account's own real creation year —
// PurchaseScreen fetches that from GET /auth/me's created_at, not a
// hardcoded lookback window, so a brand-new account only ever sees "Last
// 30 days" + the current year, never a fabricated 2023/2022/... it
// couldn't possibly have orders in).
//
// No real "Returned" order state exists anywhere in this schema
// (orders.status per backend/migrations/001_init.sql) — a cancelled order
// is the closest real terminal state, so that's what's offered here
// rather than a filter option that could never match a real row.

import { CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/AppIcon';
import { colors } from '../../../theme/tokens';

export type OrderStatusFilter = 'all' | 'on_the_way' | 'delivered' | 'cancelled' | 'failed';
// 'all' | 'last_30_days' | a real calendar year (2026, 2025, ...).
export type OrderTimeFilter = 'all' | 'last_30_days' | number;

const STATUS_OPTIONS: { value: OrderStatusFilter; label: string }[] = [
  { value: 'all', get label() { return translateUI("ui.e655c2be4fa31ff3", undefined, "All orders"); } },
  { value: 'on_the_way', get label() { return translateUI("ui.b63a305d73a35bc2", undefined, "On the way"); } },
  { value: 'delivered', get label() { return translateUI("ui.906115657390f367", undefined, "Delivered"); } },
  { value: 'cancelled', get label() { return translateUI("ui.d353a99eb4556847", undefined, "Cancelled"); } },
  // Failed = post-pickup delivery failure (terminal, off-happy-path) — sits
  // beside Cancelled, never in an "on the way" bucket. PurchaseScreen's
  // exact-match predicate (status === statusFilter) already routes it.
  { value: 'failed', get label() { return translateUI("ui.b486522010d5f8a6", undefined, "Delivery failed"); } },
];

// currentYear down to accountCreatedYear, inclusive — a fresh account
// (created this year) gets exactly one year entry, never a longer list
// than it could actually have orders in.
function buildYearOptions(accountCreatedYear: number): number[] {
  const currentYear = new Date().getFullYear();
  const years: number[] = [];
  for (let year = currentYear; year >= accountCreatedYear; year--) years.push(year);
  return years;
}

interface Props {
  visible: boolean;
  statusValue: OrderStatusFilter;
  timeValue: OrderTimeFilter;
  accountCreatedYear: number;
  onSelectStatus: (value: OrderStatusFilter) => void;
  onSelectTime: (value: OrderTimeFilter) => void;
  onClose: () => void;
}

function SectionLabel({ children }: { children: string }) {
  useLanguageRender();
  return <Text className="px-5 pb-2 pt-5 text-[13px] font-semibold uppercase tracking-wide text-ink/40">{children}</Text>;
}

function OptionRow({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  useLanguageRender();
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: selected }} className="flex-row items-center gap-3.5 px-5 py-3.5">
      <Text className="flex-1 text-[15px] font-medium text-ink">{label}</Text>
      {selected && <AppIcon icon={CheckmarkCircle02Icon} size={20} color={colors.ink} strokeWidth={1.8} />}
    </Pressable>
  );
}

export function OrderFilterSheet({ visible, statusValue, timeValue, accountCreatedYear, onSelectStatus, onSelectTime, onClose }: Props) {
  useLanguageRender();
  const yearOptions = buildYearOptions(accountCreatedYear);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/40">
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
        <View className="rounded-t-3xl bg-white pb-safe" style={{ maxHeight: '80%' }} accessibilityViewIsModal>
          <View className="items-center pt-3">
            <View className="h-1.5 w-12 rounded-full bg-gray-200" />
          </View>
          <Text accessibilityRole="header" className="px-5 pt-3 text-lg font-semibold text-ink">{translateUI("ui.7e74a045d45ea8e9", undefined, "Filter orders")}</Text>

          <ScrollView showsVerticalScrollIndicator={false}>
            <SectionLabel>{translateUI("ui.5e1495103435d0c3", undefined, "Order status")}</SectionLabel>
            {STATUS_OPTIONS.map((option) => (
              <OptionRow
                key={option.value}
                label={option.label}
                selected={statusValue === option.value}
                onPress={() => onSelectStatus(option.value)}
              />
            ))}

            <SectionLabel>{translateUI("ui.18f7df69586b81c8", undefined, "Order time")}</SectionLabel>
            <OptionRow label={translateUI("ui.9755c8d7d44a6258", undefined, "All time")} selected={timeValue === 'all'} onPress={() => onSelectTime('all')} />
            <OptionRow label={translateUI("ui.f8f03fb441b8b4ae", undefined, "Last 30 days")} selected={timeValue === 'last_30_days'} onPress={() => onSelectTime('last_30_days')} />
            {yearOptions.map((year) => (
              <OptionRow key={year} label={String(year)} selected={timeValue === year} onPress={() => onSelectTime(year)} />
            ))}
          </ScrollView>

          <View className="flex-row gap-3 px-5 pb-3 pt-4">
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onSelectStatus('all');
                onSelectTime('all');
              }}
              className="flex-1 items-center rounded-2xl border border-gray-200 py-3.5"
            >
              <Text className="text-[15px] font-semibold text-ink">{translateUI("ui.29a390f9237e3c84", undefined, "Clear all")}</Text>
            </Pressable>
            <Pressable onPress={onClose} accessibilityRole="button" className="flex-1 items-center rounded-2xl py-3.5" style={{ backgroundColor: colors.ink }}>
              <Text className="text-[15px] font-semibold text-white">{translateUI("ui.11a6767d5674c7e4", undefined, "Done")}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
