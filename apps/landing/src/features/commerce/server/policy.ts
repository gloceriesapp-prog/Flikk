// A narrow gateway, never a general-purpose proxy or an admin credential path.
const uuid = '[0-9a-fA-F-]{36}';
const routes: [RegExp, string[]][] = [
  [/^auth\/otp\/(request|verify)$/, ['POST']],
  [/^auth\/me$/, ['GET']],
  [/^auth\/customer-onboarding$/, ['GET', 'PATCH']],
  [/^session$/, ['DELETE']],
  [/^addresses$/, ['GET', 'POST']],
  [/^categories$/, ['GET']],
  [/^categories\/[a-zA-Z0-9-]+\/subcategories$/, ['GET']],
  [/^category-sections$/, ['GET']],
  [/^delivery-settings$/, ['GET']],
  [/^categories\/popular-brands$/, ['GET']],
  [/^app-config\/web-home$/, ['GET']],
  [/^stores\/(serviceability|products\/catalog|products\/similar\/page)$/, ['GET']],
  [/^browse\/(search|category|catalog)$/, ['GET']],
  [new RegExp(`^browse/product/${uuid}$`), ['GET']],
  [/^checkout\/(quote|estimate|availability|attempt-id)$/, ['POST']],
  [new RegExp(`^checkout/attempts/${uuid}$`), ['GET']],
  [new RegExp(`^checkout/attempts/${uuid}/close$`), ['POST']],
  [/^orders$/, ['GET', 'POST']],
  [/^trips$/, ['POST']],
  [new RegExp(`^(orders|trips)/${uuid}$`), ['GET']],
  [/^payments\/(availability|pending|contact|wallets|netbanking-banks)$/, ['GET']],
  [/^payments\/contact$/, ['PATCH']],
  [/^payments\/(create-order|verify|recovery|abandon)$/, ['POST']],
];
export function allowedRoute(path: string, method: string) {
  return routes.some(([pattern, methods]) => pattern.test(path) && methods.includes(method));
}
export function publicRoute(path: string) {
  return /^(auth\/otp\/|browse\/|categories$|categories\/popular-brands$|categories\/[a-zA-Z0-9-]+\/subcategories$|category-sections$|delivery-settings$|app-config\/web-home$|stores\/|payments\/(availability|wallets|netbanking-banks)$|checkout\/estimate$)/.test(
    path,
  );
}
export function validMutationOrigin(origin: string | null, expected: string) {
  return origin === expected;
}
export const MAX_BODY_BYTES = 64000;
