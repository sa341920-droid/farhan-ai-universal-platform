import {json,requireUser} from "../../../../_v2/shared.js";
export async function onRequestGet({request,env}){const a=await requireUser(request,env);return a.response||json({ok:true,user:a.user})}
