import type { UpiApp } from './upiApps';
const CUSTOMER_UPI_CHOICES = new Set(['gpay', 'phonepe', 'paytm', 'amazonpay']);
// Discovery and server validation still decide availability; never invent an
// installed app or a gateway identifier for presentation.
// Fixed UPI_APPS order (Google Pay, PhonePe, Paytm, Amazon Pay); a choice never moves rows.
export const popularUpiApps = (apps: UpiApp[]) => apps.filter(app => CUSTOMER_UPI_CHOICES.has(app.id));
