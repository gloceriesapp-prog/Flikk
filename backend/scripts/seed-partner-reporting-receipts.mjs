// Runtime-only local credentials supplied by the guarded Python runner.
import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';

const store = '295046f9-abf7-402d-9503-3ce64b9c18a1';
try {
  const url = new URL(process.env.LOCAL_FIXTURE_SUPABASE_URL ?? '');
  if (url.toString() !== 'http://127.0.0.1:54321/') throw new Error('Local gateway required');
  const client = createClient(url.toString(), process.env.LOCAL_FIXTURE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.storage.getBucket('payout-proofs');
  if (error || !data || data.public) throw new Error('Private local proof bucket required');
  for (const [index, amount] of [1620, 1000, 1000, 925].entries()) {
    const id = `00000000-0000-4000-b103-${String(index + 1).padStart(12, '0')}`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600">
      <rect width="900" height="600" fill="#f3f4f6"/>
      <text x="60" y="100" font-family="sans-serif" font-size="35" fill="#242424">LOCAL TEST PAYOUT</text>
      <text x="60" y="200" font-family="sans-serif" font-size="42" fill="#b91c1c">NO MONEY WAS SENT</text>
      <text x="60" y="290" font-family="sans-serif" font-size="30">Local Test Kirana - BA-7285</text>
      <text x="60" y="360" font-family="sans-serif" font-size="38">Demo amount: INR ${amount.toFixed(2)}</text>
      <text x="60" y="430" font-family="sans-serif" font-size="24">Reference: LOCALTESTDEMO000${index + 1}</text>
      <text x="60" y="530" font-family="sans-serif" font-size="25" fill="#555">Synthetic test image. Not a payment receipt.</text>
    </svg>`;
    const bytes = await sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
    const result = await client.storage.from('payout-proofs').upload(`${store}/${id}.jpg`, bytes,
      { contentType: 'image/jpeg', upsert: false });
    if (result.error && String(result.error.statusCode) !== '409') throw new Error('Fixture proof upload failed');
    if (result.error) {
      const existing = await client.storage.from('payout-proofs').download(`${store}/${id}.jpg`);
      if (existing.error || !existing.data || !bytes.equals(Buffer.from(await existing.data.arrayBuffer()))) {
        throw new Error('Unknown pre-existing fixture receipt; refusing to reuse it');
      }
    }
  }
  console.log('Four private local test receipt images are ready.');
} catch {
  console.error('Local receipt setup failed; no credential details logged.');
  process.exitCode = 1;
}
