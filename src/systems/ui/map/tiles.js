// המשבצות של המפה הצבעונית (r8-map), בחוט הראשי: מי צריך איזו משבצת, מה כבר מוכן, וציור הבסיס ממשבצות.
// משמש את המפה המלאה, העיגול, הטלפון ומסך הרכב — דרך drawBaseSteps של mapdata.js (paintSteps כאן).
//
// רמות: L פיקסלים למטר — 1/16 (כל המפה, תמיד בזיכרון), ואז קפיצות של √2 מ-1/8 עד 4. משבצת — T=256 פיקסלים, ועוד שוליים של 2.
// זיכרון: עד CAP (12 מ"ב) לכול יחד — התמונות המוכנות והדחוסות; הישנה ביותר יוצאת. 1/8, 1/4 ו-1/2 (העיגול, מסך הרכב,
//   והכיסוי המיידי של המפה) נשמרות דחוסות (WebP) — הפענוח מחוץ לחוט הראשי, ולכן בנסיעה לא מציירים שום דבר חדש.
// מתי מציירים: רק כשעומדים, בתפריט או כשהמפה פתוחה (idle). בנסיעה — רק מפענחים מה שכבר מוכן.
const T = 256, G = 2, W = T + 2 * G, BYTES = W * W * 4;
export const CAP = 12 * 1048576;
const BASE = 0.0625, KEEP = [0.125, 0.25, 0.5]; // BASE — כל המפה; KEEP — נשמרות דחוסות
const LEVELS = [BASE, 0.125, 0.1768, 0.25, 0.3536, 0.5, 0.7071, 1, 1.4142, 2, 2.8284, 4];

