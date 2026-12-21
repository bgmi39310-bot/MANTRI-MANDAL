# india-maps-data (udit-001, Census 2011 se) ke topojson 'states' se chhota indiageo.js banata hai.
# Chalane ka tareeka: python3 tools/make-indiageo.py <india-maps-data folder> indiageo.js
import json, math, sys
src, out = sys.argv[1], sys.argv[2]
t = json.load(open(src + "/topojson/india.json"))
sx, sy = t["transform"]["scale"]; tx, ty = t["transform"]["translate"]
arcs = []
for a in t["arcs"]:
    x = y = 0; pts = []
    for dx, dy in a:
        x += dx; y += dy; pts.append((x * sx + tx, y * sy + ty))
    arcs.append(pts)
HI = {"Andaman and Nicobar Islands": "अंडमान और निकोबार द्वीप समूह", "Andhra Pradesh": "आंध्र प्रदेश", "Arunachal Pradesh": "अरुणाचल प्रदेश", "Assam": "असम", "Bihar": "बिहार", "Chandigarh": "चंडीगढ़ (केंद्रशासित)", "Chhattisgarh": "छत्तीसगढ़", "Dadra and Nagar Haveli and Daman and Diu": "दादरा-नगर हवेली और दमन-दीव", "Delhi": "दिल्ली (राज्य)", "Goa": "गोवा", "Gujarat": "गुजरात", "Haryana": "हरियाणा", "Himachal Pradesh": "हिमाचल प्रदेश", "Jammu and Kashmir": "जम्मू-कश्मीर", "Jharkhand": "झारखंड", "Karnataka": "कर्नाटक", "Kerala": "केरल", "Ladakh": "लद्दाख", "Lakshadweep": "लक्षद्वीप (राज्य)", "Madhya Pradesh": "मध्य प्रदेश", "Maharashtra": "महाराष्ट्र", "Manipur": "मणिपुर", "Meghalaya": "मेघालय", "Mizoram": "मिज़ोरम", "Nagaland": "नागालैंड", "Odisha": "ओडिशा", "Puducherry": "पुडुचेरी (केंद्रशासित)", "Punjab": "पंजाब", "Rajasthan": "राजस्थान", "Sikkim": "सिक्किम", "Tamil Nadu": "तमिलनाडु", "Telangana": "तेलंगाना", "Tripura": "त्रिपुरा", "Uttar Pradesh": "उत्तर प्रदेश", "Uttarakhand": "उत्तराखंड", "West Bengal": "पश्चिम बंगाल"}
def dp(p, eps):
    if len(p) < 3: return p
    a, b = p[0], p[-1]; dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy); m = -1; k = 0
    for i in range(1, len(p) - 1):
        d = abs(dy * (p[i][0] - a[0]) - dx * (p[i][1] - a[1])) / L if L else math.hypot(p[i][0] - a[0], p[i][1] - a[1])
        if d > m: m = d; k = i
    if m > eps: return dp(p[:k + 1], eps)[:-1] + dp(p[k:], eps)
    return [a, b]
geoms = t["objects"]["states"]["geometries"]
used = sorted({(i if i >= 0 else ~i) for g in geoms for poly in (g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]) for ring in poly for i in ring})
remap = {o: n for n, o in enumerate(used)}
A = []
for o in used:
    q = [(round(x * 100), round(y * 100)) for x, y in dp(arcs[o], 0.02)]
    flat = [q[0][0], q[0][1]]
    for i in range(1, len(q)): flat += [q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]]
    A.append(flat)
def ring_pts(ring):
    pts = []
    for i in ring:
        a = arcs[i] if i >= 0 else arcs[~i][::-1]
        pts += a if not pts else a[1:]
    return pts
def area_c(pts):
    a = cx = cy = 0
    for i in range(len(pts) - 1):
        f = pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1]; a += f; cx += (pts[i][0] + pts[i + 1][0]) * f; cy += (pts[i][1] + pts[i + 1][1]) * f
    return a / 2, (cx / (3 * a), cy / (3 * a)) if a else (0, 0)
S = []
for g in geoms:
    nm = g["properties"]["st_nm"]; polys = g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]
    best = (0, (0, 0)); P = []
    for poly in polys:
        P.append([[remap[i] if i >= 0 else ~remap[~i] for i in ring] for ring in poly])
        ar, c = area_c(ring_pts(poly[0]))
        if abs(ar) > abs(best[0]): best = (ar, c)
    S.append([HI.get(nm, nm), P, [round(best[1][0], 2), round(best[1][1], 2)], nm])
js = "/* indiageo.js: rajyon ki seema (Census 2011 par adharit india-maps-data se, saral ki hui). tools/make-indiageo.py se bana. */\n(function(r){r.mmIndiaGeo=" + json.dumps({"A": A, "S": S}, ensure_ascii=False, separators=(",", ":")) + ";})(typeof window!==\"undefined\"?window:globalThis);\n"
open(out, "w", encoding="utf-8").write(js); print(len(js), "bytes", len(A), "arcs", len(S), "states")
