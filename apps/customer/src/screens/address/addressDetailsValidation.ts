interface AddressDetails {
  building: string;
  street: string;
  landmark: string;
  instructions: string;
  recipientName: string;
  recipientPhone: string;
  label: string;
}
export function addressDetailsReady(details: AddressDetails): boolean {
  // Floor and other details are optional; the landmark is how a rider finds the door.
  const required = [
    [details.landmark, 200], [details.street, 300],
    [details.recipientName, 100], [details.label, 40],
  ] as const;
  return required.every(([value, limit]) => value.trim().length > 0 && value.length <= limit)
    && details.building.length <= 150
    && [details.building.trim(), details.street.trim()].filter(Boolean).join(', ').length <= 300
    && details.instructions.length <= 300
    && /^(?:\+91)?[6-9]\d{9}$/.test(details.recipientPhone.trim());
}
