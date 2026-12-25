const PLUS_CODE_PREFIX = /^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3}\s*,\s*/i;
const PLUS_CODE_TOKEN = /^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3}$/i;
const PINCODE_ONLY = /^\d{6}$/;

function dedupeCaseInsensitive(parts: string[]): string[] {
  const out: string[] = [];
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (!out.some((existing) => existing.toLowerCase() === trimmed.toLowerCase())) {
      out.push(trimmed);
    }
  }
  return out;
}

// Display-only Instamart-style place copy for the map confirmation card:
// headline = main place name, subtitle = "Place, State, India" (dropping
// Plus Codes and pincode noise). The raw addressLabel stays intact for
// AddressForm, checkout, and rider navigation.
export function formatLocationCardCopy({
  title,
  address,
  city,
}: {
  title?: string;
  address?: string;
  city?: string;
}): { title: string; subtitle: string } {
  const withoutPlusCode = (address ?? '').replace(PLUS_CODE_PREFIX, '');
  const cleanedParts = dedupeCaseInsensitive(
    withoutPlusCode
      .split(',')
      .map((part) => part.trim().replace(/\s+\d{6}$/, '').trim())
      .filter((part) => !!part && !PLUS_CODE_TOKEN.test(part) && !PINCODE_ONLY.test(part)),
  );
  const rawTitle = title?.trim() ?? '';
  const hasUsableTitle =
    !!rawTitle &&
    !PLUS_CODE_TOKEN.test(rawTitle) &&
    !/^(selected|pinned) location$/i.test(rawTitle);
  const mainPlace =
    (hasUsableTitle ? rawTitle : '') ||
    cleanedParts[0] ||
    city?.trim() ||
    '';

  if (cleanedParts.length >= 3) {
    const state = cleanedParts[cleanedParts.length - 2];
    const country = cleanedParts[cleanedParts.length - 1];
    return {
      title: mainPlace,
      subtitle: dedupeCaseInsensitive([mainPlace, state, country]).join(', '),
    };
  }
  if (cleanedParts.length === 2) {
    return {
      title: mainPlace,
      subtitle: dedupeCaseInsensitive([mainPlace, ...cleanedParts]).join(', '),
    };
  }
  return {
    title: mainPlace,
    subtitle: cleanedParts[0] || (address ?? '').trim(),
  };
}
