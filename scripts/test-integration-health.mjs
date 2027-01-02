import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet} from "../functions/api/v2/integrations.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;

async function invoke({signedIn=true}={}){
 const token="integration-health-test",tokenHash=await hash(token);
 const env={AI:{},OPENAI_API_KEY:"configured-test-secret",WA_ACCESS_TOKEN:"whatsapp-test-secret",FACEBOOK_ACCESS_TOKEN:"facebook-test-secret",DB:{prepare(sql){return{bind(...args){return{async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return signedIn&&args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;return null}}}}}}};
 const request=new Request("https://app.example/api/v2/integrations",{headers:signedIn?{cookie:"farhan_v2_session=integration-health-test"}:{}});
 return onRequestGet({request,env});
}
test("integration readiness requires authentication",async()=>{const response=await invoke({signedIn:false});assert.equal(response.status,401)});
test("readiness reports configured and missing credentials without exposing values",async()=>{const response=await invoke();const d=await response.json();assert.equal(response.status,200);assert.equal(d.ok,true);assert.equal(d.secretValuesExposed,false);assert.equal(d.liveConnections,0);assert.equal(d.groups.ai.find(x=>x.id==="openai").credentialsPresent,true);assert.equal(d.groups.ai.find(x=>x.id==="deepseek").credentialsPresent,false);assert.equal(d.groups.communications.find(x=>x.id==="whatsapp-business").credentialsPresent,true);assert.equal(JSON.stringify(d).includes("configured-test-secret"),false);assert.equal(JSON.stringify(d).includes("whatsapp-test-secret"),false)});
test("all provider groups are represented and explicitly unverified",async()=>{const response=await invoke();const d=await response.json();assert.deepEqual(Object.keys(d.groups),["ai","communications","social"]);for(const items of Object.values(d.groups))for(const item of items){assert.equal(item.live,false);assert.ok(["credentials_present_unverified","not_configured"].includes(item.status))}});
