import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const robots=new Set(["index,follow","noindex,follow","noindex,nofollow"]);
const pathOk=p=>typeof p==="string"&&p.startsWith("/")&&!p.startsWith("//")&&!/[\s?#]/.test(p)&&p.length<=300;
const canonicalOk=u=>!u||(/^https:\/\//i.test(u)&&u.length<=500);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT id,page_path,title,meta_description,keywords_json,canonical_url,robots,og_title,og_description,status,created_at,updated_at FROM v2_seo_pages WHERE workspace_id=? ORDER BY page_path LIMIT 1000").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),path=text(b?.pagePath,300),title=text(b?.title,120),description=text(b?.metaDescription,320),canonical=text(b?.canonicalUrl,500),robot=text(b?.robots||"index,follow",30);
 const keywords=Array.isArray(b?.keywords)?b.keywords.map(x=>text(x,60)).filter(Boolean).slice(0,30):[];
 if(!pathOk(path)||!title||!robots.has(robot)||!canonicalOk(canonical))return fail("Valid page path, title, robots directive and HTTPS canonical URL are required");
 const sid=id();
 try{await env.DB.prepare("INSERT INTO v2_seo_pages(id,workspace_id,page_path,title,meta_description,keywords_json,canonical_url,robots,og_title,og_description,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)").bind(sid,w.workspaceId,path,title,description,JSON.stringify(keywords),canonical,robot,text(b?.ogTitle,120),text(b?.ogDescription,320),a.user.id).run()}
 catch{return fail("SEO metadata already exists for this page path",409)}
 await audit(env,a.user.id,"seo_page.create","seo_page",sid);
 return json({ok:true,id:sid,status:"draft"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),sid=text(b?.id,64),status=text(b?.status,20);
 if(!sid||!["draft","published"].includes(status))return fail("SEO page id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_seo_pages SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,sid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("SEO page not found",404);
 await audit(env,a.user.id,"seo_page.update","seo_page",sid);
 return json({ok:true,id:sid,status});
}
