/* jawab-tools.js: Saathi ke chhote auzaar. Notebook, Padhai sahayak, backup yaad dilana, Mukhiya se jodna.
   Sab kuch sirf is phone ke browser mein ("mm-notes"). Cloud mein kuch nahi jata. */
/* Surakshit copy: Android app mein data ki ek copy app ke private folder mein bhi rakhte hain (WebView ka data saaf ho jaye to wapas aa sake).
   Keys aur GitHub token isme kabhi nahi jaate. Ye jawab-ui se pehle chalta hai taaki khaali hone par data turant wapas aa jaye. */
(function () {
  "use strict";
  const KEYS = ["mm-jawab", "mm-din", "mm-notes"];
  if (typeof Android === "undefined" || !Android || typeof Android.mirrorLoad !== "function") return;
  try {
    if (!localStorage.getItem("mm-jawab")) {
      const raw = Android.mirrorLoad();
      if (raw) { const o = JSON.parse(raw); for (const k of KEYS) if (typeof o[k] === "string" && !localStorage.getItem(k)) localStorage.setItem(k, o[k]); }
    }
  } catch (e) { /* copy kharab: koi baat nahi */ }
  const push = () => { try { const o = {}; for (const k of KEYS) { const v = localStorage.getItem(k); if (v) o[k] = v; } if (o["mm-jawab"]) Android.mirrorSave(JSON.stringify(o)); } catch (e) { /* storage band */ } };
  setInterval(push, 60000); setTimeout(push, 15000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") push(); });
})();

(function () {
  "use strict";
  const KEY = "mm-notes", BK = "mm-last-backup";
  const read = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const write = a => { try { localStorage.setItem(KEY, JSON.stringify(a.slice(0, 300))); return true; } catch (e) { return false; } };
  const fmt = t => new Date(t).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const norm = s => String(s || "").toLowerCase();

  function addNote(x, who, src) {
    x = String(x || "").trim().slice(0, 600); if (!x) return false;
    const a = read(); a.unshift({ t: Date.now(), x, w: String(who || "").slice(0, 40), s: src || "Saathi" }); return write(a);
  }

  /** Jo bhi accordion Saathi ke editor mein judna chahiye. h/acc/btn/toast jawab-ui se aate hain. */
  function accs(k) {
    const { h, acc, btn, toast, st } = k;
    const out = [];

    // ---------- Notebook
    const list = h("div", { class: "js-list js-notes" });
    const q = h("input", { type: "search", placeholder: "Notebook mein dhoondho…", "aria-label": "Notebook khojo", style: "width:100%" });
    const add = h("textarea", { rows: 2, placeholder: "Naya note likho…", maxlength: 600, "aria-label": "Naya note", style: "width:100%" });
    function draw() {
      const all = read(), f = norm(q.value);
      const rows = all.map((n, i) => ({ n, i })).filter(r => !f || norm(r.n.x + " " + r.n.w).includes(f));
      list.replaceChildren(...(rows.length ? rows.slice(0, 40).map(({ n, i }) => h("div", { class: "js-item", style: "display:block" },
        h("div", { class: "hint", text: fmt(n.t) + (n.w ? " · " + n.w : "") + (n.s ? " · " + n.s : "") }),
        n.img ? h("img", { src: n.img, alt: "Screenshot", style: "max-width:100%;border-radius:10px;margin:4px 0" }) : null,
        h("div", { text: n.x, style: "white-space:pre-wrap;overflow-wrap:anywhere" }),
        h("div", { class: "js-bar" },
          btn("📋 Copy", "ghost", async () => { try { await navigator.clipboard.writeText(n.x); toast("Copy ho gaya."); } catch (e) { toast("Copy nahi hua."); } }),
          btn("🗑️", "ghost", () => { const a = read(); a.splice(i, 1); write(a); draw(); })))) : [h("p", { class: "hint", text: all.length ? "Kuch nahi mila." : "Abhi koi note nahi. WhatsApp ke panel se \"📝 Notebook\" dabao, ya yahan likho." })]));
    }
    q.addEventListener("input", draw);
    out.push(acc("📝 Notebook", q, add, h("div", { class: "js-bar" }, btn("➕ Note rakho", "main", () => { if (addNote(add.value, "", "Maine likha")) { add.value = ""; draw(); } })), list));
    draw();

    // ---------- Padhai sahayak (apne sawal, kisi dost ka message nahi)
    const topic = h("textarea", { rows: 3, placeholder: "Topic ya sawal likho (jaise: Sher Shah Suri ka prashasan)", maxlength: 600, "aria-label": "Padhai ka topic", style: "width:100%" });
    const res = h("pre", { class: "js-code", style: "white-space:pre-wrap;overflow-wrap:anywhere" });
    const go = async (what, sys) => {
      const t = topic.value.trim(); if (!t) { toast("Pehle topic likho."); return; }
      if (typeof ask !== "function" || (typeof hasAnyAiKey === "function" && !hasAnyAiKey())) { toast("Settings mein ek AI key daalo."); return; }
      res.textContent = "⏳ " + what + " bana raha hoon…";
      try { res.textContent = await ask(sys, t, true); } catch (e) { res.textContent = "⚠️ " + (e.message || "AI nahi chala"); }
    };
    const SYS = "Tum ek achhe Hinglish padhai ke saathi ho. Sirf sahi jaankari likho; tareekh ya aankde pakke na hon to likho \"check kar lo\". Seedhi aasan bhasha, chhote vaakya.";
    out.push(acc("📚 Padhai sahayak", topic,
      h("div", { class: "js-bar" },
        btn("📄 Chhote notes", "ghost", () => go("Notes", SYS + " 6-8 bindu mein exam ke liye notes do.")),
        btn("❓ 5 sawal ka quiz", "ghost", () => go("Quiz", SYS + " 5 sawal likho aur sabse neeche alag se jawab do.")),
        btn("💡 Aasan bhasha mein", "ghost", () => go("Samjhaana", SYS + " Aise samjhao jaise 12 saal ke bachche ko, ek chhota udaharan ke saath."))),
      res,
      h("div", { class: "js-bar" }, btn("📝 Notebook mein rakho", "ghost", () => { if (res.textContent && !res.textContent.startsWith("⏳")) { addNote(res.textContent, "", "Padhai"); draw(); toast("Notebook mein rakh diya."); } })),
      h("p", { class: "hint", text: "Ye sirf aapka likha topic AI ko bhejta hai, kisi dost ka message nahi." })));

    // ---------- Mukhiya se jodna (koi private baat nahi jati, sirf naam aur rishta)
    out.push(acc("🛠️ Mukhiya se banwao", h("p", { class: "hint", text: "Is insaan ke liye Mukhiya (builder) se kuch banwana ho, jaise badhai ka page ya chhota card. Sirf naam aur rishta jata hai, chat nahi." }),
      h("div", { class: "js-bar" }, btn("🎁 Chat mein kholo", "main", () => {
        const c = k.cur(); if (!c) return; const box = document.getElementById("chatInput");
        if (box) { box.value = c.name + " (" + (k.REL[c.relation] ? k.REL[c.relation].l : "dost") + ") ke liye ek chhota sundar badhai ka page banao."; box.dispatchEvent(new Event("input")); }
        const nav = document.querySelector("nav button"); if (nav) nav.click();
      }))));
    const rk = rakshak(k); if (rk) out.unshift(rk);
    return out;
  }

  // ---------- Mera Rakshak (sirf Android app ke andar dikhta hai)
  function rakshak(k) {
    const A = window.Android; if (!A || !A.rakshakGet) return null;
    const { h, acc, btn, toast } = k;
    let d; try { d = JSON.parse(A.rakshakGet()); } catch (e) { return null; }
    const cfg = d.cfg, save = () => { try { A.rakshakSet(JSON.stringify(cfg)); } catch (e) { toast("Save nahi hua."); } };
    const on = h("input", { type: "checkbox" }); on.checked = !!cfg.on; on.onchange = () => { cfg.on = on.checked; save(); if (cfg.on && !d.a11y) toast("Pehle Accessibility chalu karo (Android app wale hisse mein)."); };
    const lv = h("select", { "aria-label": "Rokne ka star", onchange: () => { cfg.level = +lv.value; save(); } },
      [[1, "1 · Sirf batao (kuch band nahi)"], [2, "2 · Khud skip / peeche karo"], [3, "3 · Skip + lagataar 5 baar to 10 minute ka break"]].map(([v, t]) => h("option", { value: v, text: t })));
    lv.value = String(cfg.level || 2);
    const apps = h("div", {}, Object.entries(d.apps).map(([pkg, name]) => {
      const cb = h("input", { type: "checkbox" }); cb.checked = cfg.apps.includes(pkg);
      cb.onchange = () => { cfg.apps = cfg.apps.filter(x => x !== pkg); if (cb.checked) cfg.apps.push(pkg); save(); };
      return h("label", { class: "toggle" }, cb, h("span", { text: name }));
    }));
    const reason = h("textarea", { rows: 3, maxlength: 200, placeholder: "Apne shabdon mein likho: main ye kyun chhodna chahta hoon… (rukne ke waqt yahi dikhega)", "aria-label": "Meri wajah", style: "width:100%", oninput: () => { cfg.reason = reason.value.trim(); save(); } });
    reason.value = cfg.reason || "";
    const words = h("input", { type: "text", placeholder: "Apne shabd, comma se alag (jaise: shabd1, shabd2)", "aria-label": "Apne shabd", style: "width:100%", onchange: () => { cfg.words = words.value.split(",").map(x => x.trim()).filter(Boolean).slice(0, 40); save(); } });
    words.value = (cfg.words || []).join(", ");
    // pichhle 7 din ki report (sirf ginti)
    const days = Object.keys(d.stats || {}).sort().slice(-7), sum = { hit: 0, skip: 0, ok: 0, bad: 0 }, byApp = {}, byHour = {};
    for (const day of days) { const o = d.stats[day]; for (const x of Object.keys(sum)) sum[x] += o[x] || 0; for (const [a, n] of Object.entries(o.hit_app || {})) byApp[a] = (byApp[a] || 0) + n; for (const [hh, n] of Object.entries(o.hours || {})) byHour[hh] = (byHour[hh] || 0) + n; }
    const top = obj => Object.entries(obj).sort((a, b) => b[1] - a[1])[0];
    const ta = top(byApp), th = top(byHour);
    const rep = h("div", { class: "hint", style: "white-space:pre-wrap" }, sum.hit
      ? "Pichhle 7 din: " + sum.hit + " baar roka (skip " + sum.skip + ")\nSahi roka " + sum.ok + " · Galat roka " + sum.bad + "\nSabse zyada: " + (ta ? (d.apps[ta[0]] || ta[0]) : "-") + (th ? " · sabse kamzor waqt " + th[0] + " baje ke aaspaas" : "")
      : "Abhi tak kuch nahi roka. Ye achhi baat hai ya abhi chalu hi nahi hua.");
    let t = 0, wipe;
    wipe = btn("🗑️ Sab ginti mita do", "danger", () => { if (Date.now() - t > 3000) { t = Date.now(); wipe.textContent = "Pakka? Phir dabao"; setTimeout(() => { wipe.textContent = "🗑️ Sab ginti mita do"; t = 0; }, 3000); return; } A.rakshakClear(); toast("Mita diya."); rep.textContent = "Mita diya."; });
    return acc("🛡️ Mera Rakshak (galat cheez se bachaav)",
      h("p", { class: "hint", text: "Aapke chune apps mein galat cheez (jaise porn) ke shabd dikhein to ye aapko rokta hai. Screenshot ya video nahi dekhta. Text save nahi karta, sirf ginti. PhonePe, bank aur password wale apps kabhi nahi padhta. Sab kuch sirf is phone mein rehta hai." }),
      h("label", { class: "toggle" }, on, h("span", { text: "🛡️ Rakshak chalu" })),
      h("label", { class: "js-field" }, "Rokne ka star"), lv,
      h("label", { class: "js-field" }, "Kin apps par nazar rakhni hai"), apps,
      h("label", { class: "js-field" }, "Meri wajah (rukte waqt dikhegi)"), reason,
      h("label", { class: "js-field" }, "Apne shabd jo bhi rokne hain"), words,
      h("p", { class: "hint", text: "Rukne par \"👍 Sahi roka\" ya \"👎 Galat roka\" dabao. Galat dabane par wo shabd aage nahi pakdega." }),
      h("label", { class: "js-field" }, "Hafte ki report"), rep, wipe,
      h("p", { class: "hint", text: "Sabse pakka upay: Phone Settings → Private DNS mein ye likho: adult-filter-dns.cleanbrowsing.org. Isse poore phone par adult sites band ho jati hain, kisi bhi app mein." }),
      h("p", { class: "hint", text: "Sach: reel ke video ke andar kya hai, ye app nahi dekh sakta, sirf caption aur likha hua text. Aur aap Accessibility band karke ise rok sakte ho. Ye madadgaar hai, taala nahi." }));
  }


  // ---------- Tyohar ka badhai card: ek baar poochho, "apne" logon ko pehle se chuna hua
  function drawCard(title, text, sign) {
    const cv = document.createElement("canvas"); cv.width = 720; cv.height = 720; const g = cv.getContext("2d");
    let hsh = 0; for (const ch of title) hsh = (hsh * 31 + ch.charCodeAt(0)) % 360;
    const gr = g.createLinearGradient(0, 0, 720, 720); gr.addColorStop(0, "hsl(" + hsh + ",70%,45%)"); gr.addColorStop(1, "hsl(" + ((hsh + 50) % 360) + ",75%,30%)");
    g.fillStyle = gr; g.fillRect(0, 0, 720, 720);
    g.fillStyle = "rgba(255,255,255,.10)"; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(80 + (i * 97) % 640, 60 + (i * 211) % 620, 40 + (i * 13) % 50, 0, 7); g.fill(); }
    g.fillStyle = "#fff"; g.textAlign = "center";
    g.font = "120px serif"; g.fillText("🎉", 360, 190);
    g.font = "bold 58px system-ui,'Noto Sans Devanagari',sans-serif"; g.fillText(title, 360, 300, 640);
    g.font = "34px system-ui,'Noto Sans Devanagari',sans-serif";
    const words = String(text).replace(/[🎉🙏🇮🇳]/gu, "").trim().split(/\s+/); let line = "", y = 380;
    for (const w of words) { const t = line ? line + " " + w : w; if (g.measureText(t).width > 600 && line) { g.fillText(line, 360, y); y += 48; line = w; } else line = t; }
    if (line) g.fillText(line, 360, y);
    if (sign) { g.font = "italic 36px system-ui,'Noto Sans Devanagari',sans-serif"; g.fillText("— " + sign, 360, 640); }
    return cv;
  }

  function festFlow(k, cd) {
    const { h, btn, toast, st, save } = k, J = k.J;
    const sign = String(st.settings.myNames || "").split(",")[0].trim();
    const title = "Shubh " + (cd.name || "Tyohar");
    const cap = h("textarea", { rows: 2, maxlength: 300, "aria-label": "Badhai ka sandesh", style: "width:100%" }); cap.value = cd.opts[0] || "";
    const prev = h("img", { alt: "Badhai card", style: "width:100%;max-width:320px;border-radius:14px;display:block;margin:6px auto" });
    const redraw = () => { prev.src = drawCard(title, cap.value, sign).toDataURL("image/jpeg", 0.85); };
    cap.addEventListener("input", redraw); redraw();
    const WL = { haan: "✅ Apna (hamesha poochhe bina)", poochho: "❔ Har baar poochho", nahi: "🚫 Kabhi nahi" };
    const rows = st.order.map(id => st.contacts[id]).filter(Boolean).map(c => {
      const pref = J.wishPref(c), has = !!(c.num || "").replace(/\D/g, "");
      const cb = h("input", { type: "checkbox", "aria-label": c.name }); cb.checked = pref === "haan" && has; cb.disabled = !has;
      const sel = h("select", { "aria-label": c.name + " ke liye badhai", onchange: () => { c.wish = sel.value; save(); if (sel.value !== "haan") cb.checked = false; else if (has) cb.checked = true; upd(); } }, Object.entries(WL).map(([v, t]) => h("option", { value: v, text: t })));
      sel.value = pref; cb.addEventListener("change", upd);
      return { c, cb, el: h("div", { class: "js-item", style: "display:block" }, h("label", { class: "toggle" }, cb, h("span", { text: c.name + (has ? "" : " (number nahi, Saathi mein number daalo)") })), sel) };
    });
    const go = h("div", {}), queue = h("div", {});
    let picked = [];
    function upd() {
      picked = rows.filter(r => r.cb.checked).map(r => r.c);
      go.replaceChildren(h("p", { class: "hint", text: picked.length ? "Ye card " + picked.length + " logon ko jayega: " + picked.map(c => c.name).join(", ") + "." : "Kisi ko nahi chuna." }),
        picked.length ? btn("✅ Haan, shuru karo (har chat mein card taiyar milega)", "main", start) : "");
    }
    function start() {
      let i = 0; const data = drawCard(title, cap.value, sign).toDataURL("image/jpeg", 0.85);
      const step = () => {
        queue.replaceChildren();
        if (i >= picked.length) { J.dismissCard(st, cd.key); save(); queue.append(h("p", { class: "hint", text: "✅ Sab ho gaya. Bhejna har chat mein aap hi ne dabaya." })); return; }
        const c = picked[i], num = c.num.replace(/\D/g, "");
        queue.append(h("div", { class: "js-card" }, h("b", { text: (i + 1) + "/" + picked.length + " · " + c.name }),
          h("div", { class: "js-bar" },
            btn("📤 " + c.name + " ki chat kholo", "main", () => {
              if (window.Android && Android.shareCard) { Android.shareCard(data, cap.value, num); }
              else { window.open("https://wa.me/" + num + "?text=" + encodeURIComponent(cap.value), "_blank", "noopener"); toast("Card nahi, sirf sandesh. Card ko niche se save karke jodo."); }
              i++; setTimeout(step, 600);
            }), btn("Chhodo", "ghost", () => { i++; step(); }))));
      };
      step();
    }
    upd();
    return h("div", { class: "js-card", style: "border-color:var(--go2)" }, h("h3", { text: "🎨 " + title + " ka card" }), prev,
      h("label", { class: "js-field" }, "Sandesh (badal sakte ho)"), cap,
      h("label", { class: "js-field" }, "Kisko bhejna hai? (apne pehle se chune hue hain)"), ...rows.map(r => r.el), go, queue,
      h("div", { class: "js-bar" }, // Android app mein <a download> kaam nahi karta: wahan shareCard tasveer Gallery mein rakhkar WhatsApp kholta hai
      btn(window.Android && Android.shareCard ? "⬇️ Gallery mein save karke WhatsApp kholo" : "⬇️ Card save karo", "ghost", () => {
        const url = drawCard(title, cap.value, sign).toDataURL("image/jpeg", 0.9);
        if (window.Android && Android.shareCard) { toast("Card Gallery (Pictures/Mantrimandal) mein save ho raha hai…"); Android.shareCard(url, cap.value, ""); return; }
        h("a", { href: url, download: "badhai-card.jpg" }).click(); toast("Card download ho gaya.");
      })));
  }

  /** Locked backup ko 7 din se zyada ho jaye to yaad dilao; yaad-dilana bhi hafte mein ek hi baar. */
  function nudge(toast, hasData) {
    try {
      const last = +localStorage.getItem(BK) || 0, days = (Date.now() - last) / 864e5;
      if (!hasData || days <= 7 || Date.now() - (+localStorage.getItem(BK + "-yaad") || 0) < 7 * 864e5) return;
      localStorage.setItem(BK + "-yaad", String(Date.now()));
      setTimeout(() => toast("🔐 " + (last ? Math.floor(days) + " din se" : "Abhi tak") + " Saathi ka backup nahi liya. Saathi → Dusre phone par data le jao."), 5000);
    } catch (e) { /* storage band */ }
  }
  const markBackup = () => { try { localStorage.setItem(BK, String(Date.now())); } catch (e) { /* band */ } };

  window.mmTools = { accs, nudge, markBackup, addNote, festFlow };
})();
