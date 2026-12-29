export const id = () => crypto.randomUUID();
export const json = (data, status=200) => new Response(JSON.stringify(data), {
  status, headers: { "content-type":"application/json; charset=utf-8", "cache-control":"no-store" }
});
export const body = async req => { try { return await req.json(); } catch { return {}; } };
export const audit = async (env, action, target="", details="") => {
  if (!env.DB) return;
  await env.DB.prepare("INSERT INTO audit_log (id,actor,action,target,details) VALUES (?,?,?,?,?)")
    .bind(id(),"system",action,target,String(details).slice(0,1000)).run();
};
export const requireDB = env => {
  if (!env.DB) throw new Error("D1 binding DB is missing. Configure Pages D1 binding and apply migrations.");
};
