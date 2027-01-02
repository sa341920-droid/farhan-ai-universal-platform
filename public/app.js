const $=s=>document.querySelector(s), view=$("#view");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function markdownToHtml(value){
 const source=String(value??"").replace(/\r\n?/g,"\n");
 const blocks=[];
 let safe=esc(source).replace(/```([\w-]*)\n?([\s\S]*?)```/g,(_,lang,code)=>{const token="@@CODE"+blocks.length+"@@";blocks.push("<pre><code>"+code.replace(/\n$/,"")+"</code></pre>");return token});
 safe=safe.replace(/`([^`\n]+)`/g,"<code>$1</code>").replace(/\*\*([^*\n]+)\*\*/g,"<strong>$1</strong>").replace(/__([^_\n]+)__/g,"<strong>$1</strong>").replace(/(^|[^*])\*([^*\n]+)\*/g,"$1<em>$2</em>");
 const lines=safe.split("\n"),out=[];let list=false;
 for(const line of lines){
  const item=line.match(/^\s*[-*]\s+(.+)$/);
  if(item){if(!list){out.push("<ul>");list=true}out.push("<li>"+item[1]+"</li>");continue}
  if(list){out.push("</ul>");list=false}
  const heading=line.match(/^(#{1,3})\s+(.+)$/);
  if(heading){const level=heading[1].length;out.push("<h"+level+">"+heading[2]+"</h"+level+">")}
  else if(line.trim())out.push("<p>"+line+"</p>");
 }
 if(list)out.push("</ul>");
 let html=out.join("");
 blocks.forEach((block,i)=>{html=html.replace("@@CODE"+i+"@@",block)});
 return html;
}
async function api(path,options={}){const r=await fetch("/api/"+path,{...options,headers:{"content-type":"application/json",...(options.headers||{})}});let d;try{d=await r.json()}catch{d={error:"Invalid server response"}}if(!r.ok){const providerErrors=Array.isArray(d.providersTried)?d.providersTried.map(x=>`${x.provider}: ${x.error}`).join(" | "):"";throw new Error([d.error||"Request failed",providerErrors].filter(Boolean).join(" — "))}return d}
async function health(){try{const h=await api("health");const ready=h.status==="ready";$("#health").textContent=ready?"API + D1 + AI configured":h.status==="degraded"?"Database ready · AI missing":"Setup required";$("#platformStatus").textContent=ready?"CONFIGURED":h.status==="degraded"?"DEGRADED":"NEEDS SETUP";$("#platformDetail").textContent=h.warnings?.[0]||"Core services checked";}catch(e){$("#health").textContent="API unavailable";$("#platformStatus").textContent="OFFLINE";$("#platformDetail").textContent=e.message}}
function card(title,value,sub){return `<article class="card"><h3>${title}</h3><div class="metric">${esc(value)}</div><p class="muted">${sub}</p></article>`}
async function overview(){try{const d=await api("v2/user-dashboard"),s=d.metrics||{};const recent=(d.recent_orders||[]).map(o=>'<div class="item"><b>'+esc(o.order_number)+'</b> · '+esc(o.status)+'<div class="muted">Total '+Number(o.total).toFixed(2)+' · Paid '+Number(o.paid).toFixed(2)+'</div></div>').join("")||'<p class="muted">No orders recorded yet.</p>';view.innerHTML=`<div class="grid">${card("Products",s.products,"Workspace products")}${card("Customers",s.customers,"Workspace customers")}${card("Orders",s.orders,"Recorded orders")}${card("Order value",Number(s.order_value).toFixed(2),"Operational total, not verified cash")}${card("Receivables",Number(s.receivables).toFixed(2),"Outstanding order balances")}${card("Verified net",Number(s.verified_net).toFixed(2),"Verified ledger income less expense")}</div><div class="card" style="margin-top:14px"><h3>Recent orders</h3>${recent}</div><div class="card"><h3>Finance data quality</h3><p class="muted">Unverified ledger entries: ${esc(s.unverified_entries)}. Dashboard financial net includes verified entries only. ${esc(d.note||"")}</p></div><div class="card"><h3>Platform readiness</h3><p class="status-bad"><b>Security setup required:</b> Cloudflare Access login, owner allowlist and staff policies must be configured in Pages settings and tested before storing real customer, staff or financial records.</p><p class="muted">External services need their own approved credentials; free unlimited usage is not guaranteed.</p></div>`}catch(e){view.innerHTML=`<div class="card"><h3>Dashboard unavailable</h3><p>${esc(e.message)}</p><p class="muted">Check the active workspace and apply pending D1 migrations.</p></div>`}}
function form(title,fields,button,handler){view.innerHTML=`<div class="card stack"><h2>${title}</h2>${fields}<button class="btn primary" id="submit">${button}</button><div id="result" class="muted"></div></div>`;$("#submit").onclick=handler}
async function listPage(endpoint,title,fields,button,make){try{const d=await api(endpoint);const rows=d.results||d;form(title,fields,button,make);$("#result").innerHTML=(rows||[]).map(x=>`<div class="item"><b>${esc(x.title||x.name||x.description||x.content||x.id)}</b><div class="muted">${esc(x.status||x.phone||x.created_at||"")}</div></div>`).join("")||"No records yet."}catch(e){view.innerHTML=`<div class="card">${esc(e.message)}</div>`}}
async function settingsPage(){
 view.innerHTML=`<div class="stack">
  <article class="card"><h2>Workspace Settings</h2><p class="muted">Sirf owner/admin settings update kar sakte hain. Values JSON format mein save hoti hain.</p><textarea id="settingsJson" class="field" rows="8" spellcheck="false">{}</textarea><button class="btn primary" id="saveSettings">Save settings</button><div id="settingsResult" class="muted"></div></article>
  <article class="card"><h2>Emergency Stop</h2><p class="muted">Emergency stop ON hone par workspace ke v2 mutation APIs pause ho jate hain. Read-only requests aur control-plane access available rehte hain.</p><label><input id="emergencyEnabled" type="checkbox"> Emergency stop enabled</label><input id="emergencyReason" class="field" placeholder="Reason (optional)"><button class="btn" id="saveEmergency">Save emergency state</button><div id="emergencyResult" class="muted"></div></article>
  <article class="card"><h2>Feature Flags</h2><p class="muted">Feature key lowercase letters, numbers aur underscore mein honi chahiye.</p><div class="row"><input id="featureKey" class="field" placeholder="e.g. social_scheduler"><select id="featureEnabled" class="field"><option value="true">Enabled</option><option value="false">Disabled</option></select></div><button class="btn" id="saveFeature">Save feature flag</button><div id="featureResult" class="muted"></div><div id="featureList"></div></article>
 </div>`;
 const settingsOut=$("#settingsResult"),emergencyOut=$("#emergencyResult"),featureOut=$("#featureResult");
 try{
  const [settings,controls]=await Promise.all([api("v2/system-settings"),api("v2/control-plane")]);
  $("#settingsJson").value=JSON.stringify(settings.settings||{},null,2);
  $("#emergencyEnabled").checked=Boolean(controls.emergency_stop?.enabled);
  $("#emergencyReason").value=controls.emergency_stop?.reason||"";
  $("#featureList").innerHTML=(controls.feature_flags||[]).map(f=>`<div class="item"><b>${esc(f.feature_key)}</b> — ${f.enabled?"Enabled":"Disabled"}</div>`).join("")||'<p class="muted">No feature flags saved yet.</p>';
 }catch(e){settingsOut.textContent=e.message}
 $("#saveSettings").onclick=async()=>{try{const parsed=JSON.parse($("#settingsJson").value);if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw new Error("Settings root JSON object hona chahiye.");const d=await api("v2/system-settings",{method:"PUT",body:JSON.stringify({settings:parsed})});settingsOut.textContent=d.updated+" settings save ho gayi."; }catch(e){settingsOut.textContent=e.message}};
 $("#saveEmergency").onclick=async()=>{try{const d=await api("v2/control-plane",{method:"POST",body:JSON.stringify({action:"emergency_stop",enabled:$("#emergencyEnabled").checked,reason:$("#emergencyReason").value})});emergencyOut.textContent=d.enabled?"Emergency stop state ON save ho gayi.":"Emergency stop state OFF save ho gayi."; }catch(e){emergencyOut.textContent=e.message}};
 $("#saveFeature").onclick=async()=>{try{const key=$("#featureKey").value.trim();const d=await api("v2/control-plane",{method:"POST",body:JSON.stringify({action:"feature_flag",feature_key:key,enabled:$("#featureEnabled").value==="true"})});featureOut.textContent=d.feature_key+" save ho gaya.";settingsPage();}catch(e){featureOut.textContent=e.message}};
}
async function retriesPage(){
 view.innerHTML=`<div class="stack">
  <article class="card"><h2>Record automation failure</h2><p class="muted">Admin/owner failure record kar sakte hain. Sensitive credentials ya customer secrets error message mein na likhein.</p><select id="failureSource" class="field"><option value="scheduled_task">Scheduled task</option><option value="event_trigger">Event trigger</option><option value="webhook">Webhook</option></select><input id="failureSourceId" class="field" placeholder="Source record ID"><input id="failureCode" class="field" placeholder="Error code (optional)"><textarea id="failureMessage" class="field" rows="3" placeholder="Short error message"></textarea><button class="btn primary" id="recordFailure">Record failure</button><div id="failureResult" class="muted"></div></article>
  <article class="card"><h2>Failure queue</h2><p class="muted">Retry queue records schedule time. Actual execution requires a separately deployed dispatcher.</p><div id="failureList" class="stack">Loading…</div></article>
 </div>`;
 const result=$("#failureResult"),list=$("#failureList");
 async function refresh(){
  try{const d=await api("v2/retry-manager");const rows=d.failures||[];list.innerHTML=rows.map(x=>`<div class="item"><b>${esc(x.source_type)} · ${esc(x.source_id)}</b><div class="muted">${esc(x.status)} · attempt ${esc(x.attempt_number)}/${esc(x.max_attempts)} · ${esc(x.error_code||"No error code")}</div><p>${esc(x.error_message||"")}</p><small>${esc(x.retry_at||x.created_at||"")}</small>${x.status==="failed"?`<button class="btn" data-retry-id="${esc(x.id)}">Queue retry</button>`:""}</div>`).join("")||'<p class="muted">Abhi koi failure record nahi.</p>';
   list.querySelectorAll("[data-retry-id]").forEach(button=>button.onclick=async()=>{button.disabled=true;try{const d=await api("v2/retry-manager",{method:"POST",body:JSON.stringify({action:"schedule_retry",id:button.dataset.retryId})});result.textContent="Retry queue mein add hua. Execution dispatcher abhi configure nahi.";await refresh()}catch(e){result.textContent=e.message;button.disabled=false}});
  }catch(e){list.textContent=e.message}
 }
 $("#recordFailure").onclick=async()=>{try{const sourceId=$("#failureSourceId").value.trim();if(!sourceId)throw new Error("Source record ID zaroori hai.");const d=await api("v2/retry-manager",{method:"POST",body:JSON.stringify({action:"record_failure",source_type:$("#failureSource").value,source_id:sourceId,error_code:$("#failureCode").value,error_message:$("#failureMessage").value})});result.textContent="Failure record save ho gaya: "+d.id;$("#failureSourceId").value="";$("#failureMessage").value="";await refresh()}catch(e){result.textContent=e.message}};
 await refresh();
}
async function automationPage(){
 view.innerHTML=`<div class="stack">
  <article class="card"><h2>Scheduled task</h2><p class="muted">Task configuration save hoti hai. Run karne ke liye scheduler/dispatcher worker abhi deploy nahi.</p><input id="taskType" class="field" value="reminder" placeholder="Task type"><input id="taskRunAt" class="field" type="datetime-local"><textarea id="taskPayload" class="field" rows="3">{}</textarea><button class="btn primary" id="createTask">Schedule task</button><div id="taskResult" class="muted"></div></article>
  <article class="card"><h2>Event trigger</h2><p class="muted">Naye triggers default OFF rehte hain. Event dispatcher abhi deploy nahi.</p><input id="triggerEvent" class="field" placeholder="event_key e.g. order_created"><input id="triggerAction" class="field" placeholder="action_key e.g. notify_owner"><textarea id="triggerConditions" class="field" rows="2">{}</textarea><button class="btn" id="createTrigger">Create disabled trigger</button><div id="triggerResult" class="muted"></div></article>
  <article class="card"><h2>Webhook subscription</h2><p class="muted">HTTPS endpoint zaroori hai. Subscription disabled save hoti hai; delivery worker abhi configured nahi.</p><input id="webhookEvent" class="field" placeholder="event_key"><input id="webhookUrl" class="field" type="url" placeholder="https://example.com/webhook"><button class="btn" id="createWebhook">Create disabled webhook</button><div id="webhookResult" class="muted"></div></article>
  <article class="card"><h2>Saved automation configuration</h2><div id="automationList" class="stack">Loading…</div></article>
 </div>`;
 const taskOut=$("#taskResult"),triggerOut=$("#triggerResult"),webhookOut=$("#webhookResult"),list=$("#automationList");
 async function refresh(){
  try{const d=await api("v2/automation-controls");const groups=[["Scheduled tasks",d.scheduled_tasks||[],x=>esc(x.task_type)+" · "+esc(x.run_at)+" · "+esc(x.status)],["Event triggers",d.event_triggers||[],x=>esc(x.event_key)+" → "+esc(x.action_key)+" · "+(x.enabled?"Enabled":"Disabled")],["Webhooks",d.webhooks||[],x=>esc(x.event_key)+" · "+esc(x.endpoint_url)+" · "+esc(x.status)]];list.innerHTML=groups.map(([title,rows,render])=>`<div><b>${title}</b>${rows.map(x=>`<div class="item">${render(x)}</div>`).join("")||'<p class="muted">No records</p>'}</div>`).join("")+"<p class=\"muted\">"+esc(d.note||"")+"</p>"}catch(e){list.textContent=e.message}
 }
 $("#createTask").onclick=async()=>{try{const runAt=$("#taskRunAt").value;if(!runAt)throw new Error("Task ka run time select karein.");const payload=JSON.parse($("#taskPayload").value||"{}");const d=await api("v2/automation-controls",{method:"POST",body:JSON.stringify({action:"schedule_task",task_type:$("#taskType").value.trim(),run_at:new Date(runAt).toISOString(),payload})});taskOut.textContent="Task configuration save: "+d.id+" · "+d.execution;await refresh()}catch(e){taskOut.textContent=e.message}};
 $("#createTrigger").onclick=async()=>{try{const conditions=JSON.parse($("#triggerConditions").value||"{}");const d=await api("v2/automation-controls",{method:"POST",body:JSON.stringify({action:"create_trigger",event_key:$("#triggerEvent").value.trim(),action_key:$("#triggerAction").value.trim(),conditions,enabled:false})});triggerOut.textContent="Trigger disabled save hua: "+d.id;await refresh()}catch(e){triggerOut.textContent=e.message}};
 $("#createWebhook").onclick=async()=>{try{const d=await api("v2/automation-controls",{method:"POST",body:JSON.stringify({action:"create_webhook",event_key:$("#webhookEvent").value.trim(),endpoint_url:$("#webhookUrl").value.trim()})});webhookOut.textContent="Webhook disabled save hua: "+d.id+" · "+d.delivery;await refresh()}catch(e){webhookOut.textContent=e.message}};
 await refresh();
}
async function permissionsPage(){
 view.innerHTML=`<div class="stack">
  <article class="card"><h2>Workspace Role Permissions</h2><p class="muted">Sirf workspace owner permission overrides change kar sakta hai. Default permissions existing role behavior ko preserve karti hain.</p><select id="permissionRole" class="field"><option value="admin">Admin</option><option value="manager">Manager</option><option value="editor">Editor</option><option value="viewer">Viewer</option></select><select id="permissionKey" class="field"><option>products.read</option><option>products.write</option><option>customers.read</option><option>customers.write</option><option>orders.read</option><option>orders.write</option><option>ledger.read</option><option>ledger.write</option><option>ledger.verify</option><option>automation.manage</option><option>settings.manage</option></select><select id="permissionAllowed" class="field"><option value="true">Allow</option><option value="false">Deny</option></select><button class="btn primary" id="savePermission">Save permission override</button><div id="permissionResult" class="muted"></div></article>
  <article class="card"><h2>Current overrides</h2><div id="permissionOverrides" class="stack">Loading…</div></article>
  <article class="card"><h3>Default role policy</h3><p>Owner: all permissions. Admin: all permissions. Manager: business records read/write, finance read/write. Editor: business records read/write, ledger read. Viewer: read-only.</p><p class="muted">Explicit overrides replace the default for that role and permission. Owner permissions cannot be overridden.</p></article>
 </div>`;
 const result=$("#permissionResult"),list=$("#permissionOverrides");
 async function refresh(){try{const d=await api("v2/role-permissions");list.innerHTML=(d.overrides||[]).map(x=>`<div class="item"><b>${esc(x.role)} · ${esc(x.permission_key)}</b> — ${x.allowed?"Allowed":"Denied"}</div>`).join("")||'<p class="muted">Abhi koi custom override nahi.</p>'}catch(e){list.textContent=e.message}}
 $("#savePermission").onclick=async()=>{try{const d=await api("v2/role-permissions",{method:"POST",body:JSON.stringify({role:$("#permissionRole").value,permission_key:$("#permissionKey").value,allowed:$("#permissionAllowed").value==="true"})});result.textContent=d.role+" · "+d.permission_key+" override save ho gaya.";await refresh()}catch(e){result.textContent=e.message}};
 await refresh();
}

async function auditLogPage(){
 view.innerHTML=`<div class="stack">
  <article class="card"><h2>Workspace Audit Log</h2><p class="muted">Sirf workspace owner/admin dekh sakte hain. Yeh records migration 0207 ke baad record hue workspace actions dikhate hain; purane global records ko workspace ke saath reliably link nahi kiya ja sakta.</p><div class="row"><input id="auditAction" class="field" placeholder="Action filter (optional)"><input id="auditEntity" class="field" placeholder="Entity type (optional)"></div><button class="btn primary" id="loadAudit">Refresh audit history</button><div id="auditResult" class="muted"></div></article>
  <article class="card"><h3>Recent events</h3><div id="auditEvents" class="stack">Loading…</div><button class="btn" id="auditMore">Load older events</button></article>
 </div>`;
 let offset=0;const limit=50,list=$("#auditEvents"),status=$("#auditResult");
 async function load(reset=false){
  if(reset){offset=0;list.innerHTML=""}
  try{
   const params=new URLSearchParams({limit:String(limit),offset:String(offset)});
   const action=$("#auditAction").value.trim(),entity=$("#auditEntity").value.trim();
   if(action)params.set("action",action);if(entity)params.set("entity_type",entity);
   const d=await api("v2/audit-log?"+params.toString());
   const rows=d.events||[];
   const html=rows.map(x=>`<div class="item"><b>${esc(x.action)}</b><div class="muted">${esc(x.entity_type||"—")} · ${esc(x.entity_id||"—")} · User ${esc(x.user_id)}</div><small>${esc(x.created_at)}</small></div>`).join("");
   if(reset)list.innerHTML=html||'<p class="muted">Abhi koi workspace audit event nahi.</p>';else list.insertAdjacentHTML("beforeend",html);
   offset+=rows.length;$("#auditMore").hidden=rows.length<limit;
   status.textContent=`Loaded ${offset} events. ${d.note||""}`;
  }catch(e){status.textContent=e.message;if(reset)list.innerHTML=""}
 }
 $("#loadAudit").onclick=()=>load(true);$("#auditMore").onclick=()=>load(false);await load(true);
}

async function show(name){document.querySelectorAll("nav button").forEach(b=>b.classList.toggle("active",b.dataset.view===name));if(name==="overview")return overview();
if(name==="settings"){await settingsPage();return;}
if(name==="retries"){await retriesPage();return;}
if(name==="automation"){await automationPage();return;}
if(name==="permissions"){await permissionsPage();return;}
if(name==="audit"){await auditLogPage();return;}
if(name==="assistant"){form("AI Assistant",`<textarea id="message" class="field" rows="4" placeholder="Ask FARHAN AI…"></textarea>`,"Send message",async()=>{const out=$("#result");const input=$("#message");const original=input.value.trim();if(!original){out.textContent="Please enter a message.";return}let fullAnswer="";async function ask(message,continuing=false){out.textContent=continuing?"Continuing…":"Thinking…";const oldButton=$("#continueAnswer");if(oldButton)oldButton.remove();try{const d=await api("chat",{method:"POST",body:JSON.stringify({message})});const answer=d.answer||JSON.stringify(d);fullAnswer=continuing?fullAnswer+"\n\n"+answer:answer;out.innerHTML=(d.provider?"<p><strong>Provider:</strong> "+esc(d.provider)+"</p>":"")+markdownToHtml(fullAnswer)+(d.failoverTried?.length?"<p><strong>Fallback attempts:</strong> "+esc(d.failoverTried.map(x=>x.provider+": "+x.error).join(" | "))+"</p>":"");const next=$("#continueAnswer");if(d.truncated===true){const button=document.createElement("button");button.id="continueAnswer";button.className="btn";button.textContent="Continue response";button.style.marginTop="10px";button.onclick=()=>ask("Continue the following answer from exactly where it stopped. Do not repeat earlier content. Keep the same language and accuracy rules.\n\nOriginal request: "+original+"\n\nPrevious answer:\n"+fullAnswer,true);out.parentNode.appendChild(button)}else if(next)next.remove()}catch(e){out.textContent=e.message}}await ask(original)});return}
if(name==="tasks"){await listPage("tasks","Task manager",`<input id="title" class="field" placeholder="Task title"><textarea id="description" class="field" placeholder="Description"></textarea>`,"Add task",async()=>{try{await api("tasks",{method:"POST",body:JSON.stringify({title:$("#title").value,description:$("#description").value})});show("tasks")}catch(e){$("#result").textContent=e.message}});return}
if(name==="customers"){await listPage("customers","Customers",`<input id="name" class="field" placeholder="Customer name"><input id="phone" class="field" placeholder="Phone"><input id="email" class="field" placeholder="Email">`,"Add customer",async()=>{try{await api("customers",{method:"POST",body:JSON.stringify({name:$("#name").value,phone:$("#phone").value,email:$("#email").value})});show("customers")}catch(e){$("#result").textContent=e.message}});return}
if(name==="orders"){await listPage("orders","Orders",`<input id="title" class="field" placeholder="Order/service title"><input id="amount" class="field" type="number" min="0" placeholder="Amount">`,"Create order",async()=>{try{await api("orders",{method:"POST",body:JSON.stringify({title:$("#title").value,amount:Number($("#amount").value)})});show("orders")}catch(e){$("#result").textContent=e.message}});return}
if(name==="ledger"){await listPage("ledger","Earnings & expense ledger",`<select id="entry_type" class="field"><option value="income">Income</option><option value="expense">Expense</option></select><input id="amount" class="field" type="number" min="0" placeholder="Amount"><input id="description" class="field" placeholder="Description">`,"Add unverified entry",async()=>{try{await api("ledger",{method:"POST",body:JSON.stringify({entry_type:$("#entry_type").value,amount:Number($("#amount").value),description:$("#description").value})});show("ledger")}catch(e){$("#result").textContent=e.message}});return}
if(name==="memory"){await listPage("memory","Persistent memory",`<input id="category" class="field" placeholder="Category"><textarea id="content" class="field" placeholder="Memory item"></textarea>`,"Save memory",async()=>{try{await api("memory",{method:"POST",body:JSON.stringify({category:$("#category").value,content:$("#content").value})});show("memory")}catch(e){$("#result").textContent=e.message}});return}
if(name==="diagnostics"){view.innerHTML=`<div class="stack"><article class="card"><h2>System diagnostics & integrations</h2><p class="muted">Read-only checks. Secret values hide rehte hain. Credential configured hona live connection ka proof nahi.</p><button class="btn primary" id="run">Run checks</button><div id="result"></div></article><article class="card"><h3>Provider readiness</h3><div id="integrationSummary" class="muted">Checks abhi run nahi hue.</div><div id="integrationGroups" class="stack"></div></article></div>`;
 $("#run").onclick=async()=>{const result=$("#result"),summary=$("#integrationSummary"),groups=$("#integrationGroups");result.textContent="Checking…";summary.textContent="Checking…";groups.innerHTML="";try{const [core,integrations]=await Promise.all([api("diagnostics"),api("v2/integrations")]);result.innerHTML=(core.checks||[]).map(c=>`<div class="item"><b class="${c.ok?"status-ok":"status-bad"}">${c.ok?"PASS":"NEEDS SETUP"} — ${esc(c.component)}</b><div class="muted">${esc(c.detail)}</div></div>`).join("");summary.textContent=`${integrations.summary.configured} configured · ${integrations.summary.missing} missing · 0 live verified. ${integrations.warning}`;groups.innerHTML=Object.entries(integrations.groups).map(([group,items])=>`<section><h4>${esc(group)}</h4>${items.map(item=>`<div class="item"><b>${esc(item.name)}</b><span class="muted"> — ${item.credentialsPresent?"Credentials present (unverified)":"Not configured"} · Live: not tested</span></div>`).join("")}</section>`).join("")}catch(e){result.textContent=e.message;summary.textContent="Integration check failed."}};return}}
$("#nav").addEventListener("click",e=>{const b=e.target.closest("button[data-view]");if(b)show(b.dataset.view)});
$("#language").addEventListener("change",e=>{document.documentElement.lang=e.target.value==="ur"?"ur":"en";});
health();overview();
