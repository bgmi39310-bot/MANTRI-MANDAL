// --- MUKHIYA MULTI-CHAT SIDEBAR + LIVE STEP TRACKER ---
function getActiveChat(){
  let s=db.chatSessions.find(x=>x.id===db.activeChatId);
  if(!s){s=db.chatSessions[0];db.activeChatId=s.id;}
  return s;
}

function renderChatSessions(){
  const listEl=$("chatSessionList");
  listEl.innerHTML="";
  for(const s of db.chatSessions){
    const item=document.createElement("div");
    item.className="chat-session-item"+(s.id===db.activeChatId?" active":"");
    const titleSpan=document.createElement("span");
    titleSpan.className="chat-session-title";
    titleSpan.textContent=s.title+" ("+s.messages.length+")";
    titleSpan.onclick=()=>{
      db.activeChatId=s.id;
      $("chatsSidebar").classList.remove("open");
      store();
      renderChat();
    };
    const delBtn=document.createElement("button");
    delBtn.className="chat-del-mini";
    delBtn.title="Chat hatayein";
    delBtn.textContent="✕";
    delBtn.onclick=(e)=>{
      e.stopPropagation();
      if(db.chatSessions.length<=1){clearChatHistory();return;}
      if(confirm("Is chat ko delete karein?")){
        db.chatSessions=db.chatSessions.filter(x=>x.id!==s.id);
        if(db.activeChatId===s.id)db.activeChatId=db.chatSessions[0].id;
        store();
        renderChat();
      }
    };
    item.append(titleSpan,delBtn);
    listEl.append(item);
  }
}

function renderChat(){
  renderChatSessions();
  const s=getActiveChat();
  const box=$("chatBox");box.innerHTML="";
  if(!s.messages.length){
    const welcome=document.createElement("div");welcome.className="msg bot";
    welcome.textContent="Namaste! Main aapka Pradhan Mukhiya hoon 👑\nUpar ⋮ button se aap purani chats switch kar sakte hain ya nayi chat bana sakte hain.";
    box.append(welcome);return;
  }
  for(const m of s.messages){
    if(m.role==="steps"){
      const card=document.createElement("div");card.className="msg live-card";
      card.innerHTML='<div class="live-title"><span>📋 Kaam ki Live Report</span><span>✅ Done</span></div><div class="live-steps"></div>';
      const st=card.querySelector(".live-steps");
      for(const line of (m.steps||[])){const d=document.createElement("div");d.textContent=line;st.append(d);}
      box.append(card);
    }else{
      const div=document.createElement("div");
      div.className="msg "+(m.role==="user"?"user":"bot");
      div.textContent=m.text;
      const meta=document.createElement("span");meta.className="meta";meta.textContent=m.time||"";
      div.append(meta);
      box.append(div);
    }
  }
  box.scrollTop=box.scrollHeight;
}

function addChatMsg(role,text,steps=null){
  const s=getActiveChat();
  if(role==="user"&&s.messages.length===0){
    s.title=text.slice(0,26)+(text.length>26?"...":"");
  }
  const time=new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
  s.messages.push(steps?{role:"steps",steps,time}:{role,text,time});
  if(s.messages.length>100)s.messages=s.messages.slice(-100);
  store();
  renderChat();
}

function createNewChatSession(){
  const id="chat_"+Date.now();
  const num=db.chatSessions.length+1;
  db.chatSessions.unshift({id,title:"Nayi Chat #"+num,messages:[]});
  db.activeChatId=id;
  $("chatsSidebar").classList.remove("open");
  store();
  renderChat();
}

function clearChatHistory(silent=false){
  const s=getActiveChat();
  s.messages=[];
  store();
  renderChat();
  if(!silent)$("chatSyncState").textContent="🗑️ Chat saaf";
}

$("toggleSidebarBtn").onclick=()=>$("chatsSidebar").classList.toggle("open");
$("chatBox").onclick=()=>$("chatsSidebar").classList.remove("open");
$("closeSidebarBtn").onclick=()=>$("chatsSidebar").classList.remove("open");
$("newChatBtn").onclick=()=>{if(!busy)createNewChatSession()};
$("clearChatBtn").onclick=()=>{
  if(confirm("Kya aap is chat ki history delete karna chahte hain?"))clearChatHistory();
};

