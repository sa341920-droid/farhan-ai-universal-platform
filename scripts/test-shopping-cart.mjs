import test from"node:test";import assert from"node:assert/strict";import{readCart,addItem,setQuantity,removeItem,cartTotals}from"../public/cart-core.js";
test("add product and increase quantity within stock",()=>{const c=addItem([],"p1",1,5),n=addItem(c,"p1",2,5);assert.equal(n[0].quantity,3)});
test("cart rejects quantity above stock",()=>{assert.throws(()=>addItem([],"p1",6,5),/available stock/)});
test("quantity update is stock bounded",()=>{assert.throws(()=>setQuantity([{productId:"p1",quantity:1}],"p1",4,3),/available stock/)});
test("remove item leaves other cart products",()=>{const c=removeItem([{productId:"p1",quantity:1},{productId:"p2",quantity:2}],"p1");assert.deepEqual(c,[{productId:"p2",quantity:2}])});
test("totals use current catalog prices and mark unavailable stock",()=>{const r=cartTotals([{productId:"p1",quantity:2},{productId:"p2",quantity:3}],[{id:"p1",price:10,stock:2}]);assert.equal(r.subtotal,20);assert.equal(r.unavailable,1)});
test("corrupt stored cart safely becomes empty",()=>{assert.deepEqual(readCart("{bad"),[])});
