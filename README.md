# 👑 Mantrimandal

Hinglish mein chalne wali browser app. Do kaam karti hai:

1. **AI Mukhiya**: aap kaam likhte ho, AI code banata hai aur GitHub par save karta hai (Code, Design, 3D Game mantri, skills, sabak yaad rakhna).
2. **Jawab Saathi** (naya): dost ya papa ka WhatsApp message aaye to AI jawab ke sujhav deta hai. Aap ek chunte ho, WhatsApp khulta hai, **Send aap khud dabate ho**. AI kabhi khud message nahi bhejta.

## Jawab Saathi kaise chalta hai

Jawab teen star mein dhoondha jata hai, taaki AI kam se kam bulana pade:

| Star | Kya | Samay | AI call |
|---|---|---|---|
| 0 | Tayyar jawab ("Ram Ram" aaya to "Ram Ram bhai") | turant | 0 |
| 1 | Aapka purana milta-julta jawab, yaad rakhi baatein | turant | 0 |
| 2 | Pehle se bane anumaan (agla sawaal kya hoga) | turant | 0 |
| 3 | AI | 1-2 second | 1 |

- **Persona card:** har insaan ka chhota card (aadar, mazaak, emoji, lambai, bhasha, shuru ka shabd). Aapke jawabon aur badlav se seekhta hai.
- **Poochh kar jawab:** "wo cheez kahan rakhi thi?" jaise sawaal jo AI ko pata nahi, wo aapse poochhta hai, phir jawab banata hai. Aapka bataya sach "yaad rakhi baatein" mein jud jata hai.
- **Thagi se bachav:** OTP, PIN, bank detail, naya number, jaldi paise, anjaan link par jawab nahi banta, laal chetavni dikhti hai.
- **Nazuk topic:** paise, sehat, aur jo topic aap "bachna" mein likho, wahan jawab sochkar hi bhejna.
- **Purani chat se seekhna:** WhatsApp mein uski chat kholo, ⋮, More, Export chat, Without media. Wo .txt file Saathi mein chuno.
- **Kharcha:** roz ke AI calls ki seema (shuru mein 25), screen par ginti dikhti hai.

### Zaroori baatein
- WhatsApp ke message app apne aap nahi padh sakti. Aap paste karte ho ya Android par "Share" se Mantrimandal ko bhejte ho (app install karne ke baad).
- AI se jawab banwane par dost ka message aur kuch pichhli baatein aapki AI service (Gemini, GLM ya OpenAI) ko jati hain. Saathi pehli baar ijazat maangta hai. Tayyar jawab sab phone ke andar rehte hain.
- Saathi ka data (contact, chat se seekha hua) **sirf is phone mein** rehta hai, cloud sync mein nahi jata.

## Phone par app ki tarah chalana (PWA)

1. Site ko HTTPS par chalao (Vercel ya GitHub Pages).
2. Chrome mein kholo, "📲 App install karein" ya menu se "Add to Home screen".
3. Ek baar net par kholne ke baad app bina net ke bhi khulti hai (tayyar jawab chalte hain, AI aur GitHub nahi).

Naya version dena ho to `sw.js` mein `VERSION` badlo.

## Setup

1. Repo ko GitHub par rakho, Vercel par deploy karo (`api/search.js` aur `api/crawl.js` wahin chalte hain).
2. Settings mein Gemini, GLM ya OpenAI key daalo. Tavily key web search ke liye (ya Vercel mein `TAVILY_API_KEY`).
3. GitHub token aur Supabase (agar chahiye) Settings mein.

🔒 **API keys aur GitHub token sirf is phone/browser mein rehte hain, cloud (Supabase) mein nahi jaate.** Browser ka data saaf karoge to dobara daalni hongi. Purani cloud copy login karte hi mita di jati hai.

## Files

| File | Kaam |
|---|---|
| `index.html`, `mantri.css` | Main app |
| `m-*.js`, `app.js`, `pro.js` | Chat, AI, GitHub, sync |
| `jawab.js` | Jawab Saathi ka dimaag (bina DOM ke) |
| `jawab-ui.js`, `jawab.css` | Saathi ka screen |
| `manifest.json`, `sw.js`, `pwa.js`, `icons/` | PWA |
| `skill-all.md`, `skill-libraries.md` | Chat mein "repo skills lao" se judne wali skills |
| `api/` | Vercel functions |
| `tests/jawab.test.js` | `node --test tests/jawab.test.js` |

