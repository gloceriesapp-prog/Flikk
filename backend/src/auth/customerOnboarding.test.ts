import { beforeEach, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  pending: true, completed: null as string | null, age: null as number | null,
  name: null as string | null, email:null as string | null, type: 'customer', fail: false,
  writes: [] as { table: string; filter: unknown[]; patch: Record<string, unknown> }[],
}));
vi.mock('../db/supabase.js', () => ({ supabase: {
  rpc: async (_name:string,args:{p_customer:string;p_name:string;p_email:string|null;p_set_email:boolean}) => {
    if(db.fail)return {error:{code:'08006'}};
    if(db.pending&&!db.completed){db.name=args.p_name;if(args.p_set_email)db.email=args.p_email;db.completed='now';db.writes.push({table:'onboarding-transaction',filter:[['user_id',args.p_customer]],patch:{name:args.p_name,email:db.email}});}
    return {error:null};
  },
  from(table: string) {
    let patch: Record<string, unknown> | undefined;
    const filter: unknown[] = [];
    const q = {
      select: () => q,
      update: (value: Record<string, unknown>) => { patch = value; return q; },
      eq: (...args: unknown[]) => { filter.push(args); return q; },
      is: (...args: unknown[]) => { filter.push(args); return q; },
      maybeSingle: async () => ({ error: db.fail ? { code: '08006' } : null, data: db.pending ? {
        age: db.age, completed_at: db.completed, user: { name: db.name, email:db.email, account_type: db.type },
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
  db.pending = true; db.completed = null; db.age = null; db.name = null; db.email=null; db.type = 'customer'; db.fail = false; db.writes = [];
});
it('starts new customers at name while grandfathering existing accounts', async () => {
  expect(await customerOnboarding('new-customer')).toMatchObject({ required: true, step: 'name' });
  db.pending = false;
  expect(await customerOnboarding('existing-customer')).toMatchObject({ required: false, step: 'complete' });
});
it('completes name and optional email together without an age',async()=>{
 expect(await updateCustomerOnboarding('customer-a',{name:'  Asha Rao  ',email:' asha@example.com '})).toMatchObject({required:false,step:'complete',name:'Asha Rao',email:'asha@example.com',age:null});
 expect(db.writes).toEqual([{table:'onboarding-transaction',filter:[['user_id','customer-a']],patch:{name:'Asha Rao',email:'asha@example.com'}}]);
});
it('allows a blank email and makes completion retries idempotent',async()=>{
 expect(await updateCustomerOnboarding('customer-a',{name:'Asha',email:''})).toMatchObject({required:false,email:null});
 await updateCustomerOnboarding('customer-a',{name:'Different',email:'other@example.com'});
 expect(db.name).toBe('Asha');expect(db.writes).toHaveLength(1);
});
it('keeps an existing email if an older client omits it',async()=>{
 db.email='saved@example.com';
 expect(await updateCustomerOnboarding('customer-a',{name:'Asha'})).toMatchObject({required:false,email:'saved@example.com'});
});
it('resumes an unfinished former age step on the single profile page',async()=>{
 db.name='Asha';
 expect(await customerOnboarding('customer-a')).toMatchObject({required:true,step:'name',name:'Asha'});
});
it.each([{}, [], null, { name: 'Asha', age: 25 }, { name: 'Asha', user_id: 'another-user' }, { completed_at: 'now' }])('rejects unexpected fields: %j', async body => {
  await expect(updateCustomerOnboarding('customer-a', body)).rejects.toMatchObject({ code: 'INVALID_ONBOARDING_FIELDS' });
  expect(db.writes).toHaveLength(0);
});
it.each(['', ' ', 42, 'a'.repeat(101), 'A\nB'])('rejects invalid name %j', async name => {
  await expect(updateCustomerOnboarding('customer-a', { name })).rejects.toMatchObject({ code: 'INVALID_NAME' });
});
it.each(['bad', 'a@', '@example.com', 'a b@example.com', 42, true])('rejects invalid email %j',async email=>{
 await expect(updateCustomerOnboarding('customer-a',{name:'Asha',email})).rejects.toMatchObject({code:'INVALID_EMAIL'});
 expect(db.writes).toHaveLength(0);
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

it('lets an older installed age page finish without persisting an age',async()=>{
 db.name='Asha';
 expect(await updateCustomerOnboarding('customer-a',{age:25})).toMatchObject({required:false,name:'Asha',age:null});
 expect(db.age).toBeNull();
});
it('still requires a name for an old age-only completion request',async()=>{
 await expect(updateCustomerOnboarding('customer-a',{age:25})).rejects.toMatchObject({code:'NAME_REQUIRED'});
 expect(db.writes).toHaveLength(0);
});
