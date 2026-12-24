/* diagram.js: AI se aaye chhote "nuskhe" (spec) se saaf diagram banata hai.
   AI kabhi SVG/code nahi deta; wo sirf ye spec deta hai, drawing hamara code karta hai (safe + ek jaisa dikhta hai).
   window.mmDiagram = { clean(spec), draw(spec, W) -> <canvas>, TYPES }  (Node mein clean/TYPES hi chalte hain) */
(function (root) {
  "use strict";
  const TYPES = ["flow", "cycle", "tree", "time", "layers", "pyr", "venn", "pie", "bar", "geo", "map", "pic", "gf", "tf"];
  const SHAPES = ["tri", "rect", "circle", "cyl", "cone", "cube", "sphere"];
  const T = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n || 40);
  const list = (v, max, n) => (Array.isArray(v) ? v : []).slice(0, max).map(x => T(x, n)).filter(Boolean);
  const num = v => { const x = Number(String(v).replace(/,/g, "")); return isFinite(x) ? x : NaN; };

  function cleanTree(n, depth) {
    if (!n || typeof n !== "object" || depth > 3) return null;
    const o = { n: T(n.n, 40) }; if (!o.n) return null;
    o.c = (Array.isArray(n.c) ? n.c : []).slice(0, 6).map(x => cleanTree(x, depth + 1)).filter(Boolean);
    return o;
  }
  const leaves = n => (n.c && n.c.length ? n.c.reduce((a, c) => a + leaves(c), 0) : 1);

  function clean(sp) {
    if (!sp || typeof sp !== "object" || !TYPES.includes(sp.t)) return null;
    const o = { t: sp.t }, h = T(sp.h, 50); if (h) o.h = h;
    if (sp.t === "flow" || sp.t === "cycle" || sp.t === "layers" || sp.t === "pyr") {
      o.n = list(sp.n, sp.t === "cycle" ? 8 : 8, 60); if (o.n.length < (sp.t === "cycle" ? 3 : 2)) return null;
      if (sp.t === "cycle") o.m = T(sp.m, 30);
    } else if (sp.t === "tree") {
      const r = cleanTree({ n: sp.r || sp.n, c: sp.c }, 1); if (!r || !r.c.length || leaves(r) > 14) return null; o.r = r.n; o.c = r.c;
    } else if (sp.t === "time") {
      o.n = (Array.isArray(sp.n) ? sp.n : []).slice(0, 9).map(x => (Array.isArray(x) ? [T(x[0], 16), T(x[1], 90)] : null)).filter(x => x && x[0] && x[1]); if (o.n.length < 2) return null;
    } else if (sp.t === "venn") {
      const s = list(sp.s, 3, 24), want = s.length === 2 ? 3 : s.length === 3 ? 7 : 0; if (!want) return null;
      o.s = s; o.i = Array.from({ length: want }, (_, k) => T((sp.i || [])[k], 50));
    } else if (sp.t === "pie" || sp.t === "bar") {
      o.v = (Array.isArray(sp.v) ? sp.v : []).slice(0, 8).map(x => (Array.isArray(x) ? [T(x[0], 24), num(x[1])] : null)).filter(x => x && x[0] && x[1] >= 0);
      if (o.v.length < 2 || o.v.reduce((a, x) => a + x[1], 0) <= 0) return null; o.u = T(sp.u, 12);
    } else if (sp.t === "geo") {
      if (!SHAPES.includes(sp.s)) return null; o.s = sp.s; o.l = {};
      for (const [k, v] of Object.entries(sp.l && typeof sp.l === "object" ? sp.l : {}).slice(0, 12)) { const t = T(v, 24); if (t && /^[A-Za-z]{1,2}$/.test(k)) o.l[k] = t; }
      if (sp.rt) o.rt = true;
    } else if (sp.t === "gf") {
      const GM = root.mmGeom; if (!GM || !GM.F[T(sp.id, 20)]) return null; o.id = T(sp.id, 20);
    } else if (sp.t === "tf") {
      const GM = root.mmGeom; if (!GM || !GM.custom(sp)) return null;
      o.b = sp.b; for (const k of ["f", "g", "s", "tk", "r", "a", "l", "p"]) if (Array.isArray(sp[k])) o[k] = JSON.parse(JSON.stringify(sp[k].slice(0, 12))); if (sp.c === "in" || sp.c === "circum") o.c = sp.c;
    } else if (sp.t === "pic") {
      const FG = root.mmFigs; if (!FG || !FG.F[T(sp.id, 20)]) return null; o.id = T(sp.id, 20);
    } else if (sp.t === "map") {
      const I = root.mmIndia; if (!I || (sp.m && T(sp.m, 12).toLowerCase() !== "india")) return null;
      const seen = new Set(), fs = []; (Array.isArray(sp.n) ? sp.n : []).slice(0, 40).forEach(x => { const f = I.find(T(x, 40)); if (f && !seen.has(f.n)) { seen.add(f.n); fs.push(f.n); } });
      if (!fs.length) return null; o.m = "india"; o.n = fs.slice(0, 16);
    }
    return o;
  }

  // ---------------- drawing ----------------
  const FONT = '"Noto Sans Devanagari","Noto Sans",system-ui,sans-serif', INK = "#1b1b2f", GO = "#4a3fd1", LINE = "#8a84d6";
  const PAL = ["#e8e6ff", "#dff3ea", "#fff1d6", "#fde2e2", "#e0f0ff", "#f1e3ff", "#e9f5d8", "#ffe7f1"], STR = ["#4a3fd1", "#1f8f5f", "#c07a00", "#c0392b", "#1c7ed6", "#8e44ad", "#5b8c1a", "#d6336c"];

  function wrap(g, text, maxW) {
    const words = String(text).split(" "), out = []; let cur = "";
    for (const w of words) { const t = cur ? cur + " " + w : w; if (g.measureText(t).width <= maxW || !cur) cur = t; else { out.push(cur); cur = w; } }
    if (cur) out.push(cur);
    return out;
  }
  function textBox(g, x, y, w, h, text, fill, stroke, size) {
    g.fillStyle = fill; g.strokeStyle = stroke; g.lineWidth = 3; rr(g, x, y, w, h, 14); g.fill(); g.stroke();
    g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle";
    let sz = size || 26, lines; do { g.font = sz + "px " + FONT; lines = wrap(g, text, w - 24); sz -= 2; } while (lines.length * (sz + 12) > h - 8 && sz > 14);
    const lh = sz + 12, y0 = y + h / 2 - ((lines.length - 1) * lh) / 2; lines.forEach((l, i) => g.fillText(l, x + w / 2, y0 + i * lh));
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function arrow(g, x1, y1, x2, y2, col) {
    g.strokeStyle = col || GO; g.fillStyle = col || GO; g.lineWidth = 4; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    const a = Math.atan2(y2 - y1, x2 - x1), s = 16; g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - s * Math.cos(a - 0.4), y2 - s * Math.sin(a - 0.4)); g.lineTo(x2 - s * Math.cos(a + 0.4), y2 - s * Math.sin(a + 0.4)); g.closePath(); g.fill();
  }
  const lab = (g, t, x, y, o) => { o = o || {}; g.font = (o.b ? "bold " : "") + (o.s || 26) + "px " + FONT; g.textAlign = o.a || "center"; g.textBaseline = "middle"; g.fillStyle = o.c || INK; g.fillText(t, x, y); };

  function dFlow(g, sp, W) {
    const n = sp.n.length, bw = Math.min(W - 160, 700), bh = 74, gap = 46, x = (W - bw) / 2; let y = 10;
    sp.n.forEach((t, i) => { textBox(g, x, y, bw, bh, t, PAL[i % PAL.length], STR[i % STR.length]); if (i < n - 1) arrow(g, W / 2, y + bh + 4, W / 2, y + bh + gap - 4); y += bh + gap; });
    return y - gap + 10;
  }
  function hFlow(sp, W) { const n = sp.n.length; return n * 74 + (n - 1) * 46 + 20; }
  function dCycle(g, sp, W, H) {
    const n = sp.n.length, cx = W / 2, cy = H / 2, rx = W / 2 - 150, ry = H / 2 - 60, bw = 250, bh = 74, pts = [];
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
    for (let i = 0; i < n; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % n], dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 1, t1 = Math.min(0.5, (Math.min(bw / Math.abs(dx || 1e-6), bh / Math.abs(dy || 1e-6)) / 2) + 0.04);
      arrow(g, x1 + dx * t1, y1 + dy * t1, x2 - dx * t1, y2 - dy * t1, LINE);
    }
    pts.forEach(([x, y], i) => textBox(g, x - bw / 2, y - bh / 2, bw, bh, sp.n[i], PAL[i % PAL.length], STR[i % STR.length], 24));
    if (sp.m) lab(g, sp.m, cx, cy, { b: 1, s: 30, c: GO });
  }
  function dTree(g, sp, W) {
    const root = { n: sp.r, c: sp.c }, L = leaves(root), depth = d => 1 + Math.max(0, ...(d.c || []).map(depth)), D = depth(root), lh = 130, bh = 70;
    const bw = Math.max(110, Math.min(220, (W - 20) / L - 12)); let leaf = 0; const pos = [];
    (function lay(n, d) { n.d = d; if (!n.c || !n.c.length) { n.x = 10 + (leaf + 0.5) * ((W - 20) / L); leaf++; } else { n.c.forEach(c => lay(c, d + 1)); n.x = (n.c[0].x + n.c[n.c.length - 1].x) / 2; } pos.push(n); })(root, 0);
    pos.forEach(n => (n.c || []).forEach(c => { g.strokeStyle = LINE; g.lineWidth = 3; g.beginPath(); g.moveTo(n.x, 10 + n.d * lh + bh); g.lineTo(n.x, 10 + n.d * lh + bh + (lh - bh) / 2); g.lineTo(c.x, 10 + n.d * lh + bh + (lh - bh) / 2); g.lineTo(c.x, 10 + c.d * lh); g.stroke(); }));
    pos.forEach(n => textBox(g, n.x - bw / 2, 10 + n.d * lh, bw, bh, n.n, PAL[n.d % PAL.length], STR[n.d % STR.length], 22));
  }
  function hTree(sp, W) { const d = n => 1 + Math.max(0, ...(n.c || []).map(d)); return d({ c: sp.c }) * 130 + 10; }
  function dTime(g, sp, W) {
    const x0 = 190; let y = 20;
    g.strokeStyle = LINE; g.lineWidth = 5; const total = sp.n.length * 100; g.beginPath(); g.moveTo(x0, 10); g.lineTo(x0, total - 10); g.stroke();
    sp.n.forEach(([yr, t], i) => {
      const cy = 50 + i * 100; g.fillStyle = STR[i % STR.length]; g.beginPath(); g.arc(x0, cy, 13, 0, 7); g.fill();
      lab(g, yr, x0 - 28, cy, { a: "right", b: 1, s: 28, c: GO });
      g.font = "26px " + FONT; g.textAlign = "left"; g.textBaseline = "middle"; g.fillStyle = INK; const ls = wrap(g, t, W - x0 - 60); ls.slice(0, 3).forEach((l, k, a) => g.fillText(l, x0 + 34, cy + (k - (a.length - 1) / 2) * 32));
    });
  }
  const hTime = sp => sp.n.length * 100;
  function dLayers(g, sp, W) {
    const n = sp.n.length, bh = 86; sp.n.forEach((t, i) => { const y = 10 + i * (bh + 6); g.fillStyle = PAL[i % PAL.length]; g.strokeStyle = STR[i % STR.length]; g.lineWidth = 3; rr(g, 20, y, W - 40, bh, 10); g.fill(); g.stroke(); g.fillStyle = INK; g.font = "26px " + FONT; g.textAlign = "center"; g.textBaseline = "middle"; const ls = wrap(g, t, W - 100); ls.slice(0, 2).forEach((l, k, a) => g.fillText(l, W / 2, y + bh / 2 + (k - (a.length - 1) / 2) * 32)); });
  }
  const hLayers = sp => sp.n.length * 92 + 20;
  function dPyr(g, sp, W) {
    const n = sp.n.length, bh = 92, top = 90, base = W - 60;
    sp.n.forEach((t, i) => { const y = 10 + i * bh, wt = top + ((base - top) * i) / Math.max(1, n - 1), wb = top + ((base - top) * (i + 1)) / Math.max(1, n), cx = W / 2;
      g.fillStyle = PAL[i % PAL.length]; g.strokeStyle = STR[i % STR.length]; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - wt / 2, y); g.lineTo(cx + wt / 2, y); g.lineTo(cx + wb / 2, y + bh - 4); g.lineTo(cx - wb / 2, y + bh - 4); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = INK; g.font = "24px " + FONT; g.textAlign = "center"; g.textBaseline = "middle"; const ls = wrap(g, t, Math.max(130, wt - 10)); ls.slice(0, 2).forEach((l, k, a) => g.fillText(l, cx, y + bh / 2 + (k - (a.length - 1) / 2) * 28)); });
  }
  const hPyr = sp => sp.n.length * 92 + 20;
  function dVenn(g, sp, W, H) {
    const s = sp.s, r = 190, cs = s.length === 2 ? [[W / 2 - 110, H / 2], [W / 2 + 110, H / 2]] : [[W / 2 - 100, H / 2 - 70], [W / 2 + 100, H / 2 - 70], [W / 2, H / 2 + 100]];
    cs.forEach(([x, y], i) => { g.fillStyle = ["rgba(74,63,209,.22)", "rgba(31,143,95,.22)", "rgba(192,122,0,.22)"][i]; g.strokeStyle = STR[i]; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); });
    const at = s.length === 2 ? [[cs[0][0] - 90, cs[0][1]], [cs[1][0] + 90, cs[1][1]], [W / 2, H / 2]] : [[cs[0][0] - 70, cs[0][1] - 50], [cs[1][0] + 70, cs[1][1] - 50], [cs[2][0], cs[2][1] + 80], [W / 2, cs[0][1] - 40], [cs[1][0] - 30, cs[2][1] - 30], [cs[0][0] + 30, cs[2][1] - 30], [W / 2, H / 2 - 5]];
    s.forEach((t, i) => { const p = s.length === 2 ? [cs[i][0] + (i ? 80 : -80), cs[i][1] - r - 24] : [cs[i][0] + (i === 0 ? -80 : i === 1 ? 80 : 0), cs[i][1] + (i === 2 ? r + 28 : -r - 24)]; lab(g, t, p[0], p[1], { b: 1, s: 28, c: STR[i] }); });
    sp.i.forEach((t, i) => { if (!t) return; g.font = "22px " + FONT; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = INK; wrap(g, t, 150).slice(0, 3).forEach((l, k, a) => g.fillText(l, at[i][0], at[i][1] + (k - (a.length - 1) / 2) * 26)); });
  }
  function dPie(g, sp, W, H) {
    const tot = sp.v.reduce((a, x) => a + x[1], 0), cx = 270, cy = H / 2, r = Math.min(220, H / 2 - 20); let a0 = -Math.PI / 2;
    sp.v.forEach(([t, v], i) => { const a1 = a0 + (v / tot) * 2 * Math.PI; g.fillStyle = STR[i % STR.length]; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, a0, a1); g.closePath(); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 3; g.stroke(); a0 = a1; });
    sp.v.forEach(([t, v], i) => { const y = 60 + i * 56; g.fillStyle = STR[i % STR.length]; g.fillRect(540, y - 14, 28, 28); lab(g, t + " — " + (Math.round((v / tot) * 1000) / 10) + "%" + (sp.u ? " (" + v + " " + sp.u + ")" : ""), 580, y, { a: "left", s: 25 }); });
  }
  function dBar(g, sp, W, H) {
    const mx = Math.max(...sp.v.map(x => x[1])) || 1, n = sp.v.length, L = 90, B = H - 90, T0 = 40, bw = Math.min(110, (W - L - 30) / n - 16);
    g.strokeStyle = "#999"; g.lineWidth = 2; g.beginPath(); g.moveTo(L, T0); g.lineTo(L, B); g.lineTo(W - 20, B); g.stroke();
    sp.v.forEach(([t, v], i) => { const x = L + 16 + i * ((W - L - 30) / n), hh = (v / mx) * (B - T0 - 30); g.fillStyle = STR[i % STR.length]; g.fillRect(x, B - hh, bw, hh); lab(g, String(v) + (sp.u ? " " + sp.u : ""), x + bw / 2, B - hh - 16, { s: 22, b: 1 }); g.font = "22px " + FONT; g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "top"; wrap(g, t, bw + 24).slice(0, 2).forEach((l, k) => g.fillText(l, x + bw / 2, B + 10 + k * 26)); });
  }
  function dGeo(g, sp, W, H) {
    const l = sp.l, cx = W / 2, cy = H / 2; g.lineWidth = 4; g.strokeStyle = GO; g.fillStyle = "#eceaff";
    const L = (k, x, y, o) => { if (l[k]) lab(g, l[k], x, y, Object.assign({ s: 28, b: 1, c: "#c0392b" }, o)); };
    const V = (t, x, y) => lab(g, t, x, y, { s: 30, b: 1, c: INK });
    if (sp.s === "tri") {
      const A = [cx - 220, cy + 140], B = [cx + 220, cy + 140], C = sp.rt ? [cx + 220, cy - 150] : [cx + 20, cy - 160];
      g.beginPath(); g.moveTo(...A); g.lineTo(...B); g.lineTo(...C); g.closePath(); g.fill(); g.stroke();
      if (sp.rt) { g.strokeRect(B[0] - 34, B[1] - 34, 34, 34); }
      V(l.A || "A", A[0] - 26, A[1] + 12); V(l.B || "B", B[0] + 26, B[1] + 12); V(l.C || "C", C[0] + (sp.rt ? 26 : 0), C[1] - 26);
      L("c", (A[0] + B[0]) / 2, A[1] + 40); L("a", sp.rt ? B[0] + 60 : (B[0] + C[0]) / 2 + 36, (B[1] + C[1]) / 2); L("b", (A[0] + C[0]) / 2 - 50, (A[1] + C[1]) / 2 - 6);
    } else if (sp.s === "rect") {
      const w = 440, h = 250, x = cx - w / 2, y = cy - h / 2; g.fillRect(x, y, w, h); g.strokeRect(x, y, w, h);
      V(l.A || "A", x - 26, y + h + 18); V(l.B || "B", x + w + 26, y + h + 18); V(l.C || "C", x + w + 26, y - 18); V(l.D || "D", x - 26, y - 18);
      L("l", cx, y + h + 44); L("w", x + w + 62, cy); if (l.d) { g.setLineDash([10, 8]); g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w, y); g.stroke(); g.setLineDash([]); L("d", cx - 20, cy - 20); }
    } else if (sp.s === "circle") {
      const r = 200; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = GO; g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill(); V(l.O || "O", cx - 20, cy + 22);
      g.lineWidth = 4; g.strokeStyle = "#c0392b"; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + r * 0.8, cy - r * 0.6); g.stroke(); L("r", cx + r * 0.4 + 24, cy - r * 0.3 - 24);
      if (l.d) { g.strokeStyle = "#1f8f5f"; g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.stroke(); L("d", cx - r * 0.5, cy + 30, { c: "#1f8f5f" }); }
      if (l.ch) { g.strokeStyle = "#c07a00"; g.beginPath(); g.moveTo(cx - r * 0.8, cy + r * 0.6); g.lineTo(cx + r * 0.6, cy + r * 0.8); g.stroke(); L("ch", cx - 20, cy + r * 0.7 + 30, { c: "#c07a00" }); }
    } else if (sp.s === "cyl") {
      const rx = 130, ry = 40, top = cy - 150, bot = cy + 150; g.beginPath(); g.moveTo(cx - rx, top); g.lineTo(cx - rx, bot); g.ellipse(cx, bot, rx, ry, 0, Math.PI, 0, true); g.lineTo(cx + rx, top); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(cx, top, rx, ry, 0, 0, 7); g.fillStyle = "#dcd8ff"; g.fill(); g.stroke(); g.setLineDash([8, 8]); g.beginPath(); g.ellipse(cx, bot, rx, ry, 0, Math.PI, 0); g.stroke(); g.setLineDash([]);
      g.strokeStyle = "#c0392b"; g.beginPath(); g.moveTo(cx, top); g.lineTo(cx + rx, top); g.stroke(); L("r", cx + rx / 2, top - 26); g.beginPath(); g.moveTo(cx + rx + 40, top); g.lineTo(cx + rx + 40, bot); g.stroke(); L("h", cx + rx + 80, cy);
    } else if (sp.s === "cone") {
      const rx = 170, ry = 46, ap = cy - 190, bot = cy + 140; g.beginPath(); g.moveTo(cx, ap); g.lineTo(cx - rx, bot); g.ellipse(cx, bot, rx, ry, 0, Math.PI, 0, true); g.closePath(); g.fill(); g.stroke();
      g.setLineDash([8, 8]); g.beginPath(); g.ellipse(cx, bot, rx, ry, 0, Math.PI, 0); g.stroke(); g.beginPath(); g.moveTo(cx, ap); g.lineTo(cx, bot); g.stroke(); g.setLineDash([]);
      g.strokeStyle = "#c0392b"; g.beginPath(); g.moveTo(cx, bot); g.lineTo(cx + rx, bot); g.stroke(); L("r", cx + rx / 2, bot + 30); L("h", cx - 36, cy - 20); L("l", cx + rx / 2 + 50, cy - 20);
    } else if (sp.s === "cube") {
      const a = 240, o = 90, x = cx - a / 2 - o / 2, y = cy - a / 2 + o / 2; g.fillRect(x, y, a, a); g.strokeRect(x, y, a, a);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + o, y - o); g.lineTo(x + a + o, y - o); g.lineTo(x + a, y); g.closePath(); g.fillStyle = "#dcd8ff"; g.fill(); g.stroke();
      g.beginPath(); g.moveTo(x + a, y); g.lineTo(x + a + o, y - o); g.lineTo(x + a + o, y + a - o); g.lineTo(x + a, y + a); g.closePath(); g.fillStyle = "#cfcaf7"; g.fill(); g.stroke(); L("a", cx, y + a + 36);
    } else {
      const r = 190; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.stroke(); g.setLineDash([8, 8]); g.beginPath(); g.ellipse(cx, cy, r, 50, 0, 0, 7); g.stroke(); g.setLineDash([]);
      g.strokeStyle = "#c0392b"; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + r, cy); g.stroke(); g.fillStyle = GO; g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill(); L("r", cx + r / 2, cy - 26);
    }
  }
  function dPic(g, sp, W, H) {
    const f = root.mmFigs.F[sp.id], im = root.mmFigs.img(sp.id), k = (f.svg ? (W - 60) : 410) / f.w, iw = f.svg ? W - 60 : 410, ih = f.h * k, x0 = (W - iw) / 2, y0 = 10;
    if (im && im.complete && im.naturalWidth) g.drawImage(im, x0, y0, iw, ih); else lab(g, "चित्र लोड हो रहा है…", W / 2, H / 2, { s: 20, c: "#888" });
    if (f.svg) { g.font = "14px " + FONT; g.fillStyle = "#777"; g.textAlign = "center"; g.fillText(f.cr, W / 2, H - 16); return; }
    g.lineWidth = 1.5; g.strokeStyle = "#555"; g.fillStyle = INK; g.font = "600 24px " + FONT; g.textBaseline = "middle";
    f.L.forEach(r => { const y = y0 + r[0] * k; g.beginPath(); g.moveTo(x0 - 4, y); g.lineTo(x0 - 18, y); g.stroke(); g.textAlign = "right"; g.fillText(r[1], x0 - 24, y); });
    f.R.forEach(r => { const y = y0 + r[0] * k; g.beginPath(); g.moveTo(x0 + iw + 4, y); g.lineTo(x0 + iw + 18, y); g.stroke(); g.textAlign = "left"; g.fillText(r[1], x0 + iw + 24, y); });
    g.font = "14px " + FONT; g.fillStyle = "#777"; g.textAlign = "center"; g.fillText(f.cr, W / 2, H - 16);
  }
  const SIZE = { tf: () => 640, flow: sp => hFlow(sp), cycle: () => 760, tree: (sp, W) => hTree(sp, W), time: sp => hTime(sp), layers: sp => hLayers(sp), pyr: sp => hPyr(sp), venn: () => 620, pie: () => 520, bar: () => 520, geo: () => 560, map: () => 940, gf: () => 640, pic: (sp, W) => { const f = root.mmFigs.F[sp.id]; return Math.round(f.h * ((f.svg ? W - 60 : 410) / f.w)) + 90; } };
  const DRAW = { tf: (g, sp, W, H) => root.mmGeom.draw(g, root.mmGeom.custom(sp), W, H, FONT), gf: (g, sp, W, H) => root.mmGeom.draw(g, sp.id, W, H, FONT), pic: dPic, flow: dFlow, cycle: dCycle, tree: dTree, time: dTime, layers: dLayers, pyr: dPyr, venn: dVenn, pie: dPie, bar: dBar, geo: dGeo, map: (g, sp, W, H) => root.mmIndia.draw(g, W, H, sp.n.map(n => root.mmIndia.find(n)).filter(Boolean), FONT) };
  function draw(sp, W) {
    const s = clean(sp); if (!s) return null; W = W || 1000;
    const H = Math.min(1500, Math.max(300, SIZE[s.t](s, W))), pad = s.h ? 64 : 0, c = document.createElement("canvas"); c.width = W; c.height = H + pad;
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    if (s.h) lab(g, s.h, W / 2, 30, { b: 1, s: 30, c: GO });
    g.save(); g.translate(0, pad); DRAW[s.t](g, s, W, H); g.restore();
    return c;
  }
  root.mmDiagram = { clean, draw, TYPES, SHAPES };
})(typeof window !== "undefined" ? window : globalThis);
