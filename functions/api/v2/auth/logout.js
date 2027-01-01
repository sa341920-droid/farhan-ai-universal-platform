import {json} from "../../../../_v2/shared.js";
import {readCookie,hash} from "../../../../_v2/shared.js";
export async function onRequestPost({request,env}){const token=readCookie(request);if(token&&env.DB)await env.DB.prepare("DELETE FROM v2_sessions WHERE token_hash=?").bind(await hash(token)).run();return json({ok:true},200,{"set-cookie":"farhan_v2_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0"})}
