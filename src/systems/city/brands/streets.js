// שלטי הרחובות והמקומות (סבב 4): בכל צומת (3 זרועות ומעלה, לא כביש מהיר, לא על גשר) עמוד בפינה עם
//   · שני להבים כחולים — שמות שני הרחובות שנפגשים (world.roads.edges[].name), ניצבים זה לזה, דו־צדדיים
//   · להב חום — שם מקום מ-quarry/brands/places.js (סט 12), פונה לנהגים שמגיעים בזרוע הראשונה
//   · בצומת הקרוב למרכז כל רובע — שלט ירוק גדול עם שם הרובע
// הטקסט: מאגר תאים דינמי באטלס (147 × 288×48). כל חצי שנייה — השמות של השלטים בטווח ~320 מ' מקבלים תאים לפי הקרבה;
// תא שמתפנה — הלהב חוזר לצבע ריק. ציור הטקסט בחוט הראשי (קנבס קטן) והעלאה חלקית, עד 3 לפריים. רשת לכל משבצת 800 מ'.
import { onRoad, offRoad } from '../geo.js';
import * as THREE from 'three';
import { PLACES } from '../../../../quarry/brands/places.js';
import { BRANDS } from '../../../../quarry/brands/meta.js';
import { builder, setQuadUV } from './geom.js';
import { besideOpening } from '../../../shared/openings.js';
import { poolCell, POOL_N, flatCell, flatPt } from './cells.js';
import { say } from './text.js';

const RANGE = 320, CHUNK = 800, SHOW = 1150, BW = 1.5, BH = 0.25; // RANGE (סבב 4: 600→320) — מעבר לזה להב של 1.5 מ׳ קטן מכמה פיקסלים
const STYLE = {
  street: { bg: '#1d4f91', fg: '#ffffff', rim: '#ffffff', flat: 'blue' },
  place: { bg: '#6b4226', fg: '#fbefd5', rim: '#fbefd5', flat: 'brown' },
  district: { bg: '#1e6b45', fg: '#ffffff', rim: '#ffffff', flat: 'green' },
};
// מקום → רובע / נקודת עניין, לפי מילים בשם (סדר העדיפויות חשוב)
const RULES = [
  [/בית החולים|מרפאה|אמבולנס|חירום/, 'poi:hospital'],
  [/כיבוי|כבאי/, 'poi:fire_station'],
  [/משטרה|ניידת/, 'poi:police_hq'],
  [/עירייה|כיכר|ארכיון/, 'poi:city_square'],
  [/קניון/, 'poi:mall'],
  [/מגדלור/, 'poi:lighthouse'],
  [/מעבורת|רכבל|האי|שונית|ספינה טרופה/, 'island'],
  [/שדה התעופה|טרמינל|מסלול|המראה|נחיתה|מטוס|מנחת|GA|הסעה|שער |FIDS|מטען|הרחבה הדרומית/, 'poi:airport_terminal'],
  [/נמל|מכולות|מנוף|מספנה|רציף|מכס|תפזורת|נתב/, 'poi:port_gate'],
  [/מרינה|מעגן|סירה|מזח|שובר הגלים|דיג|טיילת|חוף|ים|גלים/, 'marina'],
  [/אצטדיון|ספורט|מירוץ|זינוק|הקפה|פנדל|כדור|סל|מסלול המרוצים|יציע/, 'sports'],
  [/כפר|חווה|אסם|שדה סולארי|שדות|מטע|כרם|חורש|ממיר/, 'rural'],
  [/הר|רכס|תצפית|יער|פסגה|מעיין|שבילים|מצוק|גבעה/, 'hills'],
  [/שוק|סמטת|העיר העתיקה|רוכלים|צורפים/, 'oldtown'],
  [/וילה|בית פרטי|בניין דירות|בתים טוריים|שכונה|בית השחקן/, 'suburbs'],
  [/מגדל|משרדים|בנק|בורסה|תחנה|קו |אוטובוס/, 'downtown'],
];
const BRAND_DISTRICT = { hospital: 'poi:hospital', ems: 'poi:hospital', fire: 'poi:fire_station', police: 'poi:police_hq', cityhall: 'poi:city_square', mall: 'poi:mall', fuel: 'suburbs', marina: 'marina', port: 'poi:port_gate', airport: 'poi:airport_terminal', sportscenter: 'sports', ferry: 'island', cable: 'island' };

