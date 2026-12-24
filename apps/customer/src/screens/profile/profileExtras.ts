import AsyncStorage from '@react-native-async-storage/async-storage';

export const GENDER_OPTIONS = ['Female', 'Male', 'Non-binary', 'Prefer not to say'] as const;

export interface ProfileExtras {
  email: string;
  birthdate: string;
  gender: string;
}

export const EMPTY_PROFILE_EXTRAS: ProfileExtras = {
  email: '',
  birthdate: '',
  gender: '',
};

const STORAGE_PREFIX = 'gloceries_profile_extras_v1:';

export async function loadProfileExtras(customerId: string): Promise<ProfileExtras> {
  try {
    const raw = await AsyncStorage.getItem(`${STORAGE_PREFIX}${customerId}`);
    if (!raw) return EMPTY_PROFILE_EXTRAS;
    const parsed = JSON.parse(raw) as Partial<ProfileExtras>;
    return {
      email: typeof parsed.email === 'string' ? parsed.email : '',
      birthdate: typeof parsed.birthdate === 'string' ? parsed.birthdate : '',
      gender: typeof parsed.gender === 'string' ? parsed.gender : '',
    };
  } catch {
    return EMPTY_PROFILE_EXTRAS;
  }
}

export async function saveProfileExtras(customerId: string, extras: ProfileExtras): Promise<void> {
  await AsyncStorage.setItem(`${STORAGE_PREFIX}${customerId}`, JSON.stringify(extras));
}

export function splitFullName(fullName: string | null | undefined): { firstName: string; lastName: string } {
  const cleaned = (fullName ?? '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return { firstName: '', lastName: '' };
  const spaceIndex = cleaned.indexOf(' ');
  if (spaceIndex === -1) return { firstName: cleaned, lastName: '' };
  return {
    firstName: cleaned.slice(0, spaceIndex),
    lastName: cleaned.slice(spaceIndex + 1).trim(),
  };
}

export function joinFullName(firstName: string, lastName: string): string {
  return [firstName.trim(), lastName.trim()].filter(Boolean).join(' ').slice(0, 100);
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed) return true;
  return trimmed.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed);
}

/** Auto-inserts slashes as user types digits into DD / MM / YYYY. */
export function formatBirthdateInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)} / ${digits.slice(2)}`;
  return `${digits.slice(0, 2)} / ${digits.slice(2, 4)} / ${digits.slice(4)}`;
}

export function isValidBirthdate(formatted: string): boolean {
  const trimmed = formatted.trim();
  if (!trimmed) return true;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length !== 8) return false;
  const day = Number(digits.slice(0, 2));
  const month = Number(digits.slice(2, 4));
  const year = Number(digits.slice(4, 8));
  const now = new Date();
  if (year < 1900 || year > now.getFullYear()) return false;
  if (month < 1 || month > 12) return false;
  const candidate = new Date(year, month - 1, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return false;
  }
  return candidate.getTime() <= now.getTime();
}

export function isoToDisplayBirthdate(iso: string | null | undefined): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((iso ?? '').trim());
  if (!match) return '';
  return `${match[3]} / ${match[2]} / ${match[1]}`;
}

export function displayBirthdateToIso(formatted: string): string | null {
  const digits = formatted.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length !== 8 || !isValidBirthdate(formatted)) return null;
  return `${digits.slice(4, 8)}-${digits.slice(2, 4)}-${digits.slice(0, 2)}`;
}
