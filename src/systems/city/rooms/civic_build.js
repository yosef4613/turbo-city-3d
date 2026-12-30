// המבנים הציבוריים (מכונה 63) — המתאם בין התוכניות שלנו (‎*_data.js) לערכת החדרים (kit*.js, מכונה 62). כל ההמרה כאן, במקום אחד.
//
// הצירים: בתוכניות פנימה = ‎+z ו-‎+x בצד שמאל של הנכנס. בערכה פנימה = ‎-z ו-‎+x בצד ימין. זה סיבוב של 180 מעלות: (x, z) → (‎-x, ‎-z).
// הכיוון: בתוכניות ry=0 פונה פנימה ו-π/2 אל ‎+x; בערכה yaw=0 פנימה ו-π/2 אל ‎+x שלה → yaw = ‎-ry.
// הקירות: בתוכניות יש 0.4 מ' בין חדרים; בערכה חדרים צמודים חולקים קו → הצלעות נפגשות באמצע, והחזית ב-z=0.
import { m } from './civic_mat.js';

const FACE_RY = { '+z': 0, '+x': Math.PI / 2, '-z': Math.PI, '-x': -Math.PI / 2 };
export const ryOf = (o) => (typeof o === 'number' ? o : typeof o === 'string' ? FACE_RY[o] : Number.isFinite(o?.ry) ? o.ry : FACE_RY[o?.face] ?? 0);
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a <= -Math.PI) a += Math.PI * 2; return a; };
/** נקודה של התוכנית → הערכה: {x, z, yaw} */
export const pt = (x, z, ry = 0) => ({ x: -x || 0, z: -z || 0, yaw: wrap(-ryOf(ry)) });
export const at = (x, z, ry = 0) => { const p = pt(x, z, ry); return [p.x, p.z, p.yaw]; };
/** מצב ההולך בערכה → התוכנית */
export const back = (st) => ({ x: -st.x || 0, z: -st.z || 0, y: st.y, ry: wrap(-st.yaw) });

const roomList = (rooms) => (Array.isArray(rooms) ? rooms : Object.entries(rooms).map(([id, r]) => ({ id, ...r }))).map((r) => ({ y: 0, ...r }));
function openingOf(o) {
  const wallX = o.axis ? o.axis === 'x' : o.n === 'z', a = o.at ? o.at[0] : o.t0, b = o.at ? o.at[1] : o.t1;
  const kind = { glassdoor: 'slide', door: 'swing', double: 'double', cargo: 'double', window: 'window', open: 'open' }[o.kind || o.door || 'open'] || 'open';
  return { id: o.id, src: o, wallX, mid: a <= 0.01 ? 0 : (a + b) / 2, c: o.c, w: o.w, y0: o.y0 ?? 0, y1: o.y1 ?? o.h ?? 2.2, y: o.y || 0, kind, front: a <= 0.01, from: o.from || o.a, to: o.to || o.b };
}

/** התוכנית → storeys של הערכה.
 *  D: {ROOMS, OPENINGS}. o: { style: {room: {...}} — תוספות לכל חדר (סגנון, מנורות, חלונות); door: {id: {...}} — תוספות לדלת; levels: [{id, y, h}] מלמטה למעלה;
 *  skip: [ids] — פתחים שהבונה מטפל בהם לבד; extraRooms: [{level, ...}] ; extraDoors: [{level, ...}]; stairs: [{level, ...}] } — שלוש האחרונות כבר בצירי הערכה */
