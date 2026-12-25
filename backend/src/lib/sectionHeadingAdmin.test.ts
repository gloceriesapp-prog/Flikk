import { beforeEach, expect, it, vi } from 'vitest';
import { sectionHeading, sectionHeadingKey } from '../../../packages/home-content/sectionHeadings.js';
import { validateAppContentInput } from '../../../apps/admin/src/lib/appContentValidation';
const mocks = vi.hoisted(() => ({ allowed: true, data: null as unknown, error: null as unknown, from: vi.fn(), update: vi.fn(), upsert: vi.fn(), insert: vi.fn(), eq: vi.fn() }));
vi.mock('@/lib/auth/requireAdmin', () => ({ requireAdmin: async () => mocks.allowed ? { actor: { id: 'admin' }, denied: null } : { actor: null, denied: new Response('{}', {status:401}) } }));
vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: { from: mocks.from } }));
import { PUT } from '../../../apps/admin/src/app/api/app-content/route';
const body = () => ({ aboutTitle:'About Gloceries', aboutBody:'', copy: {}, supportEmail:'hello@gloceries.com' });
function request(revision?: string, input = body()) { return new Request('http://localhost:3000/api/app-content', { method:'PUT', headers: { 'Content-Type':'application/json', ...(revision === undefined ? {} : {'X-Content-Revision':revision}) }, body:JSON.stringify(input) }); }
beforeEach(() => {
 vi.clearAllMocks(); mocks.allowed = true; mocks.data = { copy:{}, about_title:'About Gloceries', updated_at:'2026-12-05T10:00:00Z' }; mocks.error = null;
 const query = { update:mocks.update, upsert:mocks.upsert, insert:mocks.insert, eq:mocks.eq, select:vi.fn(), maybeSingle:vi.fn(async () => ({data:mocks.data,error:mocks.error})) };
 for (const method of [mocks.update,mocks.upsert,mocks.insert,mocks.eq]) method.mockReturnValue(query);
 // The route reads the saved copy before writing; only the write can fail here.
 const read = { eq: () => read, maybeSingle: async () => ({ data: mocks.data, error: null }) };
 query.select.mockImplementation((columns?: string) => columns === 'copy' ? read : query);
 mocks.from.mockReturnValue(query);
});
it('validates dynamic heading artwork and stores metadata without altering legacy section documents', () => {
 const key = sectionHeadingKey('regional','custom-section','imageUrl');
 expect(() => validateAppContentInput({...body(),copy:{[key]:'http://unsafe.example/a.png'}})).toThrow('https');
 const copy = validateAppContentInput({...body(),copy:{[key]:' https://images.gloceries.com/icons/fresh.png '}}).copy;
 expect(sectionHeading(copy,'regional','custom-section').imageUrl).toBe('https://images.gloceries.com/icons/fresh.png');
 expect(sectionHeading(copy,'all','custom-section').imageUrl).toBe('');
});
it('compares the saved revision while preserving legal/support values from the editor snapshot', async () => {
 expect((await PUT(request('2026-12-05T10:00:00Z'))).status).toBe(200);
 expect(mocks.eq).toHaveBeenCalledWith('updated_at','2026-12-05T10:00:00Z');
 expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({support_email:'hello@gloceries.com'}));
 expect(mocks.upsert).not.toHaveBeenCalled();
});
it('rejects stale snapshots, including a race to create the singleton', async () => {
 mocks.data = null;
 expect((await PUT(request('2026-12-05T10:00:00Z'))).status).toBe(409);
 mocks.error = {code:'23505'};
 expect((await PUT(request('new'))).status).toBe(409);
});
it('keeps the existing app-content API compatible for callers without a revision header', async () => {
 expect((await PUT(request())).status).toBe(200);
 expect(mocks.upsert).toHaveBeenCalledTimes(1);
});
it('rejects malformed revisions and requires Admin authorization before writing', async () => {
 expect((await PUT(request('invalid'))).status).toBe(400);
 expect(mocks.from).not.toHaveBeenCalled();
 mocks.allowed = false;
 expect((await PUT(request('new'))).status).toBe(401);
 expect(mocks.from).not.toHaveBeenCalled();
});
