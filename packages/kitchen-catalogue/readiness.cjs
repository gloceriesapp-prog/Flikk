// Exact reviewed names only. Different brands and similar food names must
// never become automatic catalogue matches (e.g. Boost drink vs Boost Burfi).
const normalize = value => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
function samePack(a,b) {
 const parse = value => {
  const match = String(value ?? '').trim().toLowerCase().match(/^(\d+(?:\.\d+)?)\s*(kg|g|ml|l|pc)$/);
  if (!match) return null;
  return [Number(match[1]) * (['kg','l'].includes(match[2]) ? 1000 : 1), ['kg','g'].includes(match[2]) ? 'weight' : ['l','ml'].includes(match[2]) ? 'volume' : 'piece'];
 };
 const x=parse(a),y=parse(b);
 return !!x && !!y && x[0]===y[0] && x[1]===y[1];
}
function itemReadiness(item, products) {
 const names=new Set([item.name,...(item.aliases ?? [])].map(normalize));
 const matches=products.filter(p=>names.has(normalize(p.name)));
 const sized=matches.filter(p=>!item.unit || samePack(item.unit,p.unit) || (p.variants??[]).some(v=>samePack(item.unit,`${v.quantity} ${v.unitType}`)));
 const candidates=sized.length ? sized : matches;
 const reasons=[];
 if (!candidates.length) reasons.push('Product pending');
 if (!candidates.some(p=>Boolean(p.imageUrl?.trim()))) reasons.push('Image pending');
 // The user allows an existing confirmed price/pack where the supplied list
 // omits it. A legacy ₹1 placeholder is not a confirmed selling price.
 if (item.price == null && !candidates.some(p=>Number(p.price)>1)) reasons.push('Price pending');
 if ((!item.unit && !candidates.some(p=>samePack(p.unit,p.unit))) || (matches.length && !sized.length)) reasons.push('Pack review');
 if (sized.length>1) reasons.push('Duplicate review');
 return { matches:candidates, reasons, ready:reasons.length===0 };
}
module.exports={itemReadiness,samePack};
