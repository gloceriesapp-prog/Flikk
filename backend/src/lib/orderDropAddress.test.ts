import { describe, expect, it } from 'vitest';
import { withOrderDropAddress } from './orderDropAddress.js';

const snapshot = { line1: 'Flat 3, Green Apt, Kaup', landmark: 'Blue gate', map_address: 'Kaup Beach Rd, Kaup, Karnataka 574106',
  recipient_name: 'Amma', recipient_phone: '+919900000001', delivery_instructions: 'Ring twice', latitude: '13.2215012', longitude: 74.7461007 };

describe('rider drop address', () => {
  it('uses the address frozen at checkout: exact pin, typed text, recipient - not the live saved row', () => {
    const row = withOrderDropAddress({ id: 'o1', delivery_address_at_order: snapshot,
      addresses: { line1: 'Edited later', landmark: null, latitude: 12, longitude: 77, delivery_instructions: null },
      users: { name: 'Account holder', phone: '+919900000002' } });
    expect(row.addresses).toEqual({ line1: 'Flat 3, Green Apt, Kaup', landmark: 'Blue gate', map_address: 'Kaup Beach Rd, Kaup, Karnataka 574106',
      delivery_instructions: 'Ring twice', latitude: 13.2215012, longitude: 74.7461007 });
    expect(row.users).toEqual({ name: 'Amma', phone: '+919900000001' });
    expect(row).not.toHaveProperty('delivery_address_at_order');
  });
  it('falls back to the account contact, and to the live row only for orders without a snapshot', () => {
    expect(withOrderDropAddress({ delivery_address_at_order: { ...snapshot, recipient_name: ' ', recipient_phone: null }, users: { name: 'Account', phone: '+919900000002' } }).users)
      .toEqual({ name: 'Account', phone: '+919900000002' });
    const old = { addresses: { line1: 'Old order', latitude: 13, longitude: 74 }, users: { name: 'A', phone: 'p' } };
    expect(withOrderDropAddress({ ...old, delivery_address_at_order: null })).toEqual(old);
  });
});
