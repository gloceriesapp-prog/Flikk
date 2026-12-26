// Glo Send cannot be booked yet: the backend has no parcel order. While this is
// false every way into the parcel flow says "coming soon" instead. Turn it on
// together with the parcel order API.
export const SEND_BOOKING_OPEN: boolean = false;