## Abhi nahi hai
- Android app jo WhatsApp khula hone par bhi message padh le (Accessibility Service). Ye alag Android project hai aur phone par test chahiye.
- Dusre phone par Saathi ka data le jana (abhi sirf "data download" se haath se).

---

## 📱 Android app (WhatsApp khula ho tab bhi madad)

`android/` folder mein ek chhota Android app hai. Ye aapki website ko WebView mein kholta hai aur Accessibility Service se **sirf WhatsApp** ki screen padhta hai. Dost ka naya message aate hi ⚡ bubble dikhta hai. Bubble dabao to jawab ke sujhav khulte hain. Jawab chunte hi message box mein bhar jata hai. **"Bhar ke bhejo" tabhi chalta hai jab aap har baar "haan" kahte ho. Apne aap kabhi nahi bhejta.**

### APK lene ka tareeka (GitHub Actions, ab apne aap)
`android/` badalte hi APK khud banta hai (build pehle se test ho chuki hai aur compile hui). Phone par repo ke **Releases** mein **Mantrimandal Saathi (taaza APK)** se seedha download karo. Haath se chalana ho to Actions tab mein **Android APK → Run workflow**.

### Purana tareeka (agar zarurat ho)
1. Poora project (`android/` aur `.github/workflows/android.yml` samet) GitHub repo mein daalo.
2. Repo ke **Actions** tab mein **Android APK** workflow chalao.
3. Poora hone par **Artifacts** se APK download karo aur phone par install karo.
4. App kholo, apni website ka URL daalo.
5. Settings mein Saathi ke andar **Accessibility kholo** aur **Overlay ijazat** dabao aur dono chalu karo.
6. Android 13 ya naya ho to: App info → ⋮ → **Restricted settings allow karo**, tab Accessibility chalu hoga.

### Sach batata hoon (zaroor padho)
- Android code GitHub par **compile ho chuka hai**, par **asli phone par abhi test nahi hua**. Phone par kuch ata-pata na chale to batao.
- WhatsApp ke andar ke view-id (`message_text`, `conversation_contact_name`, `entry`, `send`) WhatsApp update se badal sakte hain. Tab padhna ya bharna ruk jayega.
- "Dost ka message" aur "mera message" ka fark screen ki position se andaza lagakar kiya jata hai, to kabhi galat ho sakta hai.
- Bubble 25 second baad khud chhup jata hai. Ye pata nahi laga sakta ki aap WhatsApp se bahar gaye.

## ✨ Naya is upgrade mein
- 🔐 **Dusre phone par data**: password se bandh backup file (`.mmx`) banao aur naye phone par wapas lo. Naya data purane se mil jata hai, kuch mitta nahi.
- 🎂 **Aaj ke card**: contact ka janmdin aur tyohar par badhai ka sujhav.
- 🎯 **Calibration**: har tareeke (tayyar, purana, AI) ka bharosa asli chune jane se sudharta hai.
- 🪦 **Delete fix**: mitaye hue agent, project aur chat cloud sync se wapas nahi aate.
- 🔑 **Keys cloud mein nahi**: API keys aur GitHub token sirf aapke device par rehte hain.

## 🧪 Test chalana
```
node --test tests/jawab.test.js
```

## 🛡️ Mera Rakshak, 📝 Notebook, 📚 Padhai (naye)
- **Mera Rakshak** (sirf Android app mein): aap jo apps chuno, unke dikhte text mein galat cheez (jaise porn) ke shabd mile to rokta hai. Star 1 sirf batao, 2 khud skip, 3 skip + 10 minute ka break. Screenshot nahi, text save nahi, sirf ginti. PhonePe, bank aur password wale apps kabhi nahi. Sabse pakka upay phone ka Private DNS: `adult-filter-dns.cleanbrowsing.org`.
- **Notebook**: WhatsApp panel se "📝 Notebook" ya Saathi mein likho, khojo, copy karo. Sirf phone par.
- **Padhai sahayak**: topic likho, chhote notes, quiz ya aasan samjhaana.
- **Panel mein**: naya insaan ek tap, tayyar jawab bana lo, group chat pehchan, bhejne ke baad jaanch, bubble par ⚡/🤖 nishan.
- Abhi nahi bane: voice note ka saar, dusre apps (Telegram/Instagram DM) ke bubble, offline AI model, reel ka saar, screenshot lena.

