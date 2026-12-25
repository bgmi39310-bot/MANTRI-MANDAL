// Shared Build Runner
async function executeBuildTask(customTask){
  buildAnswer="";task=customTask||$("task").value.trim();agent=+$("agent").value;sabak="";code="";filesToPush=[];
  if(!task)return say("Kaam likhein.");
  $("log").textContent="";$("after").hidden=true;extra=[];
  if($("auto").checked){
    say("👑 Pradhan sabse sahi Mantri chun raha hai...");
    agent=await route(task);$("agent").value=agent;fill();
    say("👑 Kaam mila: "+db.agents[agent].name+(extra.length?" + "+extra.join(", "):""));
  }
  const mine=db.library.filter(x=>x.agent===db.agents[agent].name);
  const same=mine.find(x=>x.task.toLowerCase()===task.toLowerCase());
  if(same){
    code=same.code;
    filesToPush=[{path:(cur()?.name||"index").replace(/[^\p{L}\p{M}\p{N}-]+/gu,"-")+".html",content:code}];
    keep();$("after").hidden=false;say("📚 Ye kaam yaad hai (0 extra API call).");
    await runTest(code);
    if($("autogit").checked||/github|save|push/i.test(task))await pushFilesToGitHub(filesToPush);
    return true;
  }
  needKey();
  let prompt="Kaam: "+task;
  if($("big").checked){tabs[1].click();const plan=await ask("Tum Pradhan Mantri ho. Hinglish mein chhota plan aur jaanch-suchi do. Zyada se zyada 5 numbered kadam (1. 2. 3.) do, har kadam ke baad app chalti rahe.",task);say("👑 Plan:\n"+plan);$("yes").hidden=false;await new Promise(ok=>$("yes").onclick=ok);$("yes").hidden=true;prompt+="\nPlan: "+plan}
  const best=mine.sort((x,y)=>like(task,y.task)-like(task,x.task))[0];
  if(best&&like(task,best.task)>=.4){say("📚 Milta-julta purana code saath bhej raha hoon.");prompt+="\nPehle pasand kiya gaya code:\n"+best.code}
  if(!$("big").checked)return build(prompt);
  // Bada kaam: plan ke kadam ek-ek karke
  const steps=(prompt.split("\nPlan: ")[1]||"").split("\n").filter(l=>/^\s*\d+[.)]/.test(l)).slice(0,5);
  if(steps.length<2)return build(prompt);
  for(let i=0;i<steps.length;i++){
    say("📋 Kadam "+(i+1)+"/"+steps.length+": "+steps[i].trim());
    if(!await build(prompt+"\nAbhi sirf ye kadam karo: "+steps[i],i===steps.length-1))return false;
  }
  return true;
}

$("run").onclick=()=>work(()=>executeBuildTask());

$("change").onclick=()=>work(async()=>{
  const want=$("fix").value.trim();if(!want)return say("Badlav likhein.");
  needKey();sabak="";
  await build("Kaam: "+task+"\nUser ka badlav: "+want);
  $("fix").value="";
});

$("good").onclick=()=>{
  if(busy||!code)return;
  const a=db.agents[agent];
  db.library=db.library.filter(x=>x.agent!==a.name||x.task!==task);
  db.library.push({agent:a.name,task,code});db.library=db.library.slice(-30);
  if(sabak&&!a.lessons.includes(sabak))a.lessons.push(sabak);
  store();list(agent);say(canSave?"📚 Yaad rakh liya.":"Is browser mein save nahi ho sakta.");
};

$("agent").onchange=fill;
$("new").onclick=()=>{db.agents.push({name:"Naya Mantri",role:"",lessons:[]});untomb("agents","Naya Mantri");list(db.agents.length-1)};
$("save").onclick=()=>{if(busy)return;const i=+$("agent").value,a=db.agents[i],n=$("name").value.trim()||a.name;db.library.forEach(x=>{if(x.agent===a.name)x.agent=n});a.name=n;untomb("agents",n);a.role=$("role").value;a.lessons=$("lessons").value.split("\n").filter(s=>s.trim());store();list(i);say("Agent save ho gaya.")};
let sure=false;
$("del").onclick=()=>{if(busy||db.agents.length<2)return;if(!sure){sure=true;$("del").textContent="Pakka? Phir dabayein";setTimeout(()=>{sure=false;$("del").textContent="Hatao"},3000);return}sure=false;$("del").textContent="Hatao";tomb("agents",db.agents[$("agent").value].name);db.agents.splice($("agent").value,1);$("after").hidden=true;code="";store();list()};

