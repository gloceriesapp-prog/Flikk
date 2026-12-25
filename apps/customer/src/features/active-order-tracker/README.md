# Order dock

The card that floats above the bottom nav (`OrderDock`, mounted in `navigation/home/HomeNavigationShell.tsx`).

| Order state | Card | Closes when |
|---|---|---|
| placed / packed / out for delivery | `ActiveOrderBar`: live status and ETA, taps through to Track Order | the order is delivered, cancelled or failed |
| delivered | `RateDeliveryBar`: "Order delivered!" with five stars; a star opens the rating dialog with that score picked | rated (anywhere), × tapped, or 15 minutes after delivery (`RATE_CARD_WINDOW_MS`) |

- `deliveryToRate.ts`: pure rule for which delivered order gets the rate card. A newer in-flight order always wins. Trips are skipped because reviews are per order.
- `useActiveOrder.ts` / `useDeliveryToRate.ts`: data hooks. Both read the shared purchase-history query; only an in-flight order polls (30s), and that poll is what sees the delivery.
- `useRateCardDismissals.ts`: orders closed with ×, kept on-device.
- `DockFrame.tsx`: shared position above the nav; slides with it on scroll. `DOCK_CLEARANCE` keeps the cart clear of it.
- `DockCard.tsx`: the white surface both cards share.
- Tests: `__tests__/orderDock.test.tsx`.
