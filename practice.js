/* practice.js: bank ke sawal subject -> chapter se ek-ek karke. Jagah (number) har chapter ki alag yaad rehti hai. */
(function (root) {
  "use strict";
  // [chapter, pehchan]. Kram zaroori hai: pehle khaas, baad mein aam (jaise ब्याज wale % sawal प्रतिशत mein na jayein)
  const CH = {
    "Maths": [["ब्याज", /ब्याज/], ["लाभ-हानि और छूट", /लाभ|हानि|क्रय मूल्य|विक्रय|अंकित मूल्य|छूट/], ["समय-कार्य और पाइप", /कार्य|काम |पाइप|टंकी/], ["चाल, दूरी, रेल, नाव", /चाल|रेलगाड़ी|ट्रेन|km\/h|किमी\/घंटा|धारा|नाव/], ["त्रिकोणमिति", /sin|cos|tan|cot|sec|उन्नयन|अवनमन/i], ["क्षेत्रमिति", /क्षेत्रफल|आयतन|परिमाप|परिधि|बेलन|शंकु|गोले|गोला|घनाभ/], ["ज्यामिति", /त्रिभुज|कोण|वृत्त|चतुर्भुज|जीवा|स्पर्श रेखा/], ["औसत", /औसत/], ["अनुपात-समानुपात", /अनुपात/], ["प्रतिशत", /प्रतिशत|%/], ["सांख्यिकी (आंकड़े)", /माध्य|माध्यिका|बहुलक|आँकड़|आंकड़|तालिका|आलेख/], ["संख्या पद्धति, LCM-HCF", /विभाज्य|भाज्य|अभाज्य|शेषफल|म\.?स\.?प|ल\.?स\.?प|HCF|LCM|इकाई का अंक|प्राकृत संख्या|पूर्णांक/i], ["बीजगणित", /समीकरण|बहुपद|यदि [a-zxy]\b/], ["सरलीकरण", /सरल कीजिए|का मान|÷|×|√/]],
    "Reasoning": [["कोडिंग-डिकोडिंग", /कूट|कोड/], ["श्रृंखला (Series)", /श्रृंखला|शृंखला/], ["न्याय निगमन (Syllogism)", /निष्कर्ष/], ["वेन आरेख", /वेन/], ["दिशा ज्ञान", /(उत्तर|दक्षिण|पूर्व|पश्चिम).*(किमी|km|मीटर| m\b)/], ["रक्त संबंध", /पिता|माता|भाई|बहन|पुत्र|पुत्री|पति|पत्नी/], ["बैठक व्यवस्था / पहेली", /बैठे|बैठा|पंक्ति में|मेज|मंजिल|बक्से|डिब्बे/], ["क्रम और रैंकिंग", /रैंक|बाएँ? से|बायें से|दाएँ? से|दायें से|ऊपर से|नीचे से/], ["घड़ी और कैलेंडर", /घड़ी|कैलेंडर|कौन-?सा दिन/], ["वर्गीकरण (अलग चुनो)", /असंगत|भिन्न है|समूह से संबंधित नहीं|उस समूह/], ["सादृश्य (Analogy)", /संबंधित है|जिस प्रकार|::/], ["गणितीय संक्रिया", /÷|×|\+|चिह्न/]],
    "GK/GS": [["संविधान और राजव्यवस्था", /संविधान|अनुच्छेद|संसद|राष्ट्रपति|लोकसभा|राज्यसभा|न्यायालय|पंचायत/], ["प्राचीन इतिहास", /हड़प्पा|सिंधु घाटी|वैदिक|मौर्य|अशोक|गुप्त (वंश|काल|साम्राज्य)|बुद्ध|जैन/], ["मध्यकालीन इतिहास", /सल्तनत|मुगल|अकबर|विजयनगर|मराठा|शिवाजी|चोल/], ["आधुनिक इतिहास", /गांधी|गाँधी|कांग्रेस|1857|ब्रिटिश|आंदोलन|वायसराय|सत्याग्रह/], ["अर्थव्यवस्था", /अर्थव्यवस्था|GDP|बजट|बैंक|मुद्रास्फीति|पंचवर्षीय/], ["भूगोल", /नदी|पर्वत|मिट्टी|जलवायु|पठार|फसल|अक्षांश|महासागर/], ["जीव विज्ञान", /कोशिका|रक्त|पौध|विटामिन|रोग|हार्मोन|जीव/], ["रसायन विज्ञान", /अम्ल|क्षार|धातु|तत्व|यौगिक|अभिक्रिया|परमाणु/], ["भौतिक विज्ञान", /बल |वेग|त्वरण|ऊर्जा|प्रकाश|ध्वनि|विद्युत|चुंबक|लेंस|दर्पण/]]
  };
  const REST = "बाकी / मिले-जुले", FIG = "चित्र वाले सवाल";
  // file mein chapter likha ho (6th cheez) to wahi; warna shabdon se
  function chapterOf(q) {
    if (q[5]) return q[5];
    const hit = (CH[q[0]] || []).find(c => c[1].test(q[1]));
    return hit ? hit[0] : q[4] && !q[1] ? FIG : REST;
  }
  // {subject: Map(chapter -> [sawal])}; wahi sawal do file mein ho to ek hi baar
  function index(banks, source) {
    const out = {}, seen = new Set();
    for (const b of banks) {
      if (source && b.exam !== source) continue;
      for (const q of b.qs) {
        if (root.mmBank && root.mmBank.isCurrent(q)) continue;
        const id = q[4] || q[1] + q[2].join("|"); if (seen.has(id)) continue; seen.add(id);
        const m = out[q[0]] || (out[q[0]] = new Map()), c = chapterOf(q);
        if (!m.has(c)) m.set(c, []); m.get(c).push(q);
      }
    }
    for (const m of Object.values(out)) for (const [c, v] of m) if (/रैंक|rank/i.test(c)) m.set(c, thin(v));
    return out;
  }
  // ranking chapter: sirf sankhya/naam badle hue ek hi tareeke ke sawal; har tareeke ke 2 hi rakho
  function thin(list, keep = 2) {
    const groups = [];
    return list.filter(q => {
      const w = new Set(String(q[1]).replace(/\([^\n]*(RRB|RPF|SSC|Shift|CBT)[^\n]*$/, "").split(/[^A-Za-z\u0900-\u0963]+/).filter(x => x.length > 1));
      const g = groups.find(o => { let n = 0; for (const x of w) if (o.w.has(x)) n++; return n / (w.size + o.w.size - n || 1) >= 0.6; });
      if (!g) { groups.push({ w, n: 1 }); return true; }
      return ++g.n <= keep;
    });
  }
  const clamp = (n, total) => Math.min(Math.max(1, Math.floor(+n) || 1), total);

  // AI ko key wala jawab nahi batate: wo khud hal kare, phir milaan karein
  const AI_SYS = [
    "तुम railway और police भर्ती परीक्षा के अनुभवी शिक्षक हो। सवाल खुद हल करो और कमज़ोर विद्यार्थी को सरल हिंदी (देवनागरी) में अच्छे से पढ़ाओ।",
    "ठीक इसी क्रम और इन्हीं शीर्षकों में लिखो:",
    "❓ सवाल को समझो: सवाल क्या पूछ रहा है, कठिन शब्दों का मतलब और उसके पीछे की बुनियादी बात, आसान उदाहरण के साथ।",
    "✅ सही उत्तर क्यों: सही option क्या है और किस कारण से सही है। गणित या reasoning हो तो हर step पूरा हल करके दिखाओ।",
    "❌ बाकी options: हर एक को अलग line में लो, वह क्या है और इस सवाल का उत्तर क्यों नहीं है।",
    "📌 याद रखो: एक line की पक्की बात या trick।",
    "markdown (* या #) मत लगाओ। जिस तथ्य पर पक्के न हो उसे साफ़ कहो, मनगढ़ंत मत लिखो।",
    "आख़िरी line ठीक ऐसे लिखो: उत्तर: A (या B, C, D)। कोई option सही न हो तो लिखो: उत्तर: कोई नहीं"
  ].join("\n");
  // maths / reasoning में बाकी options समझाने की ज़रूरत नहीं, वह सिर्फ़ GK/GS में
  const DIAGRAM = [
    "चित्र: अगर सवाल में आकृति, ऊँचाई-दूरी, कोण, क्षेत्रफल, आयतन, निर्देशांक, DI के आँकड़े, घड़ी, वेन आरेख या दिशा हो तो 📌 से पहले एक अलग line में चित्र का data दो। तुम चित्र मत बनाओ, app खुद बनाएगा। line 'FIG: ' से शुरू हो और उसके बाद सिर्फ़ सही JSON। ज़रूरत न हो तो मत दो।",
    'ऊँचाई-दूरी में points मत दो, नीचे का तरीका दो, निर्देशांक app निकालेगा। (1) एक ही खड़ी चीज़ (मीनार, इमारत, पेड़, प्रकाश स्तंभ) और ज़मीन पर बिंदु/जहाज़: हर बिंदु में "side":"left" या "right" ज़रूर (एक तरफ़ हों तो दोनों "left"; विपरीत ओर हों तो एक "left" एक "right"), और "h" में तुम्हारे हल से निकली ऊँचाई: FIG: {"elevation":{"points":[{"name":"C","angle":60,"side":"left"},{"name":"D","angle":30,"side":"right"}],"gap":{"a":"C","b":"D","len":398.37},"h":172.5,"unit":"m"}} (बिंदु की दूरी दी हो तो "dist"; ऊँचाई सवाल में दी हो तो "height")। (2) दो या ज़्यादा मीनारें और बीच का एक बिंदु: FIG: {"elevation":{"point":"M","midpoint":true,"towers":[{"name":"P","angle":45,"side":"left"},{"name":"Q","angle":60,"side":"right"}]}} (बिंदु ठीक बीच में न हो तो "midpoint" मत लिखो और हर मीनार में "dist" या "height" दो)। (3) ऊँचाई से देखना (मीनार/इमारत के ऊपर से कार, और उसी कार के ठीक ऊपर गुब्बारा; या सामने की दूसरी इमारत का आधार और चोटी): points कभी मत दो, "view" दो: FIG: {"elevation":{"view":{"height":50,"down":30,"up":60},"h":200,"unit":"m"}} ("height" देखने वाले की ऊँचाई या "dist" क्षैतिज दूरी; "down" नीचे वाली चीज़ का अवनमन; ऊपर वाली चीज़ का उन्नयन "up" या अवनमन "down2"; "h" तुम्हारे हल से उस दूसरी चीज़ की कुल ऊँचाई)। इन तीनों के अलावा कोई और स्थिति (उड़ता जहाज़, टूटा पेड़, सीढ़ी) हो तो points वाला तरीका दो।',
    'बाकी आकृति (2D, दिशा, निर्देशांक): FIG: {"points":{"A":[0,0],"B":[129,0],"C":[0,74.5]},"lines":[["A","B"],["B","C"],["A","C"]],"circles":[],"angles":[{"at":"B","from":"A","to":"C","deg":30}],"lengths":[{"a":"A","b":"B","len":129,"label":"129 m"}]}',
    "points असली माप वाले निर्देशांक हैं (x दाएँ, y ऊपर), हल से निकालो, दशमलव में। हर दिया या निकला कोण angles में और लंबाई lengths में लिखो; app इन्हें points से जाँचता है। कोण उसी बिंदु (at) पर रखो जहाँ वह नापा गया है। अंतर्वृत्त/परिवृत्त के लिए circles में {\"c\":\"O\",\"r\":5}। छिपी या सहायक रेखा में तीसरा मान \"dash\"। बिना नाम वाले बिंदु का नाम _ से शुरू करो।",
    'सवाल की हर शर्त data में लिखो (ये keys सिर्फ़ FIG की JSON के अंदर, जवाब के text में कभी नहीं), app उसी से जाँचता है: समांतर "parallel":[[["D","E"],["B","C"]]]; बराबर भुजाएँ "equal":[[["A","B"],["A","C"]]]; लंब "perp":[[["A","D"],["B","C"]]]; मध्य-बिंदु "mid":[["D","B","C"]]; वृत्त पर बिंदु "circles":[{"c":"O","r":5,"on":["A","B","C"]}]; स्पर्श रेखा या अंतर्वृत्त "touch":[["A","B"]]।',
    'अर्धवृत्त या त्रिज्यखंड: circles में "from" और "to" (डिग्री, दाएँ से घड़ी की उलटी दिशा में)। छायांकित भाग: बहुभुज "fill":[["A","B","C","D"]], वृत्त "fill":"shade", बीच से कटा भाग "fill":"white"।',
    'DI: FIG: {"chart":"bar","labels":["2020","2021"],"values":[40,55]} ("bar", "line", "hist" या "pie", आँकड़े सवाल से हूबहू)',
    '3D: FIG: {"solid":"cylinder","r":7,"h":10} (cylinder, cone, sphere, hemisphere, cuboid, frustum, cone+hemisphere; cone में "l", cuboid में "l","b","h", frustum में "R","r","h")',
    'तालिका: FIG: {"table":[["वर्ष","बिक्री"],["2020",40]]}  |  दो या ज़्यादा समूह वाला DI: "labels" के साथ "series":[{"name":"A","values":[3,4]}]। JSON में सिर्फ़ संख्याएँ लिखो, हिसाब या √ नहीं।',
    'घड़ी: FIG: {"clock":"3:40"}  |  वेन: FIG: {"venn":["चाय","कॉफ़ी"],"regions":{"A":10,"B":5,"AB":3,"none":2}} (3 समूह में C, AC, BC, ABC भी)'
  ].join("\n");
  const SHORT = "⚡ शॉर्ट ट्रिक: इसी सवाल को परीक्षा में जल्दी हल करने की एक या दो short trick। पहली line 'कब:' से शुरू करो और बिना इस सवाल के अंकों के लिखो कि ऐसी trick किस तरह के सवाल में लगती है, फिर सूत्र, फिर इसी सवाल के अंकों पर, कुल 3-4 line में। आख़िर में एक line '🔁 बदलाव:' से लिखो: यह किस मूल (जानी-पहचानी या विद्यार्थी की save की हुई) trick पर टिकी है, मूल सवाल में क्या पूछा जाता है, इस सवाल में उसकी जगह क्या पूछा या दिया गया, और इसलिए trick का कौन सा step बदला। कुछ न बदला हो तो लिखो: सीधी वही trick, कोई बदलाव नहीं। trick तभी लिखो जब उससे वही उत्तर आए; पक्की trick न हो तो साफ़ लिखो कि इसमें पूरा तरीका ही ठीक है।";
  const aiSys = (subject, chapter) => (/math|गणित|reason|तर्क|रीज़|रीज/i.test(subject || "") ? AI_SYS.replace(/❌ बाकी options:[^\n]*\n/, "").replace("📌", DIAGRAM + "\n" + SHORT + "\n📌") : AI_SYS) + (/math|गणित|reason|तर्क|रीज़|रीज/i.test(subject || "") && root.mmRules ? "\n" + root.mmRules.rules(chapter) : "");
  // जवाब से short trick का हिस्सा निकालो (पक्की trick न बताई हो तो कुछ नहीं)
  const SAVED = "⭐ Save की हुई tricks";
  function shortTrick(text) {
    const m = /⚡[^\n:：]*[:：]\s*([\s\S]*?)(?=\n\s*(?:🔁|बदलाव|📌|❌|FIG|उत्तर)|$)/.exec(String(text)), t = m ? m[1].trim() : "";
    return /पूरा तरीका ही/.test(t) ? "" : t;
  }
  const addTrick = (old, t) => (old.includes(SAVED) ? old : (old ? old + "\n\n" : "") + SAVED) + "\n\n⭐ " + t;
  // विद्यार्थी की अपनी trick हो तो पहले उसी से हल; न चले तभी AI का तरीका
  const withTrick = (sys, trick) => !trick ? sys : sys + "\n\nइस chapter की विद्यार्थी की अपनी trick नीचे <<< >>> में है। ✅ वाले हिस्से में पहले इसी trick से (कई tricks हों तो जिसकी 'कब' वाली शर्त इस सवाल से मिले वही), उसी के steps में हल करो और शीर्षक लिखो: तरीका 1 (आपकी trick)। अगर trick इस सवाल पर लागू न हो या गलत उत्तर दे, तो साफ़ लिखो कि क्यों नहीं चली, फिर अपना तरीका दो, शीर्षक: तरीका 2 (AI का तरीका)। trick चल जाए तो तरीका 2 मत लिखो। trick का नतीजा ज़बरदस्ती सही मत बताओ।\n<<<\n" + trick + "\n>>>";
  // repo mein pichhli baar ke baad badli trick repo se lo; warna phone wali hi rakho
  function mergeTricks(local, repo, seen) {
    const out = Object.assign({}, local);
    for (const [k, v] of Object.entries(repo)) if (!(k in out) || v !== seen[k]) out[k] = v;
    return out;
  }
  function aiAnswer(text) {
    const m = [...String(text).matchAll(/उत्तर\s*[:：]\s*[*(\[]*\s*([ABCD])(?![A-Za-z])/g)].pop();
    return m ? "ABCD".indexOf(m[1]) : -1;
  }

  function card(k) {
    const { h, btn, toast } = k, KEY = "mm-prac";
    let S = {}; try { S = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { /* kharab data */ }
    S.pos = S.pos || {};
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* jagah nahi */ } };
    const today = () => new Date().toLocaleDateString("en-CA");
    const day = () => { if (!S.day || S.day.d !== today()) S.day = { d: today(), n: 0, ok: 0 }; return S.day; };
    const box = h("details", { class: "acc js-prac" }), body = h("div", { class: "acc-body" });
    box.append(h("summary", { text: "📝 Practice (एक-एक सवाल)" }), body);
    let banks = [], picked = null;                      // picked: abhi ke sawal par dabaya option
    const AIK = "mm-prac-ai10";
    let A = {}; try { A = JSON.parse(localStorage.getItem(AIK) || "{}") || {}; } catch (e) { /* kharab data */ }
    const busy = {}, since = {}, fixing = {}, run = {}, tried = {};
    let draft = null, trickOpen = "";
    let shown = "", auto = "", queue = Promise.resolve();   // shown: स्क्रीन वाला हल; auto: जिस chapter में अगला हल पहले से बनाना है                                    // jin sawalon par AI abhi soch raha hai / fail hua
    // AI ke hal private repo ke ai/ folder mein: ek sawal ek file, taaki dobara API call na lage
    let owner = "";
    const aiPath = async name => { if (!owner) owner = (await root.ghApi("/user")).login; return "/repos/" + owner + "/mantri-questions/contents/ai/" + name + ".txt"; };
    const b64 = t => btoa(Array.from(new TextEncoder().encode(t), c => String.fromCharCode(c)).join(""));
    async function fromRepo(id) {
      try { const d = await root.ghApi(await aiPath(id)); return new TextDecoder().decode(Uint8Array.from(atob(d.content.replace(/\s/g, "")), c => c.charCodeAt(0))); }
      catch (e) { return ""; }                          // nahi mila / internet ya token nahi
    }
    function toRepo(id, text) { return (queue = queue.then(() => putRepo(id, text))); }   // एक साथ दो commit न टकराएँ
    async function putRepo(id, text) {
      try {
        const url = await aiPath(id);
        let sha; try { sha = (await root.ghApi(url)).sha; } catch (e) { /* nayi file */ }
        await root.ghApi(url, { method: "PUT", body: JSON.stringify({ message: "AI hal", content: b64(text), sha }) });
      } catch (e) { if (/40[34]/.test(e.message)) toast("हल repo में save नहीं हुआ: token को mantri-questions में लिखने की अनुमति दो"); }
    }
    const list = () => { const m = index(banks, S.src)[S.sub]; return (m && m.get(S.ch)) || []; };
    const pk = () => (S.src || "*") + "|" + S.sub + "|" + S.ch;
    const big = (text, fn, cls) => { const b = btn(text, cls || "", fn); b.style.cssText = "display:block;width:100%;text-align:left;margin:6px 0;white-space:normal"; return b; };
    const go = n => { S.pos[pk()] = clamp(n, list().length); picked = null; save(); draw(); };

    function sources() {
      const s = h("select", { style: "width:100%;padding:9px;border-radius:12px;margin-bottom:8px" });
      for (const [v, t] of [["", "सारी किताबें / PDF"]].concat(banks.map(b => [b.exam, b.exam + " (" + b.qs.length + ")"]))) { const o = h("option", { text: t }); o.value = v; s.append(o); }
      s.value = S.src || "";
      s.onchange = () => { S.src = s.value; S.sub = S.ch = ""; picked = null; save(); draw(); };
      return s;
    }
    // jis sawal ki PDF mein explain nahi, uska AI se (ek baar laaya to yaad rehta hai)
    function keyOf(q) {
      let id = 5381; for (const c of q[4] || q[1] + q[2].join("|")) id = (id * 33 ^ c.charCodeAt(0)) >>> 0;
      for (const c of trickOf().split(SAVED)[0].trim()) id = (id * 33 ^ c.charCodeAt(0)) >>> 0;   // trick बदली तो नया हल
      return id;
    }
    const wantsAI = q => !q[6] || !!trickOf() || /math|गणित|reason|तर्क|रीज़|रीज/i.test(q[0] || "");   // गणित/reasoning में short trick के लिए हमेशा
    function explain(q) {
      const id = keyOf(q); shown = id;
      const box2 = h("div", { style: "margin-top:8px" }), got = A[id];
      if (got) {
        const i = aiAnswer(got);
        const parts = root.mmFig.split(got);
        box2.append(h("div", { class: "js-card", style: "white-space:pre-wrap", text: "🤖 AI की समझ (गलती हो सकती है):\n" + parts.text }));
        for (const spec of parts.specs) {
          const d = root.mmFig.draw(spec);
          if (d.svg && !d.errors.length) box2.append(h("img", { src: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(d.svg), alt: "हल का चित्र", style: "display:block;width:100%;border-radius:8px;background:#fff;margin-top:8px" }));
          else if (fixing[id]) box2.append(h("p", { class: "hint", text: "चित्र ठीक किया जा रहा है…" }));
          else box2.append(h("p", { class: "hint", text: "चित्र का नाप जाँच में गलत निकला, इसलिए नहीं दिखाया (" + d.errors[0] + ")। \"दोबारा पूछो\" दबाओ।" }));
        }
        if (i !== q[3]) box2.append(h("p", { style: "font-weight:600", text: "⚠️ AI का जवाब " + (i < 0 ? "साफ़ नहीं है" : "ABCD"[i] + " है") + ", जबकि key में " + "ABCD"[q[3]] + " है। एक बार खुद जाँचो या sir से पूछो।" }));
        const st = shortTrick(got);
        if (st && i === q[3]) {
          if (trickOf().includes(st)) box2.append(h("p", { class: "hint", text: "⭐ यह trick इस chapter में save है" }));
          else box2.append(btn("⭐ यह trick save करो", "", () => saveTrick(S.sub + "|" + S.ch, addTrick(trickOf(), st))));
        }
        box2.append(btn("🔁 दोबारा पूछो", "", async () => { const old = A[id]; delete A[id]; await ask2(q, id, true); if (!A[id]) { A[id] = old; toast("नया हल नहीं आया (" + (busy[id] || "") + "), पुराना ही है"); delete busy[id]; draw(); } }));
      } else if (busy[id] === true) {
        const p = h("p", { class: "hint" }), tick = () => { p.textContent = "🤖 AI हल कर रहा है… " + Math.round((Date.now() - since[id]) / 1000) + " सेकंड"; };
        tick(); const t = setInterval(() => { if (busy[id] !== true || p.isConnected === false) clearInterval(t); else tick(); }, 1000);
        box2.append(p);
      }
      else {
        if (busy[id]) box2.append(h("p", { class: "hint", text: "AI नहीं चला: " + busy[id] }));
        box2.append(btn("🤖 AI से समझाओ", "main", () => { auto = pk(); ask2(q, id); prefetch(); }));
      }
      return box2;
    }
    function keep() { try { localStorage.setItem(AIK, JSON.stringify(Object.fromEntries(Object.entries(A).slice(-300)))); } catch (e) { /* jagah nahi */ } }
    const clean = o => String(o).replace(/\*\*/g, "").trim().slice(0, 12000);
    // bg: अगले सवाल का हल पहले से, चुपचाप
    async function ask2(q, id, fresh, bg) {
      if (busy[id] === true) return;
      const mine = run[id] = (run[id] || 0) + 1, show = () => { if (!bg || shown === id) draw(); };
      busy[id] = true; since[id] = Date.now(); show();
      try {
        const text = (q[4] ? "सवाल चित्र में है।\n" : "") + q[1] + "\n" + q[2].map((o, i) => "ABCD"[i] + ". " + o).join("\n");
        const sys = withTrick(aiSys(q[0], S.ch + " " + (q[5] || "")), trickOf());
        const saved = fresh ? "" : await fromRepo("v6-" + id.toString(36));
        const call = t => q[4] ? root.mmNotes.askImages(sys, t, [q[4]], true) : root.ask(sys, t, true, true);
        const out = saved || await call(text);
        const wrong = o => root.mmFig.split(o).specs.flatMap(x => root.mmFig.draw(x).errors);
        const bad = saved ? [] : wrong(out);
        A[id] = clean(out); keep(); delete busy[id];
        if (bad.length) fixing[id] = true;
        show();                                        // जवाब तुरंत; चित्र गलत हो तो पीछे से ठीक
        if (bad.length) {
          try {
            const again = await call(text + "\n\nपिछली बार चित्र के data में ये गलतियाँ थीं, points दोबारा ठीक से निकालो: " + bad.join("; "));
            if (run[id] === mine && wrong(again).length < bad.length) { A[id] = clean(again); keep(); }
          } catch (e) { /* पहला जवाब ही रहे */ }
          if (run[id] === mine) { delete fixing[id]; show(); }
        }
        // हर नया हल save, ताकि दोबारा API न लगे (key से न मिले तो स्क्रीन पर ⚠️ दिखता है)
        if (!saved && run[id] === mine) toRepo("v6-" + id.toString(36), A[id]);
      } catch (e) {
        if (bg) { delete busy[id]; if (/limit|429/i.test(e.message)) auto = ""; } else busy[id] = e.message;
        show();
      }
    }
    function prefetch() {
      if (auto !== pk()) return;
      const qs = list(), q = qs[clamp(S.pos[pk()] || 1, qs.length)];   // मौजूदा के बाद वाला
      if (!q || !wantsAI(q)) return;
      const id = keyOf(q);
      if (!A[id] && !busy[id] && !tried[id]) { tried[id] = true; ask2(q, id, false, true); }   // हर सवाल की पहले से कोशिश एक ही बार
    }
    function question(qs) {
      const n = clamp(S.pos[pk()] || 1, qs.length), q = qs[n - 1], d = day();
      const w = h("div", { class: "js-card" }, h("p", { class: "hint", text: "सवाल " + n + " / " + qs.length + " · आज " + d.n + " किए, " + d.ok + " सही" }));
      if (q[1]) w.append(h("p", { style: "white-space:pre-wrap;font-weight:600", text: q[1] }));
      if (q[4]) {
        const im = h("img", { src: q[4], alt: "सवाल का चित्र", style: "display:block;width:100%;border-radius:8px;background:#fff" });
        im.onclick = () => { im.style.width = im.style.width === "100%" ? "230%" : "100%"; };
        w.append(h("div", { style: "overflow-x:auto;margin:8px 0" }, im));
      }
      q[2].forEach((o, i) => {
        const mark = picked === null ? "" : i === q[3] ? "✅ " : i === picked ? "❌ " : "";
        const b = big(mark + (o === "abcd"[i] ? "(" + o + ")" : "ABCD"[i] + ". " + o), () => { if (picked !== null) return; picked = i; const t = day(); t.n++; if (i === q[3]) t.ok++; save(); draw(); }, picked !== null && i === q[3] ? "main" : "");
        w.append(b);
      });
      if (picked !== null && q[6]) w.append(/^data:image\/(jpeg|webp);base64,/.test(q[6])
        ? h("div", { class: "js-card", style: "margin-top:8px" }, h("p", { text: "💡 Explain:" }), h("img", { src: q[6], alt: "explain", style: "display:block;width:100%;border-radius:8px;background:#fff" }))
        : h("div", { class: "js-card", style: "white-space:pre-wrap;margin-top:8px", text: "💡 Explain:\n" + q[6] }));
      shown = ""; if (picked !== null && wantsAI(q)) w.append(explain(q));
      prefetch();
      const nav = h("div", { style: "display:flex;gap:8px;margin-top:10px" });
      if (n > 1) nav.append(btn("⬅️ पिछला", "", () => go(n - 1)));
      if (n < qs.length) nav.append(btn("अगला ➡️", "main", () => go(n + 1)));
      else w.append(h("p", { text: "🎉 यह chapter यहाँ पूरा हुआ।" }));
      const num = h("input", { type: "number", inputmode: "numeric", placeholder: "नंबर", style: "width:90px;padding:9px;border-radius:12px" });
      w.append(nav, h("div", { style: "display:flex;gap:8px;align-items:center;margin-top:10px" }, num, btn("इस नंबर पर जाओ", "", () => { if (!num.value) return toast("पहले नंबर लिखो"); go(num.value); })));
      return w;
    }
    // मेरी tricks: phone में और private repo की ai/tricks.txt में
    let T = {}; try { T = JSON.parse(localStorage.getItem("mm-tricks") || "{}") || {}; } catch (e) { /* kharab data */ }
    const keepT = () => { try { localStorage.setItem("mm-tricks", JSON.stringify(T)); } catch (e) { /* jagah nahi */ } };
    const repoTricks = async () => { try { return JSON.parse(await fromRepo("tricks")) || {}; } catch (e) { return {}; } };
    let synced = false;
    async function syncTricks() {
      if (synced) return; synced = true;
      let seen = {}; try { seen = JSON.parse(localStorage.getItem("mm-tricks-seen") || "{}") || {}; } catch (e) { /* kharab data */ }
      const r = await repoTricks(), m = mergeTricks(T, r, seen);
      if (!Object.keys(r).length) return;
      try { localStorage.setItem("mm-tricks-seen", JSON.stringify(r)); } catch (e) { /* jagah nahi */ }
      if (JSON.stringify(m) !== JSON.stringify(T)) { T = m; keepT(); draw(); }
    }
    const trickOf = () => T[S.sub + "|" + S.ch] || "";
    async function saveTrick(k, text) {
      if (text.length > 6000) return toast("इस chapter की trick की जगह भर गई: box में से कुछ हटाओ");
      T[k] = text; draft = null; keepT(); toast("Trick save हो गई"); draw();
      await toRepo("tricks", JSON.stringify(Object.assign(await repoTricks(), { [k]: text })));
    }
    function trickBox() {
      const k = S.sub + "|" + S.ch, ta = h("textarea", { rows: "4", placeholder: "जैसे: लगातार दो छूट a% और b% = a + b − ab/100", style: "width:100%;padding:9px;border-radius:12px" });
      ta.value = draft && draft.k === k ? draft.v : trickOf();
      ta.oninput = () => { draft = { k, v: ta.value }; };
      const d = h("details", { class: "acc" }, h("summary", { text: "✍️ इस chapter की मेरी trick" + (trickOf() ? " ✅" : "") }), h("div", { class: "acc-body" }, ta,
        btn("💾 Trick save करो", "main", () => { draft = null; saveTrick(k, ta.value.trim().slice(0, 6000)); })));
      d.open = trickOpen === k; d.ontoggle = () => { trickOpen = d.open ? k : ""; };
      return d;
    }
    let files = null;                                   // repo ki file list (khuli ho to)
    function cloud() {
      const note = h("p", { class: "hint" }), w = h("div", {});
      const repo = async () => (await root.ghApi("/user")).login + "/mantri-questions";
      const fail = e => { note.textContent = /404/.test(e.message) ? "mantri-questions repo नहीं दिखा। अपने GitHub token को इस private repo की अनुमति दो।" : /401/.test(e.message) ? "GitHub token डालो या नया बनाओ।" : "नहीं हो पाया: " + e.message; };
      const act = (b, fn) => async () => { b.disabled = true; try { await fn(); } catch (e) { b.disabled = false; fail(e); } };
      const open = btn(files ? "✖️ List बंद करो" : "☁️ GitHub से सवाल लाओ / हटाओ", "", () => {});
      open.onclick = act(open, async () => {
        if (files) files = null; else { note.textContent = "list ला रहा हूँ…"; files = await root.mmBank.list(root.ghApi, await repo()); if (!files.length) toast("repo में कोई bank file नहीं मिली"); }
        draw();
      });
      w.append(open, note);
      if (!files) return w;
      note.textContent = "जो download करोगे वह बिना internet चलेगा। हटाया हुआ बाद में फिर ला सकते हो।";
      const get = async list => {
        const r = await root.mmBank.fromGithub(root.ghApi, await repo(), f => { note.textContent = "उतार रहा हूँ: " + f; }, list);
        toast(r.added.length + " file आ गईं" + (r.bad.length ? ", " + r.bad.length + " नहीं पढ़ी गईं" : ""));
        files = await root.mmBank.list(root.ghApi, await repo()); await load();
      };
      for (const f of files) {
        const name = f.path.replace(/\.json$/i, "").replace(/[-_]+/g, " "), mb = (f.size / 1048576).toFixed(1) + " MB";
        const row = h("div", { style: "display:flex;gap:8px;align-items:center;margin:4px 0" }, h("span", { style: "flex:1", text: (f.state === "have" ? "✅ " : "") + name + " · " + mb }));
        const b = btn(f.state === "have" ? "🗑️ हटाओ" : f.state === "update" ? "🔄 नया लाओ" : "⬇️ लाओ", "", () => {});
        b.onclick = act(b, async () => {
          if (f.state !== "have") return get([f]);
          if (!confirm(name + " phone से हटा दूँ?")) { b.disabled = false; return; }
          await root.mmBank.remove(f.exam); f.state = "new"; await load();
        });
        b.style.cssText = "flex:0 0 auto;width:auto;margin:0;white-space:nowrap";
        row.append(b); w.append(row);
      }
      const rest = files.filter(f => f.state !== "have");
      if (rest.length) { const b = btn("⬇️ बाकी सब लाओ (" + (rest.reduce((a, f) => a + f.size, 0) / 1048576).toFixed(0) + " MB)", "", () => {}); b.onclick = act(b, () => get(rest)); w.append(b); }
      return w;
    }
    // index() jo sawal dikhata hai unke alawa baaki (current, dohraye hue) phone se mitane ka button
    function cleanup() {
      const keep = new Set(Object.values(index(banks)).flatMap(m => [...m.values()].flat()));
      const n = banks.reduce((a, b) => a + b.qs.length, 0) - keep.size;
      if (!n) return "";
      return btn("🗑️ " + n + " बेकार सवाल (current और दोहराए हुए) हमेशा के लिए हटाओ", "", async () => {
        if (!confirm(n + " सवाल phone से मिट जाएँगे। हटा दूँ?")) return;
        try { await root.mmBank.prune(keep); toast(n + " सवाल हटा दिए"); await load(); }
        catch (e) { toast("नहीं हटा पाया: " + e.message); }
      });
    }
    function draw() {
      body.replaceChildren();
      if (!banks.length) { body.append(h("p", { class: "hint", text: "अभी कोई सवाल नहीं हैं। \"Mera Din\" में पिछले साल वाली bank file डालो, या नीचे वाला button दबाओ।" }), cloud()); return; }
      body.append(sources());
      if (!S.sub) body.append(cloud(), cleanup());
      const all = index(banks, S.src);
      if (!S.sub || !all[S.sub]) {
        body.append(h("p", { text: "कौन सा subject?" }));
        for (const [s, m] of Object.entries(all)) body.append(big(s + " (" + [...m.values()].reduce((a, v) => a + v.length, 0) + ")", () => { S.sub = s; S.ch = ""; save(); draw(); }, "main"));
        return;
      }
      body.append(btn("⬅️ " + (S.ch ? "Chapter बदलो" : "Subject बदलो"), "", () => { if (S.ch) S.ch = ""; else S.sub = ""; picked = null; save(); draw(); }));
      const m = all[S.sub];
      if (!S.ch || !m.has(S.ch)) {
        body.append(h("p", { text: S.sub + ": कौन सा chapter?" }));
        for (const [c, v] of [...m].sort((a, b) => (a[0] === REST) - (b[0] === REST) || a[0].localeCompare(b[0], "hi"))) {
          const at = S.pos[(S.src || "*") + "|" + S.sub + "|" + c];
          body.append(big(c + " (" + v.length + ")" + (at > 1 ? " · " + at + " पर हो" : ""), () => { S.ch = c; picked = null; save(); draw(); }));
        }
        return;
      }
      body.append(h("h3", { text: S.ch }), trickBox(), question(list()));
    }
    const load = async () => { banks = root.mmBank ? await root.mmBank.banks() : []; draw(); syncTricks(); };
    box.addEventListener("toggle", () => { if (box.open) load(); });
    return box;
  }
  root.mmPractice = { chapterOf, index, thin, clamp, aiAnswer, withTrick, mergeTricks, shortTrick, addTrick, card };
})(typeof window !== "undefined" ? window : globalThis);
