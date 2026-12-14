// Cloud Sync (Supabase)
let session=null,timer,sending=Promise.resolve();
try{
  $("surl").value=localStorage.getItem("mm-url")||"";
  $("skey").value=localStorage.getItem("mm-key")||"";
  $("repo").value=localStorage.getItem("mm-repo")||"";
  $("token").value=localStorage.getItem("mm-gh-token")||"";
  localStorage.removeItem("mm-gh-token");
}catch(e){}
updateRepoBadge();

$("repo").onchange=()=>{try{localStorage.setItem("mm-repo",$("repo").value.trim())}catch(e){};updateRepoBadge();push()};
$("token").onchange=()=>{push()};

const base=()=>$("surl").value.trim().replace(/\/(rest\/v1)?\/*$/,"");
async function auth(type,body){
  const r=await fetch(base()+"/auth/v1/token?grant_type="+type,{method:"POST",headers:{apikey:$("skey").value.trim(),"Content-Type":"application/json"},body:JSON.stringify(body)});
  const d=await r.json();if(!r.ok)throw new Error(d.error_description||d.msg||"Login fail");session=d;
}
async function rest(path,opt={},again=true){
  const r=await fetch(base()+"/rest/v1/"+path,{...opt,cache:"no-store",headers:{apikey:$("skey").value.trim(),Authorization:"Bearer "+session.access_token,"Content-Type":"application/json",...opt.headers}});
  if(r.status===401&&again){await auth("refresh_token",{refresh_token:session.refresh_token});return rest(path,opt,false)}
  if(!r.ok)throw new Error("Database error "+r.status+". SQL wala step dekhein.");
  return r;
}
async function upload(){
  const {calls,...data}=db;
  const firstGem=getKeys("gemini")[0]||"";
  await rest("brain?on_conflict=user_id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates"},body:JSON.stringify({user_id:session.user.id,data:{...data,gemini:firstGem,repo:activeRepo(),gh_token:$("token").value.trim()}})});
  const t=new Date().toLocaleTimeString();
  $("cloud").textContent="✅ Cloud mein save: "+t;
  $("chatSyncState").textContent="☁️ Synced ("+t+")";
}
function push(){
  if(!session)return;clearTimeout(timer);
  timer=setTimeout(()=>sending=sending.then(upload).catch(e=>{$("cloud").textContent="⚠️ Cloud save nahi hua: "+e.message;$("chatSyncState").textContent="⚠️ Sync Error"}),1000);
}
function merge(c){
  const join=(a,b,key)=>[...new Map([...b,...a].map(x=>[key(x),x])).values()];
  db.agents=join(c.agents||[],db.agents,x=>x.name).map(a=>({...a,lessons:[...new Set([...a.lessons,...(db.agents.find(x=>x.name===a.name)?.lessons||[])])]}));
  db.skills=join(c.skills||[],db.skills,x=>x.name);
  db.projects=join(c.projects||[],db.projects,x=>x.name);
  db.library=join(c.library||[],db.library,x=>x.agent+"|"+x.task);
  if(c.apiKeys&&typeof c.apiKeys==="object"){
    for(const k of ["gemini","glm","openai","tavily"]){
      if(Array.isArray(c.apiKeys[k])){
        const merged=[...new Set([...(db.apiKeys[k]||[]).filter(Boolean),...c.apiKeys[k].filter(Boolean)])];
        db.apiKeys[k]=merged.length?merged:[""];
      }
    }
  }
  if(Array.isArray(c.chatSessions)&&c.chatSessions.length){
    db.chatSessions=join(c.chatSessions,db.chatSessions,x=>x.id);
    db.activeChatId=c.activeChatId||db.chatSessions[0].id;
  }
  db.facts={...c.facts,...db.facts};
  db.diary={...c.diary,...db.diary};
  pack();
  renderKeyInputs();
}
$("login").onclick=()=>work(async()=>{
  $("cloud").textContent="Jud raha hai...";session=null;
  try{
    await auth("password",{email:$("mail").value.trim(),password:$("pass").value});
    const rows=await (await rest("brain?select=data")).json();
    if(rows.length){
      merge(rows[0].data);
      if(!getKeys("gemini").length&&rows[0].data.gemini){
        db.apiKeys.gemini=[rows[0].data.gemini];
        renderKeyInputs();
      }
      if(!$("repo").value)$("repo").value=rows[0].data.repo||"";
      if(!$("token").value)$("token").value=rows[0].data.gh_token||"";
    }
    await upload();
    try{
      localStorage.setItem("mm-url",base());
      localStorage.setItem("mm-key",$("skey").value.trim());
      localStorage.setItem("mm-mail",$("mail").value.trim());
      localStorage.setItem("mm-repo",activeRepo());
    }catch(e){}
    $("pass").value="";updateRepoBadge();store();list();projects();renderChat();$("project").onchange();
  }catch(e){session=null;$("cloud").textContent="⚠️ "+e.message}
});
try{$("mail").value=localStorage.getItem("mm-mail")||""}catch(e){}
$("lock").hidden=!($("surl").value&&$("skey").value&&$("mail").value);
$("open").onclick=async()=>{
  $("pass").value=$("lpass").value;$("open").disabled=true;$("lmsg").textContent="Khul raha hai...";
  await $("login").onclick();
  $("open").disabled=false;
  if(session){$("lock").hidden=true;$("lpass").value=""}else $("lmsg").textContent=$("cloud").textContent;
};
$("lpass").onkeydown=e=>{if(e.key==="Enter")$("open").click()};
$("skip").onclick=()=>$("lock").hidden=true;
list();projects();renderChat();showCount();