## 📥 WhatsApp khole bina jawab (Notification access)
Saathi → Android app → **Notification access** chalu karo. Phir WhatsApp band ho tab bhi jo message aate hain, bubble par ginti dikhti hai. Bubble dabao: sab dostom ki list (kisne kya bheja). Ek chuno, jawab chuno, **Bhejo**: jawab notification ke "Reply" button se jata hai, WhatsApp khulta nahi. Sirf WhatsApp ke notification padhe jate hain, kuch save nahi hota. Jis notification ko aap khud padh lo ya hata do, wo list se chala jata hai (tab reply nahi ho sakta).

## Mera Din (exam ki tayari)
Saathi tab mein "🗓️ Mera Din": exam calendar, subah ka plan (kamzor topic pehle, bhoole kaam aage), shaam ka check-in (Hua/Aadha/Nahi), AI test aur sach-jaanch, yaad dilana ("kal subah 7 baje maths", "roz shaam 6 baje ..."). Sab data sirf phone par (`mm-din`). Android app mein yaad dilana AlarmManager se bajta hai, app band ho tab bhi. AI calls: Saathi panel ab sirf naye (live) message par apne aap AI bulata hai; chat kholne ya scroll par "🤖 AI se jawab banao" button aata hai.

## Yaaddasht (har insaan ke liye chhota "folder")
Har dost ke saath: pichhle 15 message (rolling), topic ki list (AI wahi call mein topic bhi likhta hai, extra call nahi), jo message mit rahe hain unka 3 shabd ka nichod, pakke tathya aur andaaz. AI ko sirf kaam ka hissa jaata hai. "🧹 chat-yaad mitao" se sirf chat ki yaad jaati hai. "Main" taraf: Mera Din (`mm-din`): exam ho jaye to hisaab hat jata hai aur ek line ka nichod bachta hai. Android mein data ki ek surakshit copy app ke private folder mein bhi rehti hai (keys/token nahi). App aur bubble panel ek hi data mein likhte hain; ab save karte samay dusri window ka likha hua jod liya jata hai (pehle naya jorha hua insaan mit jata tha).

## Mera Din: home screen window (Android)
Home screen par lamba dabao, Widgets, "Mantrimandal Saathi" ka "Mera Din" chuno. Isme aaj ke 5 task, kitne hue, exam mein kitne din, aur har task ke saamne "Hua" button hai. "Hua" dabane par widget par tick lagta hai aur app khulne par plan mein bhi lag jata hai. Plan khud app ke andar banta hai, isliye naye din widget par "tap karo" dikhe to ek baar app khol lo. Sab sirf is phone par.
Widget par teen button: 🎤 Bolo (phone ki awaaz-pehchan: "SSC exam 12 March" ya "kal subah 7 baje maths yaad dilana"), ⏰ Yaad dilao, 📅 Exam. Widget mein exam ke din, aaj ke task aur agle 3 yaad dilane dikhte hain.

### Mukhiya se exam / yaad dilana
Mukhiya chat mein bolo: "SSC CGL exam 12 March ko hai", "kal subah 7 baje maths yaad dilana", "mera exam kab hai", "aaj ka plan", "current affairs". Ye sab free (0 API call). Sirf naam likho ("UPSC prelims exam date kya hai") to Tavily se tareekh dhundhi jaati hai aur **aapki "haan" ke baad hi** calendar mein judti hai. WhatsApp panel mein "⏰ Yaad dilao" button sirf aapke dabane par chalta hai.

### Mera Din: streak, hafte ka review, galti ki copy
Din ke aadhe se zyada task "Hua" to 🔥 streak badhti hai, warna 0. "📊 Is hafte ka review" (ya Mukhiya mein "hafte ka review") sab local dikhata hai. Test mein galat hue sawal yaad rakhe jaate hain aur agle test mein 3 tak dobara aate hain (🔁); do baar sahi hone par hat jaate hain.