export function placeNames() {
  const seen = new Set(), out = [];
  for (const r of PLACES) {
    const name = String(r[0] || '').trim();
    if (!name || seen.has(name) || /עתידי|SURFACE/.test(name)) continue;
    if (r[1] === 'cinema' || r[1] === 'theatre' || /קולנוע|תיאטרון|תאטרון/.test(name)) continue; // אסור בעיר (כללי הפרויקט)
    seen.add(name);
    let where = r[1] && BRAND_DISTRICT[r[1]];
    if (!where && r[1] && BRANDS[r[1]] && BRANDS[r[1]].poi) where = 'poi:' + BRANDS[r[1]].poi;
    if (!where) for (const [re, w] of RULES) if (re.test(name)) { where = w; break; }
    out.push({ name, where: where || null });
  }
  return out;
}

export function buildStreets({ world, env, atlas }) {
  const net = env.net;
  if (!net || !net.J || !net.E) return null;
  const E = net.E, poiOf = new Map((world.poi || []).map((p) => [p.id, p]));
  const rot = (x, z) => [-z, x];
  // ---------- בחירת הצמתים והפינה ----------
  const poles = [];
  for (const j of net.J) {
    if (j.type !== 'junction' && j.type !== 'round') continue;
    const L = j.list.filter((it) => it.ok && !it.deck);
    if (L.length < 3 || L.length !== j.list.length) continue;
    if (L.some((it) => E[it.ei].e.cls === 'highway' || E[it.ei].e.bridge)) continue;
    if (L.some((it) => E[it.ei].e.story)) continue; // הדרך לכפר הנשר: בלי שלטים, מנווטים לפי האבנים (r8-ch8)
    const names = L.map((it) => E[it.ei].e.name || '');
    const a = L[0], qa = E[a.ei];
    // הרחוב השני: הראשון עם שם אחר
    let k2 = -1; for (let k = 1; k < L.length; k++) if (names[k] && names[k] !== names[0]) { k2 = k; break; }
    const [rx, rz] = rot(a.tx, a.tz);
    const off = qa.hw + Math.max(0.9, (qa.sw || 0) * 0.55);
    let x = a.px + rx * off + a.tx * 1.2, z = a.pz + rz * off + a.tz * 1.2;
    // (r7-roads) בצומת אלכסוני הפינה נופלת על הרחוב השני — מחפשים פינה פנויה
    if (onRoad(env, x, z, 0.3)) [x, z] = offRoad(env, x, z, 0.5, 12);
    [x, z] = besideOpening(x, z, 1.2); // לא באמצע פתח שאוטובוסים נכנסים בו (r9-depots)
    poles.push({ j, x, z, y: env.H(x, z) + 0.1 + (qa.sw > 0 ? 0.15 : 0), dist: env.district ? env.district(x, z) : null,
      ta: [a.tx, a.tz], tb: k2 >= 0 ? [L[k2].tx, L[k2].tz] : null, s1: names[0] || null, s2: k2 >= 0 ? names[k2] : null, place: null, district: null });
  }
  if (!poles.length) return null;
  // ---------- שיבוץ שמות המקומות ----------
  const places = placeNames();
  const byDist = new Map();
  for (const p of poles) { const d = p.dist || 'suburbs'; if (!byDist.has(d)) byDist.set(d, []); byDist.get(d).push(p); }
  const free = (p) => !p.place;
  const nearestFree = (x, z, list) => { let best = null, bd = 1e18; for (const p of list) { if (!free(p)) continue; const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = p; } } return best; };
  let placed = 0;
  const rest = [];
  for (const pl of places) {
    let pole = null;
    if (pl.where && pl.where.startsWith('poi:')) { const q = poiOf.get(pl.where.slice(4)); if (q) pole = nearestFree(q.x, q.z, poles); }
    else if (pl.where && byDist.has(pl.where)) {
      const list = byDist.get(pl.where), f = list.filter(free);
      if (f.length) { const h = hashStr(pl.name); pole = f[h % f.length]; }
    }
    if (pole) { pole.place = pl.name; placed++; } else rest.push(pl);
  }
  // השאר — מפוזרים בשאר הצמתים (בסדר קבוע)
  const freeAll = poles.filter(free).sort((a, b) => hashStr(a.x + ':' + a.z) - hashStr(b.x + ':' + b.z));
  for (let i = 0; i < rest.length && i < freeAll.length; i++) { freeAll[i].place = rest[i].name; placed++; }
  // שלטי הרבעים — בצומת הקרוב למרכז כל רובע
  for (const d of world.districts || []) {
    if (!d.poly || !d.poly.length) continue;
    let cx = 0, cz = 0; for (const p of d.poly) { cx += p[0]; cz += p[1]; } cx /= d.poly.length; cz /= d.poly.length;
    const list = byDist.get(d.id) || [];
    let best = null, bd = 1e18; for (const p of list) { const dd = (p.x - cx) ** 2 + (p.z - cz) ** 2; if (dd < bd && !p.district) { bd = dd; best = p; } }
    if (best) best.district = d.name || d.id;
  }

  // ---------- הטקסטים והגאומטריה ----------
  const texts = new Map(); // key → { key, str, style, refs: [{chunk, at}], slot, d }
  const text = (style, str) => { const key = style + ':' + str; let t = texts.get(key); if (!t) { t = { key, str, style, refs: [], slot: -1, d: 1e9 }; texts.set(key, t); } return t; };
  const chunks = new Map();
  const metal = flatPt(atlas, 'metal');
  const blank = {}; for (const s in STYLE) blank[s] = atlas.uv(flatCell(STYLE[s].flat), 4);
  for (const p of poles) {
    const key = Math.floor(p.x / CHUNK) + ',' + Math.floor(p.z / CHUNK);
    let c = chunks.get(key);
    if (!c) { c = { key, B: builder(), poles: [], cx: (Math.floor(p.x / CHUNK) + 0.5) * CHUNK, cz: (Math.floor(p.z / CHUNK) + 0.5) * CHUNK, mesh: null }; chunks.set(key, c); }
    c.poles.push(p);
    const B = c.B, top = p.y + 3.2;
    p.texts = [];
    B.box(p.x, p.y + 1.6, p.z, 0.08, 3.2, 0.08, 0, metal);
    // להב לאורך הרחוב (הנורמל ניצב לרחוב — קוראים מהמדרכה)
    const blade = (style, str, y, dir, w, h, twoSided = true, nrm = null) => {
      if (!str) return;
      const t = text(style, str);
      const [dx, dz] = dir; const nx = nrm ? nrm[0] : -dz, nz = nrm ? nrm[1] : dx;
      const ox = p.x + dx * (w / 2 - 0.05), oz = p.z + dz * (w / 2 - 0.05);
      const cxp = nrm ? p.x : ox, czp = nrm ? p.z : oz;
      t.refs.push({ c, at: B.panel(cxp + nx * 0.016, y, czp + nz * 0.016, w, h, nx, nz, blank[style]) });
      if (twoSided) t.refs.push({ c, at: B.panel(cxp - nx * 0.016, y, czp - nz * 0.016, w, h, -nx, -nz, blank[style]) });
      p.texts.push(t);
    };
    blade('street', p.s1, top - 0.14, p.ta, BW, BH);
    if (p.tb) blade('street', p.s2, top - 0.44, p.tb, BW, BH);
    if (p.place) blade('place', p.place, top - 0.86, p.ta, BW * 1.15, BH * 1.15, true, [p.ta[0], p.ta[1]]);
    if (p.district) blade('district', p.district, top + 0.55, p.ta, BW * 2, BH * 2, true, [p.ta[0], p.ta[1]]);
    if (p.district) B.box(p.x, top + 0.2, p.z, 0.08, 1.2, 0.08, 0, metal);
  }
  const group = new THREE.Group(); group.name = 'brands-streets';
  const mat = new THREE.MeshStandardMaterial({ map: atlas.texture, emissiveMap: atlas.texture, emissive: 0xffffff, emissiveIntensity: 0.05, roughness: 0.5, metalness: 0.1 });
  for (const c of chunks.values()) {
    const geo = c.B.finish('brands-streets-' + c.key);
    c.uv = geo.attributes.uv;
    c.mesh = new THREE.Mesh(geo, mat);
    c.mesh.name = 'brands-streets-' + c.key;
    group.add(c.mesh);
    c.B = null;
  }

  // ---------- המאגר ----------
  const slots = new Array(POOL_N).fill(null);
  const drawn = new Array(POOL_N).fill(null); // הטקסט שצויר אחרון בכל תא (stats().wrong — לבדיקה tests/city/street_signs.mjs)
  const setRefs = (t, uv) => { for (const r of t.refs) { setQuadUV(r.c.uv, r.at, uv); r.c.dirty = true; } };
  function drawText(t) {
    const S = STYLE[t.style];
    const at = t.slot;
    return (g, w, h) => {
      drawn[at] = t.key;
      g.fillStyle = S.bg; g.fillRect(0, 0, w, h);
      g.strokeStyle = S.rim; g.lineWidth = 2; g.strokeRect(3, 3, w - 6, h - 6);
      say(g, t.str, w / 2, h / 2 + 1, w - 22, 30, S.fg, 'center', t.style === 'place' ? 600 : 700);
    };
  }
  let acc = 0, assigned = 0, gen = 0, wantN = 0;
  const wantArr = [], byD = (a, b) => a.d - b.d;
  function update(cam) {
    // המרחק של כל טקסט = השלט הקרוב שלו בטווח
    for (const t of texts.values()) t.d = 1e9;
    for (const c of chunks.values()) {
      if (Math.hypot(c.cx - cam.x, c.cz - cam.z) > RANGE + CHUNK * 0.75) continue;
      for (const p of c.poles) {
        const d = Math.hypot(p.x - cam.x, p.z - cam.z);
        if (d > RANGE) continue;
        for (const t of p.texts) if (d < t.d) t.d = d;
      }
    }
    // r3-perf3: בלי מערכים/קבוצות חדשים בכל עדכון (פעמיים בשנייה): מערך עבודה קבוע, מיון במקום, וסימון "נשמר" לפי דור
    wantN = 0;
    for (const t of texts.values()) if (t.d < RANGE) wantArr[wantN++] = t;
    wantArr.length = wantN;
    wantArr.sort(byD);
    const nWant = Math.min(wantN, POOL_N);
    gen++;
    for (let i = 0; i < nWant; i++) wantArr[i].keep = gen;
    // שחרור
    for (let i = 0; i < POOL_N; i++) { const t = slots[i]; if (t && t.keep !== gen) { slots[i] = null; t.slot = -1; if (t.job) { t.job.drop = true; t.job = null; } setRefs(t, blank[t.style]); } }
    // הקצאה
    let si = 0;
    for (let wi = 0; wi < nWant; wi++) {
      const t = wantArr[wi];
      if (t.slot >= 0) { if (t.job) t.job.prio = 2 + t.d / 1000; continue; } // עוד בתור: העדיפות לפי המרחק עכשיו, לא לפי הרגע שנכנס לטווח
      while (si < POOL_N && slots[si]) si++;
      if (si >= POOL_N) break;
      slots[si] = t; t.slot = si; assigned++;
      const cell = poolCell(si), mine = si;
      t.job = atlas.paint(cell, drawText(t), 2 + t.d / 1000, () => { t.job = null; if (t.slot === mine) setRefs(t, atlas.uv(cell, 1)); });
    }
  }
  return {
    object: group,
    stats: () => ({ poles: poles.length, places: placed, ofPlaces: places.length, streets: new Set(poles.flatMap((p) => [p.s1, p.s2]).filter(Boolean)).size, districts: poles.filter((p) => p.district).length, chunks: chunks.size, inPool: slots.filter(Boolean).length, assigned, wrong: slots.reduce((l, t, i) => (t && drawn[i] && drawn[i] !== t.key ? [...l, `${t.str} ← ${drawn[i]}`] : l), []), tris: [...chunks.values()].reduce((n, c) => n + c.mesh.geometry.attributes.position.count / 3, 0) }),
    frame(dt, cam, night) {
      mat.emissiveIntensity = 0.05 + 0.35 * night;
      for (const c of chunks.values()) c.mesh.visible = Math.hypot(c.cx - cam.x, c.cz - cam.z) < SHOW;
      acc += dt;
      if (acc > 0.5) { acc = 0; update(cam); }
      for (const c of chunks.values()) if (c.dirty) { c.dirty = false; c.uv.needsUpdate = true; }
    },
    poles,
  };
}

function hashStr(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
