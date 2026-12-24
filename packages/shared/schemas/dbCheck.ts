// Compile-time check, run with the type generator: every column these schemas
// name exists in the database, and a nullable column is nullable here too.
import type { Row } from '../types/db';
import type { OrderItemRow, OrderRow, TripRow } from './orders';

type Wrong<S, R> = { [K in keyof S]-?: K extends keyof R ? (null extends R[K] ? (null extends S[K] ? never : K) : never) : K }[keyof S];
type None<T extends never> = T;
export type Checked = [None<Wrong<OrderRow, Row<'orders'>>>, None<Wrong<OrderItemRow, Row<'order_items'>>>, None<Wrong<TripRow, Row<'trips'>>>];