function download(name,text){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text]));a.download=name;a.click()}
$("copy").onclick=async()=>{
  try{await navigator.clipboard.writeText(code);$("copy").textContent="✅ Copy ho gaya"}
  catch(e){$("copy").textContent="⚠️ Copy nahi hua, download karein"}
  setTimeout(()=>$("copy").textContent="📋 Copy",2000);
};
$("dl").onclick=()=>download("project.html",code);
$("export").onclick=()=>download("mantrimandal-backup.json",JSON.stringify({...db,apiKeys:undefined}));
$("import").onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());if(!d.agents?.length||!d.library)throw 0;db={...d,calls:d.calls||{},apiKeys:db.apiKeys};norm();pack();renderKeyInputs();projects();renderChat();canSave=true;store();list();say("Backup wapas aa gaya.")}catch(x){say("Ye sahi backup file nahi hai.")}};

const cur=()=>db.projects[$("project").value];
function projects(sel=""){$("project").replaceChildren(new Option("Bina project",""),...db.projects.map((p,i)=>new Option("📁 "+p.name,i)));$("project").value=sel}
function keep(){const p=cur();if(!p||p.code===code)return;if(p.code)p.old=[...p.old,p.code].slice(-5);p.code=code;p.task=task;store()}
function show(){$("after").hidden=$("view").hidden=!code;if(code)runTest(code)}

const tabs=[...document.querySelectorAll("nav button")];
tabs.forEach((b,n)=>b.onclick=()=>{
  tabs.forEach(x=>x.classList.toggle("on",x===b));
  document.querySelectorAll("[data-tab]").forEach(d=>d.hidden=+d.dataset.tab!==n);
  if(n===2&&$("token").value.trim()&&$("ghRepoList").options.length<=1)loadAllRepos().catch(e=>say(e.message));
});

$("project").onchange=()=>{const p=cur();code=p?.code||"";task=p?.task||p?.name||"";filesToPush=code?[{path:(p.name||"index")+".html",content:code}]:[];agent=+$("agent").value;sabak="";$("log").textContent="";show()};
$("padd").onclick=()=>{const n=$("pname").value.trim();if(busy||!n)return;db.projects.push({name:n,code:"",old:[]});untomb("projects",n);store();projects(db.projects.length-1);$("project").onchange();$("pname").value="";tabs[1].click()};
let psure=0;
$("pdel").onclick=()=>{if(!cur())return say("Pehle project chunein.");if(Date.now()-psure>3000){psure=Date.now();$("pdel").textContent="Pakka? Phir dabayein";setTimeout(()=>{psure=Date.now();$("pdel").textContent="Hatao"},3000);return}tomb("projects",cur().name);db.projects.splice($("project").value,1);store();projects();$("project").onchange()};
$("undo").onclick=()=>{const p=cur();if(!p?.old.length)return say("Undo ke liye project chunein.");code=p.code=p.old.pop();store();show()};
$("size").onclick=()=>$("view").classList.toggle("phone");
$("sadd").onclick=()=>{
  const n=$("sname").value.trim(),t=$("stext").value.trim();
  if(!n||!t)return;
  saveSkillToBrain(n,t);
  $("sname").value=$("stext").value="";
  alert("✅ Skill '"+n+"' save hokar Supabase Database mein sync ho gayi!");
};
$("save").addEventListener("click",()=>{if(busy)return;db.agents[$("agent").value].skills=[...document.querySelectorAll("#ticks input:checked")].map(c=>c.value);store()},true);
$("mic").onclick=()=>{const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R)return say("Is browser mein voice input nahi hai.");const r=new R();r.lang="hi-IN";r.onresult=e=>$("task").value+=" "+e.results[0][0].transcript;r.onerror=()=>say("Awaaz nahi sun paya.");r.start()};
$("push").onclick=()=>work(async()=>{
  if(!filesToPush.length&&code)filesToPush=[{path:"projects/"+(cur()?.name||"project").replace(/[^\p{L}\p{M}\p{N}-]+/gu,"-")+".html",content:code}];
  if(!filesToPush.length)return say("Bhejne ke liye koi file nahi hai.");
  await pushFilesToGitHub(filesToPush);
});

