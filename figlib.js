/* figlib.js: tayyar chitra (Wikimedia Commons) + hamare Hindi label. Chitra figs/ mein, label yahan.
   L/R = baayein/daayein label [chitra mein line ka y, Hindi naam]. Har chitra ka credit 'cr' mein. */
(function (root) {
  "use strict";
  const F = {
    heart: { n: "हृदय", w: 607, h: 940, src: "figs/heart.jpg", t: "हृदय की आंतरिक संरचना", cr: "चित्र: ZooFari, Wikimedia Commons, CC BY-SA 3.0 (हिंदी लेबल जोड़े गए)",
      L: [[164, "ब्रैकियोसेफेलिक धमनी"], [236, "ऊर्ध्व महाशिरा"], [296, "दायीं फुफ्फुस धमनियाँ"], [382, "दायीं फुफ्फुस शिराएँ"], [493, "दायाँ अलिंद"], [592, "त्रिकपर्दी कपाट"], [688, "कंडरा रज्जु"], [738, "दायाँ निलय"], [807, "अधो महाशिरा"]],
      R: [[33, "बायीं सामान्य ग्रीवा धमनी"], [120, "बायीं अवजत्रुक धमनी"], [206, "महाधमनी"], [266, "बायीं फुफ्फुस धमनियाँ"], [356, "बायीं फुफ्फुस शिराएँ"], [434, "बायाँ अलिंद"], [483, "अर्धचंद्राकार कपाट"], [536, "द्विकपर्दी (मिट्रल) कपाट"], [622, "बायाँ निलय"], [694, "पट (सेप्टम)"]] }
  };
  const IM = {};
  function img(id) { if (!F[id] || typeof Image === "undefined") return null; if (!IM[id]) { const i = new Image(); i.src = F[id].src; IM[id] = i; } return IM[id]; }
  if (typeof window !== "undefined") Object.keys(F).forEach(img);
  root.mmFigs = { F, img, ids: () => Object.keys(F), list: () => Object.keys(F).map(k => k + " (" + F[k].n + ")").join(", ") };
})(typeof window !== "undefined" ? window : globalThis);