export function createTiles({ onTile, log = () => {} }) {
  let W0 = null, state = 'off', night = false, busy = null, clock = 0, rev = 0, seq = 0;
  const bmp = new Map(), blob = new Map(), want = new Map(), dec = new Set(), sprites = new Map(), bad = new Set();
  const S = { made: 0, decoded: 0, ms: 0, max: 0, prepMs: 0, errors: 0, evicted: 0, peak: 0 };
  const key = (L, i, j, n) => (n ? 'n' : 'd') + L + ':' + i + ':' + j;
  let parts = null;
  // השטח שהמשבצות מכסות: גבולות העולם (mapdata.js · bounds) ועוד 900 מ' לפחות, מעוגל ל-1024 — אזור חדש בעולם מגדיל אותו לבד
  let area = [0, 0, 4000, 4000], reg = [-1024, -1024, 5120, 5120];
  const nx = (L) => Math.ceil(((reg[2] - reg[0]) * L) / T), nz = (L) => Math.ceil(((reg[3] - reg[1]) * L) / T);
  let blobB = 0; // בתים של הדחוסות
  const maxT = () => Math.floor((CAP - Math.max(blobB, 2.4e6)) / BYTES) - nx(BASE) * nz(BASE); // כמה משבצות מותר למסך אחד

  // ---- העברת הנתונים: בחלקים קטנים, חלק לפריים (העתקה של כל העולם בבת אחת — עשרות מ"ש) ----
  function start(world, looks, bounds) {
    if (bounds) { area = bounds; const f = (v) => Math.floor((v - 900) / 1024) * 1024, c = (v) => Math.ceil((v + 900) / 1024) * 1024; reg = [f(area[0]), f(area[1]), c(area[2]), c(area[3])]; }
    if (state !== 'off' || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') { if (state === 'off') state = 'dead'; return state !== 'dead'; }
    try { W0 = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); } catch (e) { state = 'dead'; return false; }
    W0.onmessage = (e) => got(e.data);
    W0.onerror = (e) => { log('המפה הצבעונית: ' + (e.message || 'ה-Worker נפל')); state = 'dead'; onTile(); };
    const w = world, P = w.props || {}, cut = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
    // הדרך לכפר הנשר והאגם שלו (פרק 8): לא במשבצות. אחרי m37 mapdata.js מצייר אותם מעל
    const { north8, ...water } = w.water || {}, roads = { ...w.roads, edges: ((w.roads && w.roads.edges) || []).filter((e) => !e.story) }; void north8;
    const slim = (b) => ({ id: b.id, poly: b.poly, h: b.h, style: b.style, poi: b.poi });
    parts = [
      () => ({ t: 'part', data: { water, districts: w.districts, areas: w.areas, poi: w.poi, rail: w.rail, cablecar: w.cablecar, mapArt: w.mapArt, bigbridges: !!w.bigbridges, north: !!w.north, paths: { ships: (w.paths && w.paths.ships) || [] } } }),
      () => ({ t: 'part', data: { props: { trees: P.trees || [], lamps: P.lamps || [] } } }),
      () => ({ t: 'part', data: { roads } }),
      ...cut(w.buildings || [], 1200).map((a) => () => ({ t: 'part', data: { buildings: a.map(slim) } })),
      ...cut(looks ? [...looks] : [], 1200).map((a) => () => ({ t: 'looks', data: a })),
      () => ({ t: 'go', region: reg, area }),
    ];
    state = 'send';
    return true;
  }

  function got(m) {
    if (m.t === 'ready') { state = 'on'; S.prepMs = m.ms; api.ids = m.ids; onTile(); return; }
    if (m.t === 'sprite') { const k = (m.night ? 'n' : 'd') + m.id; busy = null; sprites.set(k, m.b ? { b: m.b, w: m.w, h: m.h, ax: m.ax, ay: m.ay, real: m.real, at: m.at } : null); rev++; onTile(); return; }
    if (m.t === 'error') { log('המפה הצבעונית: ' + m.msg); S.errors++; if (m.key) { bad.add(m.key); want.delete(m.key); } if (m.id) { sprites.set('d' + m.id, null); sprites.set('n' + m.id, null); } busy = null; if (!m.key && !m.id) { state = 'dead'; onTile(); } return; }
    busy = null; want.delete(m.key);
    S.made++; S.ms += m.ms; S.max = Math.max(S.max, m.ms);
    if (m.blob) { blobB += m.blob.size - (blob.has(m.key) ? blob.get(m.key).size : 0); blob.set(m.key, m.blob); trim(); }
    if (m.b) { put(m.key, m.b); onTile(); }
  }
  function put(k, b) {
    const old = bmp.get(k); if (old) old.b.close();
    bmp.set(k, { b, t: ++clock, pin: k.startsWith((night ? 'n' : 'd') + BASE + ':') }); rev++;
    trim();
  }
  function trim() {
    while (bmp.size * BYTES + blobB > CAP) {
      let o = null, ot = Infinity;
      for (const [q, v] of bmp) if (!v.pin && v.t < ot) { ot = v.t; o = q; }
      if (!o) break;
      bmp.get(o).b.close(); bmp.delete(o); S.evicted++;
    }
    S.peak = Math.max(S.peak, bmp.size * BYTES + blobB);
  }
  const need = (k, L, i, j, n, pri) => { if (bmp.has(k) || bad.has(k)) return; const w = want.get(k); if (w) { w.pri = Math.min(w.pri, pri); w.seq = seq; } else want.set(k, { L, i, j, n, pri, seq, bmp: true }); };

  /** פעם בפריים. idle — מותר לצייר משבצות חדשות (עומדים / תפריט / המפה פתוחה); open — המפה פתוחה */
  function pump(idle, open) {
    if (state === 'send') { if (idle || open) { for (let n = open ? 3 : 1; n > 0 && parts.length; n--) W0.postMessage(parts.shift()()); if (!parts.length) { parts = null; state = 'prep'; } } return; }
    if (state !== 'on') return;
    // מוכן דחוס — מפענחים (מחוץ לחוט הראשי), שניים במקביל
    if (dec.size < 4) for (const k of want.keys()) {
      if (!blob.has(k) || dec.has(k)) continue;
      dec.add(k);
      createImageBitmap(blob.get(k)).then((b) => { dec.delete(k); want.delete(k); S.decoded++; put(k, b); onTile(); }, () => { dec.delete(k); blobB -= blob.get(k) ? blob.get(k).size : 0; blob.delete(k); });
      if (dec.size >= 4) break;
    }
    if (busy || !(idle || open)) return;
    let best = null, bk = null;
    for (const [k, w] of want) { if (blob.has(k) || dec.has(k)) continue; if (w.seq < seq - (open ? 1 : 6)) { want.delete(k); continue; } if (!best || w.pri < best.pri) { best = w; bk = k; } }
    // הסדר: מה שרואים עכשיו, העיר כולה בגס, הדמויות של השעה הזאת, שאר ההכנה, ובסוף הדמויות של השעה השנייה. קודם כל 28 הדמויות באו לפני העיר — ובמחשב איטי המפה נשארה פשוטה 15 שניות
    if (!best || best.pri >= 5) { const s = whole() ? nextSprite(night) : null; if (s) { busy = s; W0.postMessage(s); return; } }
    if (!best) { best = nextBake(); if (!best) { const s = nextSprite(night) || nextSprite(!night); if (s) { busy = s; W0.postMessage(s); } return; } bk = best.k; }
    busy = best;
    W0.postMessage({ t: 'tile', key: bk, L: best.L, i: best.i, j: best.j, T, G, night: best.n, bmp: !!best.bmp, blob: KEEP.includes(best.L) });
  }
  const nextSprite = (n) => { for (const id of api.ids || []) if (!sprites.has((n ? 'n' : 'd') + id)) return { t: 'sprite', id, H: 132, night: n }; return null; };
  // ההכנה מראש: כל המפה ב-1/8, ואז 1/4 ו-1/2 — מהמקום של השחקן והחוצה; אחר כך השעה השנייה (יום/לילה)
  let bakeAt = [2000, 2000], bakeQ = null;
  function nextBake() {
    if (!bakeQ) {
      bakeQ = [];
      for (const n of [night, !night]) for (const L of [BASE, ...KEEP]) {
        const q = [];
        for (let i = 0; i < nx(L); i++) for (let j = 0; j < nz(L); j++) { const x = reg[0] + ((i + 0.5) * T) / L, z = reg[1] + ((j + 0.5) * T) / L, r = T / 2 / L; if (L > BASE && (x + r < area[0] - 380 || z + r < area[1] - 380 || x - r > area[2] + 380 || z - r > area[3] + 380)) continue; q.push({ k: key(L, i, j, n), L, i, j, n, pri: 90, d: Math.hypot(x - bakeAt[0], z - bakeAt[1]), bmp: L === BASE && n === night }); }
        q.sort((a, b) => a.d - b.d); bakeQ.push(...q);
      }
    }
    while (bakeQ.length) { const q = bakeQ.shift(); if (blob.has(q.k) || (q.L === BASE && (!q.bmp || bmp.has(q.k))) || bad.has(q.k)) continue; return q; }
    return null;
  }
  function setNight(n) {
    n = !!n; if (n === night) return;
    night = n; rev++;
    for (const v of bmp.values()) v.pin = false;
    for (const [k, v] of bmp) if (k.startsWith((n ? 'n' : 'd') + BASE + ':')) v.pin = true;
    want.clear(); bakeQ = null;
  }

  // ---- הציור ----
  const pickL = (s, w, h) => { // הרמה שהכי קרובה לגודל שרואים; מסך ענק — יורדים רמה, שהכול ייכנס לתקרה
    let i = 0; while (i < LEVELS.length - 1 && s / LEVELS[i] > 1.2) i++;
    const m = maxT();
    for (; i > 0; i--) { const t = (T * s) / LEVELS[i]; if ((Math.ceil(w / t) + 1) * (Math.ceil(h / t) + 1) <= m) break; }
    return LEVELS[i];
  };
  const vis = (cam, L, pad = 0) => { const r = (Math.hypot(cam.w, cam.h) / 2) / cam.s, hw = cam.rot ? r : cam.w / 2 / cam.s, hh = cam.rot ? r : cam.h / 2 / cam.s, c = T / L, f = (v, o) => Math.floor((v - o) / c), k = (v, n) => Math.max(0, Math.min(n - 1, v)); const mx = cam.x + (cam.w / 2 - cam.cx) / cam.s, mz = cam.z + (cam.h / 2 - cam.cy) / cam.s; return [k(f(mx - hw - pad, reg[0]), nx(L)), k(f(mz - hh - pad, reg[1]), nz(L)), k(f(mx + hw + pad, reg[0]), nx(L)), k(f(mz + hh + pad, reg[1]), nz(L))]; };
  /** צובע את הבסיס ל-g. מחזיר false אם אין עדיין כלום (אז mapdata.js מצייר וקטורים). cam.miss — חסרו משבצות */
  function* paintSteps(g, cam, dpr, o = {}) {
    const s = cam.s * dpr, L = pickL(s, cam.w * dpr, cam.h * dpr), n = night;
    seq++;
    const [a, b, c, d] = vis(cam, L); let miss = 0, k0 = 0;
    const li = LEVELS.indexOf(L), mx = (a + c) / 2, mz = (b + d) / 2;
    for (let i = a; i <= c; i++) for (let j = b; j <= d; j++) { const k = key(L, i, j, n), e = bmp.get(k); if (e) { e.t = ++clock; k0++; } else { miss++; need(k, L, i, j, n, 1 + Math.hypot(i - mx, j - mz) * 0.1); } }
    if (o.ahead) { const [a2, b2, c2, d2] = vis(cam, L, o.ahead); for (let i = a2; i <= c2; i++) for (let j = b2; j <= d2; j++) { const k = key(L, i, j, n), e = bmp.get(k); if (e) e.t = ++clock; else need(k, L, i, j, n, 4); } }
    cam.miss = miss;
    // חסרות: קודם כיסוי מיידי מהרמה הדחוסה הקרובה מלמטה (פענוח של כמה מ"ש), ואז החדות
    // רק כשרוב המסך חסר: כשהזיכרון כמעט מלא (אחרי כל ההכנה) הכיסוי והחדות דחקו זה את זה בלי סוף
    if (miss > k0) for (let q = KEEP.length - 1; q >= 0; q--) {
      if (KEEP[q] >= L) continue;
      const [e, f, u, v] = vis(cam, KEEP[q]); if ((u - e + 1) * (v - f + 1) > 12) continue;
      for (let i = e; i <= u; i++) for (let j = f; j <= v; j++) { const k = key(KEEP[q], i, j, n); if (blob.has(k)) need(k, KEEP[q], i, j, n, 0.5); }
      break;
    }
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = n ? '#0b2358' : '#174586'; g.fillRect(0, 0, cam.w, cam.h);
    g.translate(cam.cx, cam.cy); if (cam.rot) g.rotate(cam.rot); g.scale(cam.s, cam.s); g.translate(-cam.x, -cam.z);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'medium';
    let cnt = 0;
    // רמות נמוכות מתחת, רק אם חסר משהו למעלה
    for (let q = miss ? 0 : li; q <= li; q++) {
      const l = LEVELS[q], [e, f, u, v] = q === li ? [a, b, c, d] : vis(cam, l), z = T / l, m = G / l;
      for (let i = e; i <= u; i++) for (let j = f; j <= v; j++) {
        const t = bmp.get(key(l, i, j, n)); if (!t) continue;
        g.drawImage(t.b, reg[0] + i * z - m, reg[1] + j * z - m, z + 2 * m, z + 2 * m);
        if (++cnt % 3 === 0) yield;
      }
    }
    g.restore();
    return k0;
  }
  const whole = () => { for (let i = 0; i < nx(BASE); i++) for (let j = 0; j < nz(BASE); j++) if (!bmp.has(key(BASE, i, j, night))) return false; return true; };
  const api = {
    ids: [],
    start, pump, setNight, paintSteps,
    get night() { return night; }, get rev() { return rev; }, get state() { return state; },
    /** אפשר לצייר ממשבצות: כל המפה ב-1/16 כבר כאן */
    get usable() { return state === 'on' && whole(); },
    near(x, z) { bakeAt = [x, z]; }, // מאיפה להתחיל להכין
    sprite: (id) => sprites.get((night ? 'n' : 'd') + id) || null,
    stats: () => ({ state, night, tiles: bmp.size, mb: +((bmp.size * BYTES + blobB) / 1048576).toFixed(1), peakMb: +(S.peak / 1048576).toFixed(1), blobs: blob.size, blobMb: +(blobB / 1048576).toFixed(2), want: want.size, left: bakeQ ? bakeQ.length : -1, made: S.made, decoded: S.decoded, avgMs: Math.round(S.ms / Math.max(1, S.made)), maxMs: Math.round(S.max), prepMs: S.prepMs, errors: S.errors, evicted: S.evicted, sprites: [...sprites.values()].filter(Boolean).length }),
    dispose() { if (W0) W0.terminate(); W0 = null; state = 'dead'; for (const v of bmp.values()) v.b.close(); bmp.clear(); blob.clear(); },
  };
  return api;
}
