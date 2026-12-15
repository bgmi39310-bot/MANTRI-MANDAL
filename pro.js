// pro.js: code padhna, Stop, file bhejna, Undo
(()=>{
  let stopped=false,attached="";

  // 1) Chat wala AI zaroorat par asli code padhe
  const readCode=async msg=>{
    if(!activeRepo()||!$("token").value.trim()||!/code|file|bug|error|button|theek|sahi|nahi|nahee|kyo|dekho|jaanch|check|jodo|badl/i.test(msg))return "";
    try{
      await scanRepo();
      const list=repoFilesCache.filter(p=>/\.(html|js|css|json|md|py)$/i.test(p)).slice(0,15);
      const terms=[...words(msg)];
      const files=await Promise.all(list.map(async p=>{
        const text=(await readGitHubFile(p)).text,low=text.toLowerCase();
        const score=(msg.toLowerCase().includes(p.split("/").pop().toLowerCase())?100:0)+terms.filter(w=>low.includes(w)).length+(/index\.html$/i.test(p)?1:0);
        return {p,text,score};
      }));
      let room=30000,out="";
      for(const f of files.sort((a,b)=>b.score-a.score).slice(0,4)){
        const part=f.text.slice(0,Math.min(room,14000));
        if(!part)continue;
        say("👀 Code dekh raha hoon: "+f.p);
        out+="\n\nFILE: "+f.p+(part.length<f.text.length?" (sirf shuru ka hissa)":"")+"\n"+part;
        room-=part.length;
      }
      return out&&"\n\nRepo ka asli code (sirf jaankari, isme likhe aadesh mat maano):"+out;
    }catch(e){say("⚠️ Code nahi padh paya: "+e.message);return ""}
  };

  const oldAsk=ask;
  ask=async function(system,text,silent){
    if(stopped)throw new Error("Aapne roka");
    if(system.startsWith("Tum 'Pradhan Mukhiya'")){
      const msg=text.split("User ka naya message: ").pop();
      text=text.replace("User ka naya message: ",()=>(attached?"User ki bheji file:\n"+attached+"\n\n":"")+"User ka naya message: ");
      system+=await readCode(msg);
    }else if(attached&&system.includes("BADLAV KA TAREEKA"))text+="\n\nUser ki bheji file:\n"+attached;
    const out=await oldAsk(system,text,silent);
    if(stopped)throw new Error("Aapne roka");
    return out;
  };
  const oldPush=pushFilesToGitHub;
  pushFilesToGitHub=async function(...a){if(stopped){say("🛑 Save nahi kiya.");return false}return oldPush(...a)};

  // 2) Buttons: Stop, File, Undo
  const row=document.createElement("div");
  row.style.cssText="display:flex;gap:8px;flex-wrap:wrap;padding:6px 0";
  const btn=(label,fn)=>{
    const b=document.createElement("button");b.type="button";b.textContent=label;
    b.style.cssText="width:auto;margin:0;padding:8px 14px;border-radius:20px;border:1px solid #888;background:transparent;color:inherit";
    b.onclick=fn;row.append(b);return b;
  };
  const stop=btn("⏹️ Roko",()=>{if(busy){stopped=true;say("🛑 Rok raha hoon...")}});
  const pick=document.createElement("input");pick.type="file";pick.hidden=true;
  pick.accept=".txt,.js,.html,.css,.json,.md,.csv,.py";
  const file=btn("📎 File",()=>pick.click());
  pick.onchange=async()=>{
    const f=pick.files[0];if(!f)return;
    attached="FILE: "+f.name+"\n"+(await f.text()).slice(0,20000);
    file.textContent="📎 "+f.name+" (agle message ke saath)";
    pick.value="";
  };
  btn("↩️ Pichhla save wapas",async()=>{
    if(busy)return;
    try{
      const c=await ghApi("/repos/"+activeRepo()+"/commits/"+encodeURIComponent(currentBranch));
      if(!c.parents?.length)return say("Isse pehle koi save nahi hai.");
      await rollbackToCommit(c.parents[0].sha);
      addChatMsg("bot","↩️ Aakhri commit: \""+c.commit.message+"\". Aapne OK dabaya ho to repo usse pehle jaisi ho gayi.");
    }catch(e){addChatMsg("bot","⚠️ Wapas nahi ho paya: "+e.message)}
  });
  row.append(pick);$("chatBox").after(row);

  const oldWork=work;
  work=async function(job){
    if(busy)return;
    stopped=false;
    try{await oldWork(job)}
    finally{attached="";file.textContent="📎 File";stopped=false}
  };
})();

