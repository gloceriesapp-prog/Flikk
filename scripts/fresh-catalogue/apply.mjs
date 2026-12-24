import { readFile, writeFile } from 'node:fs/promises';
import { runtimeDatabase, checked } from './runtime.mjs';
import { productWrite, buildFreshContent } from './operations.mjs';
const manifest = JSON.parse(await readFile(new URL('../../packages/fresh-catalogue/catalogue.json', import.meta.url)));
const audit = JSON.parse(await readFile('/private/tmp/fresh-catalogue-audit.json'));
const { rows } = JSON.parse(await readFile('/private/tmp/fresh-catalogue-plan.json'));
const apply = process.argv.includes('--apply');
const db = await runtimeDatabase();
const selected = rows.filter(row => row.productId);
if (new Set(selected.map(row => row.productId)).size !== selected.length) throw new Error('Two catalogue items matched one product; resolve before writing.');
const products = checked(await db.from('products').select('id,name,unit,local_name,price,original_price,category,sub_category_id,image_url,stock_quantity,stock_tracking_enabled,product_variants(id,unit_type,quantity,price,original_price,is_default,stock_quantity,platform_markup)').in('id', selected.map(row => row.productId)), 'Read current products');
const content = checked(await db.from('home_content').select('tab_key,home_tab_id,revision,content').eq('tab_key', 'fresh').single(), 'Read current Fresh page');
const categories = checked(await db.from('categories').select('id,name,image_url,sort_order,section_id,show_on_home,sub_categories(id,name,image_url,sort_order)'), 'Read taxonomy');
if (content.revision !== audit.content.revision) throw new Error('Fresh content changed since the audit. Re-audit before applying.');
for (const row of selected) {
  const product = products.find(p => p.id === row.productId);
  const previous = audit.products.find(p => p.id === row.productId);
  if (!product || product.image_url !== previous.image_url || product.product_variants.length !== 1) throw new Error(`Product changed or has multiple packs: ${row.name}.`);
  const pack = product.product_variants[0];
  const before = previous.product_variants[0];
  if (pack.id !== before.id || Number(pack.price) !== Number(before.price) || pack.unit_type !== before.unit_type || Number(pack.quantity) !== Number(before.quantity) || pack.stock_quantity !== before.stock_quantity)
    throw new Error(`Price, unit or stock changed since audit: ${row.name}.`);
  if (Number(pack.platform_markup ?? 0) !== 0) throw new Error(`Review existing platform markup before updating ${row.name}.`);
  productWrite(row, product, 'preflight', 'preflight');
}
const freshContent = buildFreshContent(content.content, manifest, rows);
console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', products: selected.length,
  pending: rows.filter(r=>!r.productId).map(r=>r.name), vegetables: selected.filter(r=>r.placement==='everyday').length,
  village: selected.filter(r=>r.placement==='village').length, sections: manifest.groups.map(g=>g.title),
  stock: 'preserve counts and pack IDs', units: '1 kg / 1 piece / 1 bunch / 1 box as supplied', revision: content.revision }));
if (!apply) process.exit(0);
const backup = `/private/tmp/fresh-catalogue-backup-${Date.now()}.json`;
await writeFile(backup, JSON.stringify({ products, categories, content },null,2), { mode: 0o600 });
const journal = { backup, categories: [], subcategories: [], updatedProducts: [], publishedRevision: null };
const saveJournal = () => writeFile('/private/tmp/fresh-catalogue-apply-journal.json', JSON.stringify(journal,null,2), { mode: 0o600 });
await saveJournal();
const vegetables = categories.find(c=>c.name==='Fresh Vegetables');
if (!vegetables) throw new Error('Fresh Vegetables category is missing.');
let village = categories.find(c=>c.name==='Village Fresh');
if (!village) {
  const image = products.find(p=>p.id===selected.find(r=>r.placement==='village')?.productId)?.image_url;
  village = checked(await db.from('categories').insert({ name: 'Village Fresh', image_url: image, section_id: vegetables.section_id,
    show_on_home: vegetables.show_on_home, sort_order: Number(vegetables.sort_order ?? 0) + 1 }).select('id,name').single(), 'Create Village Fresh');
  village.sub_categories = [];
  journal.categories.push(village.id); await saveJournal();
}
for (const group of manifest.groups) {
  const localOrder = manifest.groups.filter(g => g.placement === group.placement).findIndex(g => g.id === group.id);
  const parent = group.placement === 'village' ? village : vegetables;
  const groupRows = selected.filter(row=>row.sectionId===group.id);
  const image = products.find(p=>p.id===groupRows[0]?.productId)?.image_url;
  let sub = parent.sub_categories.find(s=>s.name.toLowerCase()===group.title.toLowerCase());
  if (!sub) {
    sub = checked(await db.from('sub_categories').insert({ category_id: parent.id, name: group.title, image_url: image, sort_order: localOrder }).select('id,name').single(), `Create ${group.title}`);
    journal.subcategories.push(sub.id); await saveJournal();
  }
  if (sub.sort_order !== localOrder) checked(await db.from('sub_categories').update({ sort_order: localOrder }).eq('id', sub.id), 'Order subcategory');
  for (const row of groupRows) {
    const product = products.find(p=>p.id===row.productId);
    checked(await db.rpc('save_catalogue_product', productWrite(row, product, sub.id, parent.name)), `Save ${row.name}`);
    journal.updatedProducts.push({ id: product.id, name: row.name, subcategoryId: sub.id, price: row.price, unit: row.unit });
    await saveJournal();
  }
  console.log(`Updated ${group.title}: ${groupRows.length} products.`);
}
const published = checked(await db.from('home_content').update({ content: freshContent }).eq('tab_key', 'fresh').eq('revision', content.revision).select('revision').maybeSingle(), 'Publish Fresh groups');
if (!published) throw new Error('Another editor changed Fresh. Product updates were saved; page publication requires review.');
journal.publishedRevision = published.revision;
await saveJournal();
const after = checked(await db.from('products').select('id,name,unit,price,category,sub_category_id,image_url,product_variants(id,price,quantity,unit_type,stock_quantity)').in('id', selected.map(r=>r.productId)), 'Verify saved products');
for (const row of selected) {
  const saved = after.find(p=>p.id===row.productId);
  const previous = products.find(p=>p.id===row.productId);
  if (saved?.image_url !== previous.image_url || saved?.product_variants[0]?.id !== previous.product_variants[0].id || saved?.product_variants[0]?.stock_quantity !== previous.product_variants[0].stock_quantity || Number(saved?.price) !== row.price || Number(saved?.product_variants[0]?.price) !== row.price)
    throw new Error(`Verification failed for ${row.name}. Review journal.`);
}
console.log(JSON.stringify({ verifiedProducts: after.length, publishedRevision: published.revision, photos: 'preserved', stockCounts: 'preserved', journal: '/private/tmp/fresh-catalogue-apply-journal.json', pending: rows.filter(r=>!r.productId).map(r=>r.name) }));
