import { expect, it, vi } from 'vitest';
import { saveHeadingChanges } from '../../../apps/admin/src/features/section-headings/saveHeadingChanges';
import { homeSectionHeadingDraft, headingChangesForPatch } from '../../../apps/admin/src/features/section-headings/homeSectionHeadingDraft';
import { sectionHeadingKey } from '../../../packages/home-content/sectionHeadings.js';
const imageKey = sectionHeadingKey('all','everyday-dairy','imageUrl');
const snapshot = {updatedAt:'2026-12-05T10:00:00Z',aboutTitle:'About',supportEmail:'hello@gloceries.com',copy:{'unrelated.title':'Keep this',[sectionHeadingKey('grocery','other','title')]:'Another section'}};
function mockRequest(failSave = false) {
 return vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(JSON.stringify(snapshot))).mockResolvedValueOnce(new Response(JSON.stringify(failSave ? {error:'Content changed. Reload and retry.'} : {}),{status:failSave ? 409 : 200}));
}
it('loads existing heading overrides into the original section Title and Subtitle fields', () => {
 const section = {key:'everyday-dairy', title:'Our Local Favourites', subtitle:null, product_ids:['keep-products']};
 const copy = {[sectionHeadingKey('all',section.key,'title')]:'Everyday Needs',[imageKey]:'https://images.gloceries.com/icons/fresh.png'};
 const draft = homeSectionHeadingDraft(section,copy);
 expect(draft.title).toBe('Everyday Needs'); expect(draft.heading_image_url).toContain('fresh.png');
 expect(draft.product_ids).toEqual(['keep-products']); expect(section.title).toBe('Our Local Favourites');
});
it('stages Title and Subtitle edits so an older heading override cannot hide edits on the layout page', () => {
 expect(headingChangesForPatch('everyday-dairy',{title:'New title',subtitle:null,heading_see_all:false})).toEqual({
  [sectionHeadingKey('all','everyday-dairy','title')]:'New title', [sectionHeadingKey('all','everyday-dairy','subtitle')]:'', [sectionHeadingKey('all','everyday-dairy','showSeeAll')]:'false',
 });
});
it('merges only edited headings with fresh content and preserves legal copy and other sections', async () => {
 const request = mockRequest();
 await saveHeadingChanges({[imageKey]:'https://images.gloceries.com/icons/fresh.png'},request);
 const options = request.mock.calls[1][1]!;
 expect(options.headers).toEqual(expect.objectContaining({'X-Content-Revision':snapshot.updatedAt}));
 expect(JSON.parse(options.body as string)).toEqual({...snapshot,copy:{...snapshot.copy,[imageKey]:'https://images.gloceries.com/icons/fresh.png'}});
});
it('removes cleared metadata without deleting unrelated settings', async () => {
 const request = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(JSON.stringify({...snapshot,copy:{...snapshot.copy,[imageKey]:'https://old.example/photo.png'}}))).mockResolvedValueOnce(new Response('{}'));
 await saveHeadingChanges({[imageKey]:''},request);
 expect(JSON.parse(request.mock.calls[1][1]!.body as string).copy).toEqual(snapshot.copy);
});
it('keeps staged edits on revision conflicts and skips requests when no heading changed', async () => {
 const edits = {[imageKey]:'https://images.gloceries.com/icons/fresh.png'};
 await expect(saveHeadingChanges(edits,mockRequest(true))).rejects.toThrow('Content changed');
 expect(edits[imageKey]).toContain('fresh.png');
 const request = vi.fn<typeof fetch>(); await saveHeadingChanges({},request); expect(request).not.toHaveBeenCalled();
});
