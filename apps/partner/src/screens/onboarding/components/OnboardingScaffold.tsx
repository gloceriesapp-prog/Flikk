import { BackIcon } from '../../../components/PartnerIcons';
// Shared chrome for the partner onboarding wizard's form steps (Store
// details, Location, Owner, Documents, Hours) — one place for the top bar
// (back arrow + segmented step progress), the title + subheading, the
// scrolling keyboard-aware body, and the pinned footer button, so the
// form screens don't each re-implement the same layout. Ported from
// apps/rider's own OnboardingScaffold so both apps' wizards read the same.
//
// Top bar is a back arrow on the left and a centered N-segment progress
// bar (WizardProgress) — no "Step X of Y" text. Segments up to and
// including the current step are filled ink, the rest are faint: reads as
// "how far along" at a glance.

import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

import { Store01Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../components/AppIcon';
import { DismissKeyboardView } from '../../../components/DismissKeyboardView';
import { colors } from '../../../theme/tokens';

// Light grey page; the step's fields sit together on one white rounded card.
export const PAGE_BG = '#EEEFF3';

// White outlined field, 16px corners.
export const INPUT_CLASS = 'rounded-2xl border border-[#D6D8DE] bg-white px-5 py-4 text-[16px] font-medium text-ink';

// Every screen in the wizard's progress bar counts against the same total —
// StoreDetails(1) → StoreLocation(2) → OwnerDetails(3) → BusinessDocuments(4)
// → StoreHours(5) → Review.
export const WIZARD_TOTAL_STEPS = 5;

interface Props {
  // 1-based position in the wizard; drives the progress bar. Omit on a
  // screen that isn't a numbered step.
  step?: number;
  totalSteps?: number;
  title: string;
  subheading: string;
  onBack?: () => void;
  children: ReactNode;
  footer: ReactNode;
}

export function OnboardingScaffold({ step, totalSteps = WIZARD_TOTAL_STEPS, title, subheading, onBack, children, footer }: Props) {
  const showTopBar = !!onBack || step !== undefined;

  return (
    <DismissKeyboardView>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: PAGE_BG }}>
        {/* Dark status-bar icons for the white onboarding surface. */}
        <StatusBar style="dark" />
        {showTopBar && (
          <View className="flex-row items-center px-5 pb-2 pt-safe-offset-2">
            {onBack ? (
              <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" hitSlop={16} className="h-9 w-9 items-center justify-center">
                <BackIcon size={22} color={colors.ink} />
              </Pressable>
            ) : <View className="h-9 w-9" />}
            {step !== undefined ? <WizardProgress step={step} total={totalSteps} /> : <View className="flex-1" />}
            {/* Mirror of the back arrow's width so the progress bar stays
                truly centered, not pushed right by the arrow. */}
            <View className="h-9 w-9" />
          </View>
        )}

        {/* Only the top bar (back + progress) is fixed. The title/
            subheading live INSIDE the scroll view so they scroll away with
            the fields on a small screen instead of eating fixed vertical
            space. */}
        <ScrollView
          className="flex-1"
          contentContainerClassName={`gap-6 px-4 pb-6 ${showTopBar ? 'pt-5' : 'pt-safe-offset-8'}`}
          keyboardShouldPersistTaps="handled"
        >
          <View className="flex-row items-center gap-4 px-2">
            <View className="flex-1">
              <Text className="text-[32px] font-bold leading-[38px] tracking-tight text-ink">{title}</Text>
              <Text className="mt-2 text-[15px] font-medium leading-[21px] text-ink/55">{subheading}</Text>
            </View>
            <View className="h-16 w-16 items-center justify-center rounded-[20px]" style={{ backgroundColor: `${colors.primary}14` }}>
              <AppIcon icon={Store01Icon} size={32} color={colors.primary} />
            </View>
          </View>
          <View className="gap-6 rounded-[28px] border border-[#DCDDE2] bg-white px-5 py-6">{children}</View>
        </ScrollView>

        <View className="px-4 pb-safe-offset-4 pt-3" style={{ backgroundColor: PAGE_BG }}>{footer}</View>
      </KeyboardAvoidingView>
    </DismissKeyboardView>
  );
}

// Centered row of equal segments — filled ink up to and including `step`,
// faint for the rest.
export function WizardProgress({ step, total }: { step: number; total: number }) {
  return (
    <View className="flex-1 flex-row items-center justify-center gap-1.5">
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} className={`h-[3px] w-6 rounded-full ${i < step ? 'bg-ink' : 'bg-ink/15'}`} />
      ))}
    </View>
  );
}

// A field group on the white page — just a label above the caller's own
// input. No card fill/border: on a flat white surface the faint-fill input
// carries the visual weight, which is the cleaner/premium look.
export function FieldCard({ label, children, required }: { label: string; children: ReactNode; required?: boolean }) {
  return (
    <View className="gap-2.5">
      <View className="flex-row items-center gap-1">
        <Text className="text-[14px] font-semibold text-ink/70">{label}</Text>
        {required && <Text className="text-[14px] font-bold leading-none text-danger">*</Text>}
      </View>
      {children}
    </View>
  );
}
