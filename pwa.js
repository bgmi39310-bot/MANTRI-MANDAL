// pwa.js: service worker, install button, offline patti, naya version ki suchna
(() => {
  const el = (t, css, txt) => { const x = document.createElement(t); if (css) x.style.cssText = css; if (txt) x.textContent = txt; return x; };
  const okHost = location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";

  // offline patti
  const bar = el("div", "position:fixed;left:0;right:0;top:0;z-index:50;background:#b45309;color:#fff;text-align:center;padding:6px 10px;font-size:13px;padding-top:calc(6px + env(safe-area-inset-top))", "📴 Internet nahi hai. Tayyar jawab chalenge, AI aur GitHub nahi.");
  bar.setAttribute("role", "status"); bar.hidden = true;
  const sync = () => { bar.hidden = navigator.onLine; };
  addEventListener("online", sync); addEventListener("offline", sync);
  const mount = () => { document.body.append(bar); sync(); };
  document.body ? mount() : addEventListener("DOMContentLoaded", mount);

  // install button
  let ask = null;
  const chip = el("button", "position:fixed;right:12px;bottom:84px;z-index:40;width:auto;margin:0;padding:10px 14px;border-radius:999px;border:0;background:linear-gradient(135deg,#4a3fd1,#7a5cf0);color:#fff;font-weight:700;box-shadow:0 6px 18px rgba(74,63,209,.4)", "📲 App install karein");
  chip.type = "button"; chip.hidden = true;
  chip.onclick = async () => { if (!ask) return; chip.hidden = true; ask.prompt(); try { await ask.userChoice; } catch (e) {} ask = null; };
  const close = el("button", "position:fixed;right:6px;bottom:128px;z-index:41;width:26px;height:26px;margin:0;padding:0;border-radius:50%;border:0;background:#0008;color:#fff;font-size:13px", "✕");
  close.type = "button"; close.hidden = true; close.setAttribute("aria-label", "Install ka sujhav band karein");
  close.onclick = () => { chip.hidden = close.hidden = true; try { sessionStorage.setItem("mm-noinstall", "1"); } catch (e) {} };
  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault(); ask = e;
    let no = false; try { no = sessionStorage.getItem("mm-noinstall") === "1"; } catch (x) {}
    if (!no) { chip.hidden = close.hidden = false; }
  });
  window.addEventListener("appinstalled", () => { chip.hidden = close.hidden = true; });
  const mount2 = () => document.body.append(chip, close);
  document.body ? mount2() : addEventListener("DOMContentLoaded", mount2);

  // service worker
  if (!("serviceWorker" in navigator) || !okHost) return;
  addEventListener("load", async () => {
    try {
      const reg = await navigator.serviceWorker.register("sw.js");
      const note = w => {
        const b = el("button", "position:fixed;left:12px;right:12px;bottom:84px;z-index:60;width:auto;margin:0;padding:12px;border-radius:14px;border:0;background:#1e8e3e;color:#fff;font-weight:700", "🔄 Naya version aaya hai. Yahan dabakar taaza karein");
        b.type = "button"; b.onclick = () => { w.postMessage("skip"); location.reload(); }; document.body.append(b);
      };
      if (reg.waiting && navigator.serviceWorker.controller) note(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const w = reg.installing;
        w && w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) note(w); });
      });
    } catch (e) { /* service worker na chale to app waise hi chalti rahe */ }
  });
})();

// button dabte hi thodi der rang badle, taaki pata chale ki dab gaya
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("button"); if (!b) return; b.classList.add("tapped"); setTimeout(() => b.classList.remove("tapped"), 350); }, true);
