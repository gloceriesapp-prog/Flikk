// The requested grocery selection supplements the existing Fresh/Non Veg
// catalogue. Never use the grocery allowlist to hide these departments.
const PRESERVED_CATEGORIES = new Set([
 'fresh vegetables','village fresh','fresh fruits','herbs & greens','local & seasonal',
 'non veg','non-veg','meat','fish','seafood','eggs',
 'fruits & vegetables','meat, poultry & seafood',
]);
function preserveExistingFreshProduct(product) {
 // A later import must not republish explicitly held fruit or review drafts.
 if (product.customer_visible === false) return false;
 return ['fresh','meat'].includes(product.quick_tab_key)
  || PRESERVED_CATEGORIES.has(String(product.category??'').trim().toLowerCase());
}
module.exports={preserveExistingFreshProduct};
