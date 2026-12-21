/* indiamap.js: Bharat ka mota-moti (schematic) naksha: seema + nadiyan + parvat + shahar.
   Sab jagah (lat, lon) hamare code mein likhi hain; AI sirf naam deta hai. Ye PARIKSHA-pehchaan ke liye hai, survey-naksha nahi.
   window.mmIndia = { find(naam), names(), OUT, SEA, draw(g, W, H, feats) } */
(function (root) {
  "use strict";
  // Bharat ki seema [lon, lat], ghadi ki disha (J&K, Ladakh poore, sarkari naksha ke hisaab se)
  const OUT = [[74.3, 37.0], [75.9, 36.8], [77.8, 35.6], [79.2, 35.5], [80.3, 35.2], [79.9, 33.0], [78.9, 32.4], [78.7, 31.4], [79.2, 30.9], [80.2, 30.2], [81.0, 30.2], [80.1, 28.8], [81.5, 28.2], [83.0, 27.4], [84.7, 27.0], [86.0, 26.6], [88.1, 26.4], [88.1, 27.9], [88.9, 27.3], [88.9, 26.9], [89.1, 26.7], [90.5, 26.8], [92.0, 26.9], [92.1, 27.8], [94.0, 29.3], [96.1, 29.3], [97.4, 28.2], [96.8, 27.3], [96.0, 26.6], [95.2, 26.0], [94.6, 25.3], [94.2, 24.0], [93.2, 22.8], [92.6, 22.0], [92.3, 23.7], [91.6, 24.1], [91.3, 23.0], [91.9, 24.4], [91.0, 25.1], [89.8, 25.3], [89.0, 26.2], [89.0, 25.3], [88.3, 25.2], [88.0, 24.7], [88.6, 24.0], [88.9, 23.3], [89.0, 22.2], [88.5, 21.6], [87.0, 21.5], [86.7, 20.3], [85.8, 19.9], [84.9, 19.2], [83.3, 17.7], [82.3, 16.7], [81.2, 16.0], [80.3, 15.5], [80.1, 13.5], [80.3, 13.0], [79.8, 11.3], [79.9, 10.3], [79.2, 9.3], [78.2, 8.9], [77.55, 8.08], [76.5, 9.0], [76.2, 10.2], [75.4, 11.8], [74.8, 13.0], [74.0, 14.8], [73.7, 16.0], [73.3, 17.5], [72.8, 19.0], [72.8, 20.5], [72.7, 21.2], [72.5, 21.8], [72.0, 20.8], [70.9, 20.7], [69.8, 21.5], [69.0, 22.2], [70.0, 22.9], [68.5, 23.3], [68.2, 23.7], [69.4, 24.2], [70.5, 25.0], [70.1, 26.0], [70.2, 26.8], [70.0, 27.9], [71.0, 28.0], [72.5, 29.0], [73.5, 29.9], [74.5, 31.0], [74.6, 32.0], [74.0, 32.5], [74.3, 33.2], [73.9, 34.2], [73.5, 36.0]];
  // k: r = nadi, m = parvat/pathar ki shreni, p = jagah (shahar, jheel, pathar, darra, bandargah, khanij)
  const L = [];
  const add = (k, n, a, p) => L.push({ k, n, a: a.split("|"), p });
  // ----- nadiyan [lat, lon] srot se muhane tak -----
  add("r", "गंगा", "ganga|ganges|गंगा नदी", [[31.0, 78.9], [30.0, 78.3], [27.9, 78.7], [26.45, 80.35], [25.43, 81.85], [25.3, 83.0], [25.6, 85.1], [25.2, 87.0], [24.4, 88.0], [23.5, 88.4], [22.6, 88.3], [21.7, 88.1]]);
  add("r", "यमुना", "yamuna|jamuna|यमुना नदी", [[31.0, 78.45], [30.3, 77.3], [28.65, 77.25], [27.5, 77.7], [26.5, 79.0], [25.43, 81.85]]);
  add("r", "ब्रह्मपुत्र", "brahmaputra|ब्रह्मपुत्र नदी|सियांग|siang", [[29.5, 90.5], [29.5, 93.5], [28.2, 95.3], [27.5, 95.0], [26.2, 91.7], [26.1, 90.2], [25.2, 89.7]]);
  add("r", "सिंधु", "sindhu|indus|सिंधु नदी", [[31.2, 81.3], [32.5, 79.5], [34.15, 77.6], [35.0, 76.0], [35.4, 74.8], [34.5, 72.5], [33.0, 71.6], [30.5, 70.9], [28.0, 69.5], [25.0, 68.3]]);
  add("r", "झेलम", "jhelum|jehlum|झेलम नदी", [[34.0, 75.2], [34.1, 74.8], [34.3, 74.2], [34.2, 73.5], [33.0, 73.7], [32.0, 72.7], [31.1, 72.15]]);
  add("r", "चिनाब", "chenab|चेनाब|चिनाब नदी", [[32.8, 77.2], [33.0, 76.0], [33.2, 75.5], [32.9, 74.7], [31.9, 73.8], [31.1, 72.15], [29.35, 71.0]]);
  add("r", "रावी", "ravi|रावी नदी", [[32.4, 76.7], [32.5, 75.8], [32.3, 75.2], [31.6, 74.3], [30.6, 71.9]]);
  add("r", "ब्यास", "beas|vyas|ब्यास नदी", [[32.4, 77.1], [32.0, 76.8], [31.8, 76.0], [31.5, 75.2], [31.15, 74.95]]);
  add("r", "सतलुज", "sutlej|satluj|सतलज", [[30.7, 81.6], [31.5, 78.5], [31.5, 77.9], [31.3, 76.8], [30.97, 76.5], [31.15, 74.95], [30.4, 73.5], [29.35, 71.0]]);
  add("r", "घाघरा", "ghaghara|ghagra|सरयू|saryu|karnali", [[30.2, 81.3], [28.9, 81.1], [27.8, 81.5], [26.8, 82.2], [26.0, 84.0], [25.78, 84.7]]);
  add("r", "गंडक", "gandak|गण्डक", [[28.7, 83.7], [27.4, 84.4], [26.0, 85.0], [25.65, 85.2]]);
  add("r", "कोसी", "kosi|koshi", [[28.0, 87.0], [26.6, 87.1], [25.6, 87.3], [25.3, 87.4]]);
  add("r", "सोन", "son|sone|सोन नदी", [[22.7, 81.9], [24.0, 82.0], [24.5, 83.0], [25.0, 84.0], [25.6, 84.9]]);
  add("r", "चंबल", "chambal|चम्बल", [[22.5, 75.5], [24.0, 75.5], [25.0, 75.8], [26.0, 77.0], [26.7, 78.0], [26.5, 79.4]]);
  add("r", "नर्मदा", "narmada|narbada|नर्मदा नदी", [[22.7, 81.75], [23.2, 79.9], [22.3, 77.9], [22.2, 76.0], [21.9, 74.5], [21.7, 73.2], [21.65, 72.6]]);
  add("r", "ताप्ती", "tapti|tapi|ताप्ती नदी", [[21.77, 78.25], [21.3, 76.0], [21.2, 74.5], [21.2, 73.0], [21.1, 72.7]]);
  add("r", "महानदी", "mahanadi|महानदी नदी", [[20.2, 81.9], [21.3, 82.5], [21.5, 83.5], [21.47, 83.97], [20.46, 85.88], [20.3, 86.7]]);
  add("r", "गोदावरी", "godavari|गोदावरी नदी", [[19.95, 73.5], [19.0, 75.0], [19.15, 77.3], [18.8, 79.5], [17.7, 81.0], [17.0, 81.8], [16.7, 82.3]]);
  add("r", "कृष्णा", "krishna|कृष्णा नदी", [[17.9, 73.65], [17.3, 74.5], [16.8, 75.0], [16.2, 77.35], [16.3, 78.5], [16.5, 80.6], [15.75, 80.9]]);
  add("r", "कावेरी", "kaveri|cauvery|कावेरी नदी", [[12.4, 75.5], [12.4, 76.7], [12.2, 77.7], [11.4, 77.8], [10.8, 78.7], [11.0, 79.4], [11.2, 79.85]]);
  add("r", "तुंगभद्रा", "tungabhadra|तुंगभद्र", [[13.7, 75.1], [14.5, 75.9], [15.3, 76.46], [15.9, 77.4], [16.1, 77.9]]);
  add("r", "साबरमती", "sabarmati", [[24.5, 73.4], [23.5, 72.8], [23.0, 72.6], [22.3, 72.3]]);
  add("r", "माही", "mahi|mahee", [[22.5, 75.0], [23.5, 74.3], [23.0, 74.0], [22.3, 73.0], [22.2, 72.6]]);
  add("r", "लूनी", "luni", [[26.0, 74.6], [25.5, 73.4], [25.0, 72.0], [24.5, 71.5]]);
  add("r", "पेन्नार", "pennar|penner|पेन्ना", [[13.4, 77.0], [14.4, 78.0], [14.5, 79.0], [14.43, 79.97]]);
  add("r", "दामोदर", "damodar", [[23.5, 84.2], [23.6, 86.0], [23.2, 87.5], [22.3, 88.1]]);
  // ----- parvat / pathar ki shreniyan -----
  add("m", "हिमालय", "himalaya|himalay|हिमालय पर्वत", [[35.2, 74.6], [34.2, 76.0], [32.5, 78.0], [31.2, 79.0], [30.0, 80.5], [28.5, 83.5], [27.7, 86.5], [27.5, 88.5], [27.8, 91.0], [28.5, 94.0], [28.3, 96.5]]);
  add("m", "काराकोरम", "karakoram|karakoram range|काराकोरम पर्वत", [[36.0, 75.0], [35.3, 77.0], [35.0, 78.5]]);
  add("m", "पीरपंजाल", "pir panjal|pirpanjal|पीर पंजाल", [[33.8, 74.2], [32.8, 76.2]]);
  add("m", "शिवालिक", "shivalik|siwalik|शिवालिक पहाड़ियाँ", [[32.5, 75.0], [31.0, 77.0], [29.8, 78.5]]);
  add("m", "अरावली", "aravalli|aravali|अरावली पर्वत", [[28.5, 77.0], [27.0, 75.8], [25.5, 74.3], [24.6, 73.7], [24.0, 73.0], [23.5, 72.7]]);
  add("m", "विंध्याचल", "vindhya|vindhyachal|विंध्य|विन्ध्य", [[23.0, 73.5], [23.2, 75.5], [23.5, 77.5], [23.5, 78.8], [24.5, 81.0], [24.8, 82.5], [24.9, 83.7]]);
  add("m", "सतपुड़ा", "satpura|सतपुरा", [[21.7, 73.5], [21.8, 75.0], [21.7, 77.0], [21.9, 78.8], [22.3, 80.0], [22.7, 81.5]]);
  add("m", "पश्चिमी घाट", "western ghats|sahyadri|सह्याद्रि|पश्चिमी घाट पर्वत", [[21.0, 73.5], [19.5, 73.3], [17.5, 73.6], [15.5, 74.2], [13.0, 75.2], [11.0, 76.3], [9.0, 77.1], [8.2, 77.4]]);
  add("m", "पूर्वी घाट", "eastern ghats|पूर्वी घाट पर्वत", [[20.5, 85.5], [19.0, 84.0], [17.5, 82.0], [16.0, 79.5], [14.5, 78.8], [12.5, 78.5], [11.5, 77.8]]);
  add("m", "पूर्वांचल", "purvanchal|purvachal|पूर्वाचल", [[28.0, 96.0], [26.5, 95.0], [25.0, 94.0], [23.5, 93.2], [22.5, 92.8]]);
  add("m", "ज़ास्कर श्रेणी", "zanskar|zaskar|zanskar range|जास्कर", [[34.0, 76.3], [33.0, 77.3], [31.8, 78.6]]);
  add("m", "लद्दाख श्रेणी", "ladakh range|ladakh|लद्दाख पर्वत", [[35.0, 76.3], [34.2, 77.8], [33.2, 79.2]]);
  add("m", "धौलाधार", "dhauladhar|dhauladhar range", [[32.3, 76.0], [32.1, 77.1]]);
  // ----- rajya (indiageo.js se, agar load hui ho) -----
  if (root.mmIndiaGeo) root.mmIndiaGeo.S.forEach(r => add("s", r[0], r[3] + "|" + r[0].replace(/\s*\(.*\)/, ""), [[r[2][1], r[2][0]]]));
  // ----- jagah -----
  const P = (n, a, lat, lon) => add("p", n, a, [[lat, lon]]);
  [["दिल्ली", "delhi|new delhi|नई दिल्ली", 28.6, 77.2], ["मुंबई", "mumbai|bombay", 19.07, 72.9], ["कोलकाता", "kolkata|calcutta", 22.57, 88.36], ["चेन्नई", "chennai|madras", 13.08, 80.27], ["बेंगलुरु", "bengaluru|bangalore|बैंगलोर", 12.97, 77.6], ["हैदराबाद", "hyderabad", 17.4, 78.5], ["अहमदाबाद", "ahmedabad", 23.0, 72.6], ["पुणे", "pune|poona", 18.5, 73.86], ["जयपुर", "jaipur", 26.9, 75.8], ["लखनऊ", "lucknow", 26.85, 80.95], ["पटना", "patna", 25.6, 85.1], ["भोपाल", "bhopal", 23.26, 77.4], ["नागपुर", "nagpur", 21.15, 79.1], ["कानपुर", "kanpur", 26.45, 80.35], ["वाराणसी", "varanasi|banaras|काशी", 25.3, 83.0], ["प्रयागराज", "prayagraj|allahabad|इलाहाबाद", 25.43, 81.85], ["श्रीनगर", "srinagar", 34.08, 74.8], ["चंडीगढ़", "chandigarh|चंडीगढ", 30.7, 76.8], ["रांची", "ranchi", 23.35, 85.3], ["भुवनेश्वर", "bhubaneswar", 20.3, 85.8], ["गुवाहाटी", "guwahati|dispur|दिसपुर", 26.14, 91.74], ["तिरुवनंतपुरम", "thiruvananthapuram|trivandrum", 8.5, 76.95], ["कोच्चि", "kochi|cochin", 9.93, 76.27], ["विशाखापत्तनम", "visakhapatnam|vizag", 17.7, 83.3], ["सूरत", "surat", 21.17, 72.8], ["इंदौर", "indore", 22.7, 75.86], ["कन्याकुमारी", "kanyakumari|cape comorin", 8.08, 77.55], ["शिमला", "shimla", 31.1, 77.17], ["देहरादून", "dehradun", 30.3, 78.0], ["गांधीनगर", "gandhinagar", 23.2, 72.65], ["रायपुर", "raipur", 21.25, 81.63], ["इटानगर", "itanagar", 27.1, 93.6], ["कोहिमा", "kohima", 25.67, 94.1], ["इंफाल", "imphal", 24.8, 93.95], ["आइजोल", "aizawl", 23.7, 92.7], ["अगरतला", "agartala", 23.83, 91.28], ["शिलांग", "shillong", 25.57, 91.9], ["गंगटोक", "gangtok", 27.33, 88.6], ["पणजी", "panaji|goa|गोवा", 15.5, 73.83], ["जोधपुर", "jodhpur", 26.3, 73.0], ["आगरा", "agra", 27.18, 78.0], ["हरिद्वार", "haridwar", 29.95, 78.17], ["लेह", "leh", 34.15, 77.6], ["मदुरै", "madurai", 9.9, 78.1],
    ["थार मरुस्थल", "thar|thar desert|थार|राजस्थान का मरुस्थल", 27.0, 71.3], ["दक्कन का पठार", "deccan|deccan plateau|दक्कन|दक्षिण का पठार", 17.0, 77.0], ["मालवा का पठार", "malwa|malwa plateau|मालवा", 23.4, 76.0], ["छोटानागपुर का पठार", "chotanagpur|chota nagpur|छोटा नागपुर", 23.3, 85.0], ["कच्छ का रण", "rann of kutch|kutch|कच्छ", 23.8, 69.8], ["चिल्का झील", "chilika|chilka|चिलिका", 19.7, 85.3], ["डल झील", "dal lake|dal", 34.1, 74.85], ["सांभर झील", "sambhar|sambhar lake", 26.9, 75.2], ["सुंदरबन", "sundarbans|sunderban", 21.9, 89.0], ["वुलर झील", "wular|wular lake", 34.35, 74.55],
    ["ज़ोजिला दर्रा", "zojila|zoji la|zojila pass", 34.3, 75.5], ["नाथुला दर्रा", "nathu la|nathula", 27.4, 88.8], ["शिपकी ला", "shipki la|shipkila", 31.8, 78.7], ["बोमडिला", "bomdila|bom di la", 27.3, 92.4], ["रोहतांग दर्रा", "rohtang|rohtang pass", 32.37, 77.25], ["खारदुंग ला", "khardung la|khardungla", 34.28, 77.6],
    ["नीलगिरि", "nilgiri|nilgiris|नीलगिरी|नीलगिरि पहाड़ियाँ", 11.4, 76.7], ["कंचनजंगा", "kanchenjunga|kangchenjunga", 27.7, 88.15], ["माउंट एवरेस्ट", "everest|mount everest|एवरेस्ट", 27.99, 86.93], ["के-2 (गॉडविन ऑस्टिन)", "k2|k-2|godwin austen|गॉडविन ऑस्टिन", 35.88, 76.5], ["नंदा देवी", "nanda devi", 30.38, 79.97], ["अनाइमुडी", "anamudi|anaimudi", 10.17, 77.07], ["गुरुशिखर", "guru shikhar|gurushikhar", 24.6, 72.7], ["डोडाबेट्टा", "doddabetta|dodabetta", 11.4, 76.74],
    ["कांडला", "kandla|deendayal port", 23.0, 70.2], ["मार्मागाओ", "marmagao|mormugao", 15.4, 73.8], ["तूतीकोरिन", "tuticorin|thoothukudi", 8.8, 78.15], ["पारादीप", "paradip|paradeep", 20.3, 86.6], ["हल्दिया", "haldia", 22.0, 88.1],
    ["झरिया (कोयला)", "jharia|jharia coalfield|झरिया", 23.75, 86.4], ["रानीगंज (कोयला)", "raniganj|raniganj coalfield|रानीगंज", 23.6, 87.1], ["बैलाडीला (लौह अयस्क)", "bailadila|बैलाडिला|बैलाडीला", 18.7, 81.2], ["मयूरभंज (लौह अयस्क)", "mayurbhanj", 22.0, 86.5], ["कोलार (सोना)", "kolar|kolar gold fields|कोलार सोने की खान|कोलार", 13.1, 78.3], ["खेतड़ी (तांबा)", "khetri|khetri copper|खेतड़ी", 28.0, 75.8], ["जादुगुड़ा (यूरेनियम)", "jaduguda|jadugora|जादूगोड़ा", 22.65, 86.35], ["मुंबई हाई (तेल)", "bombay high|mumbai high", 19.5, 71.3], ["डिगबोई (तेल)", "digboi", 27.4, 95.6]
  ].forEach(r => P(r[0], r[1], r[2], r[3]));
  // ----- pariksha ke hisaab se aur jagahen: bandargah, parmanu bijlighar, rashtriya udyan, jheelen, baandh -----
  [["जवाहरलाल नेहरू बंदरगाह (JNPA)", "jnpa|jawaharlal nehru port|nhava sheva|न्हावा शेवा", 18.95, 72.95], ["न्यू मंगलौर बंदरगाह", "new mangalore|new mangalore port|मंगलौर", 12.93, 74.81], ["कोचीन बंदरगाह", "cochin port|kochi port", 9.97, 76.27], ["वी.ओ. चिदंबरनार बंदरगाह", "v o chidambaranar|vo chidambaranar|tuticorin port|चिदंबरनार", 8.75, 78.2], ["चेन्नई बंदरगाह", "chennai port|madras port", 13.1, 80.3], ["कामराजर बंदरगाह (एन्नोर)", "kamarajar|ennore|एन्नोर|कामराजर", 13.25, 80.33], ["विशाखापत्तनम बंदरगाह", "visakhapatnam port|vizag port", 17.68, 83.28], ["कोलकाता बंदरगाह", "kolkata port|syama prasad mookerjee port|श्यामा प्रसाद मुखर्जी बंदरगाह", 22.54, 88.31], ["दीनदयाल बंदरगाह (कांडला)", "deendayal|deendayal port", 23.03, 70.22], ["वधावन बंदरगाह", "vadhavan|vadhavan port", 19.92, 72.65],
    ["नरोरा परमाणु बिजलीघर", "narora|narora atomic power plant|नरौरा", 28.16, 78.39], ["राजस्थान परमाणु बिजलीघर (रावतभाटा)", "rawatbhata|rajasthan atomic power plant|kota|रावतभाटा|कोटा परमाणु", 24.88, 75.62], ["काकरापार परमाणु बिजलीघर", "kakrapar", 21.24, 73.35], ["तारापुर परमाणु बिजलीघर", "tarapur|tarapur atomic power station", 19.83, 72.66], ["कैगा परमाणु बिजलीघर", "kaiga|kaiga generating station", 14.86, 74.44], ["मद्रास परमाणु बिजलीघर (कलपक्कम)", "kalpakkam|madras atomic power plant|कलपक्कम", 12.56, 80.17], ["कुडनकुलम परमाणु बिजलीघर", "kudankulam|कुडनकुलम", 8.17, 77.71],
    ["जिम कॉर्बेट राष्ट्रीय उद्यान", "jim corbett|corbett|जिम कार्बेट|कॉर्बेट", 29.53, 78.77], ["कान्हा राष्ट्रीय उद्यान", "kanha", 22.33, 80.63], ["बांधवगढ़ राष्ट्रीय उद्यान", "bandhavgarh|बांधवगढ", 23.72, 81.03], ["पेंच राष्ट्रीय उद्यान", "pench", 21.7, 79.3], ["रणथंभौर राष्ट्रीय उद्यान", "ranthambore|ranthambhore|रणथम्भौर", 26.02, 76.5], ["सरिस्का", "sariska|सरिस्का बाघ अभयारण्य", 27.33, 76.43], ["केवलादेव राष्ट्रीय उद्यान", "keoladeo|bharatpur|भरतपुर पक्षी विहार|केवलादेव घना", 27.17, 77.52], ["काजीरंगा राष्ट्रीय उद्यान", "kaziranga|काज़ीरंगा", 26.58, 93.17], ["मानस राष्ट्रीय उद्यान", "manas", 26.7, 91.0], ["गिर राष्ट्रीय उद्यान", "gir|gir national park|गिर वन", 21.13, 70.8], ["पेरियार राष्ट्रीय उद्यान", "periyar|थेक्कडी", 9.47, 77.23], ["बांदीपुर राष्ट्रीय उद्यान", "bandipur", 11.67, 76.63], ["नागरहोल राष्ट्रीय उद्यान", "nagarhole|nagarahole|राजीव गांधी राष्ट्रीय उद्यान", 12.0, 76.15], ["साइलेंट वैली", "silent valley|साइलेंट वैली राष्ट्रीय उद्यान", 11.08, 76.43], ["दुधवा राष्ट्रीय उद्यान", "dudhwa", 28.5, 80.65], ["वाल्मीकि राष्ट्रीय उद्यान", "valmiki|valmiki national park", 27.4, 84.0], ["सिमलीपाल राष्ट्रीय उद्यान", "simlipal|similipal", 21.6, 86.35], ["भितरकनिका राष्ट्रीय उद्यान", "bhitarkanika|bhittarkanika", 20.7, 86.9], ["हेमिस राष्ट्रीय उद्यान", "hemis|hemis national park", 33.9, 77.3], ["दाचीगाम राष्ट्रीय उद्यान", "dachigam|दचीगाम", 34.1, 75.0], ["फूलों की घाटी", "valley of flowers|फूलों की घाटी राष्ट्रीय उद्यान", 30.72, 79.6], ["राजाजी राष्ट्रीय उद्यान", "rajaji|राजाजी", 30.0, 78.2], ["ग्रेट हिमालयन राष्ट्रीय उद्यान", "great himalayan|great himalayan national park|ghnp", 31.7, 77.4], ["पिन वैली राष्ट्रीय उद्यान", "pin valley|पिन घाटी", 32.0, 78.0], ["इंद्रावती राष्ट्रीय उद्यान", "indravati|इन्द्रावती", 19.2, 80.3], ["कूनो राष्ट्रीय उद्यान", "kuno|kuno national park|कुनो-पालपुर", 25.8, 77.0], ["संजय राष्ट्रीय उद्यान", "sanjay national park|sanjay dubri", 24.0, 81.8], ["सतपुड़ा राष्ट्रीय उद्यान", "satpura national park", 22.5, 78.3], ["नामदफा राष्ट्रीय उद्यान", "namdapha", 27.5, 96.4], ["केइबुल लामजाओ राष्ट्रीय उद्यान", "keibul lamjao|keibul lamjao national park", 24.5, 93.8], ["नोकरेक राष्ट्रीय उद्यान", "nokrek", 25.5, 90.3], ["बेतला राष्ट्रीय उद्यान", "betla|palamu|पलामू", 23.9, 84.2], ["डेजर्ट राष्ट्रीय उद्यान", "desert national park|डेजर्ट नेशनल पार्क|मरु राष्ट्रीय उद्यान", 26.9, 70.5], ["मुकंदरा हिल्स राष्ट्रीय उद्यान", "mukundara|mukandra hills|मुकुंदरा", 25.2, 75.8],
    ["पैंगोंग त्सो", "pangong|pangong tso|pangong lake|पैंगोंग झील", 33.7, 78.7], ["त्सोमोरिरी झील", "tso moriri|tsomoriri", 32.9, 78.3], ["चंद्रताल", "chandratal|chandra tal|चंद्रताल झील", 32.48, 77.62], ["हरिके झील", "harike|harike wetland|हरिके", 31.15, 74.95], ["नैनीताल झील", "nainital|naini lake|नैनीताल", 29.39, 79.45], ["भीमताल", "bhimtal|भीमताल झील", 29.35, 79.55], ["महाराणा प्रताप सागर (पोंग)", "pong dam|maharana pratap sagar|पोंग बाँध", 31.97, 76.07], ["गोबिंद सागर", "govind sagar|गोविंद सागर", 31.4, 76.45], ["रूपकुंड झील", "roopkund|rupkund|रूपकुंड", 30.26, 79.73], ["राजसमंद झील", "rajsamand", 25.07, 73.88], ["पिछोला झील", "pichola|lake pichola|उदयपुर झील", 24.57, 73.68], ["नक्की झील", "nakki|nakki lake|माउंट आबू झील", 24.59, 72.71], ["नल सरोवर", "nal sarovar|nal lake", 22.8, 72.0], ["हमीरसर झील", "hamirsar", 23.25, 69.67], ["इंदिरा सागर झील", "indira sagar lake|indira sagar", 22.2, 76.5], ["भोजताल", "bhojtal|upper lake|बड़ा तालाब भोपाल", 23.25, 77.37], ["लोनार झील", "lonar|lonar lake", 19.98, 76.51], ["उल्सूर झील", "ulsoor|ulsoor lake", 13.0, 77.62], ["हुसैन सागर", "hussain sagar|hussainsagar", 17.42, 78.47], ["कोलेरू झील", "kolleru|kolleru lake|कोल्लेरू", 16.65, 81.2], ["पुलिकट झील", "pulicat|pulicat lake", 13.67, 80.17], ["चेम्बरमबक्कम झील", "chembarambakkam", 13.0, 80.05], ["कोडाइकनाल झील", "kodaikanal|kodaikanal lake", 10.23, 77.49], ["वेम्बनाद झील", "vembanad|vembanad lake", 9.6, 76.4], ["अष्टमुडी झील", "ashtamudi|ashtamudi lake", 8.95, 76.6], ["चोलामू झील", "cholamu|cholamu lake", 28.0, 88.7], ["छांगू (त्सोंगो) झील", "tsomgo|tsongmo|changu lake|chhangu", 27.37, 88.76], ["लोकटक झील", "loktak|loktak lake", 24.5, 93.8], ["गोविंद बल्लभ पंत सागर", "govind ballabh pant sagar|rihand|रिहंद झील|गोविंद बल्लभ पंत सागर झील", 24.2, 83.0], ["दीपोर बील", "deepor beel|deepor|दीपोर", 26.13, 91.65], ["रेणुका झील", "renuka|renuka lake", 30.6, 77.45],
    ["भाखड़ा-नांगल बाँध", "bhakra|bhakra nangal|bhakra dam|भाखड़ा बाँध", 31.41, 76.43], ["हीराकुंड बाँध", "hirakud|hirakud dam|हीराकुड", 21.52, 83.87], ["सरदार सरोवर बाँध", "sardar sarovar|sardar sarovar dam", 21.83, 73.75], ["टिहरी बाँध", "tehri|tehri dam", 30.38, 78.48], ["नागार्जुन सागर बाँध", "nagarjuna sagar|nagarjunasagar", 16.57, 79.31], ["तुंगभद्रा बाँध", "tungabhadra dam", 15.26, 76.33], ["मेट्टूर बाँध", "mettur|mettur dam|stanley reservoir", 11.8, 77.8], ["कृष्णराज सागर बाँध", "krishnaraja sagara|krs|krs dam", 12.42, 76.57], ["श्रीशैलम बाँध", "srisailam|srisailam dam", 16.09, 78.9], ["ओंकारेश्वर बाँध", "omkareshwar|omkareshwar dam", 22.25, 76.15], ["गांधी सागर बाँध", "gandhi sagar|gandhi sagar dam", 24.7, 75.55], ["रिहंद बाँध", "rihand dam", 24.03, 83.0], ["मैथन बाँध", "maithon|maithon dam", 23.78, 86.8], ["पंचेत बाँध", "panchet|panchet dam", 23.65, 86.7], ["कोयना बाँध", "koyna|koyna dam", 17.4, 73.75], ["उकाई बाँध", "ukai|ukai dam", 21.25, 73.6], ["जायकवाड़ी बाँध", "jayakwadi|jayakwadi dam", 19.5, 75.37], ["फरक्का बैराज", "farakka|farakka barrage", 24.8, 87.9], ["कोसी बैराज", "kosi barrage|koshi barrage", 26.5, 87.0]
  ].forEach(r => P(r[0], r[1], r[2], r[3]));
  // ----- Map Mitra / sprint ki soochi se: darre, shikhar, srot, sangam, rekhayein -----
  [["बनिहाल दर्रा", "banihal|banihal pass|बनिहाल", 33.5, 75.2], ["काराकोरम दर्रा", "karakoram pass", 35.5, 77.8], ["बारालाचा ला", "bara lacha la|baralacha|bara lacha|बारालाचा दर्रा", 32.75, 77.42], ["नीति दर्रा", "niti pass|niti|नीति", 30.95, 79.88], ["लिपुलेख दर्रा", "lipulekh|lipulekh pass|लिपुलेख", 30.23, 81.03], ["जेलेप ला", "jelep la|jelepla|jelep|जेलेप दर्रा", 27.38, 88.87], ["सियाचिन ग्लेशियर", "siachen|siachen glacier|सियाचिन", 35.42, 77.1], ["सासेर कांगड़ी", "saser kangri|सासेर कांगरी", 34.87, 77.75], ["नंगा पर्वत", "nanga parbat|नंगा परबत", 35.24, 74.59], ["धौलागिरी", "dhaulagiri|धौलागिरि", 28.7, 83.49], ["नामचा बरवा", "namcha barwa|namcha barva|नामचा बरवा", 29.63, 95.05], ["कामेट", "kamet|कामेट शिखर", 30.92, 79.6], ["देवप्रयाग", "devprayag|dev prayag", 30.15, 78.6], ["गंगोत्री", "gangotri|gangotri glacier|गंगोत्री ग्लेशियर", 30.99, 78.94], ["यमुनोत्री", "yamunotri", 31.01, 78.46], ["अमरकंटक", "amarkantak", 22.67, 81.75], ["त्र्यंबकेश्वर", "trimbakeshwar|trimbak|त्र्यम्बकेश्वर", 19.93, 73.53], ["महाबलेश्वर", "mahabaleshwar|mahabaleshwar plateau", 17.92, 73.66], ["तलकावेरी", "talakaveri|talakaveri|talacauvery", 12.38, 75.49], ["मुलताई", "multai|mulatai", 21.77, 78.25], ["फरक्का", "farakka", 24.8, 87.9], ["पोर्ट ब्लेयर", "port blair", 11.62, 92.73], ["कवरत्ती", "kavaratti", 10.57, 72.64], ["इंदिरा प्वाइंट", "indira point|इंदिरा पॉइंट", 6.75, 93.83], ["कोहिमा", "kohima", 25.67, 94.1], ["गुरेज़", "gurez", 34.6, 74.8]].forEach(r => P(r[0], r[1], r[2], r[3]));
  add("l", "कर्क रेखा (23½° उ.)", "tropic of cancer|कर्क रेखा|कर्क वृत्त", [[23.5, 67.5], [23.5, 98.2]]);
  add("l", "82½° पूर्वी याम्योत्तर (मानक समय)", "standard meridian|82.5|82½|मानक याम्योत्तर|मानक देशांतर|मानक समय रेखा|ist meridian", [[6.0, 82.5], [35.5, 82.5]]);
  const key = s => String(s == null ? "" : s).replace(/\u093C/g, "").toLowerCase().replace(/[\s.\-_()'’]+/g, "");
  const short = n => n.replace(/\(.*\)/, "").replace(/\s*(राष्ट्रीय उद्यान|परमाणु बिजलीघर|बंदरगाह|बाँध|झील|बैराज|दर्रा)\s*$/, "").trim();
  const IDX = new Map(); L.forEach(f => { IDX.set(key(f.n), f); { const k2 = key(f.n.replace(/\(.*\)/, "")); if (!IDX.has(k2)) IDX.set(k2, f); } { const sh = short(f.n); if (sh.length >= 3 && !IDX.has(key(sh))) IDX.set(key(sh), f); } f.a.forEach(a => { if (!IDX.has(key(a))) IDX.set(key(a), f); }); });
  const find = n => IDX.get(key(n)) || null;
  const names = () => L.map(f => f.n);
  // text mein jo jagah/nadi/parvat naam aaye unki soochi (Devanagari naam, shabd-seema ke saath)
  const RX = L.flatMap(f => [f.n.replace(/\(.*\)/, "").trim(), short(f.n)].filter((n, i, a) => n.length >= 3 && a.indexOf(n) === i).map(n => ({ f, n }))).map(({ f, n }) => {  return { n: f.n, k: f.k, re: new RegExp("(?<![\\u0900-\\u097F])" + n.replace(/\u093C/g, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\u0900-\\u097F])") }; });
  const scan = t => { t = String(t).replace(/\u093C/g, ""); const o = []; RX.forEach(r => { if (r.re.test(t) && !o.includes(r.n)) o.push(r.n); }); return o; };
  const NAMES_TXT = () => ["s", "r", "m", "p"].map(k => L.filter(f => f.k === k).map(f => f.n).join(", ")).join(" || ");

  // ---------------- drawing ----------------
  const COL = { r: "#1c7ed6", m: "#7a4a1d", p: "#c0392b" };
  function draw(g, W, H, feats, F) {
    const LON0 = 67.5, LON1 = 98.2, LAT0 = 5.8, LAT1 = 37.6, KX = Math.cos(21 * Math.PI / 180), sc = Math.min((W - 60) / ((LON1 - LON0) * KX), (H - 40) / (LAT1 - LAT0));
    const ox = (W - (LON1 - LON0) * KX * sc) / 2, oy = 20;
    const X = lon => ox + (lon - LON0) * KX * sc, Y = lat => oy + (LAT1 - lat) * sc;
    g.fillStyle = "#eaf4ff"; g.fillRect(0, 0, W, H);
    const GEO = root.mmIndiaGeo, hiSt = new Set(feats.filter(f => f.k === "s").map(f => f.n));
    if (GEO) {
      const ARC = GEO.A.map(a => { let x = a[0], y = a[1]; const o = [[x / 100, y / 100]]; for (let i = 2; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o.push([x / 100, y / 100]); } return o; }), use = new Array(ARC.length).fill(0);
      const trace = ring => { let first = true; ring.forEach(i => { const q = i >= 0 ? ARC[i] : ARC[~i].slice().reverse(); use[i >= 0 ? i : ~i]++; q.forEach((p, k) => { if (k === 0 && !first) return; (first ? g.moveTo : g.lineTo).call(g, X(p[0]), Y(p[1])); first = false; }); }); g.closePath(); };
      g.lineJoin = "round";
      GEO.S.forEach(st => { g.beginPath(); st[1].forEach(poly => poly.forEach(trace)); g.fillStyle = hiSt.has(st[0]) ? "#ffd966" : "#fff8e6"; g.fill("evenodd"); });
      g.strokeStyle = "#a8a39a"; g.lineWidth = 1.6; g.beginPath(); ARC.forEach(a => a.forEach((p, k) => (k ? g.lineTo : g.moveTo).call(g, X(p[0]), Y(p[1])))); g.stroke();
      g.strokeStyle = "#3a3a3a"; g.lineWidth = 3.2; g.beginPath(); ARC.forEach((a, i) => { if (use[i] === 1) a.forEach((p, k) => (k ? g.lineTo : g.moveTo).call(g, X(p[0]), Y(p[1]))); }); g.stroke();
    } else {
    g.beginPath(); OUT.forEach((p, i) => (i ? g.lineTo : g.moveTo).call(g, X(p[0]), Y(p[1]))); g.closePath();
    g.fillStyle = "#fff8e6"; g.fill(); g.strokeStyle = "#3a3a3a"; g.lineWidth = 3; g.lineJoin = "round"; g.stroke();
    }
    const font = (s, b) => (b ? "bold " : "") + s + "px " + F, boxes = [];
    const hit = b => boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]), inside = b => b[0] >= 4 && b[2] <= W - 4 && b[1] >= 4 && b[3] <= H - 4;
    const put = (t, x, y, col, sz, ctr) => {   // label: aas-paas jagah dhoondho jahan dusre label se na takraye
      g.font = font(sz, true); const w = g.measureText(t).width + 8, h = sz + 6;
      for (const [dx, dy] of (ctr ? [[0, 0]] : []).concat([[1, -1], [1, 1], [-1, -1], [-1, 1], [0, -1.6], [0, 1.6], [1.6, 0], [-1.6, 0], [2.2, -1.2], [-2.2, 1.2]])) {
        const cx = x + dx * (w / 2 + 8), cy = y + dy * (h / 2 + 6), b = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
        if (!inside(b) || hit(b)) continue; boxes.push(b);
        g.fillStyle = "rgba(255,255,255,.82)"; g.fillRect(b[0], b[1], w, h); g.fillStyle = col; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, cx, cy); return true;
      }
      return false;
    };
    const legend = [];
    const sea = [["अरब सागर", 13.5, 69.2], ["बंगाल की खाड़ी", 14.0, 87.8], ["हिंद महासागर", 5.9, 79.5]];
    g.fillStyle = "#5b7fa6"; g.font = "italic " + font(22) ; g.textAlign = "center"; g.textBaseline = "middle"; sea.forEach(s => g.fillText(s[0], X(s[2]), Y(s[1])));
    [[11.7, 92.7, "अंडमान-निकोबार"], [10.5, 72.6, "लक्षद्वीप"]].forEach(s => { if (!GEO) { g.fillStyle = "#3a3a3a"; g.beginPath(); g.arc(X(s[1]), Y(s[0]), 4, 0, 7); g.fill(); } g.font = font(16); g.fillStyle = "#5b7fa6"; g.textAlign = s[1] > 80 ? "left" : "right"; g.fillText(s[2], X(s[1]) + (s[1] > 80 ? 9 : -9), Y(s[0])); });
    const order = { s: -2, l: -1, m: 0, r: 1, p: 2 };
    const sorted = feats.slice().sort((a, b) => order[a.k] - order[b.k]); sorted.filter(f => f.k === "p").forEach(f => { const q = f.p[0]; boxes.push([X(q[1]) - 10, Y(q[0]) - 10, X(q[1]) + 10, Y(q[0]) + 10]); });
    sorted.forEach(f => {
      const pts = f.p.map(q => [X(q[1]), Y(q[0])]);
      if (f.k === "l") {
        g.strokeStyle = "#c0392b"; g.lineWidth = 3; g.setLineDash([14, 9]); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo : g.moveTo).call(g, p[0], p[1])); g.stroke(); g.setLineDash([]);
        const e = f.p[0][0] === f.p[1][0] ? [pts[1][0] + 10, pts[1][1] + 70] : [pts[0][0] + 175, pts[0][1] - 16]; put(f.n, e[0], e[1], "#c0392b", 19);
      } else if (f.k === "s") {
        put(f.n.replace(/\s*\(.*\)/, ""), pts[0][0], pts[0][1], "#6b3f00", 19, true);
      } else if (f.k === "r") {
        g.strokeStyle = COL.r; g.lineWidth = 5; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo : g.moveTo).call(g, p[0], p[1])); g.stroke();
        g.fillStyle = "#0b4f94"; g.beginPath(); g.arc(pts[0][0], pts[0][1], 6, 0, 7); g.fill();   // srot
        const e = pts[pts.length - 1], q = pts[pts.length - 2], a = Math.atan2(e[1] - q[1], e[0] - q[0]);   // muhane par teer
        g.fillStyle = COL.r; g.beginPath(); g.moveTo(e[0] + 12 * Math.cos(a), e[1] + 12 * Math.sin(a)); g.lineTo(e[0] + 9 * Math.cos(a + 2.2), e[1] + 9 * Math.sin(a + 2.2)); g.lineTo(e[0] + 9 * Math.cos(a - 2.2), e[1] + 9 * Math.sin(a - 2.2)); g.fill();
        const m = pts[Math.floor((pts.length - 1) / 2)]; put(f.n, m[0], m[1], "#0b4f94", 20);
      } else if (f.k === "m") {
        g.strokeStyle = COL.m; g.lineWidth = 9; g.lineCap = "round"; g.lineJoin = "round"; g.setLineDash([2, 13]); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo : g.moveTo).call(g, p[0], p[1])); g.stroke(); g.setLineDash([]);
        g.strokeStyle = "rgba(122,74,29,.55)"; g.lineWidth = 3; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo : g.moveTo).call(g, p[0], p[1])); g.stroke();
        const m = pts[Math.floor((pts.length - 1) / 2)]; put(f.n, m[0], m[1], COL.m, 20);
      } else {
        g.fillStyle = COL.p; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(pts[0][0], pts[0][1], 7, 0, 7); g.fill(); g.stroke();
        if (!put(f.n, pts[0][0], pts[0][1], COL.p, 19)) { legend.push(f.n); const k = legend.length; g.fillStyle = COL.p; g.beginPath(); g.arc(pts[0][0], pts[0][1], 13, 0, 7); g.fill(); g.strokeStyle = "#fff"; g.stroke(); g.fillStyle = "#fff"; g.font = font(15, true); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(k), pts[0][0], pts[0][1] + 1); }
      }
    });
    if (legend.length) {   // jin naamon ke liye jagah nahi mili: number + neeche soochi
      g.font = font(19); const lh = 26, y0 = H - 16 - legend.length * lh; g.fillStyle = "rgba(255,255,255,.88)"; g.fillRect(10, y0 - 8, 330, legend.length * lh + 14); g.textAlign = "left"; g.textBaseline = "middle"; g.fillStyle = COL.p;
      legend.forEach((n, i) => g.fillText((i + 1) + ". " + n, 18, y0 + i * lh + 8));
    }
    // disha-sanket
    g.strokeStyle = "#1b1b2f"; g.fillStyle = "#1b1b2f"; g.lineWidth = 3; g.beginPath(); g.moveTo(W - 50, 110); g.lineTo(W - 50, 50); g.stroke(); g.beginPath(); g.moveTo(W - 50, 38); g.lineTo(W - 58, 56); g.lineTo(W - 42, 56); g.fill(); g.font = font(20, true); g.textAlign = "center"; g.fillText("उ", W - 50, 128);
  }
  root.mmIndia = { find, names, scan, NAMES_TXT, OUT, draw };
})(typeof window !== "undefined" ? window : globalThis);
