import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import * as sellers from "../functions/api/v2/sellers.js";
import * as listings from "../functions/api/v2/seller-listings.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke(handler,{method="POST",role="manager",workspace=true,seller=true,product=true,row={status:"pending"},body={store_name:"Market Store",owner_name:"Owner",commission_rate:5}}={}){
 const token="seller-test",tokenHash=await hash(token),writes=[],reads=[];
 const env={DB:{prepare(sql){return{bind(...args){return{sql,args,async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test",role:"owner"}:null;if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return workspace?{id:"w1",name:"Workspace",slug:"w",role}:null;if(sql.includes("FROM v2_marketplace_sellers WHERE id=? AND workspace_id=? AND status='approved'"))return seller?{id:args[0]}:null;if(sql.includes("FROM v2_marketplace_sellers WHERE id=? AND workspace_id=?"))return row;if(sql.includes("FROM v2_products WHERE id=? AND workspace_id=?"))return product?{id:args[0]}:null;throw Error("Unexpected first query: "+sql)},async all(){reads.push({sql,args});return{results:[]}},async run(){writes.push({sql,args});return{meta:{changes:1}}}}}}}}};
 const request=new Request("https://app.example/api/v2/sellers",{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session="+token},...(method!=="GET"?{body:JSON.stringify(body)}:{})});
 const response=await handler({request,env});return{response,writes,reads};
}
test("manager creates pending seller",async()=>{const{response,writes}=await invoke(sellers.onRequestPost);assert.equal(response.status,201);assert.ok(writes[0].sql.startsWith("INSERT INTO v2_marketplace_sellers"));});
test("viewer cannot create seller",async()=>{const{response,writes}=await invoke(sellers.onRequestPost,{role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0);});
test("invalid commission rejected",async()=>{const{response,writes}=await invoke(sellers.onRequestPost,{body:{store_name:"S",owner_name:"O",commission_rate:101}});assert.equal(response.status,400);assert.equal(writes.length,0);});
test("seller status transition guarded",async()=>{const{response,writes}=await invoke(sellers.onRequestPatch,{method:"PATCH",body:{id:"s1",status:"approved"},row:{status:"pending"}});assert.equal(response.status,200);assert.ok(writes[0].sql.includes("UPDATE v2_marketplace_sellers"));});
test("invalid seller transition rejected",async()=>{const{response,writes}=await invoke(sellers.onRequestPatch,{method:"PATCH",body:{id:"s1",status:"rejected"},row:{status:"approved"}});assert.equal(response.status,409);assert.equal(writes.length,0);});
test("approved seller can submit product listing",async()=>{const{response,writes}=await invoke(listings.onRequestPost,{body:{seller_id:"s1",product_id:"p1",title:"Product listing",listing_price:250},seller:true,product:true});assert.equal(response.status,201);assert.ok(writes[0].sql.startsWith("INSERT INTO v2_seller_listings"));});
test("unapproved seller cannot submit listing",async()=>{const{response,writes}=await invoke(listings.onRequestPost,{body:{seller_id:"s1",product_id:"p1",title:"Product listing",listing_price:250},seller:false});assert.equal(response.status,404);assert.equal(writes.length,0);});
test("foreign product cannot be listed",async()=>{const{response,writes}=await invoke(listings.onRequestPost,{body:{seller_id:"s1",product_id:"p1",title:"Product listing",listing_price:250},product:false});assert.equal(response.status,404);assert.equal(writes.length,0);});
