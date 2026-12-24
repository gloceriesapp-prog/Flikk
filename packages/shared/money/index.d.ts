export type Paise = number;
export declare function round2(rupees: number): number;
export declare function toPaise(rupees: number): Paise;
export declare function fromPaise(paise: Paise): number;
export declare function toPaiseStrict(rupees: unknown): Paise;
export declare function sumRupees(amounts: number[]): number;
export interface CartLine {
    unitPrice: number;
    quantity: number;
}
export declare function calcItemTotal(lines: CartLine[]): number;
export declare function customerUnitPrice(storePrice: number, markup: number | null | undefined, mrp: number | null | undefined): number;
export declare function calcOrderTotal(itemTotal: number, deliveryFee: number, discountAmount?: number, handlingFee?: number): number;
export declare function minimumOrderShortfall(itemTotal: number, minOrderValue: number): number;
export interface DiscountRule {
    discount_type: 'flat' | 'percent';
    discount_value: number;
    max_discount_amount: number | null;
}
export declare function calcDiscount(itemTotal: number, rule: DiscountRule): number;
export interface DeliveryFeeTier {
    upToKm: number;
    fee: number;
}
export interface FeeSettings {
    flatDeliveryFee: number;
    deliveryFeeTiers?: DeliveryFeeTier[];
}
export declare const DEFAULT_EXTRA_STOP_FEE = 15;
export declare function nonNegative(value: unknown, fallback: number): number;
export declare function handlingFeeForDelivery(deliveryFee: number, settings: {
    handlingFee: number;
    freeDeliveryHandlingFee?: number | null;
}): number;
export declare function additionalShopFee(storeCount: number, settings: {
    extraStopFee?: number;
}): number;
export declare function distanceDeliveryFee(distanceKm: number | null, settings: FeeSettings): number;
export interface BillLine {
    store_id: string;
    quantity: number;
    unit_price_at_order: number;
    variant_mrp_at_order: number;
}
export interface BillSettings extends FeeSettings {
    freeDeliveryEnabled: boolean;
    freeDeliveryThreshold: number;
    handlingFee: number;
    freeDeliveryHandlingFee?: number | null;
    extraStopFee?: number;
    deliveryFeeShowFree?: boolean;
    handlingFeeShowFree?: boolean;
}
export declare function calculateCheckoutBill(items: BillLine[], settings: BillSettings, discountAmount: number, deliveryDistanceKm?: number | null, tipAmount?: number): {
    storeCount: number;
    itemTotal: number;
    originalItemTotal: number;
    baseDeliveryFee: number;
    additionalShopFee: number;
    deliveryFee: number;
    originalBaseDeliveryFee: number | undefined;
    originalHandlingFee: undefined;
    deliveryFeeShowFree: boolean;
    handlingFeeShowFree: boolean;
    deliveryDistanceKm: number | null;
    handlingFee: number;
    discountAmount: number;
    tipAmount: number;
    total: number;
};
export type CheckoutBill = ReturnType<typeof calculateCheckoutBill>;
export declare function waiveDeliveryFee(bill: CheckoutBill, settings?: {
    handlingFee: number;
    freeDeliveryHandlingFee?: number | null;
}): CheckoutBill;
export declare function calcCommission(lines: (CartLine & {
    rate: number;
})[], capPerOrder?: number | null): number;
export declare function calcNetPayout(grossAmount: number, commissionDeducted: number): number;
export interface RiderPaySettings {
    riderBasePayout: number;
    riderExtraStopPayout: number;
    extraStopFee?: number;
    riderPerKmPayout?: number;
    riderMaxPayout?: number;
}
export interface RiderPayout {
    amount: number;
    base: number;
    extraStop: number;
}
export declare function riderDeliveryPayout(deliveryFee: number, extraStops: number, settings: RiderPaySettings, roadKm?: number | null): RiderPayout;
export declare function cashToCollect(total: number, cancelledLegTotals?: number[]): number;
export declare function refundProgress(refunds: {
    status: string;
    amount: Paise;
}[], targetPaise: Paise): {
    remaining: number;
    completed: number;
    settled: boolean;
};
