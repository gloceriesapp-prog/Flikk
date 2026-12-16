// p_store=null is the Admin path; a non-null scope activates partner review.
export function catalogueWrite({productId,storeId,name,price,imageUrl,category,subCategoryId,pack,stock}) {
 const count=stock===undefined?(pack?.stock_quantity??0):Number(stock);
 if(!Number.isSafeInteger(price)||price<1||!Number.isSafeInteger(count)||count<0)throw Error('Invalid price or stock.');
 return {rpc:productId?'save_catalogue_product_with_image_style':'save_catalogue_product',
  args:{p_product:productId,p_store:null,
   p_fields:{store_id:storeId,name,unit:'1 kg',price,original_price:null,category,sub_category_id:subCategoryId,image_url:imageUrl,approval_status:'approved',stock_status:count>0?'in_stock':'out_of_stock',bg_color:'#F9FAFB'},
   p_variants:[{...(pack?{id:pack.id}:{}),unit_type:'kg',quantity:1,price,original_price:null,stock_quantity:count}],
   ...(productId?{p_image_style:'none'}:{})}};
}
