// jawab-ui.js: Jawab Saathi ka screen. Dost ka message -> turant jawab (bina AI) -> zaroorat par AI -> aap chuno -> WhatsApp mein khule, Send aap dabate ho.
// AI kabhi khud message nahi bhejta. User ka likha sab kuch textContent se dikhta hai (innerHTML nahi).
(() => {
  "use strict";
  const J = window.Jawab, root = document.getElementById("saathiTab");
  if (!J || !root) return;

  const ls = (() => { try { const k = "__mmt"; localStorage.setItem(k, "1"); localStorage.removeItem(k); return localStorage; } catch (e) { return null; } })();
  const store = J.createStore(ls), st = store.get();
  let warned = false;
  const save = () => { if (!store.save() && !warned) { warned = true; toast("⚠️ Is browser mein Saathi ka data save nahi ho raha."); } };

  // ---------- chhote helpers
  function h(tag, props, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === "class") e.className = v;
      else if (k === "text") e.textContent = v;
      else if (k === "style") e.style.cssText = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, "");
      else e.setAttribute(k, v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
    return e;
  }
  const btn = (txt, cls, fn, extra) => h("button", { type: "button", class: cls || "", onclick: fn, ...(extra || {}) }, txt);
  let toastEl = null, toastTimer = 0;
  function toast(msg, action) {
    toastEl && toastEl.remove(); clearTimeout(toastTimer);
    toastEl = h("div", { class: "js-toast", role: "status" }, h("span", { text: msg }));
    if (action) toastEl.append(btn(action.label, "", () => { toastEl.remove(); action.fn(); }));
    document.body.append(toastEl);
    toastTimer = setTimeout(() => toastEl && toastEl.remove(), action ? 9000 : 3600);
  }
  const ago = ts => { const d = (Date.now() - ts) / 864e5; return d < 1 ? "aaj" : d < 2 ? "kal" : Math.round(d) + " din pehle"; };
  const SRC = { tayyar: ["⚡ Tayyar", "tayyar"], purana: ["📚 Purana jawab", ""], fact: ["💾 Yaad rakha", ""], pehle: ["⏩ Pehle se bana", "tayyar"], ai: ["🤖 AI", "ai"], aapka: ["✍️ Aapka", ""] };

  // ---------- awaaz se likhna
  function dictate(target, onDone) {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) return toast("Is browser mein bolkar likhna nahi hai. Keyboard ka mic dabayein.");
    const r = new R(); r.lang = "hi-IN";
    r.onresult = e => { target.value = (target.value ? target.value + " " : "") + e.results[0][0].transcript; onDone && onDone(); };
    r.onerror = e => toast(e.error === "not-allowed" ? "Mic ki ijazat nahi mili. Browser ki settings mein mic allow karein." : "Awaaz nahi sun paya.");
    try { r.start(); toast("🎤 Boliye..."); } catch (e) { /* pehle se chal raha */ }
  }

  // ---------- state
  const cur = () => st.contacts[st.settings.last] || st.contacts[st.order[0]];
  let res = null, sel = null, runId = 0, pendingFact = null;
  const ui = {};

  // ---------- skeleton
  function build() {
    root.replaceChildren();
    ui.stat = h("span", { class: "js-pill" });
    root.append(h("div", { class: "js-head" }, h("div", {}, h("h2", { text: "💬 Jawab Saathi" }), h("small", { text: "Dost ka message aao, jawab ke sujhav pao. Bhejna aap hi karte ho." })), ui.stat));
    ui.cons = h("div"); ui.today = h("div"); ui.chips = h("div", { class: "js-chips", role: "tablist", "aria-label": "Kisse baat ho rahi hai" }); ui.add = h("div");
    root.append(ui.cons, ui.today, ui.chips, ui.add);
    const study = document.getElementById("padhaiTab") || root;        // Mera Din ka apna tab; ek hi baar banta hai
    if (window.mmPractice && !study.querySelector(".js-prac")) study.prepend(window.mmPractice.card({ h, btn, toast }));
    if (window.mmDin && !study.querySelector(".js-din")) { const c = window.mmDin.card({ h, btn, toast }); c.open = true; study.append(c);
      if (c.dataset.test && !location.search) setTimeout(() => { const n = document.getElementById("navPadhai"); if (n) n.click(); const t = c.querySelector(".js-testcard"); if (t) t.scrollIntoView({ block: "start" }); toast("📝 Aapka adhoora test wahin se chalu hai."); }, 300); }
    ui.main = h("div"); root.append(ui.main);
    renderChips(); renderStats(); renderToday();
    if (!st.order.length) { ui.add.append(addForm(true)); return; }
    buildMain();
  }

  function buildMain() {
    ui.main.replaceChildren();
    ui.in = h("textarea", { rows: 3, id: "sIn", placeholder: "Dost ka message yahan aayega (paste karo, bolo, ya share karo)", "aria-label": "Dost ka message", maxlength: 1500 });
    ui.res = h("div", { "aria-live": "polite" });
    ui.out = h("textarea", { rows: 3, id: "sOut", placeholder: "Jo jawab chunoge wo yahan aayega. Chaho to badal lo.", "aria-label": "Aapka jawab", maxlength: 600 });
    ui.edit = h("div");
    ui.main.append(
      h("div", { class: "js-card" }, h("h3", { text: "📩 Dost ka message" }), ui.in,
        h("div", { class: "js-bar" },
          btn("📋 Paste", "ghost", pasteIn), btn("🎤 Bolo", "ghost", () => dictate(ui.in)), btn("✕ Saaf", "ghost", clearAll),
          btn("⚡ Jawab dikhao", "main", () => run()))),
      ui.res,
      h("div", { class: "js-card" }, h("h3", { text: "✍️ Aapka jawab" }), h("p", { class: "hint", text: "Chuna hua jawab yahan aata hai. Badalna ho to badal lo, phir bhejo." }), ui.out,
        h("div", { class: "js-bar" }, btn("📋 Copy", "ghost", copyOut), btn("📤 WhatsApp mein bhejo", "main", askSend))),
      ui.edit);
    renderEditor(); renderRes();
  }

  // ---------- upar ki patti
  function renderStats() {
    const s = J.stats(st);
    ui.stat.textContent = "⚡ " + s.local + " turant · 🤖 " + s.ai + "/" + s.limit;
    ui.stat.title = "Aaj turant (bina AI) jawab aur AI calls";
  }
  function renderChips() {
    ui.chips.replaceChildren(...st.order.map(id => h("button", { type: "button", class: "js-chip", role: "tab", "aria-pressed": String(id === cur()?.id), onclick: () => { st.settings.last = id; save(); res = null; sel = null; renderChips(); buildMain(); } }, st.contacts[id].name)),
      h("button", { type: "button", class: "js-chip add", onclick: () => { if (ui.add.firstChild) ui.add.replaceChildren(); else ui.add.append(addForm(false)); } }, "➕ Naya insaan"));
  }
  function addForm(first) {
    const name = h("input", { placeholder: "Naam (jaise: Papa, Rohit)", "aria-label": "Naam", maxlength: 40 });
    const rel = h("select", { "aria-label": "Rishta" }, Object.entries(J.REL).map(([k, v]) => h("option", { value: k, text: v.l })));
    const go = () => {
      if (!name.value.trim()) { name.focus(); return; }
      const c = J.newContact(st, name.value, rel.value); save(); ui.add.replaceChildren(); res = null; sel = null;
      renderChips(); buildMain(); toast("✅ " + c.name + " jud gaya. Ab uska andaaz seekhna shuru.");
    };
    rel.value = "dost";
    return h("div", { class: "js-card" }, h("h3", { text: first ? "👋 Pehle ek insaan jodo" : "➕ Naya insaan" }),
      h("p", { class: "hint", text: "Har insaan se baat karne ka tareeka alag hota hai. Rishta chunoge to Saathi usi hisaab se shuru karega, phir aapke jawabon se seekhega." }),
      name, rel, h("div", { class: "js-bar" }, btn("Jodo", "main", go)));
  }

  // ---------- aaj ke kaam (janmdin, tyohar): 0 AI call
  let activeCard = null;
  function renderToday() {
    if (!ui.today) return; ui.today.replaceChildren();
    for (const cd of J.todayCards(st)) {
      ui.today.append(h("div", { class: "js-card", style: "border-color:var(--go2)" }, h("h3", { text: cd.title }),
        h("p", { class: "hint", text: cd.cid ? "Ek tap mein jawab box mein aa jata hai. Bhejna aap karoge." : "Kisi ko bhejna ho to chuno, phir us insaan ko chuno." }),
        h("div", { class: "js-opts" }, cd.opts.map(t => h("button", { type: "button", class: "js-opt", onclick: () => useCard(cd, t) }, h("span", { class: "t", text: t })))),
        h("div", { class: "js-bar" }, cd.kind === "fest" && window.mmTools ? btn("🎨 Card banao aur bhejo", "main", ev => { const w = ev.target.closest(".js-card"); if (!w.querySelector(".fest-flow")) { const f = window.mmTools.festFlow({ h, btn, toast, st, save, J }, cd); f.classList.add("fest-flow"); w.append(f); } w.querySelector(".fest-flow").scrollIntoView({ behavior: "smooth", block: "start" }); }) : null, btn("Aaj ke liye chhodo", "ghost", () => { J.dismissCard(st, cd.key); save(); renderToday(); }))));
    }
  }
  function useCard(cd, t) {
    if (!st.order.length) return toast("Pehle ek insaan jodo.");
    if (cd.cid && st.contacts[cd.cid] && st.settings.last !== cd.cid) { st.settings.last = cd.cid; res = null; sel = null; renderChips(); buildMain(); }
    activeCard = cd; ui.out.value = t; ui.out.scrollIntoView({ behavior: "smooth", block: "center" }); toast("Jawab box mein aa gaya. WhatsApp mein bhejo dabao.");
  }

  // ---------- input
  const WA_PREFIX = /^\s*(\[[^\]]{4,30}\]|\d{1,2}[\/.]\d{1,2}[\/.]\d{2,4},?\s+\d{1,2}[:.]\d{2}[^-:]{0,12}-)\s*[^:\n]{1,40}:\s*/;
  async function pasteIn() {
    try {
      const t = await navigator.clipboard.readText();
      if (!t.trim()) return toast("Clipboard khaali hai. Pehle WhatsApp mein message copy karo.");
      ui.in.value = t.split("\n").map(l => l.replace(WA_PREFIX, "")).join("\n").trim().slice(0, 1500);
      run();
    } catch (e) { toast("Paste ki ijazat nahi mili. Box par long-press karke paste karein."); ui.in.focus(); }
  }
  function clearAll() { ui.in.value = ""; ui.out.value = ""; activeCard = null; res = null; sel = null; pendingFact = null; runId++; renderRes(); ui.in.focus(); }
  const pickText = raw => { const lines = raw.split("\n").map(x => x.trim()).filter(Boolean); return raw.length <= 90 ? lines.join(" ") : (lines[lines.length - 1] || raw).slice(0, 300); };
  const withTimeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("AI ne bahut der laga di. Dobara koshish karo.")), ms))]);

  // ---------- jawab nikalna
  async function run(o = {}) {
    const raw = ui.in.value.trim();
    if (!raw) { toast("Pehle dost ka message likho."); ui.in.focus(); return; }
    const c = cur(), text = pickText(raw), id = ++runId;
    const local = J.localSuggest(c, text, st, Date.now(), { ignoreScam: !!o.force });
    if (local.opts.length) J.noteLocal(st);
    res = { text, local, ai: null, aiState: "idle", aiErr: "", force: !!o.force, answer: o.answer || "", extra: [] };
    sel = null; if (!o.answer) pendingFact = null;
    save(); renderStats(); renderRes();
    if (local.blocked) return;
    const auto = !local.need && (!local.opts.length || local.best < 0.8);
    if (o.answer || auto) await callAI(id, o.answer);
  }
  async function callAI(id, answer) {
    const c = cur();
    const fallback = () => { if (answer) res.extra = [{ text: answer, src: "aapka", conf: 0.9, why: "aapka bataya hua" }]; };
    if (!st.settings.consent) { res.aiState = "consent"; fallback(); return renderRes(); }
    if (st.settings.localOnly) { res.aiState = "off"; fallback(); return renderRes(); }
    if (!J.canCallAI(st)) { res.aiState = "budget"; fallback(); return renderRes(); }
    if (typeof hasAnyAiKey === "function" && !hasAnyAiKey()) { res.aiState = "nokey"; fallback(); return renderRes(); }
    res.aiState = "loading"; renderRes();
    try {
      const out = await withTimeout(J.aiSuggest(st, c.id, res.text, (s, u) => ask(s, u, true), { userAnswer: answer || "" }), 35000);
      if (id !== runId) return;
      res.ai = out; res.aiState = "done"; save();
    } catch (e) {
      if (id !== runId) return;
      res.aiState = "error"; res.aiErr = e.message || "AI nahi chala."; fallback();
    }
    renderRes(); renderStats();
  }

  // ---------- jawab ki list
  function banner(kind, title, body, extra) {
    return h("div", { class: "js-ban " + kind, role: kind === "danger" ? "alert" : "note" }, h("b", { text: title }), body, extra);
  }
  function optBtn(o, i) {
    const [lab, cls] = SRC[o.src] || ["", ""];
    return h("button", { type: "button", class: "js-opt", "aria-pressed": String(sel === i), onclick: () => pick(o, i), style: "animation-delay:" + Math.min(i, 6) * 40 + "ms" },
      h("span", { class: "t", text: o.text }),
      h("span", { class: "m" }, h("span", { class: "b " + cls, text: lab }), o.tag ? h("span", { text: o.tag }) : null, o.why ? h("span", { text: "· " + o.why }) : null, h("span", { style: "margin-left:auto", text: Math.round(o.conf * 100) + "%", title: "Bharosa" })),
      h("span", { class: "bar", style: "width:" + Math.round(o.conf * 100) + "%", role: "img", "aria-label": "Bharosa " + Math.round(o.conf * 100) + " pratishat" }));
  }
  const allOpts = () => {
    const ai = res && res.ai ? res.ai.replies.map((r, i) => ({ text: r.text, src: "ai", conf: Math.max(0.5, (res.ai.samjhao ? 0.75 : 0.7) - i * 0.03), tag: r.tag, why: "" })) : [];
    return [...(res ? res.local.opts : []), ...(res ? res.extra : []), ...ai];
  };
  function pick(o, i) {
    sel = i; ui.out.value = o.text; renderRes();
    ui.out.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function needCard(q, kind) {
    const ta = h("textarea", { rows: 2, placeholder: "Ek line mein jawab ya sach likho...", "aria-label": "AI ke sawaal ka aapka jawab", maxlength: 300 });
    const go = () => { const a = ta.value.trim(); if (!a) return ta.focus(); pendingFact = { a, ttl: ["kahan", "kya_kar", "milna"].includes(kind) ? 0.3 : 90 }; run({ answer: a, kind }); };
    return h("div", { class: "js-need" }, h("p", { text: "❓ " + q }), ta, h("div", { class: "js-bar" }, btn("🎤 Bolo", "ghost", () => dictate(ta)), btn("✨ Jawab banao", "main", go)));
  }
  function renderRes() {
    const box = ui.res; if (!box) return; box.replaceChildren();
    if (!res) return;
    const l = res.local;
    if (l.scam.level === 2) box.append(banner("danger", "🚨 Thagi ka khatra", h("ul", {}, l.scam.reasons.map(r => h("li", { text: r }))), h("div", {}, h("p", { style: "margin:6px 0 0", text: "Dost ke naam se bhi aise message aate hain. Pehle use phone karke pakka karo. Isliye main jawab nahi bana raha." }), res.force ? null : btn("Phir bhi jawab dikhao", "ghost", () => run({ force: true })))));
    else if (l.scam.level === 1) box.append(banner("warn", "⚠️ Dhyan se", h("ul", {}, l.scam.reasons.map(r => h("li", { text: r }))), h("p", { style: "margin:6px 0 0", text: "Paise ya link ki baat ho to pehle phone karke pakka kar lo." })));
    if (l.blocked) return;
    if (l.sens.on) box.append(banner("warn", "🤐 Nazuk baat", h("span", { text: l.sens.why.join(", ") + ". Jawab khud padhkar, sochkar hi bhejo." })));
    if (l.need && !res.answer) box.append(needCard(l.need.q, l.need.kind));
    const all = allOpts();
    const loc = all.filter(o => o.src !== "ai"), aiO = all.filter(o => o.src === "ai");
    if (loc.length) box.append(h("div", { class: "js-group" }, h("span", { text: "⚡ Turant, bina AI ke" }), h("span", { text: loc.length + " jawab" })), h("div", { class: "js-opts" }, loc.map(o => optBtn(o, all.indexOf(o)))));
    if (res.aiState === "loading") box.append(h("div", { class: "js-group" }, h("span", { text: "🤖 AI soch raha hai..." })), h("div", { class: "js-skel" }), h("div", { class: "js-skel" }), h("div", { class: "js-skel" }));
    if (res.aiState === "error") box.append(banner("warn", "🤖 AI nahi chala", h("span", { text: res.aiErr }), btn("Dobara koshish", "ghost", () => { const id = ++runId; callAI(id, res.answer); })));
    if (res.aiState === "nokey") box.append(banner("warn", "🔑 API key chahiye", h("span", { text: "AI ke liye Settings mein Gemini, GLM ya OpenAI key daalo. Tayyar jawab bina key ke chalte hain." }), btn("Settings kholo", "ghost", () => document.querySelectorAll("nav button")[4].click())));
    if (res.aiState === "budget") box.append(banner("warn", "💸 Aaj ki seema poori", h("span", { text: "Aaj ke AI calls khatam. Saathi settings mein seema badha sakte ho. Tab tak tayyar jawab chalenge." })));
    if (res.aiState === "off" && !loc.length) box.append(banner("warn", "Sirf local mode", h("span", { text: "AI band hai, isliye is message ka jawab nahi mila. Settings mein AI chalu kar sakte ho, ya tayyar jawab jodo." })));
    if (res.aiState === "consent") box.append(consentCard());
    if (aiO.length) box.append(h("div", { class: "js-group" }, h("span", { text: res.ai.samjhao ? "🤖 AI: samajhne layak jawab" : "🤖 AI ke sujhav" }), h("span", { text: aiO.length + " jawab" })), h("div", { class: "js-opts" }, aiO.map(o => optBtn(o, all.indexOf(o)))));
    if (res.ai && res.ai.idea) box.append(h("div", { class: "js-idea" }, h("b", { text: "💡 Sabse badhiya idea: " }), h("span", { text: res.ai.idea })));
    if (res.ai && res.ai.need && !res.answer) box.append(needCard(res.ai.need, "ai"));
    if (res.ai && !aiO.length && !res.ai.need) box.append(banner("warn", "AI ke paas jawab nahi", h("span", { text: "Kuch aur batao ya khud likho." })));
    if (!res.ai && res.aiState === "idle" && !l.need) box.append(h("div", { class: "js-bar" }, btn("🤖 AI se aur sujhav (" + J.aiLeft(st) + " bache)", "ghost", () => { const id = ++runId; callAI(id, res.answer); })));
    if (!loc.length && !aiO.length && res.aiState === "idle" && !l.need) box.append(h("p", { class: "hint", text: "Is message ka tayyar jawab nahi mila." }));
  }
  function consentCard() {
    return banner("warn", "🔐 AI ko message bhejne ki ijazat", h("span", { text: "AI se jawab banwane ke liye dost ka message (aur kuch pichhli baatein) aapki AI service (Gemini, GLM ya OpenAI) ko jayega. Tayyar jawab phone ke andar hi rehte hain. Chalu karein?" }),
      h("div", { class: "js-bar" }, btn("Sirf local rakho", "ghost", () => { st.settings.localOnly = true; save(); toast("Ab AI nahi bulaya jayega."); renderRes(); renderEditor(); }),
        btn("Haan, AI chalu karo", "main", () => { st.settings.consent = true; st.settings.localOnly = false; save(); renderEditor(); const id = ++runId; callAI(id, res && res.answer); })));
  }

  // ---------- copy aur bhejna
  async function copyOut() {
    const t = ui.out.value.trim(); if (!t) return toast("Pehle koi jawab chuno.");
    try { await navigator.clipboard.writeText(t); toast("📋 Copy ho gaya."); } catch (e) { ui.out.select(); toast("Copy nahi hua. Chuna hua text haath se copy karo."); }
  }
  function askSend() {
    const text = ui.out.value.trim(), c = cur();
    if (!text) return toast("Pehle koi jawab chuno ya likho.");
    const danger = res && res.local.scam.level === 2, warn = res && (res.local.scam.level === 1 || res.local.sens.on);
    const close = () => { m.remove(); removeEventListener("keydown", esc); };
    const esc = e => { if (e.key === "Escape") close(); };
    const yes = btn(danger ? "Phir bhi WhatsApp kholo" : "✅ Haan, WhatsApp kholo", "main", () => { close(); doSend(text); });
    const m = h("div", { class: "js-modal", role: "dialog", "aria-modal": "true", "aria-label": "Bhejne ki pushti", onclick: e => { if (e.target === m) close(); } },
      h("div", { class: "js-sheet" }, h("h3", { text: "Ye bhej doon?" }), h("small", { text: c.name + " ke liye. WhatsApp khulega, Send aap khud dabaoge." }),
        h("div", { class: "js-bubble", text: text }),
        danger ? banner("danger", "🚨 Is message mein thagi ke nishaan the", h("span", { text: "Pehle phone karke pakka kar lo." })) : warn ? banner("warn", "⚠️ Nazuk ya paise ki baat", h("span", { text: "Ek baar dhyan se padh lo." })) : null,
        h("div", { class: "js-bar" }, btn("✕ Raho", "ghost", close), btn("✏️ Badlo", "ghost", () => { close(); ui.out.focus(); }), yes)));
    document.body.append(m); addEventListener("keydown", esc); yes.focus();
  }
  function doSend(text) {
    const c = cur(), num = (c.num || "").replace(/\D/g, "");
    const url = "https://wa.me/" + num + "?text=" + encodeURIComponent(text);
    const w = window.open(url, "_blank", "noopener");   // click ke turant baad, taaki popup na rukey
    const shown = allOpts();
    const r = J.learn(st, c.id, { incoming: res ? res.text : "", final: text, shown, chosen: sel == null ? -1 : sel, fact: pendingFact });
    pendingFact = null; if (activeCard) { J.dismissCard(st, activeCard.key); activeCard = null; renderToday(); }
    save(); renderStats(); renderEditor();
    if (!w) toast("WhatsApp nahi khula. Jawab copy karke khud bhejo.");
    else if (r.promote) toast("Ye jawab baar-baar bheja hai. Tayyar jawab bana lun?", { label: "Haan, bana do", fn: () => { J.addCanned(c, r.promote.trig, r.promote.reply); save(); renderEditor(); toast("⚡ Tayyar jawab ban gaya."); } });
    else toast(r.edited ? "✅ Aapka badlav yaad rakha." : "✅ Yaad rakh liya. Send aap dabao.");
  }

  // ---------- insaan ka profile, tayyar jawab, facts, import, settings
  function slider(label, get, set) {
    const out = h("output", { text: String(Math.round(get())) });
    const inp = h("input", { type: "range", min: 0, max: 10, step: 1, value: Math.round(get()), "aria-label": label, oninput: () => { set(+inp.value); out.textContent = inp.value; save(); preview(); } });
    return h("label", { class: "js-field" }, label, h("div", { class: "js-range" }, inp, out));
  }
  let previewEl = null;
  function preview() { const c = cur(); if (!previewEl || !c) return; const card = J.personaCard(c); previewEl.textContent = card + "\n[" + J.personaPack(c.persona) + " · " + new Blob([card]).size + " bytes]"; }
  function twoTap(label, fn) { let t = 0, b; b = btn(label, "danger", () => { if (Date.now() - t > 3000) { t = Date.now(); b.textContent = "Pakka? Phir dabao"; setTimeout(() => { b.textContent = label; t = 0; }, 3000); return; } fn(); }); return b; }
  const acc = (title, ...kids) => h("details", { class: "acc" }, h("summary", { text: title }), h("div", { class: "acc-body" }, kids));

  // Android app ke andar chalne par hi dikhta hai (window.Android MainActivity deta hai)
  function androidBox() {
    if (!window.Android) return null;
    let s = {}; try { s = JSON.parse(window.Android.status()); } catch (e) { /* purana app version */ }
    const row = (ok, txt) => h("div", { class: "js-item" }, h("span", { text: (ok ? "✅ " : "❌ ") + txt }));
    const bub = h("input", { type: "checkbox", onchange: () => { window.Android.setBubble(bub.checked); } }); bub.checked = s.bubble !== false;
    return acc("📱 Android app: WhatsApp khula ho tab bhi", row(s.a11y, "Accessibility chalu (sirf WhatsApp ki screen padhta hai)"), row(s.overlay, "Dusre apps ke upar dikhane ki ijazat"), row(s.notif, "Notification access (WhatsApp khole bina message dekhna aur jawab bhejna)"),
      h("p", { class: "hint", text: "WhatsApp mein dost ka naya message aate hi ⚡ bubble dikhega. Dabao to jawab ke sujhav khulenge. Jawab chunne par message box mein bhar jata hai, aur \"Bhar ke bhejo\" tabhi chalta hai jab aap pushti dete ho." }),
      h("p", { class: "hint", text: "Android 13 ya naya ho aur APK bahar se install kiya ho to: App info → ⋮ → Restricted settings allow karo, tab Accessibility chalu hoga." }),
      h("label", { class: "toggle" }, bub, h("span", { text: "⚡ Bubble dikhao" })),
      h("div", { class: "js-bar" }, btn("♿ Accessibility kholo", "ghost", () => window.Android.openAccessibility()), btn("🪟 Overlay ijazat", "ghost", () => window.Android.openOverlay()), btn("🔔 Notification access", "ghost", () => window.Android.openNotifAccess && window.Android.openNotifAccess()), btn("ℹ️ App info", "ghost", () => window.Android.openAppInfo()), btn("🔄 Dobara jaanch", "ghost", () => renderEditor())));
  }

  function renderEditor() {
    const box = ui.edit; if (!box) return; const c = cur(); if (!c) return;
    const open = new Set([...box.querySelectorAll("details[open]")].map(d => d.firstChild.textContent));
    box.replaceChildren();
    const p = c.persona;
    // 1) insaan
    previewEl = h("code", { class: "js-code" });
    const name = h("input", { value: c.name, maxlength: 40, "aria-label": "Naam", oninput: () => { c.name = name.value.trim() || c.name; save(); renderChips(); } });
    const rel = h("select", { "aria-label": "Rishta", onchange: () => { J.setRelation(c, rel.value); save(); renderEditor(); } }, Object.entries(J.REL).map(([k, v]) => h("option", { value: k, text: v.l })));
    rel.value = c.relation;
    const call = h("input", { value: c.call || "", placeholder: "jaise: papa, bhai, sir", maxlength: 20, "aria-label": "Aap unhe kya bulate ho", oninput: () => { c.call = call.value.trim(); save(); preview(); } });
    const num = h("input", { value: c.num || "", inputmode: "tel", placeholder: "91XXXXXXXXXX (khaali chhodo to aap chat chunoge)", maxlength: 16, "aria-label": "WhatsApp number", oninput: () => { c.num = num.value.replace(/[^\d+]/g, ""); save(); } });
    const len = h("select", { "aria-label": "Jawab ki lambai", onchange: () => { p.l = +len.value; save(); preview(); } }, [1, 2, 3, 4].map(i => h("option", { value: i, text: J.LEN[i] })));
    len.value = String(Math.round(p.l));
    const bd = h("input", { type: "date", value: c.bday ? "2000-" + c.bday : "", "aria-label": "Janmdin", onchange: () => { c.bday = bd.value ? bd.value.slice(5) : ""; save(); renderToday(); } });
    const wishSel = h("select", { "aria-label": "Tyohar ki badhai", onchange: () => { c.wish = wishSel.value; save(); } }, [["haan", "✅ Apna: card pehle se chuna hua"], ["poochho", "❔ Har baar poochho"], ["nahi", "🚫 Kabhi nahi"]].map(([v, t]) => h("option", { value: v, text: t })));
    wishSel.value = J.wishPref(c);
    const lang = h("select", { "aria-label": "Bhasha", onchange: () => { p.lang = lang.value; save(); preview(); } }, [["hinglish", "Hinglish"], ["hindi", "Hindi (devanagari)"], ["english", "English"]].map(([v, t]) => h("option", { value: v, text: t })));
    lang.value = p.lang;
    const open1 = h("input", { value: p.open || "", placeholder: "jaise: Pranam papa", maxlength: 30, "aria-label": "Shuru ka shabd", oninput: () => { p.open = open1.value.trim(); p.openLocked = !!p.open; save(); preview(); } });
    const avoid = h("input", { value: (p.avoid || []).join(", "), placeholder: "jaise: shaadi, naukri, paisa", maxlength: 120, "aria-label": "In topics se bachna", oninput: () => { p.avoid = avoid.value.split(",").map(x => x.trim()).filter(Boolean).slice(0, 12); save(); preview(); } });
    box.append(acc("👤 " + c.name + " ke baare mein", h("label", { class: "js-field" }, "Naam", name), h("label", { class: "js-field" }, "Rishta", rel), h("label", { class: "js-field" }, "Aap unhe kya bulate ho", call), h("label", { class: "js-field" }, "WhatsApp number (seedha unki chat kholne ke liye)", num), h("label", { class: "js-field" }, "Janmdin (us din badhai ka sujhav aayega)", bd), h("label", { class: "js-field" }, "Tyohar ki badhai (card)", wishSel),
      slider("Aadar (0 dostana, 10 bahut adab)", () => p.f, v => p.f = v), slider("Mazaak", () => p.h, v => p.h = v), slider("Emoji", () => p.e, v => p.e = v),
      h("label", { class: "js-field" }, "Jawab ki lambai", len), h("label", { class: "js-field" }, "Bhasha", lang), h("label", { class: "js-field" }, "Shuru ka shabd (aapke jawabon se khud seekhta hai)", open1), h("label", { class: "js-field" }, "In baaton par jawab khud na bane", avoid),
      h("label", { class: "js-field" }, "Persona card (AI ko yahi chhota text jata hai)"), previewEl,
      h("p", { class: "hint", text: "Ye data sirf is phone mein hai, cloud mein nahi jaata." }), twoTap("🧹 Is insaan ki chat-yaad mitao (naam, rishta, andaaz rahega)", () => { J.forgetChat(c); save(); toast("Chat-yaad saaf ho gayi."); }), twoTap("🗑️ Is insaan ka sara data hatao", () => { J.removeContact(st, c.id); save(); res = null; sel = null; build(); toast("Hata diya."); })));
    preview();

    // 2) tayyar jawab
    const trig = h("input", { placeholder: "Jab ye aaye (jaise: radhe radhe)", maxlength: 80, "aria-label": "Jab ye message aaye" }), rep = h("input", { placeholder: "Ye jawab do", maxlength: 300, "aria-label": "Ye jawab do" });
    const cl = h("div", { class: "js-list" }, c.canned.length ? c.canned.map((k, i) => h("div", { class: "js-item" }, h("span", {}, h("b", { text: k.trig }), " → " + k.r, k.n ? h("small", { text: "  (" + k.n + " baar)" }) : null), btn("✕", "sm danger", () => { J.delCanned(c, i); save(); renderEditor(); }, { "aria-label": "Ye tayyar jawab hatao" }))) : h("p", { class: "hint", text: "Abhi koi tayyar jawab nahi. Ram Ram jaise salaam ke jawab apne aap bante hain, baaki yahan jodo ya chat se seekho." }));
    box.append(acc("⚡ Tayyar jawab (" + c.canned.length + ")", cl, h("div", { class: "js-row" }, trig), h("div", { class: "js-row" }, rep, btn("Jodo", "sm main", () => { if (J.addCanned(c, trig.value, rep.value)) { save(); renderEditor(); toast("⚡ Jud gaya."); } else toast("Dono box bharo (aur ye pehle se na ho)."); }))));

    // 3) facts
    const fq = h("input", { placeholder: "Sawaal (jaise: chaabi kahan rakhi hai)", maxlength: 120, "aria-label": "Sawaal" }), fa = h("input", { placeholder: "Sach kya hai (jaise: almari ke upar)", maxlength: 200, "aria-label": "Sach" });
    const ft = h("select", { "aria-label": "Kab tak sahi" }, [[0.3, "Aaj ke liye"], [7, "Ek hafta"], [90, "Lambe samay tak"]].map(([v, t]) => h("option", { value: v, text: t }))); ft.value = "90";
    box.append(acc("💾 Yaad rakhi baatein (" + c.facts.length + ")", h("div", { class: "js-list" }, c.facts.length ? c.facts.map((f, i) => h("div", { class: "js-item" }, h("span", {}, h("b", { text: f.q }), " → " + f.a, h("small", { text: "  " + ago(f.t) })), btn("✕", "sm danger", () => { c.facts.splice(i, 1); save(); renderEditor(); }, { "aria-label": "Ye baat bhool jao" }))) : h("p", { class: "hint", text: "Jab AI aapse kuch poochhta hai aur aap batate ho, wo yahan jud jata hai." })),
      h("div", { class: "js-row" }, fq), h("div", { class: "js-row" }, fa), h("div", { class: "js-row" }, ft, btn("Jodo", "sm main", () => { if (J.addFact(c, fq.value, fa.value, "", +ft.value)) { save(); renderEditor(); } else toast("Sawaal aur sach dono likho."); }))));

    // 4) chat import
    const me = h("input", { value: st.settings.myName || "", placeholder: "Chat mein aapka naam jaisa dikhta hai", maxlength: 40, "aria-label": "Chat mein aapka naam", oninput: () => { st.settings.myName = me.value.trim(); save(); } });
    const file = h("input", { type: "file", accept: ".txt,text/plain", "aria-label": "WhatsApp chat ki txt file" }), msg = h("p", { class: "hint" });
    file.onchange = async () => {
      const f = file.files[0]; if (!f) return;
      if (/\.zip$/i.test(f.name)) { msg.textContent = "Ye zip hai. Pehle use kholkar andar ki .txt file chuno."; return; }
      if (f.size > 8e6) { msg.textContent = "File bahut badi hai (8 MB se kam chahiye)."; return; }
      if (!me.value.trim()) { msg.textContent = "Pehle upar apna naam likho, jaisa chat mein dikhta hai."; file.value = ""; return; }
      const r = J.importChat(st, c.id, await f.text(), me.value.trim()); file.value = "";
      if (!r.ok) { msg.textContent = "⚠️ " + r.why; return; }
      save(); msg.textContent = "✅ " + r.mine + " message seekhe, " + r.pairs + " sawal-jawab jode, " + r.canned + " tayyar jawab bane." + (r.others > 1 ? " (Isme kai log hain, group chat se seekhna theek nahi.)" : ""); renderStats(); preview();
    };
    box.append(acc("📥 Purani chat se seekho", h("p", { class: "hint", text: "WhatsApp mein uski chat kholo → ⋮ → More → Export chat → Without media. Jo .txt file bane use yahan chuno. Chat is phone se bahar nahi jaati." }), h("label", { class: "js-field" }, "Aapka naam", me), file, msg));

    // 5) settings
    const lim = h("input", { type: "number", min: 0, max: 500, value: st.settings.limit, "aria-label": "Roz ke AI calls ki seema", oninput: () => { st.settings.limit = Math.max(0, Math.min(500, +lim.value || 0)); save(); renderStats(); } });
    const tog = (txt, key, inv) => { const i = h("input", { type: "checkbox", onchange: () => { st.settings[key] = inv ? !i.checked : i.checked; save(); } }); i.checked = inv ? !st.settings[key] : !!st.settings[key]; return h("label", { class: "toggle" }, i, h("span", { text: txt })); };
    const bp = h("input", { type: "password", placeholder: "Backup ka password (8+ akshar)", autocomplete: "new-password", "aria-label": "Backup password", maxlength: 80 });
    const bfile = h("input", { type: "file", accept: ".mmx,application/json,.json", "aria-label": "Saathi backup file" });
    bfile.onchange = async () => {
      const f = bfile.files[0]; if (!f) return;
      try { const r = J.mergeState(st, await J.unseal(await f.text(), bp.value)); save(); renderChips(); renderEditor(); renderToday(); toast("✅ Mil gaya: " + r.added + " naye insaan, " + r.hist + " jawab, " + r.canned + " tayyar jawab, " + r.facts + " facts."); }
      catch (e) { toast("⚠️ " + e.message); } finally { bfile.value = ""; }
    };
    const dl = (name, text) => { const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "application/json" })), download: name }); a.click(); };
    const CAL = { tayyar: "Tayyar jawab", purana: "Purane jawab", fact: "Yaad rakhi baatein", pehle: "Pehle se bane anumaan" };
    const learnRows = Object.entries(CAL).filter(([k]) => st.calib[k] && st.calib[k].s > 0).map(([k, v]) => h("div", { class: "js-item" }, h("span", { text: v }), h("small", { text: st.calib[k].s + " dikhaye, " + st.calib[k].p + " chune" })));
    const ab = androidBox(); if (ab) box.append(ab);
    if (window.mmTools) for (const a of window.mmTools.accs({ h, acc, btn, toast, st, cur, REL: J.REL })) box.append(a);
    box.append(acc("🔐 Dusre phone par data le jao", h("p", { class: "hint", text: "Data password se lock hokar ek file banta hai. Naye phone par yahi password daalkar file chuno. Purana data mitta nahi, milta hai. Password bhool gaye to file khul nahi sakti." }), bp,
      h("div", { class: "js-bar" }, btn("🔐 Locked backup banao", "main", async () => { try { dl("saathi-backup-" + J.today() + ".mmx", await J.seal(st, bp.value)); window.mmTools && window.mmTools.markBackup(); toast("✅ Backup ban gaya. Password yaad rakho."); } catch (e) { toast("⚠️ " + e.message); } })),
      h("label", { class: "js-field" }, "Backup se wapas lao (upar wala password daalo)"), bfile),
      acc("📊 Saathi kitna seekha", h("div", { class: "js-list" }, learnRows.length ? learnRows : h("p", { class: "hint", text: "Abhi kuch nahi seekha. Jawab chunte rahoge to yahan dikhega kaun sa tareeka aapko kaam aata hai. Isi se bharosa (%) sudharta hai." }))));
    box.append(acc("⚙️ Saathi settings", h("label", { class: "js-field" }, "Roz ke zyada se zyada AI calls", lim), h("label", { class: "js-field" }, "Mere naam (group mein pukarne par pehchanne ke liye, comma se alag)"), h("input", { type: "text", value: st.settings.myNames || "", maxlength: 80, placeholder: "jaise: Shivendra, Shiv", "aria-label": "Mere naam", oninput: ev => { st.settings.myNames = ev.target.value; save(); } }), tog("AI ko message bhejne ki ijazat", "consent"), tog("AI bulao jab tayyar jawab na mile", "localOnly", true), tog("Agle sambhav sawaalon ke jawab pehle se banao (extra kharcha nahi)", "predict"),
      btn("⬇️ Data download (bina lock ke, sirf khud ke liye)", "ghost", () => { const a = h("a", { href: URL.createObjectURL(new Blob([JSON.stringify(st)], { type: "application/json" })), download: "saathi-data.json" }); a.click(); toast("Is file mein aapki chat ka data hai, sambhal kar rakho."); }),
      twoTap("🗑️ Saathi ka poora data hatao", () => { store.reset(); Object.assign(st, store.get()); res = null; sel = null; build(); toast("Poora data hata diya."); })));
    box.querySelectorAll("details").forEach(d => { if (open.has(d.firstChild.textContent)) d.open = true; });
  }

  // ---------- shuru: share, shortcut, nav
  const nav = document.getElementById("navSaathi");
  const openTab = () => nav && nav.click();
  build();
  try {
    const q = new URLSearchParams(location.search), shared = [q.get("title"), q.get("text"), q.get("url")].filter(Boolean).join("\n").trim();
    if (q.get("din")) document.getElementById("navPadhai").click();          // widget / yaad dilana / Sir ki PDF
    else if (q.get("tab") === "saathi" || shared) openTab();
    if (q.get("tab") === "chat") document.querySelector("nav button").click();
    if (shared) {
      if (!st.order.length) toast("Pehle ek insaan jodo, phir message share karo.");
      else if (ui.in) { ui.in.value = shared.slice(0, 1500); run(); }
    }
    if (q.has("tab") || shared) history.replaceState(null, "", location.pathname);
  } catch (e) { /* url padhne mein dikkat ho to app waise hi chalti rahe */ }
  // Bubble panel ne (app band rehte) kuch naya jora/seekha ho to app wapas khulne par dikhao
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && store.sync()) { build(); } });
  window.mmSaathi = { run, state: st };
  if (window.mmTools) window.mmTools.nudge(toast, st.order.length > 0);
})();
