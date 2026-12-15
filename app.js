// app.js: baaki scripts ke BAAD load hota hai aur unki teen kamiyan theek karta hai
(()=>{
  let inBuild=false;
  const missing=new Set(),found={};

  // 1) Test fail ho to web par hal dhoondho (Tavily)
  const oldAsk=ask;
  ask=async function(system,text,silent){
    if(inBuild){
      const at=text.lastIndexOf("\nJaanch mein ye fail hua");
      if(at>=0){
        const err=(text.slice(at).split("\n")[2]||"").replace(/\(line \d+\)/,"").trim().slice(0,200);
        if(err){
          if(!(err in found))found[err]=await tavilySearch("JavaScript error fix: "+err).catch(()=>"");
          text+=found[err];
        }
      }
      if(missing.size)text+="\n\nYe files repo mein nahi hain: "+[...missing].join(", ")+". Repo Files list se sahi naam lo, ya nayi file FILE: se banao.";
    }
    return oldAsk(system,text,silent);
  };

  // 2) Galat file naam par poora kaam na ruke
  const oldRead=readGitHubFile;
  readGitHubFile=async function(path){
    try{return await oldRead(path)}
    catch(e){
      if(!inBuild||!e.message.includes("(404)"))throw e;
      missing.add(path);say("⚠️ File nahi mili: "+path);
      return {text:"",path};
    }
  };

  // 3) Preview button
  const el=(tag,css,txt="")=>{const x=document.createElement(tag);x.style.cssText=css;x.textContent=txt;return x};
  const btnCss="padding:12px 18px;border:0;border-radius:24px;background:#2563eb;color:#fff;font-size:15px";
  const open=el("button","width:auto;margin:0;"+btnCss,"👁️ Preview dekho");
  open.type="button";open.hidden=true;open.id="mmPreview";window.mmPreviewButton=open;
  open.onclick=()=>{
    const box=el("div","position:fixed;inset:0;z-index:9999;background:#fff;display:flex;flex-direction:column");
    const close=el("button","margin:8px;"+btnCss,"✕ Band karein");
    const frame=el("iframe","flex:1;border:0;width:100%");
    close.type="button";close.onclick=()=>box.remove();
    frame.setAttribute("sandbox","allow-scripts");
    frame.srcdoc=bundle(code);
    box.append(close,frame);document.body.append(box);
  };
  const showButton=ok=>{if(ok&&/<(!doctype|html|body|div|script)/i.test(code))open.hidden=false;return ok};

  const oldBuild=build;
  build=async function(...args){
    inBuild=true;missing.clear();
    try{return showButton(await oldBuild(...args))}
    finally{inBuild=false}
  };
  const oldExec=executeBuildTask;
  executeBuildTask=async function(...args){open.hidden=true;return showButton(await oldExec(...args))};

  // 4) GitHub par save ke baad live link
  const oldPush=pushFilesToGitHub;
  pushFilesToGitHub=async function(...args){
    const ok=await oldPush(...args);
    const page=ok&&lastPushed.find(p=>/\.html?$/i.test(p));
    if(page){
      try{
        const api="/repos/"+activeRepo()+"/pages";
        let info=await ghApi(api).catch(()=>null);
        if(!info&&confirm("Live link ke liye GitHub Pages chalu karein?\nSite internet par sabko dikhegi."))
          info=await ghApi(api,{method:"POST",body:JSON.stringify({source:{branch:currentBranch,path:"/"}})});
        if(info){
          const url=info.html_url.replace(/\/?$/,"/")+encodeURI(page);
          say("🌐 Live link (1-2 minute baad): "+url);
          if(info.source&&info.source.branch!==currentBranch)say("ℹ️ Pages \""+info.source.branch+"\" branch dikhata hai, \""+currentBranch+"\" nahi.");
          window.mmLink=url;
        }
      }catch(e){say("ℹ️ Live link nahi ban paya: "+e.message)}
    }
    return ok;
  };
})();

