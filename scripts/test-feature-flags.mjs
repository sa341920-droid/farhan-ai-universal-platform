import test from "node:test";
import assert from "node:assert/strict";
import {requireFeature} from "../functions/_v2/shared.js";
function envFor(enabled){return{DB:{prepare(sql){assert.match(sql,/v2_workspace_feature_flags/);return{bind(workspace,key){assert.equal(workspace,"w1");assert.equal(key,"scheduled_task_manager");return{async first(){return enabled===null?null:{enabled:enabled?1:0}}}}}}}}}
test("feature flag explicitly disabled blocks access",async()=>{const r=await requireFeature(envFor(false),"w1","scheduled_task_manager");assert.equal(r.status,403);});
test("feature flag explicitly enabled permits access",async()=>{const r=await requireFeature(envFor(true),"w1","scheduled_task_manager");assert.equal(r,null);});
test("missing feature flag defaults to enabled to preserve existing behavior",async()=>{const r=await requireFeature(envFor(null),"w1","scheduled_task_manager");assert.equal(r,null);});
test("missing migration keeps old deployment routes compatible",async()=>{const env={DB:{prepare(){return{bind(){return{async first(){throw new Error("no such table: v2_workspace_feature_flags")}}}}}}};const r=await requireFeature(env,"w1","scheduled_task_manager");assert.equal(r,null);});
