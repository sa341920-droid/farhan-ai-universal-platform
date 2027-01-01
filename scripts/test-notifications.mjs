import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPost,onRequestPatch} from "../functions/api/v2/notifications.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({method="POST",workspace=true,user=true,body={title:"Reminder"},url="https://app.example/api/v2/notifications"}={}){
 const token="notification-test",tokenHash=await hash(token),writes=[],reads=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
 async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return user&&args[0]===tokenHash?{id:"user-1",email:"owner@example.test",role:"owner"}:null;if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return workspace?{id:"ws-1",name:"Workspace",slug:"ws",role:"owner"}:null;if(sql.includes("COUNT(*) AS total"))return{total:2};throw Error("Unexpected first: "+sql)},
 async all(){reads.push({sql,args});return{results:[]}},
 async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request(url,{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session="+token},...(method!=="GET"?{body:JSON.stringify(body)}:{})});
 const response=await({GET:onRequestGet,POST:onRequestPost,PATCH:onRequestPatch}[method])({request,env});return{response,writes,reads};
}
test("list only queries notifications for the signed-in user and workspace",async()=>{const{response,reads}=await invoke({method:"GET"});assert.equal(response.status,200);assert.match(reads[0].sql,/workspace_id=\? AND user_id=\?/);});
test("workspace membership is required",async()=>{const{response,reads}=await invoke({method:"GET",workspace:false});assert.equal(response.status,403);assert.equal(reads.length,0);});
test("signed-in user can create a private in-app notification",async()=>{const{response,writes}=await invoke({body:{title:"Task due",category:"task",message:"Review task"}});assert.equal(response.status,201);assert.ok(writes.some(x=>x.sql.startsWith("INSERT INTO v2_notifications")));});
test("notification title is mandatory",async()=>{const{response,writes}=await invoke({body:{title:" "}});assert.equal(response.status,400);assert.equal(writes.length,0);});
test("external links are rejected",async()=>{for(const link of ["https://evil.example","//evil.example","javascript:alert(1)"]){const{response,writes}=await invoke({body:{title:"Unsafe",link}});assert.equal(response.status,400);assert.equal(writes.length,0)}});
test("invalid notification category is rejected",async()=>{const{response,writes}=await invoke({body:{title:"Bad",category:"payment"}});assert.equal(response.status,400);assert.equal(writes.length,0);});
test("mark read is constrained by workspace and user",async()=>{const{response,writes}=await invoke({method:"PATCH",body:{id:"n-1",read:true}});assert.equal(response.status,200);assert.match(writes[0].sql,/id=\? AND workspace_id=\? AND user_id=\?/);});
test("invalid read flag is rejected",async()=>{const{response,writes}=await invoke({method:"PATCH",body:{id:"n-1",read:"yes"}});assert.equal(response.status,400);assert.equal(writes.length,0);});
test("notification API requires authentication",async()=>{const{response,writes}=await invoke({user:false});assert.equal(response.status,401);assert.equal(writes.length,0);});
