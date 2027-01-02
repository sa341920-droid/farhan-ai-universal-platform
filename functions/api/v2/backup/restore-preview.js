import {json,fail,requireUser,requireWorkspace} from "../../../_v2/shared.js";
const TABLES=["v2_products","v2_customers","v2_orders","v2_order_items","v2_inventory_movements","v2_ledger_entries","v2_social_drafts","v2_approvals"];
const MAX_BYTES=5*1024*1024,MAX_ROWS=10000;
function invalid(message,status=400){return fail(message,status)}
export async function onRequestPost({request,env}){
 const auth=await requireUser(request,env);if(auth.response)return auth.response;
 const access=await requireWorkspace(request,env,auth.user);if(access.response)return access.response;
 if(!["owner","admin"].includes(access.workspaceRole))return invalid("Workspace owner/admin permission required",403);
 const declared=Number(request.headers.get("content-length")||0);if(declared>MAX_BYTES)return invalid("Backup file exceeds the 5 MB preview limit",413);
 const raw=await request.text();if(new TextEncoder().encode(raw).length>MAX_BYTES)return invalid("Backup file exceeds the 5 MB preview limit",413);
 let data;try{data=JSON.parse(raw)}catch{return invalid("Backup file is not valid JSON")}
 if(!data||typeof data!=="object"||Array.isArray(data)||data.format!=="farhan-ai-v2-workspace-export"||data.version!==2)return invalid("Unsupported backup format or version");
 if(!data.workspace||data.workspace.id!==access.workspaceId)return invalid("Backup belongs to a different workspace; restore preview stopped",409);
 if(!data.tables||typeof data.tables!=="object"||Array.isArray(data.tables))return invalid("Backup tables section is missing");
 const supplied=Object.keys(data.tables).sort(),expected=[...TABLES].sort();
 if(supplied.length!==expected.length||supplied.some((key,i)=>key!==expected[i]))return invalid("Backup must contain exactly the eight supported workspace tables");
 const counts={};let total=0;
 for(const table of TABLES){
  const rows=data.tables[table];if(!Array.isArray(rows))return invalid("Invalid rows in "+table);
  total+=rows.length;if(total>MAX_ROWS)return invalid("Backup exceeds the 10,000 row preview limit",413);
  const ids=new Set();
  for(const row of rows){
   if(!row||typeof row!=="object"||Array.isArray(row)||typeof row.id!=="string"||!row.id.trim())return invalid("Invalid record in "+table+": each row needs an id");
   if(row.workspace_id!==access.workspaceId)return invalid("Workspace boundary mismatch in "+table);
   if(ids.has(row.id))return invalid("Duplicate record id in "+table);
   ids.add(row.id);
  }
  counts[table]=rows.length;
 }
 return json({ok:true,mode:"validation_only",writes_performed:0,workspace_id:access.workspaceId,counts,total_rows:total,warnings:["This is a validation preview only. No database rows were inserted, updated or deleted.","Media files, secrets, provider tokens and tables outside the eight-table export are not included.","A full restore/merge workflow is not yet available; keep the original backup unchanged."]});
}