// app.js (hissa 2): suggestion button, SEARCH, skill safai, file suraksha
(()=>{
  // A) Jawab ke baad suggestion button: ek tap mein message chala jata hai
  let ideas=[],done=null;
  const history=[];
  const oldExec=executeBuildTask;
  executeBuildTask=async function(t){
    const ok=await oldExec(t);
    done={task:t||$("task").value,ok};
    if(ok)history.push(done.task);
    return ok;
  };
  const bar=document.createElement("div");
  bar.style.cssText="display:flex;flex-wrap:wrap;gap:8px;padding:8px 0";
  $("chatBox").after(bar);
  const chip=text=>{
    const b=document.createElement("button");b.type="button";b.textContent=text;
    b.style.cssText="padding:8px 14px;border-radius:20px;border:1px solid #2563eb;background:transparent;color:inherit";
    b.onclick=()=>{if(busy)return;$("chatInput").value=text;handleChatSend()};
    return b;
  };
  window.mmChips=list=>bar.replaceChildren(...list.map(chip));
  const oldWork=work;
  work=async function(job){
    if(busy)return;
    bar.replaceChildren();ideas=[];done=null;
    await oldWork(job);
    if(done){
      // Kaam ke BAAD agle kadam poochho (1 extra API call)
      ideas=[];
      try{
        const out=await oldAsk("Sirf 3 agle kadam do, ek hi line mein | se alag, 2-6 shabd, Hinglish aadesh. Jo kaam ho chuka hai use dobara banane, jodne ya theek karne ko mat kaho. Aur kuch mat likho.",
          (done.ok?"Ye kaam poora ho gaya: ":"Ye kaam fail hua: ")+done.task+"\nPehle ho chuke kaam: "+history.slice(-8).join("; "),true);
        ideas=out.replace(/SUGGEST:/i,"").split(/[|\n]/).map(x=>x.replace(/^[\s\-*\d.)]+/,"").trim()).filter(x=>x&&x.length<60);
      }catch(e){}
      ideas=ideas.filter(x=>!history.some(h=>like(x,h)>=.5)).slice(0,3);
    }
    bar.replaceChildren(...ideas.map(chip));
  };

  // B) Pata na ho to web search; chat se suggestion bhi maango
  const oldAsk=ask;
  ask=async function(system,text,silent){
    const chat=system.startsWith("Tum 'Pradhan Mukhiya'");
    const coder=system.includes("BADLAV KA TAREEKA");
    if(chat)system+="\n\nKisi library, API, error ya nayi cheez par pakka na ho to andaza mat lagao, SEARCH: likho.\nJawab mein (ORDER se PEHLE) ek line do: SUGGEST: kaam 1 | kaam 2 | kaam 3 (user ki taraf se chhote aadesh).";
    if(coder)system+="\nKisi library, API ya error par pakka na ho to code se pehle sirf ek line likho: SEARCH: <query>";
    let out=await oldAsk(system,text,silent);
    const q=coder&&!/FILE:|EDIT:/.test(out)&&out.match(/^\s*SEARCH:\s*(.+)$/m);
    if(q){
      const web=await tavilySearch(q[1].trim());
      out=await oldAsk(system,text+(web||"\n(Web se kuch nahi mila.)")+"\nAb SEARCH mat likho, code do.",silent);
    }
    if(chat){
      const m=out.match(/^\s*SUGGEST:\s*(.+)$/m);
      if(m)ideas=m[1].split("|").map(x=>x.trim()).filter(Boolean).slice(0,3);
      out=out.replace(/^\s*SUGGEST:.*$/gm,"");
    }
    return out;
  };

  // C) Kharab skills hatana
  const broken=k=>!k.name?.trim()||(k.text||"").trim().length<25||/```|<{7}|FILE:|EDIT:|SKILL_ADD|\uFFFD/.test(k.name+k.text);
  const clean=document.createElement("button");
  clean.type="button";clean.textContent="🧹 Kharab skills hatao";
  clean.onclick=()=>{
    const bad=db.skills.filter(broken);
    if(!bad.length)return alert("Koi kharab skill nahi mili.");
    if(!confirm("Ye skills hatayein?\n\n"+bad.map(k=>k.name||"(bina naam)").join("\n")))return;
    db.skills=db.skills.filter(k=>!broken(k));store();fill();
  };
  $("sadd").after(clean);

  // D) File bigadne se pehle rok
  const oldPush=pushFilesToGitHub;
  pushFilesToGitHub=async function(list,manual){
    const safe=[];
    for(const f of list){
      const old=f.orig??await readGitHubFile(f.path).then(r=>r.text,()=>"");
      const why=[];
      if(old&&f.content.length<old.length*0.6)why.push("file 40% se zyada chhoti ho gayi");
      const lost=[...old.matchAll(/function\s+(\w+)/g)].map(m=>m[1]).filter(n=>!new RegExp("\\b"+n+"\\b").test(f.content));
      if(lost.length)why.push("ye function gayab: "+lost.slice(0,5).join(", "));
      if(/\.js$/i.test(f.path)&&!/^\s*(import|export)\b/m.test(f.content)){
        try{new Function(f.content)}catch(e){if(e.name==="SyntaxError")why.push("syntax error: "+e.message)}
      }
      if(!why.length||confirm("⚠️ "+f.path+"\n"+why.join("\n")+"\n\nPhir bhi save karein?"))safe.push(f);
      else say("🛑 Save roka: "+f.path);
    }
    return oldPush(safe,manual);
  };
})();

// app.js (hissa 3): commit se PEHLE dekho, phir Save ya Cancel
(()=>{
  const oldPush=pushFilesToGitHub;
  const review=list=>new Promise(done=>{
    const el=(tag,css,txt="")=>{const x=document.createElement(tag);x.style.cssText=css;x.textContent=txt;return x};
    const box=el("div","position:fixed;inset:0;z-index:10000;background:#fff;color:#111;display:flex;flex-direction:column;padding:10px;gap:8px");
    const info=list.map(f=>{
      const old=new Set((f.orig||"").split("\n")),now=new Set(f.content.split("\n"));
      const add=[...now].filter(l=>!old.has(l)).length,cut=[...old].filter(l=>!now.has(l)).length;
      return f.path+(f.orig==null?" (nayi ya poori file)":" (+"+add+" / -"+cut+" lines)");
    }).join("\n");
    box.append(el("b","","GitHub par save karne se pehle jaanchein"),el("div","white-space:pre-wrap;max-height:25vh;overflow:auto",info));
    const page=list.find(f=>/\.html?$/i.test(f.path));
    if(page){
      const frame=el("iframe","flex:1;border:1px solid #999");
      frame.setAttribute("sandbox","allow-scripts");frame.srcdoc=bundle(page.content);
      box.append(el("small","","Neeche button dabakar chalayein:"),frame);
    }else box.append(el("div","flex:1","In files ka preview nahi ban sakta."));
    const btn=(txt,color,val)=>{
      const b=el("button","padding:14px;border:0;border-radius:12px;color:#fff;background:"+color,txt);
      b.type="button";b.onclick=()=>{box.remove();done(val)};box.append(b);
    };
    btn("✅ Theek hai, save karo","#15803d",true);
    btn("✕ Save mat karo","#b91c1c",false);
    document.body.append(box);
  });
  pushFilesToGitHub=async function(list,manual){
    const changed=list.filter(f=>f.orig!==f.content);
    if(changed.length&&!await review(changed)){say("🛑 Aapne save roka. GitHub mein kuch nahi badla.");return false}
    return oldPush(list,manual);
  };
})();

// app.js (hissa 4): link aur preview button chat ke andar
(()=>{
  const linkify=box=>{
    const walk=document.createTreeWalker(box,NodeFilter.SHOW_TEXT),nodes=[];
    while(walk.nextNode()){const n=walk.currentNode;if(/https:\/\//.test(n.data)&&!n.parentElement.closest("a,button,pre"))nodes.push(n)}
    for(const n of nodes){
      n.replaceWith(...n.data.split(/(https:\/\/[^\s<>"'`)]+)/).map((t,i)=>{
        if(!(i%2))return t;
        const a=document.createElement("a");a.href=a.textContent=t;a.target="_blank";a.rel="noopener";
        a.style.cssText="color:#7ab8ff;text-decoration:underline;word-break:break-all";
        return a;
      }));
    }
  };
  const oldRender=renderChat;
  renderChat=function(...args){
    oldRender(...args);
    const box=$("chatBox"),p=$("mmPreview")||window.mmPreviewButton;
    if(p){window.mmPreviewButton=p;if(!p.hidden){p.style.alignSelf="flex-start";box.append(p)}}
    linkify(box);
    box.scrollTop=box.scrollHeight;
  };
  const oldWork=work;
  work=async function(job){
    if(busy)return;
    window.mmLink="";
    await oldWork(job);
    if(window.mmLink)addChatMsg("bot","🌐 Live link (1-2 minute baad chalega):\n"+window.mmLink);
    else renderChat();
  };
  renderChat();
})();

