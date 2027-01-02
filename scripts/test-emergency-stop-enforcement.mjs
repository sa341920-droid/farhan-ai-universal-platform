import test from "node:test";
import assert from "node:assert/strict";
import {requireWorkspace} from "../functions/_v2/shared.js";
function envFor({stopped=false,missingTable=false}={}){
 return {DB:{prepare(sql){return{bind(){return{async first(){if(sql.includes("FROM v2_workspace_members"))return{id:"w1",name:"Workspace",slug:"workspace",role:"owner"};if(sql.includes("FROM v2_workspace_emergency_stops")){if(missingTable)throw new Error("no such table: v2_workspace_emergency_stops");return{enabled:stopped?1:0,reason:"incident"};}return null;}}}}}}};
}
function request(method="POST",path="/api/v2/orders"){return new Request("https://app.example"+path,{method,headers:{"X-Workspace-Id":"w1"}})}
const user={id:"u1",email:"owner@example.test"};
test("emergency stop blocks workspace mutation requests",async()=>{const r=await requireWorkspace(request("POST"),envFor({stopped:true}),user);assert.equal(r.response.status,423);});
test("emergency stop preserves read-only requests",async()=>{const r=await requireWorkspace(request("GET"),envFor({stopped:true}),user);assert.equal(r.response,undefined);assert.equal(r.workspaceId,"w1");});
test("control-plane remains reachable to disable emergency stop",async()=>{const r=await requireWorkspace(request("POST","/api/v2/control-plane"),envFor({stopped:true}),user);assert.equal(r.response,undefined);});
test("normal mutations remain available while emergency stop is off",async()=>{const r=await requireWorkspace(request("POST"),envFor(),user);assert.equal(r.response,undefined);});
test("pre-migration databases retain compatibility",async()=>{const r=await requireWorkspace(request("POST"),envFor({missingTable:true}),user);assert.equal(r.response,undefined);});
