/* jawab-tools.js: Saathi ke chhote auzaar. Notebook, Padhai sahayak, backup yaad dilana, Mukhiya se jodna.
   Sab kuch sirf is phone ke browser mein ("mm-notes"). Cloud mein kuch nahi jata. */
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
    return out;
  }

  /** Locked backup ko 7 din se zyada ho jaye to ek baar yaad dilao. */
  function nudge(toast, hasData) {
    try {
      const last = +localStorage.getItem(BK) || 0, days = (Date.now() - last) / 864e5;
      if (hasData && days > 7) setTimeout(() => toast("🔐 " + (last ? Math.floor(days) + " din se" : "Abhi tak") + " Saathi ka backup nahi liya. Saathi → Dusre phone par data le jao."), 5000);
    } catch (e) { /* storage band */ }
  }
  const markBackup = () => { try { localStorage.setItem(BK, String(Date.now())); } catch (e) { /* band */ } };

  window.mmTools = { accs, nudge, markBackup, addNote };
})();
