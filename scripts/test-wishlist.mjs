import test from"node:test";import assert from"node:assert/strict";import{readWishlist,toggleWishlist,reconcileWishlist,removeWishlistItem}from"../public/wishlist-core.js";
test("wishlist toggles item on and off",()=>{const a=toggleWishlist([],"p1");assert.deepEqual(a,["p1"]);assert.deepEqual(toggleWishlist(a,"p1"),[])});
test("wishlist deduplicates saved ids",()=>{assert.deepEqual(readWishlist('["p1","p1","p2"]'),["p1","p2"])});
test("wishlist reconciles removed or unpublished products",()=>{assert.deepEqual(reconcileWishlist(["p1","p2"],[{id:"p2"}]),["p2"])});
test("wishlist remove deletes only selected product",()=>{assert.deepEqual(removeWishlistItem(["p1","p2"],"p1"),["p2"])});
test("corrupt wishlist storage safely becomes empty",()=>{assert.deepEqual(readWishlist("{bad"),[])});
