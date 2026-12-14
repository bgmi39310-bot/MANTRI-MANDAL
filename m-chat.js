// --- MUKHIYA MULTI-CHAT SIDEBAR + LIVE STEP TRACKER (m-chat.js) ---

function isValidSkillEntry(name, text) {
  const n = String(name || "").trim();
  const t = String(text || "").trim();
  if (!n || !t) return false;
  if (n.length > 45 || t.length > 260) return false;
  if (/[<>]/.test(n) || /[<>]/.test(t)) return false;
  if (/replace\s*\(|\/[gimsuy]{1,6}\b|=>|\[[^\]]*\\s|CLEAR_CHAT|NEW_CHAT|ORDER:/i.test(n + " " + t)) {
    return false;
  }
  return true;
}

function parseAndSaveSkills(rawText) {
  const re = /SKILL_ADD:\s*([^|\n\r]+)\|\s*([^\n\r]+)/gi;
  let m, added = false;
  while ((m = re.exec(rawText)) !== null) {
    const cleanName = m[1].trim();
    const cleanText = m[2].trim();
    if (!isValidSkillEntry(cleanName, cleanText)) {
      say("🛡️ Invalid/junk SKILL_ADD ignore kiya gaya: " + cleanName.slice(0, 35));
      continue;
    }
    if (typeof saveSkillToBrain === "function" && saveSkillToBrain(cleanName, cleanText)) {
      added = true;
    }
  }
  return added;
}

function getActiveChat() {
  if (!Array.isArray(db.chatSessions) || !db.chatSessions.length) {
    db.chatSessions = [{ id: "default", title: "Mukhiya Chat #1", messages: [] }];
  }
  let s = db.chatSessions.find(x => x.id === db.activeChatId);
  if (!s) {
    s = db.chatSessions[0];
    db.activeChatId = s.id;
  }
  return s;
}

function renderChatSessions() {
  const listEl = $("chatSessionList");
  if (!listEl) return;
  listEl.innerHTML = "";
  for (const s of db.chatSessions) {
    const item = document.createElement("div");
    item.className = "chat-session-item" + (s.id === db.activeChatId ? " active" : "");

    const titleSpan = document.createElement("span");
    titleSpan.className = "chat-session-title";
    titleSpan.textContent = s.title + " (" + (s.messages?.length || 0) + ")";
    titleSpan.onclick = () => {
      db.activeChatId = s.id;
      $("chatsSidebar")?.classList.remove("open");
      store();
      renderChat();
    };

    const delBtn = document.createElement("button");
    delBtn.className = "chat-del-mini";
    delBtn.title = "Chat hatayein";
    delBtn.textContent = "✕";
    delBtn.onclick = (e) => {
      e.stopPropagation();
      if (db.chatSessions.length <= 1) {
        clearChatHistory();
        return;
      }
      if (confirm("Is chat ko delete karein?")) {
        db.chatSessions = db.chatSessions.filter(x => x.id !== s.id);
        if (db.activeChatId === s.id) db.activeChatId = db.chatSessions[0].id;
        store();
        renderChat();
      }
    };

    item.append(titleSpan, delBtn);
    listEl.append(item);
  }
}

function renderChat() {
  renderChatSessions();
  const s = getActiveChat();
  const box = $("chatBox");
  if (!box) return;
  box.innerHTML = "";

  if (!s.messages?.length) {
    const welcome = document.createElement("div");
    welcome.className = "msg bot";
    welcome.textContent = "Namaste! Main aapka Pradhan Mukhiya hoon 👑\nUpar '☰ Chats' button se aap purani chats switch kar sakte hain ya nayi chat bana sakte hain.";
    box.append(welcome);
    return;
  }

  for (const m of s.messages) {
    if (m.role === "steps") {
      const card = document.createElement("div");
      card.className = "msg live-card";
      card.innerHTML = '<div class="live-title"><span>📋 Kaam ki Live Report</span><span>✅ Done</span></div><div class="live-steps"></div>';
      const st = card.querySelector(".live-steps");
      for (const line of (m.steps || [])) {
        const d = document.createElement("div");
        d.textContent = line;
        st.append(d);
      }
      box.append(card);
    } else {
      const div = document.createElement("div");
      div.className = "msg " + (m.role === "user" ? "user" : "bot");
      div.textContent = m.text;
      const meta = document.createElement("span");
      meta.className = "meta";
      meta.textContent = m.time || "";
      div.append(meta);
      box.append(div);
    }
  }
  box.scrollTop = box.scrollHeight;
}

function addChatMsg(role, text, steps = null) {
  const s = getActiveChat();
  if (role === "user" && s.messages.length === 0) {
    s.title = text.slice(0, 26) + (text.length > 26 ? "..." : "");
  }
  const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  s.messages.push(steps ? { role: "steps", steps, time } : { role, text, time });
  if (s.messages.length > 100) s.messages = s.messages.slice(-100);
  store();
  renderChat();
}

function createNewChatSession() {
  const id = "chat_" + Date.now();
  const num = db.chatSessions.length + 1;
  db.chatSessions.unshift({ id, title: "Nayi Chat #" + num, messages: [] });
  db.activeChatId = id;
  $("chatsSidebar")?.classList.remove("open");
  store();
  renderChat();
}

function clearChatHistory(silent = false) {
  const s = getActiveChat();
  s.messages = [];
  store();
  renderChat();
  if (!silent && $("chatSyncState")) $("chatSyncState").textContent = "🗑️ Chat saaf";
}

function startLiveCard() {
  activeLiveSteps = [];
  const box = $("chatBox");
  if (!box) return;
  const card = document.createElement("div");
  card.className = "msg live-card";
  card.innerHTML = '<div class="live-title"><span>⚡ Mukhiya Live Action</span><span>⏳ Chal raha hai...</span></div><div class="live-steps"></div>';
  box.append(card);
  box.scrollTop = box.scrollHeight;
  activeLiveCard = card;
}

function finishLiveCard(statusText = "✅ Poora Hua") {
  if (!activeLiveCard) return;
  const statusEl = activeLiveCard.querySelector(".live-title span:last-child");
  if (statusEl) statusEl.textContent = statusText;
  const savedSteps = [...activeLiveSteps];
  activeLiveCard = null;
  activeLiveSteps = [];
  if (savedSteps.length) addChatMsg("steps", "", savedSteps);
}

async function handleChatSend() {
  const inputEl = $("chatInput");
  const txt = (inputEl?.value || "").trim();
  if (!txt || busy) return;
  needKey();
  inputEl.value = "";
  addChatMsg("user", txt);

  await work(async () => {
    startLiveCard();
    say("🤔 Mukhiya aapki baat samajh raha hai...");

    let webCtx = "";
    if (typeof tavilySearch === "function" && /search|latest|news|current|update|docs|price|today|2026/i.test(txt)) {
      try {
        webCtx = await tavilySearch(txt, true);
      } catch (e) {
        say("⚠️ Web search skip hua: " + e.message);
      }
    }

    const s = getActiveChat();
    const recentHistory = s.messages
      .filter(m => m.role !== "steps")
      .slice(-10)
      .map(m => (m.role === "user" ? "User: " : "Mukhiya: ") + m.text)
      .join("\n");

    const repoInfo = activeRepo()
      ? ("Active GitHub Repo: " + activeRepo() + " (Branch: " + currentBranch + "), Files: " + (repoFilesCache.join(", ") || "none"))
      : "No GitHub repo connected yet";
    const activeSkillsList = (db.skills || []).map(k => k.name).join(", ");

    const mukhiyaSys = `Tum 'Pradhan Mukhiya' ho — Replit AI Agent ki skills se upgraded Senior Architect aur user ke dostana AI assistant.
Hinglish mein seedha, saaf aur helpful jawab do.
Context:
- ${repoInfo}
- Available Mantri: ${(db.agents || []).map(a => a.name).join(", ")}
- Active Database Skills (${(db.skills || []).length}): ${activeSkillsList}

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

    try {
      const reply = await ask(mukhiyaSys, "Purani Chat:\n" + recentHistory + webCtx + "\n\nUser ka naya message: " + txt, true);
      const skillSaved = parseAndSaveSkills(reply);

      if (/NEW_CHAT/.test(reply)) {
        finishLiveCard("✅ Nayi Chat");
        createNewChatSession();
        addChatMsg("bot", "Ji, maine aapke liye ek bilkul nayi chat khol di hai! Batayein kya banana hai?");
        return;
      }

      if (/CLEAR_CHAT/.test(reply)) {
        activeLiveCard = null;
        activeLiveSteps = [];
        clearChatHistory(true);
        addChatMsg("bot", "Ji, maine is chat ki purani history database se saaf kar di hai! 🗑️");
        return;
      }

      const orderMatch = reply.match(/ORDER:\s*(.+)/i);
      const cleanReply = reply
        .replace(/ORDER:\s*.+/i, "")
        .replace(/SKILL_ADD:\s*.+/gi, "")
        .replace(/CLEAR_CHAT|NEW_CHAT/g, "")
        .trim();

      if (orderMatch && typeof executeBuildTask === "function") {
        window.__lastPushedFiles = [];
        const extractedOrder = orderMatch[1].trim();
        say("📋 Order tay hua: " + extractedOrder);
        if ($("task")) $("task").value = extractedOrder;
        await executeBuildTask(extractedOrder);

        const pushedList = Array.isArray(window.__lastPushedFiles) ? window.__lastPushedFiles : [];
        const actuallySaved = pushedList.length > 0;

        finishLiveCard(actuallySaved ? "✅ Kaam Poora Hua" : "⚠️ Save Nahi Hua");
        if (cleanReply) addChatMsg("bot", cleanReply);

        if (actuallySaved) {
          addChatMsg(
            "bot",
            "🎉 GitHub [" + activeRepo() + "] par sach mein save ho gaya: " + pushedList.join(", ") +
            "\nAap '🛠️ Banao' tab mein live preview dekh sakte hain ya agla badlav bata sakte hain."
          );
        } else {
          addChatMsg(
            "bot",
            "⚠️ Code taiyar/test hua, lekin GitHub par koi nayi file commit nahi hui. Kripya live report mein upar ka error check karein."
          );
        }
      } else {
        if (skillSaved) {
          finishLiveCard("⚡ Skill Saved to Brain");
        } else if (activeLiveCard) {
          activeLiveCard.remove();
          activeLiveCard = null;
          activeLiveSteps = [];
        }
        if (cleanReply) addChatMsg("bot", cleanReply);
      }
    } catch (e) {
      say("❌ Error: " + e.message);
      finishLiveCard("⚠️ Ruk Gaya");
      addChatMsg("bot", "⚠️ Dikkat aayi: " + e.message);
    }
  });
}

if ($("toggleSidebarBtn")) $("toggleSidebarBtn").onclick = () => $("chatsSidebar")?.classList.toggle("open");
if ($("closeSidebarBtn")) $("closeSidebarBtn").onclick = () => $("chatsSidebar")?.classList.remove("open");
if ($("newChatBtn")) $("newChatBtn").onclick = () => { if (!busy) createNewChatSession(); };
if ($("clearChatBtn")) {
  $("clearChatBtn").onclick = () => {
    if (confirm("Kya aap is chat ki history delete karna chahte hain?")) clearChatHistory();
  };
}
if ($("chatSend")) $("chatSend").onclick = handleChatSend;
if ($("chatInput")) {
  $("chatInput").onkeydown = e => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleChatSend();
    }
  };
}
if ($("chatMic")) {
  $("chatMic").onclick = () => {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) return alert("Is browser mein voice input nahi hai.");
    const r = new R();
    r.lang = "hi-IN";
    r.onresult = e => {
      if ($("chatInput")) {
        $("chatInput").value += ($("chatInput").value ? " " : "") + e.results[0][0].transcript;
      }
    };
    r.start();
  };
}