export function toStoreys(D, o = {}) {
  const rooms = roomList(D.ROOMS).map((r) => ({ ...r, X0: r.x0, X1: r.x1, Z0: r.z0 <= 0.5 ? 0 : r.z0, Z1: r.z1 }));
  const over = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 0.3;
  for (const p of rooms) for (const q of rooms) {
    if (p === q || p.y !== q.y) continue;
    if (q.x0 > p.x1 - 0.01 && q.x0 - p.x1 < 0.6 && over(p.z0, p.z1, q.z0, q.z1)) p.X1 = q.X0 = (p.x1 + q.x0) / 2;
    if (q.z0 > p.z1 - 0.01 && q.z0 - p.z1 < 0.6 && over(p.x0, p.x1, q.x0, q.x1)) p.Z1 = q.Z0 = (p.z1 + q.z0) / 2;
  }
  const levels = o.levels || [{ id: 'g', y: 0, h: Math.max(...rooms.map((r) => r.h)) }], opens = (D.OPENINGS || []).map(openingOf).filter((q) => !(o.skip || []).includes(q.id));
  const storeys = levels.map((L) => ({ id: L.id, y: L.y, h: L.h, rooms: [], doors: [], stairs: [] })), byY = (y) => storeys.find((s) => Math.abs(s.y - y) < 0.05);
  for (const r of rooms) {
    const S = byY(r.y); if (!S) continue; const k = (o.style && o.style[r.id]) || {}, windows = [...(k.windows || [])], glass = [...(k.glass || [])];
    for (const q of opens) {
      if (q.kind !== 'window') continue;
      const line = q.wallX ? [r.Z0, r.Z1] : [r.X0, r.X1], i = Math.abs(line[0] - q.mid) < 0.31 ? 0 : Math.abs(line[1] - q.mid) < 0.31 ? 1 : -1, lo = q.wallX ? r.X0 : r.Z0, hi = q.wallX ? r.X1 : r.Z1;
      if (i < 0 || q.c < lo || q.c > hi || (q.from !== r.id && q.to !== r.id)) continue;
      const side = q.wallX ? (i ? 'n' : 's') : i ? 'w' : 'e';
      // קטעים: הפתח פחות הדלתות שבאותו קיר (זכוכית שבתוכה דלת)
      let seg = [[Math.max(lo + 0.1, q.c - q.w / 2), Math.min(hi - 0.1, q.c + q.w / 2)]];
      for (const d of opens) if (d.kind !== 'window' && d.wallX === q.wallX && Math.abs(d.mid - q.mid) < 0.31) seg = seg.flatMap(([a, b]) => { const e = d.w / 2 + 0.08; if (d.c + e <= a || d.c - e >= b) return [[a, b]]; return [[a, d.c - e], [d.c + e, b]].filter(([x, y]) => y - x > 0.35); });
      // u בערכה — מהפינה השמאלית במבט מבפנים: n מ-x0 (‎-X1 שלנו), s מ-x1, w מ-z1 (‎-Z0 שלנו), e מ-z0
      for (const [a, b] of seg) { const u = side === 'n' || side === 'e' ? [hi - b, hi - a] : [a - lo, b - lo]; (q.front || /^(street|out)$/.test(q.from + '') || /^(street|out)$/.test(q.to + '') ? windows : q.from === r.id ? glass : []).push({ side, a: u[0], b: u[1], y0: q.y0, y1: q.y1 }); }
    }
    S.rooms.push({ id: r.id, name: r.name, r: [-r.X1, -r.Z1, -r.X0, -r.Z0], h: r.h, ...matsOf(r), ...k, windows, glass });
  }
  for (const q of opens) {
    if (q.kind === 'window') continue; const S = byY(q.y); if (!S) continue;
    S.doors.push({ at: q.wallX ? [-q.c || 0, -q.mid || 0] : [-q.mid || 0, -q.c || 0], w: q.w, h: q.y1, kind: q.kind, id: q.id, ...((o.door && o.door[q.id]) || {}) });
  }
  for (const [k, key] of [['extraRooms', 'rooms'], ['extraDoors', 'doors'], ['stairs', 'stairs']]) for (const { level, ...x } of o[k] || []) storeys.find((s) => s.id === level)[key].push(x);
  return storeys;
}
// חומרים מתוך צבעי התוכנית (קול טורבו): wall / wains / floor {kind, color} / ceil
function matsOf(r) {
  const o = {}; if (r.wall) o.wall = m('plaster', r.wall); if (r.floor && r.floor.kind) o.floor = m(r.floor.kind, r.floor.color);
  if (r.wains) { o.dado = m('slats', r.wains); o.dadoH = 1.1; o.base = m('veneer', r.wains); } if (r.ceil) o.ceil = m('panel', r.ceil); return o;
}

/** מרהט: draw = {סוג: (K, p, item) => …}. p = {x, z, yaw, w, d, h, y} במרחב הערכה, w לרוחב החזית ו-d לעומק. מחזיר furnish(K, R) לכל חדר.
 *  סוג בלי ציור — אזהרה אחת עם כל החסרים, ותיבה במקומו: רואים מיד מה חסר */