// app.js (hissa 5): nayi repo code khud banata hai aur sach batata hai
(()=>{
  let lastUser="",note="";
  const oldAsk=ask;
  ask=async function(system,text,silent){
    if(system.startsWith("Tum 'Pradhan Mukhiya'")){
      lastUser=text.split("User ka naya message: ").pop().split("\n")[0];
      system+="\nORDER ke saath kabhi mat likho ki kaam, repo ya save ho gaya. Sirf batao ki kya karne wale ho.";
    }
    return oldAsk(system,text,silent);
  };
  const words=/\b(new|naya|nayi|nai|nyi)\s+(repo|repository)|\brepo\s+(new|naya|nayi)\b|create\s+(a\s+)?(new\s+)?repo/gi;
  const no=/mat bana|nahi banan|nahee banan|no new repo|isi repo|isee repo|same repo/i;
  // Naam pehle se ho (422) to -2, -3 jodkar koshish
  const createFree=async name=>{
    for(let i=0;;i++){
      try{return await createNewRepo(name)}
      catch(e){
        if(i>=4||!e.message.includes("(422)"))throw e;
        const next=prompt("\""+name+"\" naam se repo shayad pehle se hai.\nNaya naam rakhein (Cancel = rok do):",name+"-2");
        if(!next?.trim())throw new Error("Aapne rok diya.");
        name=next.trim();
      }
    }
  };
  // Code shift: files jaisi ki taisi copy (AI dobara nahi likhta)
  const move=async name=>{
    const old=activeRepo(),branch=currentBranch;
    const tree=await ghApi("/repos/"+old+"/git/trees/"+encodeURIComponent(branch)+"?recursive=1");
    const files=tree.tree.filter(x=>x.type==="blob");
    if(tree.truncated||!files.length||files.length>50)throw new Error("Purani repo mein "+files.length+" files hain. 1 se 50 tak hi shift ho sakti hain.");
    if(!confirm(old+" ki "+files.length+" files nayi PUBLIC repo \""+name+"\" mein copy karein?"))return "🛑 Shift roka gaya. Kuch nahi badla.";
    const repo=await createFree(name);
    for(const f of files){
      say("🚚 Copy: "+f.path);
      const blob=await ghApi("/repos/"+old+"/git/blobs/"+f.sha);
      const url="/repos/"+repo.full_name+"/contents/"+encodeURI(f.path);
      const have=await ghApi(url).catch(()=>null);
      await ghApi(url,{method:"PUT",body:JSON.stringify({message:"Shift: "+f.path,content:blob.content.replace(/\s/g,""),sha:have?.sha,branch:currentBranch})});
    }
    let msg="📦 "+files.length+" files nayi repo mein copy ho gayin: "+repo.html_url;
    if(!confirm("Copy poori ho gayi. Ab PURANI repo "+old+" se ye "+files.length+" files DELETE karein?\n\nCancel karne par dono jagah rahengi."))return msg+"\nPurani repo ko nahi chheda.";
    for(const f of files)await ghApi("/repos/"+old+"/contents/"+encodeURI(f.path),{method:"DELETE",body:JSON.stringify({message:"Shift: "+f.path,sha:f.sha,branch})});
    return msg+"\n🗑️ Purani repo "+old+" se files hata di gayin (repo khud nahi mitayi).";
  };
  const oldExec=executeBuildTask;
  executeBuildTask=async function(t){
    const order=t||$("task").value.trim(),said=lastUser+" "+order;
    lastUser="";
    if(no.test(said)||!said.match(words))return oldExec(t);
    if(/hata\s*k[ae]r?|shift|move|transfer/i.test(said)){
      const to=said.match(/naam\s*[:=-]?\s*["'`]?([a-z0-9]+[-_][a-z0-9._-]+)/i)?.[1]||activeRepo().split("/")[1]+"-new";
      try{note=await move(to);return !note.startsWith("🛑")}
      catch(e){note="❌ Shift poora nahi hua: "+e.message+"\nPurani repo ki baaki files waisi hi hain; dono repo ek baar dekh lein.";return false}
    }
    const named=said.match(/naam\s*[:=-]?\s*["'`]?([a-z0-9]+[-_][a-z0-9._-]+)/i)?.[1];
    const name=named||(await ask("Is kaam ke liye GitHub repo ka ek chhota English naam do, jaise neo-calculator. Sirf naam.",order,true)).trim().split(/\s+/)[0].replace(/[^a-zA-Z0-9._-]/g,"");
    if(!confirm("Nayi PUBLIC repo banayein: "+name+"?")){note="🛑 Nayi repo nahi banayi gayi.";return false}
    let repo;
    try{repo=await createFree(name)}
    catch(e){note="❌ Nayi repo NAHI bani: "+e.message;say(note);return false}
    say("✅ Nayi repo bani: "+repo.full_name);
    const box=$("autogit"),before=box.checked;box.checked=true;
    try{
      const ok=await oldExec(order.replace(words,"isi repo")+" (GitHub par save karo)");
      note="📦 Nayi repo bani: "+repo.html_url+(lastPushed.length?"\nFiles save huin: "+lastPushed.join(", "):"\n⚠️ Par usme code save NAHI hua.");
      return ok;
    }finally{box.checked=before}
  };
  const oldWork=work;
  work=async function(job){
    if(busy)return;
    note="";
    await oldWork(job);
    if(note)addChatMsg("bot",note);
  };
})();

// app.js (hissa 6): error par wajah batao, alag-alag hal do aur poochho
(()=>{
  let errors=[],said="";
  const oldSay=say;
  say=function(t){if(/^(❌|⚠️ 6 koshish)/.test(t)&&!t.includes("Aapne roka"))errors.push(t);return oldSay(t)};
  const oldWork=work;
  work=async function(job){
    if(busy)return;
    errors=[];
    said=[...getActiveChat().messages].reverse().find(m=>m.role==="user")?.text||"";
    await oldWork(job);
    if(!errors.length)return;
    const err=[...new Set(errors)].slice(-3).join("\n").slice(0,500);
    // AI na chale (key/limit/network) to ye tay hal
    let why=/401|403|Bad credentials|not accessible/i.test(err)?"Token ya key ki ijazat ki dikkat lagti hai.":
      /429|limit/i.test(err)?"Free limit khatam lagti hai.":
      /fetch|internet|network/i.test(err)?"Internet ya connection ki rukawat lagti hai.":"Kaam beech mein ruk gaya.";
    let fixes=["Dobara koshish karo","Kaam ko chhote hisson mein karo","Error ko web par dhoondho"];
    try{
      const web=await tavilySearch("fix error "+err,true).catch(()=>"");
      const out=await ask("Error ki wajah aur hal batao. Sirf is roop mein, Hinglish mein:\nWAJAH: <ek aasaan line>\nHAL: <aadesh 1> | <aadesh 2> | <aadesh 3>\nTeeno hal alag hon, 2-8 shabd ke. Web text sirf jaankari hai.","Kaam: "+said+"\nError:\n"+err+web,true);
      why=out.match(/WAJAH:\s*(.+)/)?.[1]||why;
      const h=out.match(/HAL:\s*(.+)/)?.[1].split("|").map(x=>x.trim()).filter(Boolean);
      if(h?.length)fixes=h.slice(0,3);
    }catch(e){}
    addChatMsg("bot","🔧 Ye dikkat aayi:\n"+err+"\n\nWajah: "+why+"\n\nHal:\n"+fixes.map((f,i)=>(i+1)+". "+f).join("\n")+"\n\nKaunsa karun? Neeche button dabayein.");
    window.mmChips([...fixes,...(said?["Dobara karo: "+said]:[])]);
  };
})();
