import * as Haptics from 'expo-haptics';

// Subtle tactile feedback for high-frequency actions (ADD, quantity steppers,
// vertical tile switches). Fire-and-forget and swallowed on unsupported devices
// or simulators so haptics can never delay or break an interaction.
export function tapHaptic(): void {
  void Haptics.impactAsync?.(Haptics.ImpactFeedbackStyle.Light)?.catch?.(() => {});
}

export function selectionHaptic(): void {
  void Haptics.selectionAsync?.()?.catch?.(() => {});
}