export function furnisher(items, draw, rooms, o = {}) {
  const miss = new Set(), out = {}, ids = roomList(rooms).map((r) => r.id);
  for (const id of new Set([...ids, ...(o.rooms || [])])) {
    out[id] = (K, R) => {
      if (o.before && o.before[id]) o.before[id](K, R);
      for (const q of items) {
        if ((o.moved && o.moved[q.id] ? o.moved[q.id] : q.room) !== id) continue;
        const p = placeOf(q, R), f = draw[q.kind]; if (f) f(K, p, q, R); else { miss.add(q.kind); K.put(p, p.w, p.d, p.h, (g) => g.box(0, 0, 0, p.w, p.h, p.d, m('flat', '#d050c0')), { y: p.y }); }
      }
      if (o.after && o.after[id]) o.after[id](K, R);
      if (miss.size && id === ids[ids.length - 1]) console.warn('[rooms] סוגי רהיטים בלי ציור:', [...miss].join(', '));
    };
  }
  return out;
}
/** מקום של פריט. בתוכניות עם face המידות לפי הצירים; עם ry — מקומיות. פריט על קיר נצמד לקיר של הערכה */
export function placeOf(q, R) {
  const ry = ryOf(q), p = pt(q.x, q.z, ry), side = Math.abs(Math.sin(ry)) > 0.7, local = Number.isFinite(q.ry);
  const w = !local && side ? q.d : q.w, d = !local && side ? q.w : q.d;
  if (R && (q.wall || (!q.solid && !q.on && q.solid !== undefined && Math.min(w, d) < 0.12))) {
    const T = 0.08, bx = -Math.sin(p.yaw), bz = Math.cos(p.yaw); // אחורה מהפנים = אל הקיר
    const gap = Math.abs(bx) > 0.9 ? (bx > 0 ? R.x1 - T - (p.x + d / 2) : p.x - d / 2 - (R.x0 + T)) : Math.abs(bz) > 0.9 ? (bz > 0 ? R.z1 - T - (p.z + d / 2) : p.z - d / 2 - (R.z0 + T)) : 0;
    if (Math.abs(gap) < 0.75) { p.x += bx * gap; p.z += bz * gap; }
  }
  return { ...p, w, d, h: q.h, y: q.y || 0 };
}

// ---------- חומרים משותפים ----------
export const M = {
  dark: m('flat', '#24292f'), black: m('flat', '#121417', { gloss: 0.35 }), chrome: m('metal', '#e6eaed', { gloss: 0.9 }), steel: m('metal', '#c3cad0', { gloss: 0.6 }), brass: m('metal', '#c79a3e', { gloss: 0.8 }), white: m('flat', '#f4f2ec'),
  paper: m('paper', '#f3e9cf'), oak: m('veneer', '#a9743f', { gloss: 0.25 }), oakD: m('veneer', '#5d3a20', { gloss: 0.25 }), walnut: m('veneer', '#6b4a33', { gloss: 0.3 }), glow: m('flat', '#fff0cc', { glow: 1 }), iron: m('metal', '#4a4f55'),
};
/** שלט/ציור על מישור: p — מקום הפנים, y תחתית */
export const art = (K, p, y, w, h, draw, o = {}) => { const f = K.pt(p, o.dx || 0, -(o.out ?? 0.012)); K.sign({ x: f.x, z: f.z, y, w, h, yaw: p.yaw, draw, px: o.px, key: o.key, glow: o.glow }); };
/** ציור שוכב על משטח (שולחן, רצפה) — ראש הציור רחוק מהצופה שעומד מול הפנים */
export const flatArt = (K, x, z, y, w, h, yaw, draw, o = {}) => K.sign({ flat: true, x, z, y, w, h, yaw, draw, px: o.px, key: o.key });

