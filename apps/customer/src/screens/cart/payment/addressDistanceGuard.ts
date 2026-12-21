import { Alert } from 'react-native';
import type { ApiAddress } from '../../../api/addresses';
import { getLiveDeviceFix } from '../../../location/deviceLocation';
import { distanceMeters, isUsableLocationFix, type RawFix } from '../../../location/locationFilter';

export const ADDRESS_MISMATCH_METERS = 300;

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '0 m';
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.round(meters)} m`;
}

export interface AddressMismatchPrompt {
  meters: number;
  title: string;
  message: string;
}

/**
 * Compares the live GPS fix against the chosen delivery address.
 * Returns null when GPS is missing, stale, coarse, or within threshold (minus
 * reported GPS accuracy so borderline readings do not trigger false alarms).
 */
export function addressMismatchPrompt(
  liveFix: RawFix | null | undefined,
  selectedAddress: Pick<ApiAddress, 'label' | 'latitude' | 'longitude'> | null | undefined,
  thresholdMeters = ADDRESS_MISMATCH_METERS,
  now = Date.now(),
): AddressMismatchPrompt | null {
  if (!liveFix || !selectedAddress || !isUsableLocationFix(liveFix, now)) return null;
  const { latitude, longitude } = selectedAddress;
  if (
    latitude == null || longitude == null
    || !Number.isFinite(latitude) || !Number.isFinite(longitude)
    || Math.abs(latitude) > 90 || Math.abs(longitude) > 180
  ) {
    return null;
  }
  const meters = distanceMeters(liveFix, { latitude, longitude });
  const accuracyAllowance = liveFix.accuracy != null && Number.isFinite(liveFix.accuracy) && liveFix.accuracy > 0
    ? liveFix.accuracy
    : 0;
  if (!Number.isFinite(meters) || meters - accuracyAllowance <= thresholdMeters) return null;
  const formatted = formatDistance(meters);
  const label = selectedAddress.label?.trim() || 'this address';
  return {
    meters,
    title: 'Check delivery address',
    message: `You appear to be ${formatted} away from ${label}. Deliver there anyway?`,
  };
}

export async function confirmAddressMismatch(
  selectedAddress: Pick<ApiAddress, 'label' | 'latitude' | 'longitude'>,
): Promise<'proceed' | 'change'> {
  const prompt = addressMismatchPrompt(getLiveDeviceFix(), selectedAddress);
  if (!prompt) return 'proceed';
  return new Promise<'proceed' | 'change'>((resolve) => {
    Alert.alert(
      prompt.title,
      prompt.message,
      [
        { text: 'Change address', style: 'cancel', onPress: () => resolve('change') },
        { text: 'Deliver here', onPress: () => resolve('proceed') },
      ],
      { cancelable: true, onDismiss: () => resolve('change') },
    );
  });
}
