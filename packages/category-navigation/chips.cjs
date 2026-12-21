// Product counts are database aggregates, not counts of a loaded product page.
// Stock does not remove a browseable product; approval/image/scope/store checks
// belong to the query that supplies these counts.
function eligibleFilterChips(rows,categoryName) {
 const count=row=>Number(row.products?.[0]?.count??0);
 if(rows.length>100||rows.reduce((sum,row)=>sum+count(row),0)<8)return [];
 const reserved=new Set(['all','general',String(categoryName??'').trim().toLowerCase()]);
 return rows.filter(row=>!reserved.has(row.name.trim().toLowerCase())&&count(row)>=3)
  .map(row=>({id:row.id,name:row.name,image_url:row.image_url??null,item_count:count(row)}));
}
module.exports={eligibleFilterChips};