// ---------- דף על המסך: מסמך, כרטיס, מפה, תעודה ----------
/** sheet(R, {draw(g, w, h), w, h, title, options: [{label, run}], live}) — נסגר ב-F או בבחירה. מחזיר {redraw, close}. */
export function sheet(R, o) {
  if (R._sheet) R._sheet.close(true);
  if (typeof document === 'undefined') return { redraw() {}, close() {} };
  const box = document.createElement('div'), cv = document.createElement('canvas'), k = Math.min(2, window.devicePixelRatio || 1);
  const many = !!o.options && o.options.length > 2; // התפריט בלוח הצד, מימין: הדף זז שמאלה ולא מסתתר מאחוריו
  box.dataset.civicSheet = '1'; box.style.cssText = `position:fixed;inset:0;${many ? '' : 'z-index:52;'}display:flex;align-items:center;justify-content:center;${many ? 'padding-right:46vw;' : ''}` + 'pointer-events:none;background:radial-gradient(ellipse at 50% 45%,rgba(8,12,18,.35),rgba(8,12,18,.72));opacity:0;transition:opacity .16s';
  cv.width = Math.round(o.w * k); cv.height = Math.round(o.h * k);
  cv.style.cssText = `max-width:${many ? 50 : o.options ? 58 : 82}vw;max-height:${many ? 86 : o.options ? 62 : 78}vh;border-radius:6px;box-shadow:0 18px 60px rgba(0,0,0,.55);${o.options && !many ? 'margin-bottom:22vh' : ''}`;
  // איך סוגרים — על הדף עצמו (הודעת toast נשארת מאחוריו)
  if (!o.options) { const f = document.createElement('div'); f.textContent = o.foot || 'F או E — לסגור'; f.style.cssText = 'position:absolute;top:3vh;left:50%;transform:translateX(-50%);direction:rtl;font:700 18px Rubik,Assistant,"Arial Hebrew",Arial,sans-serif;color:#ffe2a6;background:rgba(10,18,26,.82);padding:9px 20px;border-radius:12px'; box.appendChild(f); }
  box.appendChild(cv); { const H = (many || !o.options) && R.ctx.el && R.ctx.el.hud; if (H) H.prepend(box); else document.body.appendChild(box); } // הדף מתחת ללוח הצד ולכתוביות
  void box.offsetWidth; box.style.opacity = '1'; // בשורה משלה! פעם אחת זה נבלע בתוך ההערה שלמעלה, וכל דף בכל בניין נשאר שקוף (tests/missions/r8_story.mjs)
  const S = { t0: R.t(), menu: !!o.options, x: R.st.x, z: R.st.z,
    redraw() { const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.scale(cv.width / o.w, cv.height / o.h); try { o.draw(g, o.w, o.h, R.t() - S.t0); } catch (e) { R.ctx.warn('דף — ' + (e && e.message)); } },
    close(quiet) { if (R._sheet !== S) return; R._sheet = null; if (!S.menu) R.locked = false; box.style.opacity = '0'; setTimeout(() => box.remove(), 180); if (!quiet && o.done) o.done(R); } };
  R._sheet = S; S.live = !!o.live; S.keys = o.keys || null; S.redraw();
  if (o.keys) R.locked = true; else if (o.options) R.menu(o.title || '', o.options, many ? 'side' : 'auto'); else R.locked = true;
  return S;
}
/** לקרוא מ-step של המבנה: סגירה ב-F, וציור מחדש של דף חי */
export function sheetStep(R, menuOpen) {
  const S = R._sheet; if (!S) return false; const I = R.ctx.input;
  if (Math.hypot(R.st.x - S.x, R.st.z - S.z) > 1.2) { S.close(true); return false; } // יוסף הועבר (משימה, סצנה): הדף לא נשאר עליו נעול
  if (S.live) S.redraw();
  if (S.keys) { if (R.t() - S.t0 > 0.2) S.keys(R, I); return true; }
  if (S.menu) { if (R.t() - S.t0 > 0.1 && !menuOpen) S.close(); return true; }
  if (R.t() - S.t0 > 0.25 && (I.pressed('action') || I.pressed('use'))) { I.consume('action'); I.consume('use'); S.close(); }
  return true;
}
/** תוצאות של הלוגיקה (out) → המשחק. views: {שם תצוגה: (R, out) => …} */
export function effects(R, place, out, views) {
  for (const e of out || []) {
    if (e.type === 'action') R.emit('rooms:action', { building: R.B.id, place, room: R.room(), action: e.id, id: e.id, value: e.value });
    else if (e.type === 'show') { const f = views[e.view]; if (f) f(R, e); else R.ctx.warn('תצוגה חסרה: ' + e.view); }
    else if (e.type === 'say') R.toast(e.text, 'info', 5200);
    else if (e.type === 'money') R.earn(e.amount, e.why || 'bonus');
    else if (e.type === 'sound' && views.sounds && views.sounds[e.id]) R.sfx(views.sounds[e.id], { volume: 0.5 });
    else if (e.type === 'gesture' && views.gesture) views.gesture(R, e);
  }
}
/** האור האפוי של קומה אפשר לשנות בזמן ריצה: מכפיל את אור המנורות במלבן (צירי הערכה). מחזיר set(k 0..1) */
export function lightPatch(S, x0, z0, x1, z1) {
  const L = S.light; if (!L) return () => {}; const im = L.tex.image, r = L.rect, i0 = Math.max(0, Math.floor((x0 - r.x) * r.z * im.width)), i1 = Math.min(im.width, Math.ceil((x1 - r.x) * r.z * im.width)), j0 = Math.max(0, Math.floor((z0 - r.y) * r.w * im.height)), j1 = Math.min(im.height, Math.ceil((z1 - r.y) * r.w * im.height));
  const w = i1 - i0, src = new Uint8Array(Math.max(0, w * (j1 - j0) * 2)); for (let j = j0, q = 0; j < j1; j++) for (let i = i0; i < i1; i++) { const o = (j * im.width + i) * 4; src[q++] = im.data[o]; src[q++] = im.data[o + 3]; }
  let was = 1; return (k) => { k = Math.max(0.12, Math.min(1, k)); if (Math.abs(k - was) < 0.04 && k !== 1) return; if (k === was) return; was = k; const s = Math.sqrt(k); for (let j = j0, q = 0; j < j1; j++) for (let i = i0; i < i1; i++) { const o = (j * im.width + i) * 4, e = Math.min(1, Math.min(i - i0, i1 - 1 - i) / 4), f = 1 - (1 - s) * e; im.data[o] = src[q++] * f; im.data[o + 3] = src[q++] * (1 - (1 - k) * e); } L.tex.needsUpdate = true; };
}
