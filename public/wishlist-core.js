export function readWishlist(raw){try{const x=JSON.parse(raw||"[]");return Array.isArray(x)?[...new Set(x.filter(v=>typeof v==="string"&&v.length>0))]:[]}catch{return[]}}
export function toggleWishlist(items,productId){if(!productId)throw Error("Product id required");return items.includes(productId)?items.filter(x=>x!==productId):[...items,productId]}
export function reconcileWishlist(items,products){const valid=new Set(products.map(p=>p.id));return items.filter(id=>valid.has(id))}
export function removeWishlistItem(items,productId){return items.filter(x=>x!==productId)}
