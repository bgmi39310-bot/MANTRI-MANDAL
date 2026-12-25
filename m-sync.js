// Cloud Sync (Supabase)
let session=null,timer,sending=Promise.resolve();
let synced=false;                 // cloud ka data aane se pehle upload nahi (warna purana data cloud par chadh jata)
try{
  $("surl").value=localStorage.getItem("mm-url")||"";
  $("skey").value=localStorage.getItem("mm-key")||"";
  $("repo").value=localStorage.getItem("mm-repo")||"";
  $("token").value=localStorage.getItem("mm-gh-token")||"";   // token sirf is device mein rehta hai
}catch(e){}
updateRepoBadge();

$("repo").onchange=()=>{try{localStorage.setItem("mm-repo",$("repo").value.trim())}catch(e){};updateRepoBadge();push()};
$("token").oninput=()=>{try{localStorage.setItem("mm-gh-token",$("token").value.trim())}catch(e){}};

const base=()=>$("surl").value.trim().replace(/\/(rest\/v1)?\/*$/,"");
async function auth(type,body){
  const r=await fetch(base()+"/auth/v1/token?grant_type="+type,{method:"POST",headers:{apikey:$("skey").value.trim(),"Content-Type":"application/json"},body:JSON.stringify(body)});
  const d=await r.json();if(!r.ok){if(type==="refresh_token"&&/invalid|expired|not.?found|revoked|already/i.test(String(d.error_description||d.msg||d.error||"")))try{localStorage.removeItem("mm-rt")}catch(e){}throw new Error(d.error_description||d.msg||"Login fail")}
  session=d;try{if(d.refresh_token)localStorage.setItem("mm-rt",d.refresh_token)}catch(e){}   // sirf is phone mein: dobara password na poochhe
}
async function rest(path,opt={},again=true){
  const r=await fetch(base()+"/rest/v1/"+path,{...opt,cache:"no-store",headers:{apikey:$("skey").value.trim(),Authorization:"Bearer "+session.access_token,"Content-Type":"application/json",...opt.headers}});
  if(r.status===401&&again){await auth("refresh_token",{refresh_token:session.refresh_token});return rest(path,opt,false)}
  if(!r.ok)throw new Error("Database error "+r.status+". SQL wala step dekhein.");
  return r;
}
async function upload(){
  // API keys aur GitHub token cloud mein NAHI jaate (sirf is device mein). Purani copy is save se mit jati hai.
  const {calls,apiKeys,...data}=db;
  await rest("brain?on_conflict=user_id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates"},body:JSON.stringify({user_id:session.user.id,data:{...data,repo:activeRepo()}})});
  const t=new Date().toLocaleTimeString();
  $("cloud").textContent="✅ Cloud mein save: "+t;
  $("chatSyncState").textContent="☁️ Synced ("+t+")";
}
function push(){
  if(!session||!synced)return;clearTimeout(timer);
  timer=setTimeout(sendNow,1000);
}
function sendNow(){
  sending=sending.then(upload).catch(e=>{$("cloud").textContent="⚠️ Cloud save nahi hua: "+e.message;$("chatSyncState").textContent="⚠️ Sync Error"});
}
function merge(c){
  const join=(a,b,key)=>[...new Map([...b,...a].map(x=>[key(x),x])).values()];
  // Jo is device par hataya gaya tha wo cloud se wapas na aaye (tombstone, 60 din tak yaad)
  const tm=new Map();
  for(const x of [...(c.tomb||[]),...(db.tomb||[])]){if(x&&x.k&&(!tm.has(x.k)||tm.get(x.k).t<x.t))tm.set(x.k,x)}
  const cut=Date.now()-60*864e5;
  db.tomb=[...tm.values()].filter(x=>x.t>cut).slice(-200);
  const gone=(type,key)=>db.tomb.some(x=>x.k===type+":"+key);
  db.agents=join(c.agents||[],db.agents,x=>x.name).map(a=>({...a,lessons:[...new Set([...a.lessons,...(db.agents.find(x=>x.name===a.name)?.lessons||[])])]}));
  {const keep=db.agents.filter(a=>!gone("agents",a.name));if(keep.length)db.agents=keep}
  db.skills=join(c.skills||[],db.skills,x=>x.name);
  db.projects=join(c.projects||[],db.projects,x=>x.name).filter(p=>!gone("projects",p.name));
  db.library=join(c.library||[],db.library,x=>x.agent+"|"+x.task);
  // Purani cloud copy se keys sirf tab lo jab is device par koi key nahi. Agla upload() cloud se unhe hata deta hai.
  if(c.apiKeys&&typeof c.apiKeys==="object"){
    for(const k of ["gemini","glm","openai","tavily"]){
      if(!getKeys(k).length&&Array.isArray(c.apiKeys[k])&&c.apiKeys[k].some(Boolean))db.apiKeys[k]=c.apiKeys[k].filter(Boolean);
    }
  }
  if(Array.isArray(c.chatSessions)&&c.chatSessions.length){
    {const all=join(c.chatSessions,db.chatSessions,x=>x.id),keep=all.filter(x=>!gone("chat",x.id));db.chatSessions=keep.length?keep:db.chatSessions}
    db.activeChatId=db.chatSessions.some(x=>x.id===c.activeChatId)?c.activeChatId:db.chatSessions[0].id;
  }
  db.facts={...c.facts,...db.facts};
  db.diary={...c.diary,...db.diary};
  pack();
  renderKeyInputs();
}
async function postLogin(){
    const rows=await (await rest("brain?select=data")).json();
    if(rows.length){
      merge(rows[0].data);
      if(!getKeys("gemini").length&&rows[0].data.gemini){
        db.apiKeys.gemini=[rows[0].data.gemini];
        renderKeyInputs();
      }
      if(!$("repo").value)$("repo").value=rows[0].data.repo||"";
      if(!$("token").value){$("token").value=rows[0].data.gh_token||"";try{if($("token").value)localStorage.setItem("mm-gh-token",$("token").value.trim())}catch(e){}}
    }
    synced=true;
    store();            // keys is device par pakki karo, phir cloud se purani copy hatao
    sendNow();          // upload peeche chalta rahe, app abhi khul jaye
    try{
      localStorage.setItem("mm-url",base());
      localStorage.setItem("mm-key",$("skey").value.trim());
      localStorage.setItem("mm-mail",$("mail").value.trim());
      localStorage.setItem("mm-repo",activeRepo());
    }catch(e){}
    $("pass").value="";updateRepoBadge();store();renderChat();
    if(!busy){list();projects();$("project").onchange()}   // kaam chal raha ho to beech mein kuch reset nahi
}
$("login").onclick=()=>work(async()=>{
  $("cloud").textContent="Jud raha hai...";session=null;synced=false;
  try{
    await auth("password",{email:$("mail").value.trim(),password:$("pass").value});
    await postLogin();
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
// Pichhli baar ka login yaad hai to bina password ke khol do (refresh token sirf is phone mein)
(async()=>{
  let rt="";try{rt=localStorage.getItem("mm-rt")||""}catch(e){}
  if(!rt||!$("surl").value||!$("skey").value||!$("mail").value)return;
  $("lock").hidden=true;$("chatSyncState").textContent="☁️ Sync ho raha hai...";   // data phone mein hai: app turant kholo, cloud peeche
  try{await auth("refresh_token",{refresh_token:rt});await postLogin()}
  catch(e){
    session=null;
    if(/Failed to fetch|NetworkError|Load failed/i.test(e.message)){$("chatSyncState").textContent="⚠️ Internet nahi: sync nahi hua"}
    else{$("chatSyncState").textContent="⚠️ Sync Error";$("lmsg").textContent="Dobara password daalo.";$("lock").hidden=false}
  }
})();
list();projects();renderChat();showCount();