function startLiveCard(){
  activeLiveSteps=[];
  const card=document.createElement("div");
  card.className="msg live-card";
  card.innerHTML='<div class="live-title"><span>⚡ Mukhiya Live Action</span><span>⏳ Chal raha hai...</span></div><div class="live-steps"></div>';
  $("chatBox").append(card);
  $("chatBox").scrollTop=$("chatBox").scrollHeight;
  activeLiveCard=card;
}

function finishLiveCard(statusText="✅ Poora Hua"){
  if(!activeLiveCard)return;
  activeLiveCard.querySelector(".live-title span:last-child").textContent=statusText;
  const savedSteps=[...activeLiveSteps];
  activeLiveCard=null;
  activeLiveSteps=[];
  if(savedSteps.length)addChatMsg("steps","",savedSteps);
}

// --- LOCAL DIMAAG: tay kaam bina kisi API call ke ---
function calc(t){
  const k=t.replace(/\s/g,"").match(/\d+(\.\d+)?|[-+*/()]/g)||[];let i=0;
  const num=()=>{const x=k[i++];if(x==="-")return -num();if(x==="("){const v=sum();i++;return v}return parseFloat(x)};
  const mul=()=>{let v=num();while(k[i]==="*"||k[i]==="/")v=k[i++]==="*"?v*num():v/num();return v};
  const sum=()=>{let v=mul();while(k[i]==="+"||k[i]==="-")v=k[i++]==="+"?v+mul():v-mul();return v};
  const v=sum();return i===k.length&&Number.isFinite(v)?+v.toFixed(8):null;
}
const cleanQ=t=>t.toLowerCase().replace(/[?!.।]+/g,"").replace(/\s+/g," ").trim();
// Jawab mile to text, warna null (tab AI ko bulaya jayega)
function localReply(txt){
  const q=cleanQ(txt);db.facts??={};
  const teach=txt.match(/^\s*(?:sikho|sikhao)\s*:\s*([^=]+)=([\s\S]+)/i);
  if(teach){db.facts[cleanQ(teach[1])]=teach[2].trim();store();return "📚 Seekh liya. Ab ye poochne par bina API ke bataunga."}
  if(Object.hasOwn(db.facts,q))return db.facts[q];
  if(/^(hi|hello|hey|namaste|ram ram)$/.test(q))return "Namaste! 🙏 Batayein kya karna hai?";
  if(/^(samay|time|kitne baje( hain| hai)?)$/.test(q))return "🕒 "+new Date().toLocaleTimeString("hi-IN");
  if(/^(tareekh|date|aaj ki tareekh)$/.test(q))return "📅 "+new Date().toLocaleDateString("hi-IN",{dateStyle:"full"});
  if(/^[\d\s.+*/()-]+$/.test(txt)&&/\d\s*[-+*/]/.test(txt)){const v=calc(txt);if(v!==null)return "= "+v}
  if(/^(files|files dikhao)$/.test(q)){tabs[2].click();loadRepoTree().catch(e=>say(e.message));return "📂 GitHub tab khol diya."}
  if(/^(help|madad)$/.test(q))return "Bina API ke: hisaab (25*4), samay, tareekh, files dikhao, nayi chat, chat saaf.\nSikhane ke liye: sikho: sawaal = jawab";
  return null;
}

