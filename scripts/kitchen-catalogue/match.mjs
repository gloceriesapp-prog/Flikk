// Candidate suggestions only: never fuzzy-match directly into a database write.
export function tokens(name) {
  return name.toLowerCase().replace(/aashirvaad/g, 'ashirvad').replace(/s\.r\.r/g, 'srr').replace(/\bchakki\b/g, '').replace(/\bbella\b/g, 'jaggery').replace(/\bvermicelli\b/g, 'semia').replace(/\bcurd\b/g, 'yogurt').replace(/\bchilli\b/g, 'chili').replace(/\bbisibele\b/g, 'bisi bele').replace(/\bsooji\b/g, 'rava').replace(/\bcashew\b/g, 'cashew').replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(x => !['the','and','with','for','g','kg','ml','l','pc','pouch','jar','pack','pure','natural','premium','quality','powder'].includes(x) && !/^\d+$/.test(x));
}
export function candidates(item, products) {
  const wanted = [...new Set(tokens(item.name))];
  return products.map(p => {
    const found = new Set(tokens(p.name));
    const overlap = wanted.filter(t => found.has(t)).length;
    const score = overlap / wanted.length;
    return { id:p.id, name:p.name, unit:p.unit, price:p.price, image:!!p.image_url,
      score: Number((score - (found.size-wanted.length)*0.006 + (item.unit===p.unit ? .02 : 0)).toFixed(3)), coverage:score,
      variants:p.product_variants, store:p.stores?.name };
  }).filter(p => p.coverage >= .5).sort((a,b)=>b.score-a.score).slice(0,4);
}
