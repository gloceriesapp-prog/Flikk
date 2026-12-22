import { beforeEach, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  pending: true, completed: null as string | null, age: null as number | null,
  name: null as string | null, type: 'customer', fail: false,
  writes: [] as { table: string; filter: unknown[]; patch: Record<string, unknown> }[],
}));
vi.mock('../db/supabase.js', () => ({ supabase: {
  from(table: string) {
    let patch: Record<string, unknown> | undefined;
    const filter: unknown[] = [];
    const q = {
      select: () => q,
      update: (value: Record<string, unknown>) => { patch = value; return q; },
      eq: (...args: unknown[]) => { filter.push(args); return q; },
      is: (...args: unknown[]) => { filter.push(args); return q; },
      maybeSingle: async () => ({ error: db.fail ? { code: '08006' } : null, data: db.pending ? {
        age: db.age, completed_at: db.completed, user: { name: db.name, account_type: db.type },
      } : null }),
      then(resolve: (value: unknown) => unknown) {
        if (patch && !db.fail) {
          db.writes.push({ table, filter, patch });
          if (table === 'users') db.name = patch.name as string;
          else if (!db.completed) { db.age = patch.age as number; db.completed = patch.completed_at as string; }
        }
        return Promise.resolve({ error: db.fail ? { code: '08006' } : null }).then(resolve);
      },
    };
    return q;
  },
} }));
import { customerOnboarding, updateCustomerOnboarding } from './customerOnboarding.js';

beforeEach(() => {
  db.pending = true; db.completed = null; db.age = null; db.name = null; db.type = 'customer'; db.fail = false; db.writes = [];
});
it('starts new customers at name while grandfathering existing accounts', async () => {
  expect(await customerOnboarding('new-customer')).toMatchObject({ required: true, step: 'name' });
  db.pending = false;
  expect(await customerOnboarding('existing-customer')).toMatchObject({ required: false, step: 'complete' });
});
it('saves the name in the existing profile field and resumes at age', async () => {
  expect(await updateCustomerOnboarding('customer-a', { name: '  Asha Rao  ' })).toMatchObject({ step: 'age', name: 'Asha Rao', required: true });
  expect(db.writes).toEqual([{ table: 'users', patch: { name: 'Asha Rao' }, filter: [['id', 'customer-a']] }]);
  expect(await customerOnboarding('customer-a')).toMatchObject({ step: 'age' });
});
it('requires the saved name before age can complete setup', async () => {
  await expect(updateCustomerOnboarding('customer-a', { age: 25 })).rejects.toMatchObject({ code: 'NAME_REQUIRED' });
  expect(db.writes).toHaveLength(0);
});
it('completes only the signed-in account, persists age and makes retries idempotent', async () => {
  db.name = 'Asha';
  expect(await updateCustomerOnboarding('customer-a', { age: 25 })).toMatchObject({ required: false, step: 'complete', age: 25 });
  expect(db.writes[0]).toMatchObject({ table: 'customer_onboarding', filter: [['user_id', 'customer-a'], ['completed_at', null]], patch: { age: 25 } });
  expect(await updateCustomerOnboarding('customer-a', { age: 30 })).toMatchObject({ age: 25, required: false });
  expect(db.writes).toHaveLength(1);
});
it.each([{}, [], null, { name: 'Asha', age: 25 }, { name: 'Asha', user_id: 'another-user' }, { completed_at: 'now' }])('rejects unexpected fields: %j', async body => {
  await expect(updateCustomerOnboarding('customer-a', body)).rejects.toMatchObject({ code: 'INVALID_ONBOARDING_FIELDS' });
  expect(db.writes).toHaveLength(0);
});
it.each(['', ' ', 42, 'a'.repeat(101), 'A\nB'])('rejects invalid name %j', async name => {
  await expect(updateCustomerOnboarding('customer-a', { name })).rejects.toMatchObject({ code: 'INVALID_NAME' });
});
it.each([0, -1, 121, 2.5, '25', null, true])('rejects invalid age %j', async age => {
  await expect(updateCustomerOnboarding('customer-a', { age })).rejects.toMatchObject({ code: 'INVALID_AGE' });
});
it('does not allow another app account to use customer setup', async () => {
  db.type = 'store_owner';
  await expect(customerOnboarding('partner')).rejects.toMatchObject({ status: 403, code: 'CUSTOMER_ONLY' });
});
it('keeps database failures retryable and never reports successful completion', async () => {
  db.fail = true;
  await expect(updateCustomerOnboarding('customer-a', { name: 'Asha' })).rejects.toMatchObject({ status: 503, code: 'ONBOARDING_UNAVAILABLE' });
  expect(db.writes).toHaveLength(0);
});