async function handleChatSend(){
  const txt=$("chatInput").value.trim();
  if(!txt||busy)return;
  const q=cleanQ(txt);
  if(q==="nayi chat"){$("chatInput").value="";return createNewChatSession()}
  if(q==="chat saaf"){$("chatInput").value="";if(confirm("Is chat ki history mitayein?"))clearChatHistory();return}
  const own=localReply(txt);
  if(own!==null){$("chatInput").value="";addChatMsg("user",txt);addChatMsg("bot",own+"\n(0 API call)");return}
  needKey();
  $("chatInput").value="";
  addChatMsg("user",txt);

  await work(async()=>{
    startLiveCard();
    say("🤔 Mukhiya aapki baat samajh raha hai...");

    const webCtx=/search|latest|news|current|update|docs|price|today|2026/i.test(txt)?await tavilySearch(txt,true):"";
    const s=getActiveChat();
    const recentHistory=s.messages.filter(m=>m.role!=="steps").slice(-10).map(m=>(m.role==="user"?"User: ":"Mukhiya: ")+m.text).join("\n");
    const repoInfo=activeRepo()?("Active GitHub Repo: "+activeRepo()+" (Branch: "+currentBranch+"), Files: "+(repoFilesCache.join(", ")||"none")):"No GitHub repo connected yet";
    const activeSkillsList=db.skills.map(k=>k.name).join(", ");

    const mukhiyaSys=`Tum 'Pradhan Mukhiya' ho — Replit AI Agent ki skills se upgraded Senior Architect aur user ke dostana AI assistant.
Hinglish mein seedha, saaf aur helpful jawab do.
Context:
- ${repoInfo}
- Available Mantri: ${db.agents.map(a=>a.name).join(", ")}
- Active Database Skills (${db.skills.length}): ${activeSkillsList}

IMPORTANT RULES:
1. Purane features ya UI design ko kabhi delete mat karwana; sirf surgical edits ka order do.
2. Hamesha maujooda Active GitHub Repo mein hi kaam karne ka order do jab tak user "new repo banao" na bole.
3. Agar user koi naya niyam/skill sikhaye ya "ise skill mein add kar do" bole, to apne jawab mein ye line zaroor likho taaki wo Supabase database mein save ho jaye:
SKILL_ADD: <Skill ka Chhota Naam> | <Poora Niyam>

SPECIAL COMMANDS:
1. Chat history clear karne ke liye: CLEAR_CHAT
2. Nayi chat kholne ke liye: NEW_CHAT
3. App, game, code, ya file banane/padhne/badalne/GitHub par save karne ke liye:
ORDER: <poora saaf order jo mantri ko dena hai>`;

    try{
      const reply=await ask(mukhiyaSys,"Purani Chat:\n"+recentHistory+webCtx+"\n\nUser ka naya message: "+txt,true);
      const skillSaved=parseAndSaveSkills(reply);

      if(/NEW_CHAT/.test(reply)){
        finishLiveCard("✅ Nayi Chat");
        createNewChatSession();
        addChatMsg("bot","Ji, maine aapke liye ek bilkul nayi chat khol di hai! Batayein kya banana hai?");
        return;
      }

      if(/CLEAR_CHAT/.test(reply)){
        activeLiveCard=null;activeLiveSteps=[];
        clearChatHistory(true);
        addChatMsg("bot","Ji, maine is chat ki purani history database se saaf kar di hai! 🗑️");
        return;
      }

      const orderMatch=reply.replace(/SKILL_ADD:.*$/gim,"").match(/ORDER:\s*([\s\S]+)/i);
      const cleanReply=reply.replace(/ORDER:[\s\S]*/i,"").replace(/SKILL_ADD:\s*.+/gi,"").replace(/CLEAR_CHAT|NEW_CHAT/g,"").trim();

      if(orderMatch){
        const extractedOrder=orderMatch[1].trim();
        say("📋 Order tay hua: "+extractedOrder);
        $("task").value=extractedOrder;
        await executeBuildTask(extractedOrder);
        finishLiveCard("✅ Kaam Poora Hua");
        if(cleanReply)addChatMsg("bot",cleanReply);
        const savedInfo=filesToPush.length?("GitHub ["+activeRepo()+"] par save ho gaya: "+filesToPush.map(f=>f.path).join(", ")):"Code taiyar ho gaya hai.";
        addChatMsg("bot","🎉 "+savedInfo+"\nAap '🛠️ Banao' tab mein live preview dekh sakte hain ya agla badlav bata sakte hain.");
      }else{
        if(skillSaved)finishLiveCard("⚡ Skill Saved to Brain");
        else{activeLiveCard?.remove();activeLiveCard=null;activeLiveSteps=[];}
        if(cleanReply)addChatMsg("bot",cleanReply);
      }
    }catch(e){
      say("❌ Error: "+e.message);
      finishLiveCard("⚠️ Ruk Gaya");
      addChatMsg("bot","⚠️ Dikkat aayi: "+e.message);
    }
  });
}

$("chatSend").onclick=handleChatSend;
$("chatInput").onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();handleChatSend()}};
$("chatMic").onclick=()=>{const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R)return alert("Is browser mein voice input nahi hai.");const r=new R();r.lang="hi-IN";r.onresult=e=>{$("chatInput").value+=($("chatInput").value?" ":"")+e.results[0][0].transcript};r.start()};

