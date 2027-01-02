import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost as createAsset} from "../functions/api/v2/rental-assets.js";
import {onRequestPost as createBooking} from "../functions/api/v2/rental-bookings.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",asset=true,mode="asset",payload={assetName:"Camera",assetCode:"CAM-01",dailyRate:1000,depositRequired:500}}={}){
 const token="rental-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_rental_assets WHERE id=?"))return asset?{id:"a1",daily_rate:1000,deposit_required:500,status:"active"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/"+(mode==="asset"?"rental-assets":"rental-bookings"),{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=rental-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await(mode==="asset"?createAsset:createBooking)({request,env}),writes};
}
test("manager can create rentable asset",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_rental_assets/)});
test("viewer cannot create rentable assets",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("manager can create rental booking",async()=>{const{response,writes}=await invoke({mode:"booking",payload:{assetId:"a1",renterName:"Customer",startDate:"2027-02-01",endDate:"2027-02-03",dailyRate:1000,depositAmount:500}});assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_rental_bookings/)});
test("asset from another workspace is rejected",async()=>{const{response,writes}=await invoke({mode:"booking",asset:false,payload:{assetId:"a1",renterName:"Customer",startDate:"2027-02-01",endDate:"2027-02-03",dailyRate:1000}});assert.equal(response.status,404);assert.equal(writes.length,0)});
test("invalid date range is rejected",async()=>{const{response,writes}=await invoke({mode:"booking",payload:{assetId:"a1",renterName:"Customer",startDate:"2027-02-04",endDate:"2027-02-01",dailyRate:1000}});assert.equal(response.status,400);assert.equal(writes.length,0)});

test("impossible calendar date is rejected",async()=>{const{response,writes}=await invoke({mode:"booking",payload:{assetId:"a1",renterName:"Customer",startDate:"2027-02-31",endDate:"2027-03-03",dailyRate:1000}});assert.equal(response.status,400);assert.equal(writes.length,0)});
