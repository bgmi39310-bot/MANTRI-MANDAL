/* figures.js: AI सिर्फ़ नाप देता है (JSON), चित्र app खुद बनाता है और कोण/लंबाई जाँचता है।
   {"points":{"A":[0,0],..},"lines":[["A","B"],["A","C","dash"]],"circles":[{"c":"O","r":5}],
    "angles":[{"at":"A","from":"B","to":"C","deg":60}],"lengths":[{"a":"A","b":"B","len":120,"label":"120 m"}]}
    "circles" में "from","to" (चाप), "fill", "on":["A"], "touch":[["A","B"]]; "fill":[[बहुभुज]], "parallel"/"equal":[[["A","B"],["C","D"]]], "perp":[[["A","D"],["B","C"]]], "mid":[["M","A","B"]]
   {"chart":"bar"|"pie","labels":[..],"values":[..]}
   {"solid":"cylinder"|"cone"|"sphere"|"hemisphere"|"cuboid","r":7,"h":10,"l":..,"b":..} */
(function (root) {
  "use strict";
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const num = v => typeof v === "number" && Number.isFinite(v);
  const svg = (w, h, body) => {
    let x0 = 0, y0 = 0, x1 = +w, y1 = +h;
    for (const m of body.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)"([^>]*)>([^<]*)</g)) {
      const x = +m[1], y = +m[2], len = m[4].length * 8.5, left = /middle/.test(m[3]) ? x - len / 2 : x;
      x0 = Math.min(x0, left - 4); x1 = Math.max(x1, left + len + 4); y0 = Math.min(y0, y - 14); y1 = Math.max(y1, y + 14);
    }
    const W = Math.max(x1 - x0, 260);
    x0 -= (W - (x1 - x0)) / 2;                       // पतली आकृति (ऊँची मीनार) बहुत बड़ी न दिखे
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + [f(x0), f(y0), f(W), f(y1 - y0)].join(" ") + '" font-size="15" font-family="sans-serif"><rect x="' + f(x0) + '" y="' + f(y0) + '" width="' + f(W) + '" height="' + f(y1 - y0) + '" fill="#fff"/>' + body + "</svg>";
  };
  // एक-दूसरे पर चढ़े label थोड़ा खिसकाओ
  function spread(body) {
    const T = [...body.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)"([^>]*)>([^<]*)</g)].map(m => ({ i: m.index, raw: m[0], x: +m[1], y: +m[2], w: m[4].length * 8 + 4, more: m[3], t: m[4] }));
    for (let round = 0; round < 12; round++) {
      let moved = false;
      for (let a = 0; a < T.length; a++) for (let b = a + 1; b < T.length; b++) {
        const p = T[a], q = T[b], dx = q.x - p.x, dy = q.y - p.y, ox = (p.w + q.w) / 2 - Math.abs(dx), oy = 16 - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        if (oy <= ox) { const d = (oy / 2 + 0.5) * (dy < 0 ? -1 : 1); p.y -= d; q.y += d; } else { const d = (ox / 2 + 0.5) * (dx < 0 ? -1 : 1); p.x -= d; q.x += d; }
      }
      if (!moved) break;
    }
    for (let k = T.length - 1; k >= 0; k--) { const t = T[k]; body = body.slice(0, t.i) + '<text x="' + f(t.x) + '" y="' + f(t.y) + '"' + t.more + ">" + t.t + "<" + body.slice(t.i + t.raw.length); }
    return body;
  }
  const f = v => Math.round(v * 10) / 10;
  const text = (x, y, t, more) => '<text x="' + f(x) + '" y="' + f(y) + '" text-anchor="middle" dominant-baseline="middle" stroke="#fff" stroke-width="4" paint-order="stroke" ' + (more || "") + ">" + esc(t) + "</text>";
  const line = (a, b, dash) => '<line x1="' + f(a[0]) + '" y1="' + f(a[1]) + '" x2="' + f(b[0]) + '" y2="' + f(b[1]) + '" stroke="#111" stroke-width="2"' + (dash ? ' stroke-dasharray="6 5"' : "") + "/>";

  // ऊँचाई-दूरी: AI सिर्फ़ कोण, दिशा (side) और दी हुई दूरी बताता है; निर्देशांक app खुद निकालता है
  const bad = m => ({ svg: "", errors: [m] });
  const cot = d => 1 / Math.tan(d * Math.PI / 180), acute = d => num(d) && d > 0 && d < 90, r2 = v => Math.round(v * 100) / 100;
  const sign = p => p.side === "left" ? -1 : p.side === "right" || p.side === "opposite" ? 1 : 0;
  // बीच के बिंदु से कई मीनारें
  function towers(e) {
    const T = e.towers.slice(0, 3), M = e.point || "M", unit = e.unit ? " " + e.unit : "";
    if (!T.every(t => t && t.name && acute(t.angle) && sign(t))) return bad("हर मीनार का कोण और दिशा (left/right) चाहिए");
    const known = T.map(t => num(t.dist) && t.dist > 0 ? t.dist : num(t.height) && t.height > 0 ? t.height * cot(t.angle) : 0);
    const same = e.midpoint === true, d0 = known.find(Boolean);
    if (!same && !known.every(Boolean)) return bad("मीनार की दूरी या ऊँचाई नहीं बताई");
    const D = known.map(d => same ? d0 || 10 : d), sym = !d0, surd = a => a === 45 ? "x" : a === 60 ? "√3x" : a === 30 ? "x/√3" : "";
    const P = { [M]: [0, 0] }, lines = [], angles = [], lengths = [], perp = [];
    T.forEach((t, i) => {
      const x = sign(t) * D[i] * (T.filter((u, j) => j < i && sign(u) === sign(t)).length ? 1.6 : 1), base = "_" + i, h = Math.abs(x) / cot(t.angle);
      P[base] = [x, 0]; P[t.name] = [x, h];
      lines.push([M, base], [base, t.name], [M, t.name]);
      angles.push({ at: M, from: base, to: t.name, deg: t.angle });
      lengths.push({ a: base, b: t.name, label: sym ? surd(t.angle) || t.name : r2(h) + unit }, { a: M, b: base, label: sym ? "x" : r2(Math.abs(x)) + unit });
      perp.push([[base, t.name], [base, M]]);
    });
    return geo({ points: P, lines, angles, lengths, perp });
  }
  // ऊँचाई पर खड़ा देखने वाला (AB), और d दूरी पर उसकी सीध में CD: C ज़मीन पर, D ऊपर
  // down = C का अवनमन कोण; up = D का उन्नयन कोण, या down2 = D का अवनमन कोण
  function view(e) {
    const v = e.view, unit = e.unit ? " " + e.unit : "", up = acute(v.up), a = up ? v.up : v.down2;
    if (!acute(v.down) || !acute(a) || !up && a >= v.down) return bad("अवनमन/उन्नयन कोण अधूरे या गलत हैं");
    const given = x => num(x) && x > 0, t = up ? Math.tan(a * Math.PI / 180) : -Math.tan(a * Math.PI / 180);
    const d = given(v.dist) ? v.dist : given(v.height) ? v.height * cot(v.down) : given(e.h) ? e.h / (Math.tan(v.down * Math.PI / 180) + t) : 0;
    const H = d * Math.tan(v.down * Math.PI / 180), T = H + d * t;
    if (!(d > 0) || !isFinite(d)) return bad("ऊँचाई या दूरी नहीं बताई");
    if (given(v.height) && Math.abs(v.height - H) > 0.02 * H || given(e.h) && Math.abs(e.h - T) > 0.02 * T) return bad("कोण और दूरी से निकली ऊँचाई हल से मेल नहीं खाती");
    return geo({ points: { A: [0, H], B: [0, 0], C: [d, 0], D: [d, T], E: [d, H] },
      lines: [["A", "B"], ["B", "C"], ["C", up ? "D" : "E"], ["A", "E", "dash"], ["A", "C"], ["A", "D"]],
      angles: [{ at: "A", from: "E", to: "C", deg: v.down }, { at: "A", from: "E", to: "D", deg: a }],
      lengths: [{ a: "A", b: "B", label: r2(H) + unit }, { a: "B", b: "C", label: r2(d) + unit }, up ? { a: "E", b: "D", label: r2(T - H) + unit } : { a: "C", b: "D", label: r2(T) + unit },
        up ? { a: "C", b: "D", label: r2(T) + unit } : { a: "C", b: "E", label: r2(H) + unit }],
      perp: [[["A", "B"], ["B", "C"]], [["C", "E"], ["A", "E"]]] });
  }
  function elevation(e) {
    if (e && e.view) return view(e);
    if (e && Array.isArray(e.towers)) return towers(e);
    const pts = (e && e.points || []).slice(0, 3), unit = e && e.unit ? " " + e.unit : "";
    if (!pts.length || !pts.every(p => p && p.name && (acute(p.angle) || num(p.dist) && p.dist > 0))) return bad("कोण या दूरी अधूरी है");
    const top = e.top || "A", base = e.base || "O", given = num(e.height) && e.height > 0, check = num(e.h) && e.h > 0 ? e.h : 0, g = e.gap;
    let sides = pts.map(sign), h = given ? e.height : 0;
    const one = pts.find(p => acute(p.angle) && num(p.dist));
    if (!h && one) h = one.dist / cot(one.angle);
    if (g && num(g.len)) {
      const i = pts.findIndex(p => p.name === g.a), j = pts.findIndex(p => p.name === g.b), A = pts[i], B = pts[j];
      if (!A || !B || !acute(A.angle) || !acute(B.angle)) return bad("gap के बिंदु या कोण अधूरे हैं");
      const make = opp => g.len / Math.abs(cot(A.angle) + (opp ? 1 : -1) * cot(B.angle));
      let opp = sides[i] && sides[j] ? sides[i] !== sides[j] : null;
      // हल में निकली ऊँचाई से मिलान: दिशा गलत या न बताई हो तो जो व्यवस्था मेल खाए वही लो
      const want = check || h;
      if (want) { const fit = [false, true].filter(o => Math.abs(make(o) - want) <= 0.02 * want); if (!fit.length) return bad("कोण और दूरी से निकली ऊँचाई हल से मेल नहीं खाती"); if (!fit.includes(opp)) opp = fit[0]; }
      if (opp === null) return bad("बिंदु एक तरफ़ हैं या दोनों तरफ़, यह नहीं बताया");
      if (!h) h = make(opp);
      sides = sides.map((v, k) => k === i ? -1 : k === j ? (opp ? 1 : -1) : v || -1);
    } else {
      if (pts.length > 1 && !sides.every(Boolean)) return bad("बिंदुओं की दिशा (left/right) नहीं बताई");
      sides = sides.map(v => v || -1);
    }
    if (!h && check) h = check;
    if (!h || !isFinite(h)) return bad("ऊँचाई निकालने लायक data नहीं");
    if (check && Math.abs(h - check) > 0.02 * check) return bad("कोण और दूरी से निकली ऊँचाई हल से मेल नहीं खाती");
    const P = { [base]: [0, 0], [top]: [0, h] }, lines = [[base, top]], angles = [], lengths = [{ a: base, b: top, label: (given ? "" : "h = ") + r2(h) + unit }];
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k], d = num(p.dist) ? p.dist : h * cot(p.angle), deg = acute(p.angle) ? p.angle : r2(Math.atan(h / d) * 180 / Math.PI);
      if (Math.abs(Math.atan(h / d) * 180 / Math.PI - deg) > 1) return bad(p.name + " का कोण और दूरी आपस में मेल नहीं खाते");
      P[p.name] = [sides[k] * d, 0];
      lines.push([base, p.name], [top, p.name]); angles.push({ at: p.name, from: base, to: top, deg }); lengths.push({ a: base, b: p.name, label: r2(d) + unit });
    }
    if (g && num(g.len)) lengths.push({ a: g.a, b: g.b, label: r2(g.len) + unit });
    return geo({ points: P, lines, angles, lengths, perp: [[[base, top], [base, pts[0].name]]] });
  }
  function geo(s) {
    const P = s.points || {}, names = Object.keys(P), errors = [];
    if (names.length < 2 || !names.every(n => Array.isArray(P[n]) && num(P[n][0]) && num(P[n][1]))) return { svg: "", errors: ["points अधूरे हैं"] };
    const has = (...n) => n.every(x => P[x]), dist = (a, b) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]);
    const cross = (a, b, c) => (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]);
    const circles = (s.circles || []).filter(c => has(c.c) && num(c.r) && c.r > 0);
    const xs = names.map(n => P[n][0]).concat(...circles.map(c => [P[c.c][0] - c.r, P[c.c][0] + c.r]));
    const ys = names.map(n => P[n][1]).concat(...circles.map(c => [P[c.c][1] - c.r, P[c.c][1] + c.r]));
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const k = Math.min(320 / ((x1 - x0) || 1), 240 / ((y1 - y0) || 1));
    const W = (x1 - x0) * k + 80, H = (y1 - y0) * k + 80;
    const at = n => [40 + (P[n][0] - x0) * k, H - 40 - (P[n][1] - y0) * k];
    const mid = [names.reduce((a, n) => a + at(n)[0], 0) / names.length, names.reduce((a, n) => a + at(n)[1], 0) / names.length];
    let body = "", marks = "";
    const P2 = (cx, cy, r, deg) => [cx + r * Math.cos(deg * Math.PI / 180), cy - r * Math.sin(deg * Math.PI / 180)];
    // छायांकित भाग सबसे नीचे: बहुभुज, फिर वृत्त / त्रिज्यखंड ("fill":"shade" या "white")
    const paint = v => v === "white" ? "#fff" : "#c7d2fe";
    for (const poly of s.fill || []) if (Array.isArray(poly) && has(...poly)) body += '<polygon points="' + poly.map(n => at(n).map(f).join(",")).join(" ") + '" fill="#c7d2fe"/>';
    for (const c of circles) {
      const o = at(c.c), r = c.r * k, arc = num(c.from) && num(c.to), sweep = arc ? ((c.to - c.from) % 360 + 360) % 360 : 360;
      const paintIt = c.fill ? paint(c.fill) : "none";
      if (!arc) body += '<circle cx="' + f(o[0]) + '" cy="' + f(o[1]) + '" r="' + f(r) + '" fill="' + paintIt + '" stroke="#111" stroke-width="2"/>';
      else {                                          // from से to तक घड़ी की उलटी दिशा में चाप
        const p = P2(o[0], o[1], r, c.from).map(f), q = P2(o[0], o[1], r, c.to).map(f), path = " A" + f(r) + " " + f(r) + " 0 " + (sweep > 180 ? 1 : 0) + " 0 " + q;
        if (c.fill) body += '<path d="M' + o.map(f) + " L" + p + path + 'Z" fill="' + paintIt + '"/>';
        body += '<path d="M' + p + path + '" fill="none" stroke="#111" stroke-width="2"/>';
      }
      // शर्तें जाँचो: बिंदु वृत्त पर हों, रेखाएँ वृत्त को छुएँ
      for (const n of c.on || []) if (has(n) && Math.abs(dist(c.c, n) - c.r) > 0.02 * c.r) errors.push("बिंदु " + n + " वृत्त " + c.c + " पर नहीं है");
      for (const [a, b] of c.touch || []) if (has(a, b) && Math.abs(Math.abs(cross(a, b, c.c)) / (dist(a, b) || 1) - c.r) > 0.02 * c.r) errors.push("रेखा " + a + b + " वृत्त " + c.c + " को स्पर्श नहीं करती");
    }
    for (const l of s.lines || []) if (Array.isArray(l) && has(l[0], l[1])) body += line(at(l[0]), at(l[1]), l[2] === "dash");
    // समांतर, लंब, बराबर, मध्य-बिंदु: जाँच भी और निशान भी
    const dir = ([a, b]) => Math.atan2(P[b][1] - P[a][1], P[b][0] - P[a][0]), ok = l => Array.isArray(l) && l.length === 2 && has(...l);
    const tick = ([a, b], count, arrow) => {
      const p = at(a), q = at(b), n = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, u = [(q[0] - p[0]) / n, (q[1] - p[1]) / n], v = [-u[1], u[0]];
      if (arrow && (u[0] < -0.001 || (Math.abs(u[0]) <= 0.001 && u[1] > 0))) { u[0] = -u[0]; u[1] = -u[1]; v[0] = -v[0]; v[1] = -v[1]; }
      let out = "";
      for (let i = 0; i < count; i++) {
        const t = (arrow ? 0.66 : 0.5) * n + (i - (count - 1) / 2) * 6, m = [p[0] + (q[0] - p[0]) / n * t, p[1] + (q[1] - p[1]) / n * t];
        out += arrow ? '<path d="M' + [m[0] - u[0] * 6 + v[0] * 5, m[1] - u[1] * 6 + v[1] * 5].map(f) + " L" + m.map(f) + " L" + [m[0] - u[0] * 6 - v[0] * 5, m[1] - u[1] * 6 - v[1] * 5].map(f) + '" fill="none" stroke="#111" stroke-width="1.5"/>'
          : line([m[0] + v[0] * 6, m[1] + v[1] * 6], [m[0] - v[0] * 6, m[1] - v[1] * 6]);
      }
      return out;
    };
    (s.parallel || []).forEach((g, gi) => { const L = (g || []).filter(ok); L.forEach(l => { let d = Math.abs(dir(l) - dir(L[0])) % Math.PI; d = Math.min(d, Math.PI - d); if (d > 0.035) errors.push(l.join("") + " और " + L[0].join("") + " समांतर नहीं बने"); marks += tick(l, gi + 1, true); }); });
    (s.equal || []).forEach((g, gi) => { const L = (g || []).filter(ok); L.forEach(l => { if (Math.abs(dist(...l) - dist(...L[0])) > 0.03 * dist(...L[0])) errors.push(l.join("") + " और " + L[0].join("") + " बराबर नहीं बने"); marks += tick(l, gi + 1); }); });
    for (const g of s.perp || []) { const L = (g || []).filter(ok); if (L.length === 2 && Math.abs(Math.cos(dir(L[0]) - dir(L[1]))) > 0.035) errors.push(L[0].join("") + " और " + L[1].join("") + " लंब नहीं बने"); }
    for (const [m, a, b] of s.mid || []) if (has(m, a, b) && Math.hypot(P[m][0] - (P[a][0] + P[b][0]) / 2, P[m][1] - (P[a][1] + P[b][1]) / 2) > 0.02 * dist(a, b)) errors.push(m + " " + a + b + " का मध्य-बिंदु नहीं बना");
    body += marks;
    const used = {};                                  // एक ही शीर्ष पर कई कोण: चाप अलग-अलग दूरी पर
    for (const a of s.angles || []) {
      if (!has(a.at, a.from, a.to) || !num(a.deg)) continue;
      const o = at(a.at), t1 = Math.atan2(at(a.from)[1] - o[1], at(a.from)[0] - o[0]), t2 = Math.atan2(at(a.to)[1] - o[1], at(a.to)[0] - o[0]);
      let d = t2 - t1; while (d > Math.PI) d -= 2 * Math.PI; while (d <= -Math.PI) d += 2 * Math.PI;
      const real = Math.abs(d) * 180 / Math.PI;
      if (Math.abs(real - a.deg) > 2 && Math.abs(360 - real - a.deg) > 2) errors.push("कोण " + a.from + a.at + a.to + " = " + a.deg + "° बताया, points से " + Math.round(real) + "° बनता है");
      const r = 22 + 9 * (used[a.at] || 0), m = t1 + d / 2, p = t => [o[0] + r * Math.cos(t), o[1] + r * Math.sin(t)];
      if (Math.abs(a.deg - 90) < 0.5) { const u = [14 * Math.cos(t1), 14 * Math.sin(t1)], v = [14 * Math.cos(t2), 14 * Math.sin(t2)]; body += '<path d="M' + f(o[0] + u[0]) + " " + f(o[1] + u[1]) + "l" + f(v[0]) + " " + f(v[1]) + "l" + f(-u[0]) + " " + f(-u[1]) + '" fill="none" stroke="#c00"/>'; }
      else body += '<path d="M' + p(t1).map(f) + " A" + r + " " + r + " 0 0 " + (d > 0 ? 1 : 0) + " " + p(t2).map(f) + '" fill="none" stroke="#c00" stroke-width="1.5"/>';
      used[a.at] = (used[a.at] || 0) + 1;
      const far = r + (real < 25 ? 46 : 18);
      if (Math.abs(a.deg - 90) >= 0.5 || a.label) body += text(o[0] + far * Math.cos(m), o[1] + far * Math.sin(m), a.label || a.deg + "°", 'fill="#c00"');
    }
    // एक ही रेखा पर लंबी दूरी के अंदर छोटी दूरी हो (जैसे OM और ON), तो लंबी वाली को नीचे अलग माप-रेखा से दिखाओ
    const onSeg = (n, a, b) => Math.abs(cross(a, b, n)) < 0.01 * dist(a, b) * dist(a, b) && dist(a, n) + dist(n, b) < dist(a, b) * 1.01;
    const L = (s.lengths || []).filter(l => has(l.a, l.b));
    const level = l => Math.max(0, ...L.filter(m => m !== l && dist(m.a, m.b) < dist(l.a, l.b) * 0.99 && onSeg(m.a, l.a, l.b) && onSeg(m.b, l.a, l.b)).map(m => level(m) + 1));
    for (const l of s.lengths || []) {
      if (!has(l.a, l.b)) continue;
      const p = at(l.a), q = at(l.b), c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], n = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      let u = [-(q[1] - p[1]) / n, (q[0] - p[0]) / n]; if ((c[0] - mid[0]) * u[0] + (c[1] - mid[1]) * u[1] < 0) u = [-u[0], -u[1]];
      if (num(l.len) && Math.abs(dist(l.a, l.b) - l.len) > 0.03 * l.len + 0.05) errors.push("लंबाई " + l.a + l.b + " = " + l.len + " बताई, points से " + f(dist(l.a, l.b)) + " बनती है");
      const off = 34 * level(l);
      if (off) {
        const a = [p[0] + u[0] * off, p[1] + u[1] * off], b = [q[0] + u[0] * off, q[1] + u[1] * off];
        body += '<path d="M' + a.map(f) + " L" + b.map(f) + [a, b].map(e => " M" + [e[0] - u[0] * 6, e[1] - u[1] * 6].map(f) + " L" + [e[0] + u[0] * 6, e[1] + u[1] * 6].map(f)).join("") + '" fill="none" stroke="#04c" stroke-width="1"/>';
      }
      body += text(c[0] + u[0] * (off + 18), c[1] + u[1] * (off + 14), l.label || l.len, 'fill="#04c"');
    }
    for (const n of names) {
      if (n[0] === "_") continue;                     // "_" वाले बिंदु का नाम नहीं लिखते
      const p = at(n), busy = [], ang = q => Math.atan2(q[1] - p[1], q[0] - p[0]);
      // label वहाँ रखो जहाँ रेखाओं के बीच सबसे खुली जगह हो
      for (const l of s.lines || []) {
        if (!Array.isArray(l) || !has(l[0], l[1])) continue;
        if (l[0] === n) busy.push(ang(at(l[1]))); else if (l[1] === n) busy.push(ang(at(l[0])));
        else if (Math.abs(cross(l[0], l[1], n)) / (dist(l[0], l[1]) || 1) < 0.01 * dist(l[0], l[1]) && dist(l[0], n) + dist(n, l[1]) < 1.01 * dist(l[0], l[1])) busy.push(ang(at(l[0])), ang(at(l[1])));
      }
      for (const c of circles) if (c.c !== n && Math.abs(dist(c.c, n) - c.r) <= 0.02 * c.r) busy.push(ang(at(c.c)));
      let best = Math.atan2(p[1] - mid[1], p[0] - mid[0]);
      if (busy.length) {
        const t = busy.map(x => (x + 2 * Math.PI) % (2 * Math.PI)).sort((x, y) => x - y), out = (best + 2 * Math.PI) % (2 * Math.PI);
        let score = -1;
        t.forEach((x, i) => {
          const gap = (i + 1 < t.length ? t[i + 1] : t[0] + 2 * Math.PI) - x, m = x + gap / 2;
          const sc = gap + 0.3 * Math.cos(m - out);
          if (sc > score) { score = sc; best = m; }
        });
      }
      body += '<circle cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="3"/>' + text(p[0] + 15 * Math.cos(best), p[1] + 15 * Math.sin(best), n, 'font-weight="bold"');
    }
    return { svg: svg(f(W), f(H), spread(body)), errors };
  }

  function table(s) {
    const R = s.table || [];
    if (!R.length || R.length > 25 || !R.every(r => Array.isArray(r) && r.length)) return { svg: "", errors: ["तालिका अधूरी है"] };
    const cols = Math.max(...R.map(r => r.length));
    const W = Array.from({ length: cols }, (_, c) => Math.max(50, ...R.map(r => String(r[c] === undefined ? "" : r[c]).length * 9 + 16)));
    let b = "", y = 5;
    R.forEach((r, i) => { let x = 5; W.forEach((w, c) => { b += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="28" fill="' + (i ? "#fff" : "#e0e7ff") + '" stroke="#111"/>' + text(x + w / 2, y + 14, r[c] === undefined ? "" : r[c]); x += w; }); y += 28; });
    return { svg: svg(W.reduce((a, w) => a + w, 10), y + 5, b), errors: [] };
  }
  function chart(s) {
    const L = s.labels || [], colors = ["#4f46e5", "#f59e0b", "#10b981", "#ef4444", "#06b6d4", "#a855f7", "#84cc16", "#ec4899"];
    const S = Array.isArray(s.series) && s.series.length ? s.series.slice(0, 6) : [{ values: s.values }];
    const good = S.every(x => x && Array.isArray(x.values) && x.values.length === L.length && x.values.every(num));
    if (!L.length || !good || (s.chart === "pie" && (S.length > 1 || S[0].values.some(v => v < 0) || !S[0].values.some(v => v > 0)))) return { svg: "", errors: ["chart के आँकड़े अधूरे हैं"] };
    const V = S[0].values;
    if (s.chart === "pie") {
      const total = V.reduce((a, v) => a + v, 0); let t = -Math.PI / 2, body = "";
      V.forEach((v, i) => {
        const d = v / total * 2 * Math.PI, p = a => f(150 + 120 * Math.cos(a)) + " " + f(150 + 120 * Math.sin(a)), c = colors[i % colors.length];
        body += v === total ? '<circle cx="150" cy="150" r="120" fill="' + c + '"/>' : '<path d="M150 150 L' + p(t) + " A120 120 0 " + (d > Math.PI ? 1 : 0) + " 1 " + p(t + d) + ' Z" fill="' + c + '" stroke="#fff"/>';
        body += '<rect x="290" y="' + (20 + i * 26) + '" width="14" height="14" fill="' + c + '"/><text x="310" y="' + (32 + i * 26) + '">' + esc(L[i] + ": " + v + " (" + f(v / total * 360) + "°)") + "</text>";
        t += d;
      });
      return { svg: svg(500, Math.max(300, 40 + V.length * 26), body), errors: [] };
    }
    const all = S.flatMap(x => x.values), hi = Math.max(0, ...all), lo = Math.min(0, ...all), span = hi - lo || 1;
    const step = Math.max(320 / L.length, 34 * S.length), right = 45 + step * L.length, base = 20 + hi / span * 220, Y = v => base - v / span * 220;
    const long = L.some(l => String(l).length * 8 > step - 4), gap = s.chart === "hist" ? 0 : 0.12, bw = step * (1 - 2 * gap) / S.length;
    let b = line([40, base], [right, base]) + line([40, 10], [40, 245]);
    S.forEach((set, k) => {
      const col = colors[k % colors.length];
      set.values.forEach((v, i) => {
        const x = 45 + i * step;
        if (s.chart === "line") {
          const p = [x + step / 2, Y(v)];
          if (i) b += line([x - step / 2, Y(set.values[i - 1])], p).replace('stroke="#111"', 'stroke="' + col + '"');
          b += '<circle cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="4" fill="' + col + '"/>' + text(p[0], p[1] - 14, v);
        } else {
          const bx = x + step * gap + k * bw;
          b += '<rect x="' + f(bx) + '" y="' + f(Math.min(base, Y(v))) + '" width="' + f(bw) + '" height="' + f(Math.abs(Y(v) - base)) + '" fill="' + (v < 0 ? "#ef4444" : col) + '" stroke="#fff"/>' + text(bx + bw / 2, v < 0 ? Y(v) + 12 : Y(v) - 12, v);
        }
      });
      if (set.name !== undefined) b += '<rect x="' + (50 + k * 90) + '" y="300" width="12" height="12" fill="' + col + '"/><text x="' + (68 + k * 90) + '" y="311">' + esc(set.name) + "</text>";
    });
    L.forEach((l, i) => { b += text(45 + i * step + step / 2, 262 + (long && i % 2 ? 18 : 0), l); });
    return { svg: svg(right + 15, S.some(x => x.name !== undefined) ? 325 : 295, b), errors: [] };
  }

  function clock(s) {
    const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(String(s.clock).trim());
    if (!m || +m[1] > 23 || +m[2] > 59 || +(m[3] || 0) > 59) return { svg: "", errors: ["घड़ी का समय गलत है"] };
    const min = +m[2] + (+m[3] || 0) / 60, hr = (+m[1] % 12) + min / 60, pt = (deg, r) => [160 + r * Math.sin(deg * Math.PI / 180), 160 - r * Math.cos(deg * Math.PI / 180)];
    let b = '<circle cx="160" cy="160" r="130" fill="none" stroke="#111" stroke-width="3"/>';
    for (let i = 1; i <= 12; i++) b += text(...pt(i * 30, 110), i);
    b += line([160, 160], pt(hr * 30, 65)).replace('width="2"', 'width="6"') + line([160, 160], pt(min * 6, 98)).replace('width="2"', 'width="3"') + '<circle cx="160" cy="160" r="5"/>';
    const a = Math.abs(hr * 30 - min * 6) % 360;
    return { svg: svg(320, 340, b + text(160, 318, s.clock + "  ·  कोण " + Math.round(Math.min(a, 360 - a) * 100) / 100 + "°")), errors: [] };
  }
  // वेन: "sets":["चाय","कॉफ़ी"], "regions":{"A":10,"B":5,"AB":3,"none":2}
  function venn(s) {
    const S = s.venn || [], R = s.regions || {}, n = S.length;
    if (n !== 2 && n !== 3) return { svg: "", errors: ["वेन में 2 या 3 समूह चाहिए"] };
    const C = n === 2 ? [[140, 150], [240, 150]] : [[145, 130], [235, 130], [190, 205]], cols = ["#4f46e5", "#f59e0b", "#10b981"];
    const spot = n === 2 ? { A: [105, 150], B: [275, 150], AB: [190, 150] } : { A: [110, 110], B: [270, 110], C: [190, 255], AB: [190, 100], AC: [140, 190], BC: [240, 190], ABC: [190, 155] };
    let b = '<rect x="10" y="10" width="360" height="300" fill="none" stroke="#111"/>';
    C.forEach((c, i) => { b += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="85" fill="' + cols[i] + '" fill-opacity="0.15" stroke="' + cols[i] + '" stroke-width="2"/>' + text(n === 3 && i === 2 ? 290 : c[0] + (i ? 45 : -45), n === 3 && i === 2 ? 260 : 35, S[i], 'font-weight="bold"'); });
    for (const [k, p] of Object.entries(spot)) if (R[k] !== undefined) b += text(p[0], p[1], R[k]);
    if (R.none !== undefined) b += text(50, 295, "बाहर: " + R.none);
    return { svg: svg(380, 320, b), errors: [] };
  }
  // मिश्रण का क्रॉस
  function alligation(s) {
    const a = s.alligation || {}, { cheap: c, dear: d, mean: m } = a;
    if (![c, d, m].every(num) || !(c < m && m < d)) return { svg: "", errors: ["औसत भाव दोनों भावों के बीच होना चाहिए"] };
    const r = v => Math.round(v * 100) / 100;
    return { svg: svg(360, 220, line([80, 50], [280, 170]) + line([280, 50], [80, 170]) + text(80, 30, "सस्ता " + c) + text(280, 30, "महँगा " + d) + text(180, 110, m, 'font-weight="bold" font-size="18"') + text(80, 195, r(d - m)) + text(280, 195, r(m - c)) + text(180, 195, ":")), errors: [] };
  }
  // बैठक: गोल घेरा या पंक्ति
  function seat(s) {
    const N = s.names || [], n = N.length, out = s.facing === "out";
    if (n < 2 || n > 16) return { svg: "", errors: ["बैठने वालों के नाम अधूरे हैं"] };
    const box = (x, y, t) => '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="18" fill="#eef" stroke="#111"/>' + text(x, y, t);
    if (s.seat === "row") return { svg: svg(n * 60 + 20, 100, N.map((t, i) => box(40 + i * 60, 40, t)).join("") + text(n * 30 + 10, 85, s.facing === "south" ? "मुँह दक्षिण ↓" : "मुँह उत्तर ↑")), errors: [] };
    let b = '<circle cx="160" cy="160" r="85" fill="none" stroke="#111"/>';
    N.forEach((t, i) => { const a = i / n * 2 * Math.PI - Math.PI / 2; b += box(160 + 115 * Math.cos(a), 160 + 115 * Math.sin(a), t); });
    return { svg: svg(320, 320, b + text(160, 160, out ? "मुँह बाहर" : "मुँह केंद्र की ओर")), errors: [] };
  }
  // रक्त संबंध का वृक्ष
  function family(s) {
    const P = s.family || [];
    if (!P.length || !P.every(p => p && p.n && num(p.row) && num(p.col))) return { svg: "", errors: ["परिवार का data अधूरा है"] };
    const by = new Map(P.map(p => [p.n, [60 + p.col * 100, 40 + p.row * 90]]));
    if (by.size !== P.length) return { svg: "", errors: ["एक ही नाम दो बार"] };
    let b = "";
    for (const [x, y, kind] of s.links || []) {
      const p = by.get(x), q = by.get(y); if (!p || !q) continue;
      b += kind === "couple" ? line([p[0], p[1] - 3], [q[0], q[1] - 3]) + line([p[0], p[1] + 3], [q[0], q[1] + 3]) : line(p, q, kind === "sibling");
    }
    for (const p of P) {
      const [x, y] = by.get(p.n);
      b += p.g === "f" ? '<circle cx="' + x + '" cy="' + y + '" r="22" fill="#fce7f3" stroke="#111"/>' : '<rect x="' + (x - 22) + '" y="' + (y - 22) + '" width="44" height="44" rx="' + (p.g === "m" ? 0 : 12) + '" fill="' + (p.g === "m" ? "#dbeafe" : "#eee") + '" stroke="#111"/>';
      b += text(x, y, p.n);
    }
    const W = Math.max(...P.map(p => p.col)) * 100 + 120, H = Math.max(...P.map(p => p.row)) * 90 + 110;
    return { svg: svg(W, H, b + text(W / 2, H - 14, "▢ पुरुष   ◯ महिला")), errors: [] };
  }
  function solid(s) {
    const kind = s.solid, lab = (v, n) => n + (v === undefined ? "" : " = " + v);
    const slant = kind === "cone" ? [s.r, s.h] : kind === "frustum" ? [s.R - s.r, s.h] : null;
    if (slant && slant.every(num) && num(s.l) && Math.abs(Math.hypot(...slant) - s.l) > 0.02 * s.l) return { svg: "", errors: ["तिरछी ऊँचाई l, r और h से मेल नहीं खाती"] };
    const el = (cy, rx, ry) => '<ellipse cx="160" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="none" stroke="#111" stroke-width="2"/>';
    const half = (cy, rx, ry) => '<path d="M' + (160 - rx) + " " + cy + " A" + rx + " " + ry + " 0 0 0 " + (160 + rx) + " " + cy + '" fill="none" stroke="#111" stroke-width="2"/><path d="M' + (160 - rx) + " " + cy + " A" + rx + " " + ry + " 0 0 1 " + (160 + rx) + " " + cy + '" fill="none" stroke="#111" stroke-dasharray="6 5"/>';
    const ratio = num(s.h) && num(s.r) && s.r > 0 && s.h > 0 ? Math.min(2.4, Math.max(0.4, s.h / s.r)) : 1.6;
    const R = Math.min(90, 220 / ratio), H = R * ratio, base = 270, top = base - H;
    let b = "";
    if (kind === "cylinder") b = el(top, R, R / 3) + half(base, R, R / 3) + line([160 - R, top], [160 - R, base]) + line([160 + R, top], [160 + R, base]) + line([160, top], [160, base], 1) + line([160, base], [160 + R, base], 1) + text(160 - 26, (top + base) / 2, lab(s.h, "h")) + text(160 + R / 2, base - 10, lab(s.r, "r"));
    else if (kind === "cone") b = half(base, R, R / 3) + line([160 - R, base], [160, top]) + line([160 + R, base], [160, top]) + line([160, top], [160, base], 1) + line([160, base], [160 + R, base], 1) + text(160 - 26, (top + base) / 2 + 20, lab(s.h, "h")) + text(160 + R / 2, base - 10, lab(s.r, "r")) + text(160 + R / 2 + 30, (top + base) / 2, lab(s.l, "l"));
    else if (kind === "sphere") b = '<circle cx="160" cy="160" r="100" fill="none" stroke="#111" stroke-width="2"/>' + half(160, 100, 33) + line([160, 160], [260, 160], 1) + '<circle cx="160" cy="160" r="3"/>' + text(210, 148, lab(s.r, "r"));
    else if (kind === "hemisphere") b = el(150, 100, 33) + '<path d="M60 150 A100 100 0 0 0 260 150" fill="none" stroke="#111" stroke-width="2"/>' + line([160, 150], [260, 150], 1) + text(210, 140, lab(s.r, "r"));
    else if (kind === "cuboid") {
      const A = [60, 130], w = 160, h = 120, d = [60, -50], q = (x, y) => [A[0] + x, A[1] + y], o = p => [p[0] + d[0], p[1] + d[1]];
      const F = [q(0, 0), q(w, 0), q(w, h), q(0, h)];
      F.forEach((p, i) => { b += line(p, F[(i + 1) % 4]); });
      b += line(F[0], o(F[0])) + line(F[1], o(F[1])) + line(F[2], o(F[2])) + line(o(F[0]), o(F[1])) + line(o(F[1]), o(F[2])) + line(F[3], o(F[3]), 1) + line(o(F[3]), o(F[0]), 1) + line(o(F[3]), o(F[2]), 1);
      b += text(140, 268, lab(s.l, "l")) + text(32, 190, lab(s.h, "h")) + text(272, 238, lab(s.b, "b"));
    } else if (kind === "frustum") {
      const big = 100, small = num(s.r) && num(s.R) && s.R > 0 ? Math.max(25, Math.min(85, 100 * s.r / s.R)) : 55;
      b = el(90, small, small / 3) + half(250, big, big / 3) + line([160 - small, 90], [160 - big, 250]) + line([160 + small, 90], [160 + big, 250]) + line([160, 90], [160, 250], 1) + line([160, 90], [160 + small, 90], 1) + line([160, 250], [160 + big, 250], 1) + text(135, 170, lab(s.h, "h")) + text(160 + small / 2, 80 - small / 3, lab(s.r, "r")) + text(210, 238, lab(s.R, "R"));
    } else if (kind === "cone+hemisphere") {
      b = half(170, 80, 26) + line([80, 170], [160, 40]) + line([240, 170], [160, 40]) + '<path d="M80 170 A80 80 0 0 0 240 170" fill="none" stroke="#111" stroke-width="2"/>' + line([160, 40], [160, 170], 1) + line([160, 170], [240, 170], 1) + text(132, 115, lab(s.h, "h")) + text(200, 160, lab(s.r, "r"));
    } else return { svg: "", errors: ["यह आकृति नहीं बनती"] };
    return { svg: svg(320, 310, b), errors: [] };
  }

  // "40*sqrt(3)", "40√3", "120/3" जैसे हिसाब (eval के बिना); न समझे तो NaN
  function calc(src) {
    const t = String(src).replace(/\s+/g, "").replace(/Math\./g, "").match(/sqrt|√|\d*\.?\d+|[()+\-*\/×÷]/g);
    if (!t || t.join("") !== String(src).replace(/\s+/g, "").replace(/Math\./g, "")) return NaN;
    let i = 0;
    const atom = () => { const c = t[i++]; if (c === "-") return -atom(); if (c === "+") return atom(); if (c === "(") { const v = sum(); i++; return v; } if (c === "sqrt" || c === "√") return Math.sqrt(atom()); return /\d/.test(c || "") ? +c : NaN; };
    const prod = () => { let v = atom(); for (;;) { const c = t[i]; if (c === "*" || c === "×") { i++; v *= atom(); } else if (c === "/" || c === "÷") { i++; v /= atom(); } else if (c === "√" || c === "sqrt" || c === "(") v *= atom(); else return v; } };
    const sum = () => { let v = prod(); while (t[i] === "+" || t[i] === "-") { const c = t[i++], r = prod(); v = c === "+" ? v + r : v - r; } return v; };
    const v = sum();
    return i === t.length ? v : NaN;
  }
  // comment, फ़ालतू comma और बिना उद्धरण का हिसाब ठीक करके JSON पढ़ो
  function loose(src) {
    let out = "", i = 0;
    const n = src.length;
    while (i < n) {
      const c = src[i];
      if (c === '"') { let j = i + 1; while (j < n && src[j] !== '"') j += src[j] === "\\" ? 2 : 1; out += src.slice(i, j + 1); i = j + 1; }
      else if (c === "/" && src[i + 1] === "/") { while (i < n && src[i] !== "\n") i++; }
      else if (c === "/" && src[i + 1] === "*") { const j = src.indexOf("*/", i + 2); i = j < 0 ? n : j + 2; }
      else if (/[-+\d.(√sM]/.test(c)) { let j = i; while (j < n && /[-+*\/×÷\d.()√sqrtMah \t]/.test(src[j])) j++; const v = calc(src.slice(i, j)); out += Number.isFinite(v) ? String(v) : src.slice(i, j); i = j; }
      else { out += c; i++; }
    }
    return JSON.parse(out.replace(/,(\s*[}\]])/g, "$1"));
  }
  const KEEP = new Set(["label", "labels", "names", "n", "name", "clock", "table"]);
  // "129" को 129, {x,y} को [x,y]
  function tidy(v, key) {
    if (KEEP.has(key)) return v;
    if (typeof v === "string") { const x = /\d/.test(v) ? calc(v) : NaN; return Number.isFinite(x) ? x : v; }
    if (Array.isArray(v)) return v.map(x => tidy(x, key));
    if (v && typeof v === "object") {
      if (key === "point" && num(tidy(v.x)) && num(tidy(v.y))) return [tidy(v.x), tidy(v.y)];
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "points" && x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).map(([n, p]) => [n, tidy(p, "point")])) : tidy(x, k)]));
    }
    return v;
  }
  const draw = raw => {
    try {
      if (!raw || typeof raw !== "object") return { svg: "", errors: ["data पढ़ा नहीं गया"] };
      const s = tidy(raw);
      return s.table ? table(s) : s.chart ? chart(s) : s.clock ? clock(s) : s.venn ? venn(s) : s.alligation ? alligation(s) : s.seat ? seat(s) : s.family ? family(s) : s.solid ? solid(s) : s.elevation ? elevation(s.elevation) : geo(s);
    } catch (e) { return { svg: "", errors: ["data गलत है"] }; }
  };
  // { से शुरू होने वाले object का अंत; उद्धरण के अंदर के कोष्ठक नहीं गिनते। न मिले तो -1
  function close(t, j) {
    for (let i = j, depth = 0, quote = false; i < t.length; i++) {
      const c = t[i];
      if (quote) { if (c === "\\") i++; else if (c === '"') quote = false; }
      else if (c === '"') quote = true;
      else if (c === "{") depth++;
      else if (c === "}" && !--depth) return i;
    }
    return -1;
  }
  // जवाब से "FIG: {...}" निकालो (कई हो सकते हैं)
  function split(t) {
    let text = String(t).replace(/```(?:json|svg)?/g, "");
    const specs = [], mark = /\**FIG\**\s*[:：]\**\s*(?=\{)|(^|\n)[ \t]*(?=\{\s*"(?:points|elevation|chart|solid|clock|venn|seat|family|alligation|table)")/;
    let m;
    while ((m = mark.exec(text))) {
      const i = m.index, j = text.indexOf("{", i);
      let end = close(text, j);
      if (end < 0) {                                   // अधूरा data: सिर्फ़ उसकी lines हटाओ, बाकी जवाब रहे
        const cut = text.slice(j).search(/\n\s*(📌|✅|❌|❓|उत्तर)/);
        specs.push(null); text = text.slice(0, i) + (cut < 0 ? "" : text.slice(j + cut)); continue;
      }
      try { specs.push(loose(text.slice(j, end + 1))); } catch (e) { specs.push(null); }
      text = text.slice(0, i) + (m[1] || "") + text.slice(end + 1);
    }
    text = text.replace(/^[ \t]*["']?(?:parallel|equal|perp|mid|circles|touch|angles|lengths|points|lines|fill|on)["']?[ \t]*:[ \t]*[\[{].*$/gm, "");   // FIG के बाहर छूटी data lines
    return { text: text.replace(/<svg[\s\S]*?<\/svg>/gi, "").replace(/^[ \t]*चित्र[ \t]*[:：]?[ \t]*$/gm, "").replace(/\n{3,}/g, "\n\n").trim(), specs };
  }
  root.mmFig = { draw, split };
})(typeof window !== "undefined" ? window : globalThis);
