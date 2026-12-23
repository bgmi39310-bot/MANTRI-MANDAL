/* mlog.js: Nidaan. Har error aur har AI call yaad rakhta hai taaki "kya toota, kitni API lagi" saaf dikhe.
   window.mmLog = { err(src,msg), call(model,ok), calls(), list(), clear(), report() } */
(function (root) {
  "use strict";
  const K = "mm_log_v1", day = () => new Date().toISOString().slice(0, 10);
  const load = () => { try { const d = JSON.parse(localStorage.getItem(K) || "{}"); return { e: d.e || [], c: d.c || {} }; } catch (x) { return { e: [], c: {} }; } };
  const save = d => { try { localStorage.setItem(K, JSON.stringify(d)); } catch (x) {} };
  function err(src, msg) { const d = load(); d.e.push({ t: Date.now(), s: String(src).slice(0, 30), m: String(msg).slice(0, 220) }); d.e = d.e.slice(-40); save(d); }
  function call(model, ok) { const d = load(), k = day(); (d.c[k] = d.c[k] || {}); const m = d.c[k][model] = d.c[k][model] || [0, 0]; m[ok ? 0 : 1]++; Object.keys(d.c).sort().slice(0, -7).forEach(x => delete d.c[x]); save(d); }
  const calls = () => (load().c[day()] || {});
  const total = () => Object.values(calls()).reduce((a, m) => a + m[0] + m[1], 0);
  const list = () => load().e.slice().reverse();
  const clear = () => save({ e: [], c: load().c });
  function report() {
    const c = calls(), l = list().slice(0, 15).map(x => new Date(x.t).toLocaleTimeString("hi-IN") + " [" + x.s + "] " + x.m);
    return "Aaj ki AI calls: " + (Object.keys(c).map(k => k + " ok=" + c[k][0] + " fail=" + c[k][1]).join("; ") || "0") + "\n\nAakhri errors:\n" + (l.join("\n") || "koi nahi");
  }
  if (typeof window !== "undefined") {
    window.addEventListener("error", e => err("page", (e.message || "") + " @" + String(e.filename || "").split("/").pop() + ":" + e.lineno));
    window.addEventListener("unhandledrejection", e => err("promise", e.reason && e.reason.message || e.reason));
  }
  root.mmLog = { err, call, calls, total, list, clear, report };
})(typeof window !== "undefined" ? window : globalThis);