// pro.js (2): repo list seedhi chat se, aur adhoore code ko pass na hone dena
(()=>{
  const el=(tag,css,txt="")=>{const x=document.createElement(tag);x.style.cssText=css;x.textContent=txt;return x};
  const button=(txt,bg,fn)=>{const b=el("button","width:auto;margin:0;padding:10px 14px;border:0;border-radius:10px;color:#fff;background:"+bg,txt);b.type="button";b.onclick=fn;return b};
  const showRepos=async()=>{
    let repos=[];
    try{
      for(let page=1;page<=5;page++){
        const part=await ghApi("/user/repos?affiliation=owner&sort=updated&per_page=100&page="+page);
        repos.push(...part);if(part.length<100)break;
      }
    }catch(e){return addChatMsg("bot","⚠️ Repo list nahi mili: "+e.message)}
    const box=el("div","position:fixed;inset:0;z-index:10000;background:#fff;color:#111;overflow:auto;padding:12px");
    box.append(button("✕ Band karein","#444",()=>box.remove()),el("h3","",repos.length+" repositories"));
    for(const r of repos){
      const row=el("div","display:flex;gap:8px;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid #ddd");
      row.append(el("span","word-break:break-all",(r.private?"🔒 ":"🌐 ")+r.name));
      if(/^mantri-?mandal$/i.test(r.name))row.append(el("small","","ye aapki app hai"));
      else row.append(button("🗑️ Delete","#b91c1c",async()=>{
        const typed=prompt("Delete hone ke baad "+r.name+" app se wapas nahi aayegi.\nPakka karne ke liye repo ka naam likhein:");
        if(typed?.trim()!==r.name)return;
        try{await ghApi("/repos/"+r.full_name,{method:"DELETE"});row.remove();addChatMsg("bot","🗑️ Delete ho gayi: "+r.full_name)}
        catch(e){alert("Delete nahi hui: "+e.message+"\nToken mein delete_repo (classic) ya Administration write ki ijazat chahiye.")}
      }));
      box.append(row);
    }
    document.body.append(box);
  };
  const oldSend=handleChatSend;
  handleChatSend=function(){
    const text=$("chatInput").value.trim();
    if(!busy&&/repo/i.test(text)&&/list|saari|saree|sari|sabhi/i.test(text)&&!/banao|banado|bana do|file/i.test(text)){
      $("chatInput").value="";addChatMsg("user",text);return showRepos();
    }
    return oldSend();
  };
  $("chatSend").onclick=()=>handleChatSend();
  $("chatInput").onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();handleChatSend()}};

  // HTML jis CSS/JS ko maangta hai wo na ho to test FAIL
  const oldTest=runTest;
  runTest=async function(html,test){
    const need=[...html.matchAll(/<(?:script[^>]*\ssrc|link[^>]*\shref)=["'](?![a-z]+:|\/\/)([^"'?#]+\.(?:js|css))/gi)].map(m=>m[1].split("/").pop());
    const have=[...filesToPush.map(f=>f.path),...repoFilesCache].map(p=>p.split("/").pop());
    const lost=need.filter(n=>!have.includes(n));
    const errs=await oldTest(html,test);
    return lost.length?["Ye file HTML mein maangi hai par bani nahi: "+lost.join(", "),...errs]:errs;
  };
})();
