// Public surface of the active-order-tracker feature.
export { OrderDock } from './OrderDock';
export { ActiveOrderBar } from './ActiveOrderBar';
export { RateDeliveryBar } from './RateDeliveryBar';
export { deliveryToRate, RATE_CARD_WINDOW_MS } from './deliveryToRate';
export { useActiveOrder, type ActiveOrder } from './useActiveOrder';
export { activeOrderLabel, type ActiveOrderStatus } from './activeOrderLabel';
export { DOCK_CLEARANCE } from './DockFrame';
