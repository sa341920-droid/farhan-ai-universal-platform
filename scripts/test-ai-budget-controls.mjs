import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost} from "../functions/api/v2/ai-budgets.js";\nimport {onRequestPost as selectModel} from "../functions/api/v2/ai-model-selection.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",existing=false,payload={period:"monthly",budgetAmount:1000,currency:"PKR",hardLimitEnabled:true}}={}){
 const token="ai-budget-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_ai_budgets WHERE workspace_id=?"))return existing?{id:"budget1"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/ai-budgets",{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=ai-budget-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await onRequestPost({request,env}),writes};
}
test("manager can create daily/monthly AI budget",async()=>{const{response,writes}=await invoke();assert.equal(response.status,200);assert.match(writes[0].sql,/INSERT INTO v2_ai_budgets/)});
test("existing budget is updated",async()=>{const{response,writes}=await invoke({existing:true});assert.equal(response.status,200);assert.match(writes[0].sql,/UPDATE v2_ai_budgets/)});
test("viewer cannot change AI budget",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("invalid budget period is rejected",async()=>{const{response,writes}=await invoke({payload:{period:"weekly",budgetAmount:100}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("zero budget is rejected",async()=>{const{response,writes}=await invoke({payload:{period:"daily",budgetAmount:0}});assert.equal(response.status,400);assert.equal(writes.length,0)});

async function invokeSelection(){
 const token="ai-budget-selection-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role:"manager"};
   if(sql.includes("FROM v2_ai_model_routing_policies"))return{id:"policy1",required_capabilities_json:"[]",preferred_model_id:"model1",fallback_enabled:1,free_tier_only:0,max_input_cost_per_million:null,max_output_cost_per_million:null};
   if(sql.includes("SELECT COALESCE(SUM(cost),0) spent"))return{spent:1200};
   return null;
  },
  async all(){
   if(sql.includes("FROM v2_ai_budgets"))return{results:[{period:"monthly",budget_amount:1000,currency:"PKR",hard_limit_enabled:1}]};
   if(sql.includes("FROM v2_ai_provider_models"))return{results:[{id:"model1",model_code:"test",display_name:"Test",capabilities_json:"[]",context_window:1000,input_cost_per_million:1,output_cost_per_million:1,pricing_currency:"PKR",free_tier:0,fallback_priority:1,provider_name:"Provider",connection_status:"secret_reference_set",auth_type:"api_key"}]};
   return{results:[]};
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/ai-model-selection",{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=ai-budget-selection-test","X-Workspace-Id":"w1"},body:JSON.stringify({policy_id:"policy1"})});
 return{response:await selectModel({request,env}),writes};
}
test("hard AI budget blocks model selection after recorded spend reaches limit",async()=>{const{response,writes}=await invokeSelection();const d=await response.json();assert.equal(response.status,200);assert.equal(d.selected,null);assert.match(d.reason,/budget exceeded/);assert.equal(d.budget_status[0].blocked,true);assert.ok(writes.some(x=>x.sql.includes("INSERT INTO v2_ai_model_selection_logs")))});
