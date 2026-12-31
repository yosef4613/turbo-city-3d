#!/usr/bin/env node
// מחלק את החנויות של העיר למותגים וכותב את src/systems/city/shops_plan.js (r9-shops). רץ פעם אחת, ביד — התוצאה קבועה, ולכן השלטים לא זזים בין טעינות.
// הסניפים הראשיים של העסקים נשארים איפה שהיו בתכנית הקודמת.
//   node tools/shop_plan.mjs <shops.json>      shops.json = { shops: city.shops(), open: city.inside().open() } מהמשחק (tests/city/shops_dump.mjs)
// מה הוא שומר: יעד של סניפים לכל מותג (N) · אין שתי חנויות מאותו סוג צמודות · לכל רחוב אופי (STREET) · חנות שהסיפור קשור אליה נשארת (STORY) ·
// בניין שכבר היה של המותג עדיף (שמירות ישנות). העסקים הקבועים, הדלק, קיוסקי התחנות והצפון לא משתתפים.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { MORE } from '../src/systems/city/shops_more.js';
// הסניף הראשי של עסק לא זז בין הרצות (משימות, שמירות, קניית הרשת): נקרא מהתכנית הקודמת
const KEEP = await import('../src/systems/city/shops_plan.js').then((m) => m.MAIN, () => ({}));
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), D = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
// חנויות שמשימה או סיפור צד מזכירים במקום הזה: המאפייה של גצל, הקפה של דוד, זלמן מהדואר, התאומים, קפה נהגים; לובי של מגדל ששמו על הקיר; ואכסניית ההר וחנות התוצרת (הלוגו הישן נשאר ברחוב)
const STORY = new Set([538, 1717, 2677, 255, 226, 342, 1343, 1327, 1317, 1588, 2209, 2359]);
// ---- היעד: כמה סניפים לכל מותג (הבעלים, 31.12: "עד 20 סניפים לרשת הכי גדולה") ----
// רשת אחת 20 · ארבע גדולות 12–15 · בינוניות 5–8 · קטנות 2–4 · ועסקים של סניף אחד
const N = {
  corner: 20, cafe: 15, table: 7, market: 7, vine: 13, haircut: 8, icecream: 6, books: 5, flowers: 6, sole: 5, antenna: 6, bay: 12, shibolet: 7, post: 7, tools: 5, eyes: 5, dept: 4, cellar: 4, bakery: 12, coastcafe: 5, fishing: 4, bags: 5, coastfishing: 4, hats: 5, homeware: 5,
  judaica: 5, fishmarket: 4, garage: 6, bistro: 4, taxi: 5, toys: 4, driverscafe: 5, marina: 2, boatrental: 3,
  yarkan: 7, katzav: 6, falafel: 7, pizza: 7, shawarma: 6, mahbesa: 7, pitot: 6, hummus: 6, mitzim: 6, manul: 5, pitzuh: 5, hayat: 5, sandlar: 5, tikun: 5, matanot: 5, konditor: 5, gvina: 4, tavlin: 4, kliya: 4, zayit: 3, dvash: 2, mazon: 5, salatim: 5, marak: 4, halifa: 5, hultza: 4, banim: 5, shaon: 4,
  kesef: 3, sfarim: 5, stam: 4, et: 3, nerot: 3, rahitim: 4, mizron: 3, shatiah: 3, teura: 4, hashmal: 5, tzeva: 5, misgeret: 3, kadar: 3, mishtala: 4, binyan: 3, zgagit: 2, ofnaim: 5, tzmig: 4, avizar: 4, shtifa: 3, rental: 3, hayot: 4, tzlil: 3, tzilum: 4, kubia: 3, mahane: 3, degem: 2,
  mahshev: 4, alektro: 4, misrad: 4, hetek: 4, nesiot: 3, tivuch: 3, bituah: 3, shinaim: 4,
  rimon: 6, kolbo: 6, shefa: 5, kumkum: 6, simta: 6, mapheh: 6, kemah: 5, beitmir: 4, hadas: 4, misparaim: 6, kikar: 5, gahelet: 5, savta: 5, shleg: 5, nitzan: 5, dagat: 4, tzaad: 4, bahir: 4, seferdaf: 4, tzatzua: 4, shaar: 5, terminalcafe: 4, sela: 4,
};
const HOTELS = { seahotel: 6, hotel2: 3, gan: 4, maayan: 5, orhim: 3 };
// ---- משפחות: חנויות שנחשבות אותו סוג (לא זו ליד זו) ----
const FAM = {}; for (const [f, l] of Object.entries({
  grocery: 'corner rimon kolbo market shibolet shefa stationk lakek', cafe: 'cafe kumkum simta shaar terminalcafe lakec coastcafe driverscafe kliya mapheh', bakery: 'bakery kemah mapheh pitot konditor', pharmacy: 'vine beitmir hadas', barber: 'haircut misparaim kikar', rest: 'table gahelet savta bistro marak', fast: 'falafel shawarma hummus pizza', ice: 'icecream shleg mitzim', flower: 'flowers nitzan mishtala',
  fish: 'fishmarket dagat', tackle: 'fishing coastfishing', shoes: 'sole tzaad sandlar', optic: 'eyes bahir', book: 'books seferdaf sfarim', toy: 'toys tzatzua kubia degem', bank: 'bay sela', holy: 'judaica kesef stam nerot', men: 'halifa hultza dept banim', phone: 'antenna tikun', tech: 'mahshev alektro hashmal', tool: 'tools manul binyan tzeva', auto: 'garage tzmig avizar shtifa', office: 'misrad hetek', desk: 'nesiot tivuch bituah rental', nuts: 'pitzuh tavlin zayit dvash', deli: 'mazon salatim', furn: 'rahitim mizron shatiah', pots: 'homeware kadar', sea: 'marina boatrental', pen: 'et misgeret', bagsf: 'bags mahane',
}).map(([f, l]) => [f, l.split(' ')])) for (const b of l) (FAM[b] = FAM[b] || []).push(f);
const fam = (b) => FAM[b] || [b];
// ---- נושאים: מה מתאים לאיזה רחוב ----
const TH = {}; for (const [t, l] of Object.entries({
  food: 'yarkan katzav tavlin pitzuh gvina kliya pitot zayit dvash mazon market bakery kemah fishmarket dagat cellar konditor mapheh', eat: 'falafel shawarma pizza hummus mitzim salatim marak table gahelet savta bistro cafe kumkum simta shaar terminalcafe icecream shleg konditor mapheh',
  wear: 'halifa hultza banim hayat hats dept sole tzaad bags shaon eyes bahir mahbesa', holy: 'judaica kesef sfarim stam et nerot books seferdaf misgeret', gem: 'kesef shaon et misgeret nerot matanot judaica eyes', home: 'rahitim mizron shatiah teura hashmal misgeret kadar homeware mishtala zgagit tzeva matanot', build: 'tools binyan manul tzeva zgagit rahitim teura hashmal',
  auto: 'garage tzmig avizar shtifa ofnaim rental driverscafe taxi', play: 'toys tzatzua kubia degem hayot tzlil tzilum mahane ofnaim matanot', office: 'mahshev alektro misrad hetek nesiot tivuch bituah shinaim tikun antenna bay sela post tzilum', sea: 'coastcafe fishing coastfishing fishmarket dagat boatrental marina icecream shleg mitzim', day: 'corner rimon kolbo shibolet shefa vine beitmir hadas haircut misparaim kikar post flowers nitzan bakery kemah mahbesa bay sela',
}).map(([t, l]) => [t, l.split(' ')])) for (const b of l) (TH[b] = TH[b] || new Set()).add(t);
// ---- האופי של כל רחוב, לפי השם שלו ----
const STREET = {
  'סמטת הנגרים': ['home', 'build'], 'סמטת המדרגות': ['eat', 'holy'], 'דרך השוק': ['food', 'day'], 'רחוב הגדה': ['auto', 'day'], 'שדרות הנהר': ['day', 'home'], 'סמטת הכובעים': ['wear'], 'סמטת השער': ['eat', 'play'], 'סמטת הנפחים': ['build', 'auto'], 'שדרות העצמאות': ['office', 'day'], 'שדרות הנביאים': ['day', 'office'], 'טיילת הדקלים': ['sea', 'eat'],
  'סמטת המעיין': ['day', 'eat'], 'רחוב המסחר': ['office', 'wear'], 'סמטת המגדל': ['holy', 'gem'], 'סמטת הצורפים': ['gem', 'wear'], 'רחוב המפרש': ['sea', 'play'], 'סמטת הבנאים': ['build'], 'סמטת הקדרים': ['home', 'food'], 'סמטת הסוחרים': ['food', 'office'], 'שדרות האלונים': ['day', 'auto'], 'סמטת הסנדלרים': ['wear'], 'סמטת הקשתות': ['holy', 'eat'], 'סמטת האורגים': ['wear', 'home'], 'סמטת החומה': ['play', 'eat'],
  'סמטת הרוכלים': ['food'], 'רחוב השזיף': ['food', 'day'], 'סמטת האבן': ['holy', 'eat'], 'שדרות הארזים': ['day', 'play'], 'סמטת הבאר': ['eat', 'day'], 'סמטת התבלינים': ['food'], 'סמטת הנחושת': ['home', 'gem'], 'סמטת הפנסים': ['home', 'eat'], 'סמטת המטבע': ['office', 'gem'], 'רחוב האלמוגים': ['sea'], 'רחוב התמר': ['food', 'day'], 'סמטת השעון': ['gem', 'holy'], 'רחוב העוגן': ['sea'], 'רחוב הירדן': ['eat', 'day'], 'רחוב הנחושת': ['home', 'build'], 'רחוב המהנדסים': ['office'], 'כביש הטבעת': ['auto'], 'רחוב המדפיסים': ['office', 'holy'], 'סמטת הכיפה': ['holy'], 'רחוב האומנים': ['play', 'gem'], 'רחוב הזכוכית': ['home'], 'רחוב המדע': ['office'], 'רחוב הבורסה': ['office'],
};
const DIST = { marina: ['sea', 'eat', 'play'], downtown: ['office', 'eat', 'day'], suburbs: ['day', 'auto', 'home'], oldtown: ['food', 'holy', 'eat'], rural: ['food', 'auto'] };
const SEA = new Set(['coastcafe', 'coastfishing', 'fishing', 'boatrental', 'marina']); // רק ליד המים
const LOCK = new Map(Object.entries(KEEP).map(([b, m]) => [m[0], b]));
// ---- הרחוב של כל חנות ----
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world', f), 'utf8')), W = J('world.json'), edges = W.roads.edges.slice(); for (const p of W.parts || []) { const d = J(p).data; if (d.roads && d.roads.edges) edges.push(...d.roads.edges); }
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const open = new Map(D.open.map((d) => [d.bid, d]));
const P = D.shops.filter((s) => !(s.bid >= 9e4) && s.district !== 'north').map((s) => { const q = s.sign || { x: s.x, z: s.z, nx: 0, nz: 0 }, x = q.x + q.nx * 4, z = q.z + q.nz * 4; let b = null, bd = 1e9; for (const e of edges) for (let i = 0; i + 1 < e.pts.length; i++) { const d = segD(x, z, e.pts[i], e.pts[i + 1]); if (d < bd) { bd = d; b = e; } } return { bid: s.bid, old: s.brand, why: s.why, d: s.district, cx: s.x, cz: s.z, x: q.x, z: q.z, street: b.name, rd: bd, cls: b.cls, fixed: STORY.has(s.bid) || !['street', 'fresh', 'hotel', 'plan'].includes(s.why), hotel: s.why === 'hotel' || (s.why === 'plan' && HOTELS[s.brand]) }; });
for (const p of P) if (LOCK.has(p.bid) && !p.fixed) { p.lock = LOCK.get(p.bid); p.b = p.lock; }
const free = P.filter((p) => !p.fixed && !p.hotel && !p.lock), hot = P.filter((p) => p.hotel && !p.fixed);
const count = {}; for (const p of P) if (p.fixed || p.lock) { const b = p.lock || p.old; count[b] = (count[b] || 0) + 1; }
const pool = (T, n) => { const L = []; for (const b in T) for (let i = count[b] || 0; i < T[b]; i++) L.push(b); const ord = Object.keys(T).filter((b) => MORE[b] && T[b] >= 4 && T[b] < 8); for (let k = 0; L.length < n; k++) L.push(ord[k % ord.length]); while (L.length > n) { const c = {}; for (const b of L) c[b] = (c[b] || 0) + 1; const top = Object.keys(c).filter((b) => T[b] < 12).sort((a, b) => c[b] - c[a])[0]; L.splice(L.indexOf(top), 1); } return L; };
let seed = 20261; const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function solve(F, brands, near, iters) {
  for (let i = brands.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [brands[i], brands[j]] = [brands[j], brands[i]]; }
  F.forEach((p, i) => { p.b = brands[i]; }); for (const p of P) if (p.fixed) p.b = p.old;
  const nb = new Map(F.map((p) => [p, P.filter((q) => q !== p && (Math.hypot(q.x - p.x, q.z - p.z) < near || Math.hypot(q.cx - p.cx, q.cz - p.cz) < 36)).map((q) => [q, Math.min(Math.hypot(q.x - p.x, q.z - p.z), Math.hypot(q.cx - p.cx, q.cz - p.cz) * 1.05)])]));
  const st = new Map(F.map((p) => [p, p.street ? P.filter((q) => q !== p && q.street === p.street) : []])); // אותה רשת לא פעמיים באותו רחוב
  const theme = new Map(F.map((p) => [p, STREET[p.street] || DIST[p.d] || ['day']]));
  const cost = (p) => {
    let c = 0; const f = fam(p.b), T = TH[p.b] || new Set(), S = theme.get(p);
    if (T.has(S[0])) c -= 3; else if (S.some((t) => T.has(t))) c -= 2; if (p.b === p.old) c -= 1.5; if (SEA.has(p.b) && p.d !== 'marina') c += 14; if (/^(tzmig|shtifa|garage|rental|binyan)$/.test(p.b) && !/collector|avenue|highway|arterial|main|boulevard/.test(p.cls) && p.rd > 12) c += 2;
    for (const [q, d] of nb.get(p)) { if (!q.b) continue; if (q.b === p.b) c += d < 40 ? 60 : 14 * (1 - d / near) + 1; else if (d < 34 && fam(q.b).some((k) => f.includes(k))) c += d < 22 ? 12 : 7; }
    for (const q of st.get(p)) if (q.b === p.b) c += 30;
    return c;
  };
  let T = 4; for (let k = 0; k < iters; k++) { T = 4 * Math.pow(0.004, k / iters); const a = F[Math.floor(rnd() * F.length)], b = F[Math.floor(rnd() * F.length)]; if (a.b === b.b) continue; const c0 = cost(a) + cost(b); [a.b, b.b] = [b.b, a.b]; const d = cost(a) + cost(b) - c0; if (d > 0 && rnd() > Math.exp(-d / T)) [a.b, b.b] = [b.b, a.b]; }
  let same = 0, kin = 0, fit = 0, road = 0; for (const p of F) { for (const q of st.get(p)) if (q.b === p.b) road += q.fixed || q.lock ? 1 : 0.5; for (const [q, d] of nb.get(p)) { if (q.b === p.b && d < 40) same++; else if (d < 34 && fam(q.b).some((k) => fam(p.b).includes(k))) kin++; } if (theme.get(p).some((t) => (TH[p.b] || new Set()).has(t))) fit++; }
  console.log(`${F.length} חנויות · אותו מותג צמוד ${same / 2} · אותו מותג באותו רחוב ${road} · אותו סוג צמוד ${kin / 2} · מתאימות לאופי הרחוב ${Math.round(fit / F.length * 100)}%`);
}
solve(hot, pool(HOTELS, hot.length), 260, 40000); solve(free, pool(N, free.length), 230, 900000);
// ---- הסניף הראשי של כל עסק חדש: דלת פתוחה, על רחוב רחב, קרוב לכביש ----
const main = {}; for (const id in MORE) { if (MORE[id].biz === 0) continue; if (KEEP[id] && P.some((p) => p.bid === KEEP[id][0] && p.b === id)) { main[id] = KEEP[id]; continue; } const L = free.filter((p) => p.b === id && open.has(p.bid)).map((p) => ({ p, q: p.rd + (/alley|lane|path/.test(p.cls) ? 14 : 0) + Math.hypot(p.x - 1800, p.z - 1800) / 200 })).sort((a, b) => a.q - b.q); if (!L.length) throw new Error('אין סניף ראשי: ' + id); const o = open.get(L[0].p.bid); main[id] = [o.bid, +o.x.toFixed(2), +o.z.toFixed(2), +o.nx.toFixed(2), +o.nz.toFixed(2)]; }
const by = {}; for (const p of [...P.filter((q) => q.lock), ...free, ...hot].sort((a, b) => a.bid - b.bid)) (by[p.b] = by[p.b] || []).push(p.bid);
fs.writeFileSync(path.join(ROOT, 'src/systems/city/shops_plan.js'), `// נוצר ב-tools/shop_plan.mjs — לא לערוך ביד. בניין → מותג, לכל חנות שאינה עסק קבוע (r9-shops), והסניף הראשי של כל עסק חדש: [בניין, x, z, nx, nz].
export const PLAN = {
${Object.keys(by).sort().map((b) => `  ${b}: [${by[b]}],`).join('\n')}
};
export const MAIN = {
${Object.keys(main).map((b) => `  ${b}: [${main[b]}],`).join('\n')}
};
`);
const tot = {}; for (const p of P) { const b = p.b || p.old; tot[b] = (tot[b] || 0) + 1; }
if (process.argv[3]) { // הטבלה לדוח
  const was = {}; for (const s of D.shops) was[s.brand] = (was[s.brand] || 0) + 1; const { brandInfo } = await import('../src/systems/city/shops.js');
  const L = [...new Set([...Object.keys(tot), ...Object.keys(was)])].map((b) => ({ b, w: was[b] || 0, n: tot[b] || 0, m: brandInfo(b) || {} })).sort((a, b) => b.w - a.w || b.n - a.n);
  fs.writeFileSync(process.argv[3], `| מותג | סוג | היה | עכשיו |\n|---|---|---|---|\n${L.map((r) => `| ${r.m.name} | ${r.m.kind} | ${r.w || '—'} | ${r.n} |`).join('\n')}\n`);
}
const st = {}; for (const p of P) (st[p.street] = st[p.street] || []).push(p.b || p.old);
if (process.env.V) console.log(Object.entries(st).filter(([, l]) => l.length > 7).map(([s, l]) => `${s}: ${l.join(' ')}`).join('\n'));
console.log(Object.keys(tot).length + ' מותגים, הרבה ביותר: ' + Object.entries(tot).sort((a, b) => b[1] - a[1]).slice(0, 6).map((e) => e.join(' ')).join(', '));
