// במאי הסצנות הקצרות (docs/v2/story_tools.md, סעיף 1): הדמויות נכנסות ברגל, נעמדות, מסתכלות זו על זו ומדברות;
// המצלמה נכנסת בעדינות מהמשחק, מחליפה שוטים כמו בסרט, ובסוף חוזרת בעדינות למקום שבו השחקן היה.
// - אף אחד לא מוקפץ מול העיניים: דמות חדשה מתחילה מחוץ לתמונה והולכת; מי שהדרך שלו חסומה מוצב רק כשהמצלמה לא עליו.
// - יוסף לא מוקפץ: עומד במקומו (או הולך כמה צעדים), מסתובב ומביט. ברכב — נשאר ברכב, והדמות באה אל החלון.
// - הפה זז רק כשהקול באמת מתנגן (audio:voice-start עד voice-end). הקול מחכה בתור הקולות המשותף, כמו ב-npc/converse.js.
// - F — שורה הבאה · החזקת F ‏(0.6 שנ') — סוף הסצנה. stop() — יציאה נקייה מכל מצב.
// - נשים, ומי שאין לו מראה ב-npc_looks, ושורות "בטלפון / בקשר" — קול וכתוביות בלבד, אף פעם לא בתמונה.
// הכול בצעדי הסימולציה (tick), בלי setTimeout ובלי Math.random. בכל צעד אין הקצאות — רק בהחלפת שוט ובתכנון.
import { clamp, damp, wrapAngle, headingOf } from '../../core/util.js';

const MAX_CAST = 6; // כתובות ב-cast
const MAX_AUTO = 4; // בלי cast — הדוברים שבשורות
const GAP = 0.28; // הפסקה אחרי סוף הקול
const MIN_LINE = 1.8;
const WAIT_MAX = 30; // כמה זמן קול יכול לחכות בתור
const HOLD_SKIP = 0.6;
const BLEND_IN = 0.95; // המעבר מהמשחק לסצנה (camera.js: 0.9) — לא חותכים באמצע שלו
const BLOCK_MAX = 3; // דמות חסומה — אחרי 3 שניות מוצבת (כשהמצלמה לא עליה)
const ENTER_MAX = 7.5;
const STAND = 1.6; // מרחק שיחה
const NEVER = new Set(['yosef', 'rivi', 'client']); // לא דמות על הבמה (יוסף הוא השחקן)
const NOT_AUTO = new Set(['mordechai']); // מרדכי — באולפן; עולה לבמה רק כשכתבו אותו ב-cast
const REMOTE_NOTE = /בטלפון|בקשר|בשידור|מרחוק|ברדיו/;
const G_NAME = { welcome: 'open' }; // שם בחוזה → שם ב-npc.gesture (מחווה שלא קיימת — npc מחזיר false, ולא קורה כלום)
const PUSH = { wide: 0.09, two: 0.065, over: 0.05, close: 0.032, prop: 0.07, pan: 0.03, follow: 0 }; // מ"ש — דחיפה איטית
const EYE = 1.64;

// קירות שמשימה בנתה בעצמה (העמודים של פתח המוסך) — העיר לא מכירה אותם, והמצלמה נכנסה מאחוריהם. {x, z, h, hw, hl, top}
export const SCENE_WALLS = new Set();

export function lineDuration(line) {
  if (line && Number.isFinite(line.ms) && line.ms > 0) return line.ms / 1000;
  return Math.max(MIN_LINE, 0.075 * String((line && line.text) || '').length + 0.4);
}

export function createScenes(host) {
  const api = (id) => { try { return host.api(id); } catch { return null; } };
  const looksRaw = host.npcLooks || {};
  const looks = looksRaw.characters || looksRaw;
  const emit = (t, p) => { if (host.emit) host.emit(t, p); };
  let S = null; // הסצנה הפעילה
  let seq = 0;
  const recent = new Map(); // voiceId → אירוע voice-start (קול יכול להתחיל עוד לפני ש-say חזר)
  let holdT = 0, armed = false, wasDown = false;

  // ---------- עזרי מקום ----------
  const ground = (x, z) => { const g = S && S.st ? S.st.ground(x, z) : NaN; return Number.isFinite(g) ? g : 0; };
  // הרכבים הקרובים כמלבנים מסובבים (נאסף בתכנון ובכל חיתוך)
  function gatherCars() {
    const V = api('vehicles'), out = S.cars;
    out.length = 0;
    const list = V && V.list ? V.list() || [] : [];
    for (const v of list) {
      if (!v || Math.hypot(v.x - S.ox, v.z - S.oz) > 30) continue;
      const sp = V.spec(v.type) || {};
      out.push({ vid: v.id, x: v.x, z: v.z, s: Math.sin(v.heading), c: Math.cos(v.heading), hw: (sp.w || 1.9) / 2, hl: (sp.len || 4.6) / 2, top: (Number.isFinite(v.y) ? v.y : ground(v.x, v.z)) + (sp.h || 1.5) });
    }
    for (const w of SCENE_WALLS) if (Math.hypot(w.x - S.ox, w.z - S.oz) < 30) out.push({ vid: null, x: w.x, z: w.z, s: Math.sin(w.h), c: Math.cos(w.h), hw: w.hw, hl: w.hl, top: w.top });
  }
  function carAt(x, z, y, m) {
    for (const c of S.cars) {
      if (y >= c.top) continue;
      const dx = x - c.x, dz = z - c.z;
      if (Math.abs(dx * c.c + dz * c.s) < c.hw + m && Math.abs(-dx * c.s + dz * c.c) < c.hl + m) return c;
    }
    return null;
  }
  const spotOk = (x, z, m = 0.12) => S.st.free(x, z, m) && !carAt(x, z, -1e9, 0.38);
  // הדרך פנויה (הליכה ישרה): בניינים, מים, רכבים, יוסף ומי שכבר עומד
  function pathOk(ax, az, bx, bz, self) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 0.45));
    for (let i = 1; i <= n; i++) {
      const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
      // מי שכבר עומד צמוד לרכב או לקיר יוצא משם — המטר הראשון בלי שוליים
      const by = Math.hypot(x - ax, z - az) < 0.9;
      if (by ? !S.st.free(x, z, -0.2) || carAt(x, z, -1e9, 0) : !spotOk(x, z, 0.04)) return false;
      if (self !== 'yosef' && !S.inCar && Math.hypot(x - S.ym.x, z - S.ym.z) < 0.75) return false;
      for (const a of S.cast) if (a.id !== self && a.placed && Math.hypot(x - a.mx, z - a.mz) < 0.7) return false;
    }
    return true;
  }
  // דרך עם נקודת ביניים אחת (עוקפים רכב)
  function route(ax, az, bx, bz, self) {
    if (pathOk(ax, az, bx, bz, self)) return [{ x: bx, z: bz }];
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
    for (const k of [0.5, 0.7, 0.3]) for (const o of [1.6, -1.6, 2.8, -2.8, 4.2, -4.2]) {
      const wx = ax + dx * k + nx * o, wz = az + dz * k + nz * o;
      if (pathOk(ax, az, wx, wz, self) && pathOk(wx, wz, bx, bz, self)) return [{ x: wx, z: wz }, { x: bx, z: bz }];
    }
    // מסביב לרכב חונה: דרך פינה אחת או שתיים
    for (const c of S.cars) {
      if (Math.hypot(c.x - (ax + bx) / 2, c.z - (az + bz) / 2) > L / 2 + 4) continue;
      const q = [];
      for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const r = u * (c.hw + 0.6), f = v * (c.hl + 0.6); const x = c.x + c.c * r + c.s * f, z = c.z + c.s * r - c.c * f; if (spotOk(x, z, 0.04)) q.push({ x, z }); }
      const from = q.filter((p) => pathOk(ax, az, p.x, p.z, self)), to = q.filter((p) => pathOk(p.x, p.z, bx, bz, self));
      let best = null, bl = 16;
      for (const p of from) for (const e of to) {
        const len = Math.hypot(p.x - ax, p.z - az) + Math.hypot(e.x - p.x, e.z - p.z) + Math.hypot(bx - e.x, bz - e.z);
        if (len < bl && (p === e || pathOk(p.x, p.z, e.x, e.z, self))) { bl = len; best = p === e ? [p, { x: bx, z: bz }] : [p, e, { x: bx, z: bz }]; }
      }
      if (best) return best;
    }
    return null;
  }
  function rayClear(ax, ay, az, bx, by, bz) {
    const C = api('city');
    const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz);
    if (!C || L < 1e-3) return 1;
    const r = C.raycast({ x: ax, y: ay, z: az }, { x: dx / L, y: dy / L, z: dz / L }, L);
    if (!r || !r.point) return 1;
    return clamp(Math.hypot(r.point.x - ax, r.point.y - ay, r.point.z - az) / L, 0, 1);
  }
  // בתוך המסגרת של מצלמה נתונה (שוליים m ברדיאנים)?
  function inFrame(cx, cz, fx, fz, fov, aspect, x, z, m) {
    const dx = x - cx, dz = z - cz, L = Math.hypot(dx, dz);
    if (L < 1.2) return true;
    const hh = Math.atan(Math.tan((fov * Math.PI) / 360) * aspect) + m;
    const f = Math.hypot(fx, fz) || 1;
    return (dx * fx + dz * fz) / (L * f) > Math.cos(Math.min(hh, Math.PI));
  }
  const camera = () => { const R = api('render'); return R && R.camera ? R.camera() : null; };
  const aspect = () => { const c = camera(); return c && c.aspect > 0 ? c.aspect : 16 / 9; };
  // השחקן רואה עכשיו את הנקודה? (המצלמה האמיתית, וגם השוט שאליו היא בדרך)
  function seen(x, z) {
    const c = camera();
    const gy = ground(x, z);
    if (c) {
      const e = c.matrixWorld.elements;
      if (Math.hypot(x - c.position.x, z - c.position.z) < 60 && inFrame(c.position.x, c.position.z, -e[8], -e[10], c.fov, aspect(), x, z, 0.12)
        && (rayClear(c.position.x, c.position.y, c.position.z, x, gy + 1.6, z) > 0.97 || rayClear(c.position.x, c.position.y, c.position.z, x, gy + 0.6, z) > 0.97)) return true;
    }
    return inShot(x, z);
  }
  function inShot(x, z) {
    const s = S.sh;
    return s.on && inFrame(s.x, s.z, s.tx - s.x, s.tz - s.z, s.fov, aspect(), x, z, 0.1) && rayClear(s.x, s.y, s.z, x, ground(x, z) + 1.5, z) > 0.97;
  }

  // ---------- מי על הבמה ----------
  const known = (ch) => !!(ch && looks[ch] && !NEVER.has(ch));
  const remoteLine = (l) => !!(l && l.note && REMOTE_NOTE.test(String(l.note)));
  function castOf(spec, lines) {
    const out = [];
    for (const c of (spec && Array.isArray(spec.cast) && spec.cast) || []) {
      if (out.length >= MAX_CAST || !c || !known(c.char) || out.some((a) => a.id === c.char)) continue;
      out.push(actor(c.char, c, true));
    }
    // מי שמדבר ולא נכתב ב-cast — עולה גם הוא
    for (const l of lines) {
      if (out.length >= (out.some((a) => a.written) ? MAX_CAST : MAX_AUTO)) break;
      if (!l.char || !known(l.char) || NOT_AUTO.has(l.char) || remoteLine(l) || out.some((a) => a.id === l.char)) continue;
      out.push(actor(l.char, {}, false));
    }
    return out;
  }
  const vec2 = (a) => (Array.isArray(a) && a.length >= 2 && Number.isFinite(+a[0]) && Number.isFinite(+a[1]) ? [+a[0], +a[1]] : null);
  function actor(id, c, written) {
    return {
      id, from: vec2(c.from), to: vec2(c.to), look0: c.look || 'yosef', stay: written ? !!c.stay : true, written,
      x: 0, y: EYE, z: 0, gy: 0, h: 0, walk: false, sit: false, ride: null, // מצב חי (stage.into)
      mx: 0, mz: 0, placed: false, exists: false, fixed: false, gone: false, arrived: false,
      path: null, pi: 0, blockT: 0, retryT: 0, pending: null, // pending: {x,z,then} — יוצב כשלא רואים
      look: null, lookT: 0, eyeH: EYE, ex: 0, ez: 0, gest: null, gestT: 0,
    };
  }
  const byId = (id) => { for (const a of S.cast) if (a.id === id) return a; return null; };
  // נתונים חיים
  function refresh() {
    const st = S.st;
    st.into('yosef', S.Y);
    for (let i = 0; i < S.cast.length; i++) {
      const a = S.cast[i];
      if (!a.exists || a.gone) continue;
      if (!st.into(a.id, a)) { a.gone = true; a.exists = false; a.arrived = true; } // נעלמה באמצע — ממשיכים בלעדיה
      else a.eyeH = a.y - a.gy;
    }
  }
  const visibleActor = (id) => { const a = byId(id); return a && !a.gone ? a : null; };

  // נקודה: שם (יוסף / דמות), [ימינה, קדימה], {x,z}, או מזהה מקום
  function point(ref, out) {
    if (ref === null || ref === undefined) return null;
    if (typeof ref === 'string') {
      if (ref === 'yosef') { out.x = S.Y.x; out.y = S.Y.y; out.z = S.Y.z; return out; }
      const a = visibleActor(ref);
      if (a) { const m = !a.exists; out.x = m ? a.mx : a.x; out.y = m ? ground(a.mx, a.mz) + EYE : a.y; out.z = m ? a.mz : a.z; return out; }
      const p = api('world') && api('world').poi(ref);
      if (!p) return null;
      out.x = p.x; out.z = p.z; out.y = ground(p.x, p.z) + 2.8; // החזית / השלט שמעל הדלת
      return out;
    }
    const v = vec2(ref);
    if (v) { world(v, S.rot, out); out.y = ground(out.x, out.z) + 1; return out; }
    if (Number.isFinite(ref.x) && Number.isFinite(ref.z)) { out.x = ref.x; out.z = ref.z; out.y = Number.isFinite(ref.y) ? ref.y : ground(ref.x, ref.z) + 1; return out; }
    return null;
  }
  function nearPlace() {
    const W = api('world'), list = (W && W.pois && W.pois()) || [];
    let best = null, bd = 45;
    for (const p of list) { const d = Math.hypot(p.x - S.ox, p.z - S.oz); if (d < bd) { bd = d; best = p.id; } }
    return best;
  }
  // [ימינה, קדימה] במערכת של הסצנה → עולם
  function world(v, rot, out) {
    const h = S.oh + rot, s = Math.sin(h), c = Math.cos(h);
    out.x = S.ox + v[0] * c + v[1] * s; out.z = S.oz + v[0] * s - v[1] * c;
    return out;
  }

  // ---------- התכנון: מי עומד איפה, ומאיפה נכנסים ----------
  const P1 = { x: 0, y: 0, z: 0 }, P2 = { x: 0, y: 0, z: 0 };
  function plan() {
    const P = api('player'), W = api('world');
    const st = S.st;
    st.into('yosef', S.Y);
    const p = P.position();
    S.inCar = (P.vehicle && P.vehicle()) || null;
    S.ox = p.x; S.oz = p.z; S.oh = p.heading || 0;
    S.ym.x = S.inCar ? S.Y.x : p.x; S.ym.z = S.inCar ? S.Y.z : p.z;
    for (const a of S.cast) { a.exists = st.into(a.id, a); if (a.exists) { st.adopt(a.id); a.eyeH = a.y - a.gy; } }
    gatherCars();
    // at: יוסף הולך לשם אם זה כמה צעדים (עד 6 מ') והדרך פנויה; רחוק מזה — הסצנה מסביב ליוסף
    const at = S.spec && S.spec.at;
    let q = null;
    if (at) q = typeof at === 'string' ? W && W.poi(at) : Number.isFinite(at.x) && Number.isFinite(at.z) ? at : null;
    if (q && !S.inCar) {
      const d = Math.hypot(q.x - p.x, q.z - p.z), h = Number.isFinite(q.h) ? q.h : Number.isFinite(q.heading) ? q.heading : S.oh;
      if (d <= 6 && spotOk(q.x, q.z)) {
        if (d < 0.8) S.oh = h;
        else if (P.walkTo && pathOk(p.x, p.z, q.x, q.z, 'yosef')) { walkYosef(q.x, q.z); S.ox = q.x; S.oz = q.z; S.oh = h; }
      }
    }
    // קבועים: יושבים (מרדכי באולפן) או ברכב. קיימים ועומדים במרחק טוב — נשארים במקום
    for (const a of S.cast) {
      if (!a.exists) continue;
      const d = Math.hypot(a.x - S.ym.x, a.z - S.ym.z);
      if (a.sit || a.ride) { a.fixed = true; setMark(a, a.x, a.z); a.arrived = true; continue; }
      const fine = S.st.free(a.x, a.z, 0) && !carAt(a.x, a.z, -1e9, 0.05); // לא תקוע בקיר או ברכב
      if (!a.to && d >= 0.95 && d <= 2.7 && fine) { setMark(a, a.x, a.z); a.arrived = true; }
      else if (!a.to && a.written && d >= 0.95 && d <= 5 && fine) { setMark(a, a.x, a.z); a.arrived = true; }
    }
    // דמות יושבת — יוסף ניגש אליה (אם זה קרוב והדרך פנויה)
    const sitter = S.cast.find((a) => a.fixed && a.sit && !a.ride);
    if (sitter && !S.inCar && !S.yWalk) {
      const d = Math.hypot(sitter.x - S.ym.x, sitter.z - S.ym.z);
      const x = sitter.x + Math.sin(sitter.h) * 1.9, z = sitter.z - Math.cos(sitter.h) * 1.9;
      if (d > 2.6 && d < 11 && P.walkTo && pathOk(p.x, p.z, x, z, 'yosef')) walkYosef(x, z);
    }
    writtenMarks();
    autoMarks();
    for (const a of S.cast) if (!a.arrived) entry(a);
    axis();
    asideAll();
  }
  // מי שלא בסצנה ועומד בסביבה (יוני, החבר לדרך; דמות מסצנה קודמת) — זז הצידה, אל מאחורי קו המצלמות, וחוזר בסוף
  function asideAll() {
    const N = api('npc'), nx = -S.uz * S.side, nz = S.ux * S.side;
    const shots = []; // השוטים הצפויים: המקום שבצד צריך להיות מחוץ לכולם, לא רק מחוץ לשוט הרחב
    for (const [k, a, b, w] of [['wide', S.lead, 'yosef', 8], ['two', S.lead, 'yosef', 5], ['two', 'yosef', S.lead, 5], ['over', S.lead, 'yosef', 5], ['over', 'yosef', S.lead, 5], ['close', S.lead, 'yosef', 5], ['close', 'yosef', S.lead, 5]]) if (propose(k, a, b, C0) > 0) shots.push({ ...C0, w });
    for (const id of N.list()) {
      if (byId(id)) continue;
      const g = N.get(id);
      if (!g || g.ride || g.state === 'sit' || Math.hypot(g.x - S.mxx, g.z - S.mzz) > 9) continue;
      if (!S.st.join(id)) continue; // מי שמשימה מוליכה (follow) — לא נוגעים
      const e = { id, x: g.x, z: g.z, hx: g.x, hz: g.z, y: EYE, gy: 0, h: 0, walk: false, sit: false, ride: null };
      S.extras.push(e);
      let best = null, bs = 1e9;
      for (const lat of [4.4, 5.2, 3.6, 6, 7.2]) for (const al of [2.6, -2.6, 3.8, -3.8, 1.5, -1.5, 5.4, -5.4]) {
        const x = S.mxx + nx * lat + S.ux * al, z = S.mzz + nz * lat + S.uz * al;
        if (S.extras.some((o) => o !== e && Math.hypot(o.hx2 - x, o.hz2 - z) < 0.9) ) continue;
        let sc = Math.hypot(x - g.x, z - g.z) + (Math.hypot(x - S.ym.x, z - S.ym.z) < 2.6 ? 4 : 0);
        for (const c of shots) if (inFrame(c.x, c.z, c.tx - c.x, c.tz - c.z, c.fov, aspect(), x, z, 0.12)) sc += c.w;
        if (sc < bs && spotOk(x, z)) { const r = route(g.x, g.z, x, z, id); if (r) { bs = sc; best = r; } }
      }
      if (best) { const q = best[best.length - 1]; e.path = best; e.pi = 0; e.hx2 = q.x; e.hz2 = q.z; N.walkTo(id, best[0].x, best[0].z); }
    }
  }
  function stepExtras() {
    for (let i = 0; i < S.extras.length; i++) {
      const e = S.extras[i];
      if (e.gone) continue;
      if (!S.st.into(e.id, e)) { e.gone = true; continue; }
      if (e.path && e.pi < e.path.length - 1 && Math.hypot(e.x - e.path[e.pi].x, e.z - e.path[e.pi].z) < 0.5) { e.pi++; api('npc').walkTo(e.id, e.path[e.pi].x, e.path[e.pi].z); }
      if (point(S.who || S.lead, P1)) S.st.look(e.id, P1.x, P1.y, P1.z);
    }
  }
  function setMark(a, x, z) { a.mx = x; a.mz = z; a.placed = true; }
  function walkYosef(x, z) {
    const P = api('player');
    if (P.walkTo && P.walkTo(x, z)) { S.yWalk = true; S.ym.x = x; S.ym.z = z; }
  }
  // המקומות שנכתבו (to): אם אחד מהם תפוס — מסובבים את כל הסצנה סביב יוסף, ואם אין — מקום פנוי קרוב
  function writtenMarks() {
    const list = S.cast.filter((a) => a.to && !a.placed);
    if (!list.length || S.inCar) return;
    for (const r of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.5, -2.5, Math.PI]) {
      S.rot = r;
      if (list.every((a) => { world(a.to, r, P1); return spotOk(P1.x, P1.z); })) { for (const a of list) { world(a.to, r, P1); setMark(a, P1.x, P1.z); } return; }
    }
    S.rot = 0;
    for (const a of list) {
      world(a.to, 0, P1);
      const x0 = P1.x, z0 = P1.z;
      let ok = spotOk(x0, z0);
      for (let d = 0.6; !ok && d < 4; d += 0.6) for (let k = 0; k < 10 && !ok; k++) {
        const g = (k / 10) * Math.PI * 2, x = x0 + Math.cos(g) * d, z = z0 + Math.sin(g) * d;
        if (spotOk(x, z) && Math.hypot(x - S.ym.x, z - S.ym.z) > 0.95) { P1.x = x; P1.z = z; ok = true; }
      }
      if (ok) setMark(a, P1.x, P1.z);
    }
  }
  // בלי הגדרה: קשת מול יוסף (או ליד החלון של הרכב)
  const ARC = [null, [0], [-0.55, 0.55], [-0.95, 0, 0.95], [-1.2, -0.4, 0.4, 1.2], [-1.5, -0.75, 0, 0.75, 1.5], [-1.65, -0.99, -0.33, 0.33, 0.99, 1.65]];
  function autoMarks() {
    const list = S.cast.filter((a) => !a.placed);
    if (!list.length) return;
    if (S.inCar) {
      const v = S.cars.find((c) => c.vid === S.inCar);
      if (v) {
        let best = null, bs = -1e9;
        for (const side of [-1, 1]) {
          const off = v.hw + 0.62;
          let sc = side < 0 ? 0.4 : 0; // החלון של הנהג — קצת עדיף
          const pts = [];
          for (let i = 0; i < list.length; i++) {
            const f = [0.12, 1.05, -1.0, 1.95, -1.9][i];
            const x = v.x + v.c * off * side + v.s * f, z = v.z + v.s * off * side - v.c * f;
            pts.push([x, z]);
            if (!S.st.free(x, z, 0.08) || S.cars.some((c) => c !== v && near(c, x, z, 0.35))) sc -= 6;
            if (S.st.road(x, z)) sc -= 1;
          }
          if (sc > bs) { bs = sc; best = pts; }
        }
        if (bs > -5) { list.forEach((a, i) => setMark(a, best[i][0], best[i][1])); return; }
      }
    }
    // הכיוון: אל מי שכבר עומד בסביבה, ואם אין — מול יוסף
    let d0 = S.oh, bd = 16;
    for (const a of S.cast) if (a.exists) { const d = Math.hypot(a.x - S.ym.x, a.z - S.ym.z); if (d > 0.4 && d < bd) { bd = d; d0 = headingOf(a.x - S.ym.x, a.z - S.ym.z); } }
    const others = S.cast.filter((a) => a.placed);
    const arc = ARC[list.length], R = S.inCar ? 2.6 : [0, STAND, 1.75, 1.75, 1.9, 2.05, 2.3][list.length];
    // מי שכבר כאן — רק מקום שהוא באמת יכול להגיע אליו ברגל (walk); אין כזה והוא קרוב — מדברים מאיפה שהוא עומד
    for (const mode of [0, 1, 2, 3]) {
    if (mode === 2) {
      const stay = list.length === 1 && list[0].exists && S.st.free(list[0].x, list[0].z, 0) ? list[0] : null;
      const d = stay ? Math.hypot(stay.x - S.ym.x, stay.z - S.ym.z) : 99;
      if (stay && d > 0.95 && d < 5.5 && rayClear(S.Y.x, S.Y.y, S.Y.z, stay.x, stay.y, stay.z) > 0.97) { setMark(stay, stay.x, stay.z); stay.arrived = true; return; }
    }
    const road = mode % 2 === 1;
    for (const da of [0, 0.35, -0.35, 0.75, -0.75, 1.15, -1.15, 1.6, -1.6, 2.2, -2.2, 2.8]) {
      let ok = true;
      for (let i = 0; i < list.length && ok; i++) {
        const h = d0 + da + arc[i], x = S.ym.x + Math.sin(h) * R, z = S.ym.z - Math.cos(h) * R;
        ok = spotOk(x, z) && (road || !S.st.road(x, z)) && !others.some((o) => Math.hypot(o.mx - x, o.mz - z) < 0.95);
        const a = list[i];
        if (ok && mode < 2 && a.exists && Math.hypot(a.x - x, a.z - z) < 13) ok = !!route(a.x, a.z, x, z, a.id);
      }
      if (!ok) continue;
      list.forEach((a, i) => { const h = d0 + da + arc[i]; setMark(a, S.ym.x + Math.sin(h) * R, S.ym.z - Math.cos(h) * R); });
      return;
    }
    }
    // יוסף עומד במקום צפוף: מי שכבר כאן — מתקרב לאורך הקו אל יוסף כמה שאפשר, ואם אי אפשר — מדבר מאיפה שהוא עומד
    for (const a of list) {
      const d = a.exists ? Math.hypot(a.x - S.ym.x, a.z - S.ym.z) : 99;
      if (d < 16) {
        for (let k = 1.4; k < d - 0.6 && !a.placed; k += 0.5) {
          const x = S.ym.x + ((a.x - S.ym.x) * k) / d, z = S.ym.z + ((a.z - S.ym.z) * k) / d;
          if (S.st.free(x, z, 0) && !carAt(x, z, -1e9, 0.1) && route(a.x, a.z, x, z, a.id)) setMark(a, x, z);
        }
        if (!a.placed) { setMark(a, a.x, a.z); a.arrived = true; }
        continue;
      }
      // חדשה: גם קצת יותר רחוק
      for (const R2 of [2.3, 3, 4]) for (let k = 0; k < 16 && !a.placed; k++) {
        const h = d0 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.4, x = S.ym.x + Math.sin(h) * R2, z = S.ym.z - Math.cos(h) * R2;
        if (S.st.free(x, z, 0) && !carAt(x, z, -1e9, 0.3) && !S.cast.some((o) => o !== a && o.placed && Math.hypot(o.mx - x, o.mz - z) < 0.9)) setMark(a, x, z);
      }
      if (!a.placed) { a.gone = true; a.arrived = true; } // אין מקום בכלל — קול בלבד
    }
  }
  const near = (c, x, z, m) => { const dx = x - c.x, dz = z - c.z; return Math.abs(dx * c.c + dz * c.s) < c.hw + m && Math.abs(-dx * c.s + dz * c.c) < c.hl + m; };

  // איך הדמות מגיעה למקום שלה: הולכת מאיפה שהיא, או נכנסת מחוץ לתמונה
  function entry(a) {
    if (a.gone) return;
    if (!a.placed) { a.gone = true; a.arrived = true; return; }
    if (a.exists) {
      const d = Math.hypot(a.x - a.mx, a.z - a.mz);
      if (d < 0.3) { a.arrived = true; return; }
      if (d < 13) { const r = route(a.x, a.z, a.mx, a.mz, a.id); if (r) { go(a, r); return; } }
    }
    // נקודת הכניסה: מה שנכתב (from), ואם רואים אותה — רחוק יותר / בזווית אחרת; בלי from — הצד, מחוץ לתמונה
    const base = S.inCar ? headingOf(a.mx - S.Y.x, a.mz - S.Y.z) : headingOf(a.mx - S.ym.x, a.mz - S.ym.z);
    let first = null;
    const test = (x, z) => {
      if (!spotOk(x, z)) return false;
      const r = route(x, z, a.mx, a.mz, a.id);
      if (!r) return false;
      if (!seen(x, z)) { start(a, x, z, r, a.exists && seen(a.x, a.z)); return true; } // רואים אותה עכשיו — מחכים לשוט שלא
      if (!first) first = { x, z, r };
      return false;
    };
    if (a.from) {
      world(a.from, S.rot, P1);
      const h0 = headingOf(P1.x - a.mx, P1.z - a.mz), d0 = Math.max(1.5, Math.hypot(P1.x - a.mx, P1.z - a.mz));
      for (const da of [0, 0.3, -0.3, 0.6, -0.6, 1, -1]) for (const k of [0, 1.5, 3, 5]) if (test(a.mx + Math.sin(h0 + da) * (d0 + k), a.mz - Math.cos(h0 + da) * (d0 + k))) return;
    }
    for (const r of [5, 6.5, 4, 8.5]) for (const da of [1.2, -1.2, 1.6, -1.6, 0.8, -0.8, 2, -2, 0.4, -0.4, 0, 2.4, -2.4, 2.8, -2.8]) {
      if (test(a.mx + Math.sin(base + da) * r, a.mz - Math.cos(base + da) * r)) return;
    }
    // אין פינה נסתרת: מחכים לשוט שלא רואים בו את הנקודה, ורק אז הדמות מתחילה ללכת (או כבר עומדת)
    if (first) start(a, first.x, first.z, first.r, true);
    else { a.pending = { x: a.mx, z: a.mz, r: null }; a.ex = a.mx; a.ez = a.mz; }
  }
  function start(a, x, z, r, wait) {
    a.ex = x; a.ez = z;
    if (wait) { a.pending = { x, z, r }; return; }
    put(a, x, z, r[0]);
    if (a.exists) go(a, r);
  }
  function put(a, x, z, face) {
    const N = api('npc');
    const h = face ? headingOf(face.x - x, face.z - z) : headingOf(S.Y.x - x, S.Y.z - z);
    if (a.exists) S.st.place(a.id, x, z, h);
    else if (N.spawn(a.id, { x, z, heading: h })) { a.exists = true; S.made.add(a.id); }
    else { a.gone = true; a.arrived = true; return; }
    S.st.adopt(a.id);
    S.st.into(a.id, a); a.eyeH = a.y - a.gy;
    a.look = null;
  }
  function go(a, r) {
    let L = 0, x = a.x, z = a.z;
    for (const p of r) { L += Math.hypot(p.x - x, p.z - z); x = p.x; z = p.z; }
    a.speed = clamp(L / 3.4, 1.2, 2); // דרך ארוכה — הליכה נמרצת, שלא מחכים לו
    a.path = r; a.pi = 0; a.blockT = 0; a.arrived = false;
    api('npc').walkTo(a.id, r[0].x, r[0].z, a.speed);
  }

  function stepActors(dt) {
    for (let i = 0; i < S.cast.length; i++) {
      const a = S.cast[i];
      if (a.gone) continue;
      if (a.pending) {
        // מוצבת רק כשלא רואים — לא את המקום החדש, ולא אותה במקום הישן
        const q = a.pending;
        if (S.shT > 0.05 && !seen(q.x, q.z) && !(a.exists && seen(a.x, a.z))) {
          a.pending = null;
          put(a, q.x, q.z, q.r ? q.r[0] : null);
          if (a.gone) continue;
          if (q.r) go(a, q.r); else a.arrived = true;
          S.hide = null; S.want = true;
        } else if (S.t > BLEND_IN && S.hide !== a.id) { S.hide = a.id; S.want = true; }
        continue;
      }
      if (!a.exists || a.arrived || !a.path) continue;
      const w = a.path[a.pi], last = a.pi === a.path.length - 1;
      const d = Math.hypot(a.x - w.x, a.z - w.z);
      if (!last && d < 0.5) { a.pi++; api('npc').walkTo(a.id, a.path[a.pi].x, a.path[a.pi].z, a.speed); continue; }
      if (last && d < 0.32 && !a.walk) { a.arrived = true; a.path = null; a.blockT = 0; if (S.phase === 'lines' && S.who === a.id) S.want = true; continue; }
      if (a.walk && !carAt(a.x + Math.sin(a.h) * 0.45, a.z - Math.cos(a.h) * 0.45, -1e9, 0.1)) { a.blockT = Math.max(0, a.blockT - dt); continue; }
      // נעצרה בדרך — מנסים שוב; אחרי 3 שניות מציבים אותה (כשהמצלמה לא עליה)
      a.blockT += dt; a.retryT -= dt;
      if (a.retryT <= 0) { a.retryT = 0.8; api('npc').walkTo(a.id, w.x, w.z, a.speed); }
      if (a.blockT > BLOCK_MAX) { a.path = null; a.pending = { x: a.mx, z: a.mz, r: null }; }
    }
  }

  // ---------- מבטים ----------
  function lookTick(dt) {
    const P = api('player');
    const sp = S.who; // מי שמדבר עכשיו (בתמונה), או null
    for (let i = 0; i < S.cast.length; i++) {
      const a = S.cast[i];
      if (a.gone || !a.exists) continue;
      const line = S.line;
      let ref = a.look0;
      if (sp && sp !== a.id) ref = sp; // מקשיבים מסתכלים על הדובר
      else if (sp === a.id && line) ref = (line.act && line.act.look) || S.to || a.look0;
      if (ref === a.id) ref = 'yosef';
      // כל אחד מגיב קצת אחרי — לא כולם באותו רגע
      if (ref !== a.look) { a.lookT += dt; if (a.look === null || a.lookT > 0.12 + 0.13 * i) { a.look = ref; a.lookT = 0; } } else a.lookT = 0;
      if (point(a.look, P1) || point('yosef', P1)) S.st.look(a.id, P1.x, P1.y, P1.z);
      S.st.listen(a.id, S.phase === 'lines' && a.arrived && sp !== a.id);
      if (a.gestT > 0) { a.gestT -= dt; if (a.gestT <= 0) endGesture(a); }
    }
    if (P.gaze && !S.inCar) {
      let ref = sp && sp !== 'yosef' ? sp : sp === 'yosef' && S.line ? (S.line.act && S.line.act.look) || S.to : null;
      if (!ref || ref === 'yosef') ref = S.lead;
      // מישהו עוד בדרך — יוסף עוקב אחריו; עוד לא הופיע — לא מסתובב אל אוויר
      const a = visibleActor(ref);
      if (a && !a.exists) return;
      if (point(ref, P1)) P.gaze(P1.x, P1.y - (S.st.lift ? S.st.lift(S.Y.x, S.Y.z) : 0), P1.z);
    }
  }
  function endGesture(a) {
    const N = api('npc');
    a.gestT = 0;
    if (a.gest === 'point' && N.point) N.point(a.id, false);
    if (a.gest === 'wave' && N.wave) N.wave(a.id, false);
    a.gest = null;
  }
  function gesture(line) {
    const g = line && line.act && line.act.gesture;
    const who = S.who;
    if (!g || !who) return;
    const N = api('npc'), sec = clamp(S.dur * 0.6, 1.1, g === 'think' ? 3.5 : 2.2);
    if (who === 'yosef') { const P = api('player'); if (P.gesture) { try { P.gesture(G_NAME[g] || g, sec); } catch { /* */ } } else if (g === 'give') yosefAct('give'); return; }
    const a = visibleActor(who);
    if (!a || !a.exists) return;
    if (a.gest) endGesture(a);
    a.gest = g; a.gestT = sec;
    if (g === 'point' && N.point) N.point(a.id, true);
    else if (g === 'wave' && N.wave) N.wave(a.id, true);
    else if (N.gesture) { try { N.gesture(a.id, G_NAME[g] || g, sec); } catch { /* */ } }
  }
  // יוסף מדבר בידיים — רק כשאין לו פעולה אחרת (חפץ ביד, עבודה)
  function yosefAct(kind) {
    const P = api('player');
    if (!P || !P.setAction || !P.action || S.inCar) return;
    const now = P.action();
    if (kind) { if (!now || now === S.yAct) { P.setAction(kind); S.yAct = kind; } } else if (S.yAct) { if (now === S.yAct) P.setAction(null); S.yAct = null; }
  }

  // ---------- המצלמה ----------
  // ציר הסצנה: מיוסף אל מרכז הדמויות. המצלמה נשארת כל הסצנה באותו צד של הציר (180 מעלות)
  function axis() {
    let x = 0, z = 0, n = 0;
    for (const a of S.cast) if (!a.gone) { x += a.mx; z += a.mz; n++; }
    const Y = S.inCar ? S.Y : S.ym;
    S.ax = Y.x; S.az = Y.z;
    if (n) { const dx = x / n - Y.x, dz = z / n - Y.z, L = Math.hypot(dx, dz) || 1; S.ux = dx / L; S.uz = dz / L; if (L < 0.45) { const l = byId(S.lead) || S.cast[0], h = headingOf(l.mx - Y.x, l.mz - Y.z); S.ux = Math.sin(h); S.uz = -Math.cos(h); } S.mxx = (x + Y.x) / (n + 1); S.mzz = (z + Y.z) / (n + 1); }
    // בוחרים את הצד: שני השוטים העיקריים אפשריים, קרוב למצלמת המשחק, ולא בצד שממנו נכנסים
    const c = camera();
    let best = 1, bs = -1e9;
    for (const side of [1, -1]) {
      S.side = side;
      let s = 0;
      for (const k of ['two', 'wide', 'over', 'close']) s += clamp(propose(k, S.lead, 'yosef', C0), -4, 10) * (k === 'two' ? 1.2 : k === 'wide' ? 1 : 0.6);
      if (c && sideOf(c.position.x, c.position.z) * side > 0) s += 2;
      for (const a of S.cast) if (!a.arrived && !a.gone && sideOf(a.exists ? a.x : a.ex, a.exists ? a.z : a.ez) * side > 0.8) s -= 5;
      // ברכב: מהצד הקדמי — רואים את יוסף דרך השמשה, לא את הגב
      if (S.inCar && (-S.uz * Math.sin(S.oh) - S.ux * Math.cos(S.oh)) * side > 0) s += 12;
      if (s > bs) { bs = s; best = side; }
    }
    S.side = best;
  }
  const sideOf = (x, z) => (x - S.ax) * -S.uz + (z - S.az) * S.ux; // חיובי = הצד של side=1

  // "נושאים" לשוט: מיקום הראש והפנים — מי שעוד בדרך נחשב במקום הסופי שלו (לא רודפים אחריו)
  const newSub = () => ({ id: null, x: 0, y: 0, z: 0, gy: 0, h: 0, car: false });
  const sA = newSub(), sB = newSub(), sC = newSub();
  function subject(id, o, live) {
    o.id = id; o.car = false;
    if (id === 'yosef') {
      const w = S.yWalk && !live;
      o.x = w ? S.ym.x : S.Y.x; o.z = w ? S.ym.z : S.Y.z; o.gy = w ? ground(o.x, o.z) : S.Y.gy; o.y = w ? o.gy + 1.66 : S.Y.y; o.car = !!S.inCar;
    } else {
      const a = visibleActor(id);
      if (!a) return null;
      const m = !live && !a.arrived;
      if (live && !a.exists) return null;
      o.x = m ? a.mx : a.x; o.z = m ? a.mz : a.z; o.gy = m ? ground(o.x, o.z) : a.gy; o.y = m ? o.gy + a.eyeH : a.y; o.car = !!a.ride;
    }
    // הפנים: אל מי שמסתכלים עליו
    let ref = S.who && S.who !== id ? S.who : id === 'yosef' ? S.lead : byId(id).look0;
    if (ref === id) ref = 'yosef';
    if (o.car) o.h = id === 'yosef' ? S.Y.h : byId(id).h;
    else if (point(ref, P2)) o.h = headingOf(P2.x - o.x, P2.z - o.z);
    return o;
  }

  const C0 = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, fov: 40 }, CT = { ...C0 }, CB = { ...C0 };
  // מיקום לפי נקודת מבט T, כיוון (מ-T אל המצלמה), מרחק וגובה
  function setCam(o, tx, ty, tz, h, L, y, fov) { o.tx = tx; o.ty = ty; o.tz = tz; o.x = tx + Math.sin(h) * L; o.z = tz - Math.cos(h) * L; o.y = y; o.fov = fov; }
  const headDiff = (a, b) => Math.abs(wrapAngle(a - b));
  // ציון לשוט: קירות, רכבים, ראשים שחוסמים, פנים מול גב, הצד הנכון. מתחת ל-0 — פסול
  function rate(c, main, kind) {
    let s = 10;
    const g = ground(c.x, c.z);
    if (c.y < g + 0.45) c.y = g + 0.45;
    if (!S.st.open(c.x, c.z, 0.28)) return -50;
    if (carAt(c.x, c.z, c.y - 0.12, 0.2)) return -40;
    for (const q of S.cars) if (q.vid === null && c.y < q.top) { // עמוד של המשימה צמוד לעדשה מכסה רבע תמונה
      const dx = c.x - q.x, dz = c.z - q.z, u = Math.max(0, Math.abs(dx * q.c + dz * q.s) - q.hw), w = Math.max(0, Math.abs(-dx * q.s + dz * q.c) - q.hl);
      if (Math.hypot(u, w) < 1.5) s -= 5;
    }
    // קיר בין נקודת המבט למצלמה — מתקרבים עד שהקיר מאחורי המצלמה
    const t = rayClear(c.tx, c.ty, c.tz, c.x, c.y, c.z);
    if (t < 0.985 && kind !== 'prop') {
      const L = Math.hypot(c.x - c.tx, c.z - c.tz), k = (t * L - 0.4) / L;
      if (k < 0.62) return -30;
      c.x = c.tx + (c.x - c.tx) * k; c.z = c.tz + (c.z - c.tz) * k; c.y = c.ty + (c.y - c.ty) * k;
      c.fov = clamp(c.fov / k, c.fov, 62);
      s -= 3;
    }
    if (kind !== 'prop' && kind !== 'pan' && kind !== 'cabin' && sideOf(c.x, c.z) * S.side < -0.05) s -= kind === 'wide' ? 4 : 7;
    if (kind === 'prop') {
      // מה שמדברים עליו: רק שלא יהיה רכב או ראש בינו לבין המצלמה
      const px = c.tx - c.x, pz = c.tz - c.z, PL = Math.hypot(px, pz) || 1;
      for (let k = 1; k < 9; k++) { const f = Math.min(0.92, (k * 0.9) / PL); if (carAt(c.x + px * f, c.z + pz * f, c.y + (c.ty - c.y) * f, 0.05)) { s -= 7; break; } }
      for (let i = 0; i <= S.cast.length; i++) {
        const u = subject(i ? S.cast[i - 1].id : 'yosef', sC);
        if (!u) continue;
        const dx = u.x - c.x, dz = u.z - c.z, along = (dx * px + dz * pz) / PL;
        if (Math.hypot(dx, dz) < 0.6) s -= 9; else if (along > 0 && along < 3 && Math.abs(dx * pz - dz * px) / PL < 0.3) s -= 4;
      }
      return s;
    }
    // מי שלא בסצנה ועוד לא זז — לא חוסם את הפנים
    for (const e of S.extras) {
      const m = !e.gone && subject(main, sB);
      if (!m) continue;
      const mx = m.x - c.x, mz = m.z - c.z, ML = Math.hypot(mx, mz) || 1, dx = e.x - c.x, dz = e.z - c.z;
      const along = (dx * mx + dz * mz) / ML;
      if (along > -0.3 && along < ML && Math.abs(dx * mz - dz * mx) / ML < 0.45) s -= 8;
    }
    // מי שעוד הולך למקומו לא עובר צמוד לעדשה
    for (const a of S.cast) {
      if (a.gone || a.arrived || a.pending || (kind === 'follow' && a.id === main)) continue;
      const x = a.exists ? a.x : a.ex, z = a.exists ? a.z : a.ez, dx = a.mx - x, dz = a.mz - z, L2 = dx * dx + dz * dz || 1;
      const k = clamp(((c.x - x) * dx + (c.z - z) * dz) / L2, 0, 1), d = Math.hypot(x + dx * k - c.x, z + dz * k - c.z);
      if (d < 1.7) s -= 9 * (1 - d / 2.4);
    }
    // מי שהשוט עליו עוד בדרך: גם כשהוא הולך לא עוברים בינו לבין המצלמה
    const mw = visibleActor(main);
    const live = mw && mw.exists && !mw.pending, wx = mw && (live ? mw.x : mw.ex), wz = mw && (live ? mw.z : mw.ez);
    if (mw && !mw.arrived && kind !== 'follow') for (let i = 0; i <= S.cast.length; i++) {
      const id = i ? S.cast[i - 1].id : 'yosef', u = id !== main && subject(id, sC);
      if (!u) continue;
      let hid = 0;
      for (let k = 0; k < 4; k++) {
        const mx = wx + ((mw.mx - wx) * k) / 4 - c.x, mz = wz + ((mw.mz - wz) * k) / 4 - c.z, ML = Math.hypot(mx, mz) || 1, dx = u.x - c.x, dz = u.z - c.z, along = (dx * mx + dz * mz) / ML;
        if (along > 0.2 && along < ML - 0.4 && Math.abs(dx * mz - dz * mx) / ML < 0.3) hid++;
      }
      s -= hid * 1.8;
    }
    const count = S.cast.length + 1;
    if (kind === 'wide' || kind === 'two' || kind === 'pan') s -= overlap(c, kind);
    for (let i = 0; i < count; i++) {
      const id = i ? S.cast[i - 1].id : 'yosef';
      const u = subject(id, sC);
      if (!u) continue;
      const isMain = id === main || (kind === 'two' && id === S.pairB) || kind === 'wide' || kind === 'pan';
      const dx = u.x - c.x, dz = u.z - c.z, L = Math.hypot(dx, dz);
      if (L < 0.62) { s -= 9; continue; }
      if (isMain) {
        // רואים את הראש?
        if (rayClear(c.x, c.y, c.z, u.x, u.y, u.z) < 0.93) s -= id === main ? 14 : 6;
        for (let k = 1; k < 7; k++) {
          const f = k / 7.5, v = carAt(c.x + dx * f, c.z + dz * f, c.y + (u.y - c.y) * f, 0);
          // הרכב של יוסף: מותר לראות דרכו את יוסף; מי שעומד ליד — לא מאחורי הגג
          if (v && (v.vid !== S.inCar || (id !== 'yosef' && !u.car && c.y + (u.y - c.y) * f < v.top - 0.3))) { s -= id === main ? 12 : 5; break; }
        }
        // רכב שמסתיר את הגוף (שוט רחב מעל גג של מכונית) — עדיף זווית אחרת
        if ((kind === 'wide' || kind === 'two') && !u.car) for (let k = 1; k < 7; k++) {
          const f = k / 7.5;
          if (carAt(c.x + dx * f, c.z + dz * f, c.y + (u.gy + 0.75 - c.y) * f, 0)) { s -= kind === 'wide' ? 3 : 1.5; break; }
        }
        // פנים, לא גב
        const fd = headDiff(u.h, headingOf(-dx, -dz));
        if (!u.car || id === main) s -= (id === main ? 1.6 : 0.8) * clamp((fd - 1.15) / 0.5, 0, 4);
        if (kind === 'wide' || kind === 'two') {
          // כולם במסגרת
          const hh = Math.atan(Math.tan((c.fov * Math.PI) / 360) * aspect());
          const off = headDiff(headingOf(dx, dz), headingOf(c.tx - c.x, c.tz - c.z));
          if (off > hh - 0.1) s -= 6;
        }
      }
      else if (kind !== 'over' && L < 1.5 && headDiff(headingOf(dx, dz), headingOf(c.tx - c.x, c.tz - c.z)) < Math.atan(Math.tan((c.fov * Math.PI) / 360) * aspect()) + 0.12) s -= 3.5; // כתף זרה בקדמת התמונה
      // ראש של אחר מסתיר את הנושא הראשי
      if (id !== main) {
        const m = subject(main, sB);
        if (m) {
          const mx = m.x - c.x, mz = m.z - c.z, ML = Math.hypot(mx, mz) || 1;
          const along = (dx * mx + dz * mz) / ML, perp = Math.abs(dx * mz - dz * mx) / ML;
          if (along > 0.2 && along < ML - 0.15) {
            const need = 0.2 + (0.18 * along) / ML;
            if (perp < need) s -= 9; else if (perp < need + 0.12) s -= 1.5;
          }
        }
      }
    }
    return s;
  }
  // אף אחד לא מוסתר מאחורי אחר: המרחק בזווית בין כל שניים בתמונה (מי שעוד הולך — גם במקום שהוא נמצא בו עכשיו)
  const angA = new Float64Array(12), angL = new Float64Array(12), angO = new Int8Array(12);
  function overlap(c, kind) {
    let n = 0, bad = 0;
    const put1 = (x, z, who) => { const L = Math.hypot(x - c.x, z - c.z); angA[n] = headingOf(x - c.x, z - c.z); angL[n] = L; angO[n++] = who; };
    for (let i = 0; i <= S.cast.length; i++) {
      const id = i ? S.cast[i - 1].id : 'yosef', u = subject(id, sC);
      if (!u) continue;
      put1(u.x, u.z, i);
      const a = i ? S.cast[i - 1] : null;
      if (a && a.exists && !a.arrived) put1(a.x, a.z, i);
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (angO[i] === angO[j]) continue;
      const need = 0.5 / Math.max(0.8, Math.min(angL[i], angL[j])), d = headDiff(angA[i], angA[j]);
      if (d < need) bad += (kind === 'wide' ? 7 : 4) * (1 - d / need);
    }
    return bad;
  }
  // הווריאציה הטובה ביותר של סוג שוט (מועתקת ל-out). מחזיר ציון
  const V_TWO = [0.3, 0.12, 0.5, -0.12, 0.75], V_CLOSE = [0.6, 0.42, 0.85, 1.1, 1.35], V_WIDE = [0.2, -0.15, 0.55, -0.5, 0.9, -0.85, 1.2];
  function propose(kind, spk, lis, out) {
    const A = subject(spk, sA) || subject('yosef', sA);
    let best = -99;
    const keep = (sc) => { if (sc > best) { best = sc; Object.assign(CB, CT); } };
    const asp = aspect();
    const sd = S.side;
    // המאזין (לכיוון) — אם אין, לפי הפנים
    const L0 = lis && lis !== spk ? subject(lis, sB) : null;
    let bx = L0 ? L0.x : A.x + Math.sin(A.h), bz = L0 ? L0.z : A.z - Math.cos(A.h), by = L0 ? L0.y : A.y;
    S.pairB = L0 ? lis : null;
    const ax = A.x, ay = A.y, az = A.z, agy = A.gy;
    const D = Math.max(0.5, Math.hypot(bx - ax, bz - az));
    const phi = headingOf(bx - ax, bz - az); // מהדובר אל המאזין
    // הצד: איזה סיבוב מ-phi מוביל לצד של המצלמה
    const nx = -S.uz * sd, nz = S.ux * sd; // נורמל הצד של הסצנה
    const turn = Math.sin(phi + Math.PI / 2) * nx - Math.cos(phi + Math.PI / 2) * nz >= 0 ? 1 : -1;
    const hv = (f) => Math.tan((f * Math.PI) / 360) * asp;
    if (S.inCar && A.car && (!L0 || L0.car) && kind !== 'prop' && kind !== 'pan' && kind !== 'follow') {
      // שניהם יושבים ברכב: מלפנים דרך השמשה — שניהם יחד, או עדשה ארוכה על מי שמדבר
      const v = S.cars.find((q) => q.vid === S.inCar), one = kind === 'close', h = v ? Math.atan2(v.s, v.c) : S.oh, L = (v ? v.hl : 2.3) + 1.5;
      const mx = one ? ax : (ax + bx) / 2, mz = one ? az : (az + bz) / 2;
      // צפוף מלפנים — מבעד לחלון שבצד
      if (v) for (const m of [-1, 1]) for (const o of [1.25, 1.55]) { setCam(CT, mx, ay - 0.08, mz, h + m * o, v.hw + 1.7, ay + 0.12, one ? 30 : 44); keep(rate(CT, spk, 'cabin') - 2.5); }
      for (const o of [0.3, -0.3, 0.55, -0.55, 0.1]) { setCam(CT, mx, ay - 0.1, mz, h + o * (one ? 1 : 0.8), L, ay + 0.42, one ? 17 : 27); keep(rate(CT, spk, 'cabin') - Math.abs(o) * 0.5); }
      // מלפנים אין מקום (עוצרים מול קיר): שלושה רבעים מבחוץ — רואים את הרכב ואת מי שיושב בו, ולא רק דלת
      if (v) for (const m of [-1, 1]) for (const o of [0.85, 1.05]) { setCam(CT, mx, ay - 0.3, mz, h + m * o, v.hl + 2.2, ay + 0.6, one ? 30 : 36); keep(rate(CT, spk, 'cabin') - 1.5); }
    } else if (kind === 'two') {
      const f = 34, mx = (ax + bx) / 2, mz = (az + bz) / 2, my = Math.min(ay, by) * 0.5 + Math.max(ay, by) * 0.5;
      const L = clamp((D / 2 + 0.72) / hv(f), 2.4, 7);
      for (let i = 0; i < V_TWO.length; i++) for (let k = 0; k < 2; k++) {
        setCam(CT, mx, my - 0.17, mz, phi + turn * (Math.PI / 2 - V_TWO[i]), L * (k ? 0.85 : 1), my + 0.03, k ? f + 5 : f);
        keep(rate(CT, spk, 'two') - i * 0.35 - k * 0.8);
      }
    } else if (kind === 'over' && L0) {
      const ux = (bx - ax) / D, uz = (bz - az) / D;
      const sx = Math.sin(phi + (turn * Math.PI) / 2), sz = -Math.cos(phi + (turn * Math.PI) / 2);
      for (let i = 0; i < 4; i++) {
        const back = [0.8, 0.95, 0.7, 1.15][i], sh = [0.47, 0.56, 0.6, 0.7][i];
        CT.x = bx + ux * back + sx * sh; CT.z = bz + uz * back + sz * sh; CT.y = by + 0.1;
        CT.tx = ax + sx * 0.1; CT.tz = az + sz * 0.1; CT.ty = ay - 0.13; CT.fov = 33;
        keep(rate(CT, spk, 'over') - i * 0.35);
      }
    } else if (kind === 'close') {
      for (let i = 0; i < V_CLOSE.length; i++) for (let k = 0; k < 2; k++) {
        const L = k ? 1.75 : 1.42;
        setCam(CT, ax, ay - 0.1, az, phi + turn * V_CLOSE[i], L, ay + 0.02, k ? 30 : 32);
        keep(rate(CT, spk, 'close') - i * 0.35 - k * 0.3);
      }
    } else if (kind === 'wide' || kind === 'pan') {
      // מרכז כולם, מהמותניים ומטה גם
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      const count = S.cast.length + 1;
      for (let i = 0; i < count; i++) { const u = subject(i ? S.cast[i - 1].id : 'yosef', sC); if (!u) continue; x0 = Math.min(x0, u.x); x1 = Math.max(x1, u.x); z0 = Math.min(z0, u.z); z1 = Math.max(z1, u.z); }
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, spread = Math.hypot(x1 - x0, z1 - z0);
      const f = 40, L = clamp((spread / 2 + 0.95) / hv(f), 3.9, 9) * (kind === 'pan' ? 0.85 : 1);
      const h0 = headingOf(nx, nz), psi = headingOf(-S.ux, -S.uz); // אל יוסף
      const w = wrapAngle(psi - h0) >= 0 ? 1 : -1;
      for (let i = 0; i < V_WIDE.length; i++) for (let k = 0; k < 3; k++) {
        const q = [1, 0.8, 1.35][k];
        setCam(CT, mx, agy + 1.18, mz, h0 + w * V_WIDE[i], L * q, agy + 1.72, f);
        keep(rate(CT, spk, kind) - i * 0.3 - k * 0.5);
      }
    } else if (kind === 'prop') {
      if (!S.propRef) S.propRef = nearPlace(); // לא כתבו על מה מדברים — המקום שעומדים לידו
      if (!point(S.propRef, P1)) return -99;
      const tx = P1.x, ty = P1.y, tz = P1.z, d = Math.hypot(tx - ax, tz - az), back = headingOf(ax - tx, az - tz);
      for (let i = 0; i < 4; i++) for (const m of [1, -1]) {
        if (d < 7 && typeof S.propRef !== 'string') setCam(CT, tx, ty, tz, back + m * [0.75, 1.05, 0.5, 1.4][i], clamp(d * 0.75, 1.7, 2.6), ty + 0.55, 40);
        else { const sh = [0.6, 0.85, 1.2, 1.6][i]; CT.x = ax + Math.sin(back) * 1.5 + Math.cos(back) * sh * m; CT.z = az - Math.cos(back) * 1.5 + Math.sin(back) * sh * m; CT.y = ay + 0.16; CT.tx = tx; CT.ty = ty; CT.tz = tz; CT.fov = 38; }
        keep(rate(CT, spk, 'prop') - i * 0.3);
      }
    } else if (kind === 'follow') {
      const a = visibleActor(spk);
      const u = a && a.exists && !a.arrived ? subject(spk, sA, true) : null;
      if (!u || !a.path) return -99;
      const w = a.path[a.pi], h = headingOf(w.x - u.x, w.z - u.z);
      for (const m of [1, -1]) for (const o of [0.6, 0.95, 1.4]) {
        setCam(CT, a.mx, u.y - 0.25, a.mz, h + m * o, 3, u.y + 0.05, 38);
        const e = rate(CT, spk, 'follow');
        setCam(CT, u.x, u.y - 0.25, u.z, h + m * o, 3, u.y + 0.05, 38);
        keep(Math.min(e, S.st.open(CT.x, CT.z, 0.28) && !carAt(CT.x, CT.z, CT.y, 0.2) ? 9 : -40));
      }
    }
    if (best > -90) Object.assign(out, CB);
    return best;
  }

  // מחליפים שוט. מחזיר false כשאף שוט לא מתאים (נשארים בשוט הנוכחי)
  function cut(order, spk, lis) {
    const P = api('player');
    if (S.sh.on && S.t < BLEND_IN) { S.want = true; return true; } // עוד נכנסים מהמשחק
    gatherCars();
    S.tries = {};
    let spare = null, ss = -9; // אין שוט טוב — הפחות גרוע, כל עוד הוא לא בקיר
    for (const kind of [...order, 'spare']) {
      if (kind === 'spare') {
        if (S.hide || (S.sh.on && S.sh.spk === spk)) break;
        const cm = camera(), u = subject(spk, sA);
        // המקום צפוף מכל הצדדים: מאיפה שמצלמת המשחק עומדת ממילא, מביטים אל הדובר
        if (!spare && !S.sh.on && cm && u && camDist(u.x, u.y, u.z) < 14 && camDist(u.x, u.y, u.z) > 1.2) spare = { k: 'stay', c: { x: cm.position.x, y: cm.position.y, z: cm.position.z, tx: (u.x + S.Y.x) / 2, ty: u.y - 0.25, tz: (u.z + S.Y.z) / 2, fov: 42 } };
        if (!spare) break;
        Object.assign(C0, spare.c);
      }
      if (S.sh.on && S.sh.kind === kind && S.sh.spk === spk && !S.hide && (kind !== 'pan' || S.sh.line === S.i)) return true;
      const sc = kind === 'spare' ? 9 : propose(kind, spk, lis, C0);
      S.tries[kind] = Math.round(sc * 10) / 10;
      // מה שנכתב במפורש (act.shot) — מתקבל גם כשהוא לא מושלם
      if (sc < (S.hide ? -8 : kind === order[0] && S.asked ? -4 : 2.5)) { if (sc > ss) { ss = sc; spare = { k: kind, c: { ...C0 } }; } continue; }
      if (S.hide) {
        // השוט חייב להשאיר בחוץ את מי שעומדים להציב
        const a = byId(S.hide), q = a && a.pending;
        if (q) {
          const fx = C0.tx - C0.x, fz = C0.tz - C0.z;
          if (inFrame(C0.x, C0.z, fx, fz, C0.fov, aspect(), q.x, q.z, 0.1) || (a.exists && inFrame(C0.x, C0.z, fx, fz, C0.fov, aspect(), a.x, a.z, 0.1))) continue;
        }
      }
      const s = S.sh;
      const first = !s.on;
      s.on = true; s.kind = kind === 'spare' ? spare.k : kind; s.spk = spk; s.src = null;
      s.x = C0.x; s.y = C0.y; s.z = C0.z; s.tx = s.cx = C0.tx; s.ty = s.cy = C0.ty; s.tz = s.cz = C0.tz; s.fov = C0.fov;
      const dx = C0.tx - C0.x, dy = C0.ty - C0.y, dz = C0.tz - C0.z, L = Math.hypot(dx, dy, dz) || 1;
      s.dx = dx / L; s.dy = dy / L; s.dz = dz / L; s.pmax = L * 0.13; s.p = 0;
      // הנקודה שהמצלמה מביטה בה זזה עם הנושא (מי שעוד מתקרב למקום שלו — לא)
      const u = subject(spk, sA);
      s.ox = u ? C0.tx - u.x : 0; s.oy = u ? C0.ty - u.y : 0; s.oz = u ? C0.tz - u.z : 0;
      s.line = S.i;
      if (s.kind === 'pan') { const b = lis && subject(lis, sB); s.pan = 0; s.p0x = b ? b.x : C0.tx; s.p0y = b ? b.y - 0.15 : C0.ty; s.p0z = b ? b.z : C0.tz; if (u) { s.p1x = u.x; s.p1y = u.y - 0.15; s.p1z = u.z; } s.tx = s.p0x; s.ty = s.p0y; s.tz = s.p0z; }
      if (s.kind === 'follow') { s.rx = C0.x - C0.tx; s.ry = C0.y - C0.ty; s.rz = C0.z - C0.tz; }
      S.shT = 0; S.cuts++;
      P.cameraCut({ x: s.x, y: s.y, z: s.z, lx: s.tx, ly: s.ty, lz: s.tz, fov: s.fov, duration: 999, then: 'hold', blend: first ? blendTo(s.x, s.y, s.z) : 0.9 });
      if (S.st.cam) S.st.cam(s.x, s.z);
      emit('scene:shot', { id: S.lead, kind: s.kind, on: spk, index: S.i });
      return true;
    }
    return false;
  }
  // שוט שנכתב במדויק: {at, look, fov, to, sec} בקואורדינטות עולם; to — תנועה איטית לשם
  const xyz = (o) => !!o && Number.isFinite(o.x) && Number.isFinite(o.y) && Number.isFinite(o.z);
  const isCustom = (o) => !!o && typeof o === 'object' && xyz(o.at) && xyz(o.look);
  function cutCustom(o, spk) {
    if (!isCustom(o)) return false;
    if (S.sh.on && S.t < BLEND_IN) { S.want = true; return true; }
    const first = !S.sh.on;
    const s = S.sh;
    if (s.on && s.src === o) return true;
    s.on = true; s.kind = 'custom'; s.spk = spk; s.src = o; s.p = 0;
    s.x = o.at.x; s.y = o.at.y; s.z = o.at.z; s.tx = o.look.x; s.ty = o.look.y; s.tz = o.look.z; s.fov = clamp(+o.fov || 40, 12, 90);
    S.shT = 0; S.cuts++;
    api('player').cameraCut({ x: s.x, y: s.y, z: s.z, lx: s.tx, ly: s.ty, lz: s.tz, fov: s.fov, duration: 999, then: 'hold', blend: first ? blendTo(s.x, s.y, s.z) : 0.9 });
    S.st.cam(s.x, s.z);
    emit('scene:shot', { id: S.lead, kind: 'custom', on: spk, index: S.i });
    return true;
  }
  const easeIO = (k) => k * k * (3 - 2 * k);
  // כניסה מהמשחק: קרוב — מעבר חלק; רחוק (המגדלור מעבר למים) — חיתוך ישר, לא טיסה של מאות מטרים דרך ההר
  const FAR = 22;
  const camDist = (x, y, z) => { const c = camera(); return c ? Math.hypot(c.position.x - x, c.position.y - y, c.position.z - z) : 0; };
  const blendTo = (x, y, z) => (camDist(x, y, z) > FAR ? 0.001 : 0.9);
  // תנועה עדינה בתוך השוט
  function moveCam(dt) {
    const s = S.sh;
    if (!s.on) return;
    S.shT += dt;
    if (s.kind === 'custom') {
      const o = s.src;
      if (xyz(o.to)) {
        const k = easeIO(clamp(S.shT / Math.max(0.5, +o.sec || 3), 0, 1));
        s.x = o.at.x + (o.to.x - o.at.x) * k; s.y = o.at.y + (o.to.y - o.at.y) * k; s.z = o.at.z + (o.to.z - o.at.z) * k;
      }
    } else if (s.kind === 'follow') {
      const u = subject(s.spk, sA, true);
      if (u) { s.tx = damp(s.tx, u.x, 5, dt); s.ty = damp(s.ty, u.y - 0.25, 5, dt); s.tz = damp(s.tz, u.z, 5, dt); }
      s.x = s.tx + s.rx; s.y = s.ty + s.ry; s.z = s.tz + s.rz;
    } else {
      const v = PUSH[s.kind] || 0;
      // נכנסים לתנועה בעדינות
      if (s.p < s.pmax) { const d = v * dt * clamp(S.shT / 0.8, 0, 1); s.p += d; s.x += s.dx * d; s.y += s.dy * d; s.z += s.dz * d; }
      if (s.kind === 'pan') {
        s.pan = Math.min(1, s.pan + dt / Math.max(1.6, S.dur * 0.7));
        const e = s.pan * s.pan * (3 - 2 * s.pan);
        s.tx = s.p0x + (s.p1x - s.p0x) * e; s.ty = s.p0y + (s.p1y - s.p0y) * e; s.tz = s.p0z + (s.p1z - s.p0z) * e;
      } else if (s.kind === 'close' || s.kind === 'over') {
        const u = subject(s.spk, sA);
        if (u) { s.tx = damp(s.tx, u.x + s.ox, 3, dt); s.ty = damp(s.ty, u.y + s.oy, 3, dt); s.tz = damp(s.tz, u.z + s.oz, 3, dt); }
      }
    }
    api('player').cameraMove ? api('player').cameraMove(s.x, s.y, s.z, s.tx, s.ty, s.tz, s.fov) : 0;
  }

  // איזה שוט לשורה הזו
  const FALL = ['two', 'over', 'close', 'wide'];
  function shotFor() {
    const line = S.line, act = (line && line.act) || {};
    const spk = S.who || S.lead;
    let lis = S.who ? S.to : 'yosef';
    if (lis === spk) lis = spk === 'yosef' ? S.lead : 'yosef';
    if (S.hide) { const other = spk !== S.hide ? spk : 'yosef'; cut(['close', 'over', 'two'], other, other === 'yosef' ? S.lead : 'yosef'); return; }
    if (cutCustom(act.shot, spk)) return;
    S.asked = typeof act.shot === 'string';
    let k = S.asked ? act.shot : S.give ? 'two' : null;
    S.propRef = act.at || act.prop || (act.look && typeof act.look !== 'string' ? act.look : null) || (S.spec && S.spec.prop) || (typeof act.look === 'string' && act.look !== 'yosef' && !byId(act.look) ? act.look : null);
    if (!k) {
      const a = visibleActor(spk);
      if (a && !a.arrived) k = S.sh.on && S.shT < 2.5 ? S.sh.kind : 'wide';
      else if (!S.who) k = S.run % 2 ? 'close' : 'two'; // קול מחוץ לתמונה — שניהם, או מי שמקשיב
      else if (S.i === 0) k = S.sh.on && S.sh.kind === 'two' && S.sh.spk === spk ? 'over' : 'two';
      else if (S.cast.length > 1 && S.i % 5 === 4) k = 'wide';
      else k = S.run === 0 ? (S.turns % 3 === 2 ? 'close' : 'over') : ['two', 'close', 'over'][(S.run - 1) % 3];
    }
    if (k === 'over' && point(spk, P1) && point(lis, P2) && Math.hypot(P1.x - P2.x, P1.z - P2.z) > 3.4) k = 'close'; // רחוקים זה מזה — אין כתף להציץ מעליה
    if (S.inCar && (k === 'over' || (k === 'close' && spk === 'yosef'))) k = spk === 'yosef' ? 'two' : 'close';
    if (!cut([k, ...FALL.filter((x) => x !== k)], spk, lis) && !S.sh.on) S.nocam = true;
    S.asked = false;
  }

  // ---------- השורות והקול ----------
  function stopVoice() {
    if (S.voice && !S.vEnd) { const A = api('audio'); const v = S.voice; S.voice = null; try { A.stopVoice(v); } catch { /* */ } }
    S.voice = null;
  }
  function talk(on) {
    const w = S.who;
    if (!w) return;
    if (w === 'yosef') {
      // הדיבור של יוסף: player.speak אם קיים (מכונה 53), אחרת תנוחת 'talk' הקטנה
      const P = api('player');
      if (typeof P.speak === 'function') { try { P.speak(on && S.line ? S.line.text : null, on ? S.dur : 0); } catch { /* */ } } else yosefAct(on ? 'talk' : null);
    }
    else { const a = visibleActor(w); if (a && a.exists) api('npc').talk(w, on, on && S.line ? S.line.text : null, S.dur); }
  }
  function next() {
    talk(false);
    stopVoice();
    if (!S) return;
    if (S.give) giveEnd(S.give); // דילגו באמצע המסירה — היא נחשבת
    S.i++;
    S.lt = 0; S.gap = -1; S.vEnd = false; S.mid = false; S.started = false; S.wait = 0;
    if (S.i >= S.lines.length) { S.line = null; S.who = null; closing(); return; }
    const line = S.lines[S.i];
    const who = line.char || S.lead;
    S.line = line;
    S.dur = lineDuration(line);
    const inScene = !remoteLine(line) && (who === 'yosef' || !!visibleActor(who));
    const prev = S.who;
    S.who = inScene ? who : null;
    // למי מדברים: מה שנכתב, הדובר הקודם, או מי שהוא מסתכל עליו
    if (inScene) {
      const l = line.act && line.act.look;
      const a = who !== 'yosef' ? byId(who) : null;
      if (typeof l === 'string' && (l === 'yosef' || visibleActor(l)) && l !== who) S.to = l;
      else if (prev && prev !== who) S.to = prev;
      else if (!S.to || S.to === who) S.to = who === 'yosef' ? S.lead : (a && a.look0 !== who && (a.look0 === 'yosef' || visibleActor(a.look0)) ? a.look0 : 'yosef');
    }
    if ((S.who || '-') === S.last) S.run++; else { S.run = 0; S.turns++; }
    S.last = S.who || '-';
    if (inScene || (line.act && line.act.give)) giveStart(line);
    if (S.give) S.to = S.give.from === S.who ? S.give.to : S.give.from;
    // תנועה שנכתבה לשורה
    const mv = line.act && vec2(line.act.walk), ma = mv && S.who && S.who !== 'yosef' && visibleActor(S.who);
    if (ma && ma.exists && !ma.fixed && !S.inCar) {
      world(mv, S.rot, P1);
      const x = P1.x, z = P1.z;
      if (spotOk(x, z)) { const r = route(ma.x, ma.z, x, z, ma.id); if (r) { setMark(ma, x, z); go(ma, r); } }
    } else if (mv && S.who === 'yosef' && !S.inCar) { world(mv, S.rot, P1); if (spotOk(P1.x, P1.z) && pathOk(S.Y.x, S.Y.z, P1.x, P1.z, 'yosef')) walkYosef(P1.x, P1.z); }
    S.nocam = false; // לא נמצא שוט קודם — מנסים שוב בכל שורה
    if (!S.nocam) { if (S.t < BLEND_IN && S.sh.on) S.want = true; else shotFor(); }
    // הקול: נכנס לתור המשותף. הכתובית והפה — רק כשהוא מתחיל
    let v = null;
    const text = String(line.text || '');
    // אין קול ממוחשב בסיפור: שורה שלא הוקלטה — כתובית לפי זמן קריאה, והדמות מדברת (פה ומחוות) כל אותו זמן
    const mute = typeof host.recorded === 'function' && !(line.id && host.recorded(line.id));
    if (!mute) { try { v = api('audio').say(who, text, { lineId: line.id || undefined, note: line.note || null }); } catch { v = null; } }
    if (!S) return;
    S.voice = v || null;
    emit('npc:line', { id: S.lead, index: S.i, char: who, lineId: line.id || null, remote: !inScene, voice: S.voice, scene: true });
    if (!S || S.line !== line) return;
    const early = S.voice && recent.get(S.voice);
    if (!S.voice) { if (!mute || !speaking()) begin(null); } else if (early) begin(early);
  }
  const speaking = () => { const A = api('audio'); try { return !!(A && A.speaking && A.speaking()); } catch { return false; } };
  function begin(e) {
    S.started = true; S.lt = 0;
    const d = e && Number(e.duration);
    if (Number.isFinite(d) && d > S.dur) S.dur = d;
    const U = api('ui');
    if (U && U.subtitle) U.subtitle(S.line.name || S.line.char || S.lead, S.line.text, Math.round(S.dur * 1000) + 300, remoteLine(S.line) ? S.line.note : undefined);
    talk(true);
    gesture(S.line);
  }
  // ---------- מסירה מיד ליד באמצע שורה: act.give = { from, to, prop:{kind,label,…}, keep } ----------
  // החפץ והידיים — host.hands (actions/real.js, sceneHands). בלי host.hands — רק המחוות
  function giveStart(line) {
    const g = line.act && line.act.give;
    if (!g || !g.prop) return;
    const from = g.from || S.who || S.lead, to = g.to || (from === 'yosef' ? S.lead : 'yosef');
    const ok = (id) => (id === 'yosef' ? !S.inCar : !!(visibleActor(id) && visibleActor(id).exists));
    if (from === to || !ok(from) || !ok(to)) return;
    S.give = { g, from, to, t: 0, wait: 0, phase: 'near', prop: null };
    const H = host.hands;
    if (H) { try { S.give.prop = H.show(g.prop, from); } catch { S.give.prop = null; } }
    // רחוקים זה מזה — מי שיכול צועד עד מרחק הושטת יד
    const mover = from !== 'yosef' ? visibleActor(from) : visibleActor(to);
    point(from === 'yosef' ? 'yosef' : from, P1); point(to, P2);
    if (mover && !mover.fixed && Math.hypot(P1.x - P2.x, P1.z - P2.z) > 1.35) {
      const o = mover.id === from ? P2 : P1, h = headingOf(mover.x - o.x, mover.z - o.z);
      const x = o.x + Math.sin(h) * 1.05, z = o.z - Math.cos(h) * 1.05;
      if (spotOk(x, z)) { setMark(mover, x, z); go(mover, [{ x, z }]); }
    }
  }
  function reachOut(id, sec) {
    if (id === 'yosef') { if (!S.give.prop || S.give.from !== 'yosef') yosefAct('give'); } else { const N = api('npc'); if (N.gesture) N.gesture(id, 'give', sec); }
  }
  function giveTick(dt) {
    const v = S.give;
    if (!v || v.phase === 'end') return;
    const H = host.hands;
    if (v.phase === 'near') {
      v.wait += dt;
      const a = visibleActor(v.from), b = visibleActor(v.to);
      const ready = (!a || a.arrived) && (!b || b.arrived) && S.started;
      if (!ready && v.wait < 4) return;
      v.phase = 'reach'; v.t = 0; reachOut(v.from, 1.3);
    } else {
      v.t += dt;
      if (v.phase === 'reach') {
        if (H && v.prop && H.reach) H.reach(v.prop, clamp(v.t / 0.45, 0, 1));
        if (v.t >= 0.35 && !v.b) { v.b = true; reachOut(v.to, 1.2); }
        if (v.t >= 0.85) { givePass(v); v.phase = 'take'; v.t = 0; }
      } else if (v.phase === 'take') {
        if (H && v.prop && H.reach) H.reach(v.prop, 1 - clamp(v.t / 0.4, 0, 1));
        if (v.t >= 1.1) giveEnd(v);
      }
    }
  }
  function givePass(v) {
    if (v.passed) return;
    v.passed = true;
    yosefAct(null);
    const H = host.hands;
    if (H && v.prop) { try { H.pass(v.prop, v.to); } catch { /* */ } }
    emit('scene:give', { from: v.from, to: v.to, prop: v.g.prop.kind || null, line: S.line ? S.line.id || null : null });
  }
  // keep — החפץ נשאר ביד של מי שקיבל; בלעדיו — נכנס לכיס
  function giveEnd(v) {
    givePass(v);
    v.phase = 'end';
    const H = host.hands;
    if (H && v.prop && !v.g.keep) { try { H.drop(v.prop); } catch { /* */ } }
    v.prop = null;
    S.give = null;
  }

  function lineTick(dt) {
    giveTick(dt);
    if (S.gap >= 0) { S.gap = Math.max(0, S.gap - dt); if (S.gap <= 0 && (!S.give || S.give.wait + S.give.t > 7)) next(); return; }
    if (!S.voice) {
      // כתובית בלבד: מחכה שמי שמדבר עכשיו (שיחה אחרת בתור) יסיים
      if (!S.started) { S.wait += dt; if (!speaking() || S.wait >= WAIT_MAX) begin(null); return; }
      S.lt += dt;
      if (S.lt >= S.dur - 1e-9) { talk(false); S.gap = GAP; } else midShot();
      return;
    }
    if (!S.started) { S.wait += dt; if (S.wait >= WAIT_MAX) next(); return; }
    S.lt += dt;
    if (S.lt >= S.dur * 2 + 4) next(); else midShot();
  }
  // שורה ארוכה — מחליפים זווית באמצע, שלא יישאר שוט אחד סטטי
  function midShot() {
    if (S.nocam) return;
    if (S.want && S.t >= BLEND_IN && S.shT > (S.line.act && S.line.act.shot ? 0.9 : 1.1) && S.dur - S.lt > 1.1) { S.want = false; shotFor(); return; }
    if (!S.who || S.give || (S.line.act && S.line.act.shot)) return;
    if (S.mid || S.want || S.hide || S.dur < 6.5 || S.lt < S.dur * 0.52 || S.shT < 2.8) return;
    S.mid = true;
    const a = visibleActor(S.who);
    if (a && !a.arrived) return;
    const k = S.sh.kind;
    cut(k === 'over' ? ['close', 'two'] : k === 'close' ? ['two', 'over'] : ['over', 'close'], S.who, S.to);
  }

  // ---------- פתיחה, סגירה וסוף ----------
  function opening() {
    S.phase = 'enter'; S.t = 0;
    const walkers = S.cast.some((a) => !a.gone && !a.arrived);
    const o = (S.spec && S.spec.open) || null;
    S.openSec = o && Number.isFinite(+o.sec) ? Math.max(BLEND_IN, +o.sec) : walkers ? 1.4 : BLEND_IN;
    S.i = -1; S.who = null; S.line = null;
    const f = S.lines.find((l) => l.char && (l.char === 'yosef' || visibleActor(l.char)) && !remoteLine(l));
    const first = f && f.char !== 'yosef' ? f.char : S.lead;
    const k = (o && typeof o.shot === 'string' && o.shot) || (walkers || S.cast.length > 1 ? 'wide' : 'two');
    S.propRef = (S.spec && S.spec.prop) || null;
    // דמות שמחכה למקום נסתר — פותחים על יוסף (בלי נקודת הכניסה שלה)
    if (o && cutCustom(o.shot, first)) return;
    const pend = S.cast.find((a) => a.pending);
    if (pend) { S.hide = pend.id; if (cut(['close', 'over', 'two'], 'yosef', first)) return; S.hide = null; }
    S.asked = !!(o && o.shot);
    if (!cut([k, 'wide', 'two', 'close'], first, 'yosef')) S.nocam = true;
    S.asked = false;
  }
  function enterTick() {
    const f = S.lines[0], w = f && f.char, a = w && w !== 'yosef' && !remoteLine(f) ? visibleActor(w) : null;
    if (S.want && S.t >= BLEND_IN && !S.nocam) {
      S.want = false;
      if (S.hide) shotFor(); else cut(['wide', 'two', 'over'], a ? a.id : S.lead, 'yosef');
    }
    const ready = !a || a.arrived || (a.exists && !a.pending && Math.hypot(a.x - a.mx, a.z - a.mz) < 1.7);
    // גם מי שלא מדבר ראשון — מחכים לו קצת, שלא יחתכו לשוט בלעדיו
    let all = true;
    for (let i = 0; i < S.cast.length; i++) { const q = S.cast[i]; if (!q.gone && !q.arrived && (q.pending || Math.hypot(q.x - q.mx, q.z - q.mz) > 2.4)) all = false; }
    if ((S.t >= S.openSec && ready && (all || S.t > 4.5)) || S.t > ENTER_MAX) { S.phase = 'lines'; next(); }
  }
  const late = (a) => !a.gone && !a.arrived;
  function closing() {
    S.phase = 'close'; S.ct = 0;
    const c = S.spec && S.spec.close;
    S.closeSec = c && Number.isFinite(+c.sec) ? Math.max(0.2, +c.sec) : 0.25;
    if (c && c.shot && !cutCustom(c.shot, S.lead) && !S.nocam) cut([c.shot, 'wide', 'two'], S.lead, 'yosef');
  }

  // מסך של סרט (data-hud='cine'): בלי שעונים, מפה וכרטיסים; כתוביות נשארות. ui/index.js מאזין ל-scene:cine
  let cineOn = false;
  function cine(on) { if (cineOn !== on || on) { cineOn = on; emit('scene:cine', { on }); } }
  // שגיאה באמצע: השחקן אף פעם לא נשאר נעול — הכול חוזר, והמשימה ממשיכה
  function crash(err) {
    const c = S, p = CP;
    S = null; CP = null;
    if (typeof console !== 'undefined') console.warn('הסצנה נעצרה בגלל שגיאה:', err && err.stack ? err.stack : err);
    const P = api('player'), safe = (f) => { try { f(); } catch { /* */ } };
    safe(() => { if (c && c.voice) api('audio').stopVoice(c.voice); });
    safe(() => P.walkTo && P.walkTo(null)); safe(() => P.gaze && P.gaze(null));
    safe(() => { if (c && c.yAct && P.action() === c.yAct) P.setAction(null); });
    safe(() => P.cameraCut(null)); safe(() => P.setControlEnabled(true));
    safe(() => { for (const a of (c && c.cast) || []) api('npc').talk(a.id, false); });
    safe(() => { const st = (c && c.st) || (p && p.st); if (st) st.release(); });
    cine(false);
    for (const x of [c, p]) if (x) { x.handle.done = true; x.handle.error = true; }
    if (c) emit('scene:end', { id: c.lead, how: 'error', owner: c.owner, seq: c.seq });
    if (c && c.onDone) c.onDone();
    if (p && p.o.onDone) p.o.onDone();
  }

  // how: 'done' | 'skip' | 'stop'
  function finish(how) {
    const c = S;
    if (!c) return;
    if (S.give) { if (how === 'stop') { S.give.g = { ...S.give.g, keep: false }; S.give.passed = true; } giveEnd(S.give); }
    const P = api('player'), N = api('npc');
    talk(false);
    stopVoice();
    if (S !== c) return; // עצירת הקול הפעילה סיום אחר
    const planned = c.phase !== 'settle';
    const ok = c.st && c.st.ok();
    if (how !== 'stop' && planned && ok) {
      // הסוף התקין: כולם במקום שלהם ופונים נכון
      if (c.yWalk && P.walking && P.walking() && P.walkTo) P.walkTo(c.ym.x, c.ym.z, true);
      refresh();
      for (const a of c.cast) {
        if (a.gone || !a.placed) continue;
        if (a.arrived && a.exists) continue;
        if (how === 'done' && a.exists && !a.pending && a.path) continue; // עוד צעד־שניים — מסיימת ללכת
        put(a, a.mx, a.mz, null);
      }
    }
    for (const a of c.cast) if (a.gest) endGesture(a);
    yosefAct(null);
    if (P) {
      if (P.walkTo) P.walkTo(null);
      if (P.gaze) P.gaze(null);
      // מצלמת ההליכה ממשיכה מהכיוון של השוט האחרון (לא מול הפנים של יוסף — עד ~75°)
      const s = c.sh;
      if (s.on && P.view && !(P.vehicle && P.vehicle())) {
        const hy = (P.position() || {}).heading || 0;
        const yaw = headingOf(s.tx - s.x, s.tz - s.z);
        P.view(hy + clamp(wrapAngle(yaw - hy), -1.3, 1.3), -0.17);
      }
      if (s.on) { const p = P.position(); P.cameraCut(null, Math.hypot(s.x - p.x, s.z - p.z) > FAR ? { jump: true } : undefined); }
      P.setControlEnabled(how === 'stop' ? true : c.prevCtl !== false);
    }
    if (ok) {
      c.st.release();
      for (const a of c.cast) {
        if (a.gone || !a.exists) continue;
        try { N.talk(a.id, false); } catch { /* */ }
        if (how === 'stop' || a.stay || a.fixed || !a.written) continue;
        // לא נשארת: חוזרת לאן שבאה ממנו, ונעלמת כשלא רואים
        const h = a.ex || a.ez ? headingOf(a.ex - a.x, a.ez - a.z) : wrapAngle(a.h + Math.PI);
        c.st.leave(a.id, a.x + Math.sin(h) * 14, a.z - Math.cos(h) * 14);
      }
    }
    // מי שזז הצידה חוזר למקומו (יוני ממשיך לבד אחרי יוסף — companion.js)
    if (ok && how !== 'stop') for (const e of c.extras) if (!e.gone && e.path && e.id !== 'yoni') N.walkTo(e.id, e.hx, e.hz);
    for (const id of c.made) made.set(id, 0);
    S = null;
    cine(false);
    c.handle.done = true; c.handle.cancelled = how === 'stop'; c.handle.skipped = how === 'skip';
    emit('npc:converse-end', { id: c.lead, cancelled: how === 'stop', lines: c.lines.length, seq: c.seq, scene: true });
    emit('scene:end', { id: c.lead, how, owner: c.owner, seq: c.seq });
    if (how !== 'stop' && c.onDone) { const f = c.onDone; c.onDone = null; f(); }
  }

  // דמויות שהבמאי יצר: מוסרות כשהן רחוקות ולא נראות
  const made = new Map();
  let sweepT = 0;
  function sweep(dt) {
    if (!made.size || (sweepT += dt) < 0.75) return;
    sweepT = 0;
    const N = api('npc'), p = host.readPos ? host.readPos() : api('player').position();
    for (const id of made.keys()) {
      if (S && byId(id)) continue;
      const g = N.get(id);
      if (!g) { made.delete(id); continue; }
      if (g.ride || g.rider) continue;
      if (Math.hypot(g.x - p.x, g.z - p.z) > 90) { N.despawn(id); made.delete(id); }
    }
  }

  // ---------- תנועת מצלמה לקוד של פרקים ----------
  // camPath([{x,y,z,lx,ly,lz,fov?,t?}], {then:'back'|'hold', skippable, control, onDone}) → ידית {done} או false.
  // t — הזמן (שניות) שבו מגיעים לנקודה (בלעדיו 3 שנ' לקטע). המצלמה זורמת דרך כל הנקודות, נכנסת וחוזרת בעדינות.
  // השליטה נעולה בזמן התנועה (control: true — לא), F מדלג (skippable: false — לא). stop() עוצר בלי onDone
  let CP = null;
  const KEYS = ['x', 'y', 'z', 'lx', 'ly', 'lz', 'fov'];
  const cpOut = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 45 };
  function camPath(points, o = {}) {
    const pts = (Array.isArray(points) ? points : []).filter((p) => p && KEYS.every((k) => k === 'fov' || Number.isFinite(p[k])));
    const P = api('player');
    if (!pts.length || S || !P || !P.cameraCut) return false;
    if (CP) endPath('stop');
    let t = 0;
    const list = pts.map((p, i) => { t = i === 0 ? 0 : Number.isFinite(p.t) && p.t > t + 0.05 ? p.t : t + 3; return { ...p, fov: Number.isFinite(p.fov) ? p.fov : 45, t }; });
    const N = api('npc');
    // במה ריקה: שומר השחקן יודע שהשליטה נעולה בכוונה
    const st = o.control !== true && N && N.stage ? N.stage(['camera']) : null;
    CP = { list, t: -BLEND_IN * 0.6, end: list.length > 1 ? t : Number(pts[0].t) || 3, o, st, prevCtl: P.controlEnabled ? P.controlEnabled() : true, handle: { id: 'camera', done: false, cancelled: false } };
    if (o.control !== true) P.setControlEnabled(false);
    armed = false; holdT = 0; wasDown = false;
    const p = list[0];
    P.cameraCut({ x: p.x, y: p.y, z: p.z, lx: p.lx, ly: p.ly, lz: p.lz, fov: p.fov, duration: 999, then: 'hold', blend: blendTo(p.x, p.y, p.z) });
    cine(true);
    return CP.handle;
  }
  function pathAt(t) {
    const L = CP.list;
    let i = 0;
    while (i < L.length - 2 && t > L[i + 1].t) i++;
    const b = L[i], c = L[Math.min(i + 1, L.length - 1)], a = L[Math.max(0, i - 1)], d = L[Math.min(i + 2, L.length - 1)];
    const h = Math.max(1e-6, c.t - b.t), u = clamp((t - b.t) / h, 0, 1), u2 = u * u, u3 = u2 * u;
    // Hermite לפי הזמנים (מהירות רציפה בנקודות, אפס בקצוות)
    for (let n = 0; n < KEYS.length; n++) {
      const k = KEYS[n];
      const m0 = a === b ? 0 : ((c[k] - a[k]) / (c.t - a.t)) * h, m1 = d === c ? 0 : ((d[k] - b[k]) / (d.t - b.t)) * h;
      cpOut[k] = (2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * c[k] + (u3 - u2) * m1;
    }
    return cpOut;
  }
  function pathTick(dt) {
    const c = CP;
    if (c.st && !c.st.ok()) { endPath('done'); return; }
    if (c.o.skippable !== false) { const k = pressed(dt); if (CP !== c) return; if (k) { endPath('skip'); return; } }
    c.t += dt;
    const q = pathAt(Math.max(0, c.t)), P = api('player');
    if (P.cameraMove) P.cameraMove(q.x, q.y, q.z, q.lx, q.ly, q.lz, q.fov);
    if (c.t >= c.end) endPath('done');
  }
  function endPath(how) {
    const c = CP;
    if (!c) return;
    CP = null;
    cine(false);
    const P = api('player');
    if (how === 'stop' || c.o.then !== 'hold') { const p = P.position(), m = camera(); P.cameraCut(null, m && Math.hypot(m.position.x - p.x, m.position.z - p.z) > FAR ? { jump: true } : undefined); }
    if (c.o.control !== true) P.setControlEnabled(how === 'stop' ? true : c.prevCtl !== false);
    if (c.st) c.st.release();
    c.handle.done = true; c.handle.cancelled = how === 'stop'; c.handle.skipped = how === 'skip';
    if (how !== 'stop' && c.o.onDone) c.o.onDone();
  }

  function skipLine() {
    if (CP) { if (CP.o.skippable !== false) endPath('skip'); return true; }
    if (!S) return false;
    if (S.phase === 'settle') return true;
    if (S.phase === 'enter') { S.phase = 'lines'; next(); return true; }
    if (S.phase === 'close') { finish('done'); return true; }
    next();
    return true;
  }
  function skipAll() { if (CP) return skipLine(); if (!S) return false; finish('skip'); return true; }

  // F: לחיצה — השורה הבאה; החזקה — סוף הסצנה. לחיצה שהתחילה לפני הסצנה לא נספרת
  // לחיצה חדשה על F (לתנועת מצלמה)
  function pressed() {
    const I = host.input;
    if (!I || !I.down) return false;
    const hit = I.pressed && I.pressed('action'), down = I.down('action');
    if (!armed) { if (!down && !hit) armed = true; else if (hit && I.consume) I.consume('action'); return false; }
    if (hit && I.consume) I.consume('action');
    return hit || down;
  }
  function keys(dt) {
    const I = host.input;
    if (!I || !I.down) return;
    const down = I.down('action'), hit = I.pressed && I.pressed('action');
    if (!armed) { if (!down && !hit) armed = true; else { if (hit && I.consume) I.consume('action'); return; } }
    if (hit || (down && !wasDown)) { if (I.consume) I.consume('action'); holdT = 0; wasDown = down; skipLine(); return; }
    wasDown = down;
    if (down) { holdT += dt; if (holdT >= HOLD_SKIP) { holdT = 0; armed = false; skipAll(); } } else holdT = 0;
  }

  function step(dt) {
    sweep(dt);
    if (CP) { pathTick(dt); return; }
    if (!S) return;
    // הבמה נלקחה מבחוץ (npc.converse(null) של שומר השחקן) — מסיימים כרגיל, שהמשימה לא תיתקע
    if (!S.st.ok()) { finish('skip'); return; }
    keys(dt);
    if (!S) return;
    S.t += dt;
    if (S.phase === 'settle') {
      // נותנים ליוסף / לרכב לעצור — ורק אז קובעים מקומות
      const p = api('player').position();
      if ((Math.abs(p.speed || 0) < 0.35 && S.t > 0.12) || S.t > 5) { plan(); refresh(); opening(); }
      return;
    }
    refresh();
    stepActors(dt);
    stepExtras();
    if (S.phase === 'enter') enterTick();
    else if (S.phase === 'lines') lineTick(dt);
    else if (S.phase === 'close') { S.ct += dt; if (S.ct >= S.closeSec && (S.ct > 3.5 || !S.cast.some(late))) { finish('done'); return; } } // מי שעוד בדרך — מגיע לפני שהסצנה נגמרת
    if (!S) return;
    if (S.want && S.hide && S.t >= BLEND_IN && S.shT > 0.9 && S.phase === 'lines') { S.want = false; shotFor(); }
    if (S.nocam && S.phase !== 'enter') S.want = false;
    lookTick(dt);
    moveCam(dt);
  }

  return {
    // spec: scene מה-JSON (או null — הבמאי בוחר לבד) · lines: [{id, char, text, note?, act?}] · מחזיר ידית {id, done} או false
    play(m, spec, lines, opts = {}) {
      const list = (Array.isArray(lines) ? lines : []).filter((l) => l && typeof l.text === 'string' && l.text.length);
      const N = api('npc'), P = api('player');
      if (!list.length || !N || !P || typeof N.stage !== 'function' || typeof N.walkTo !== 'function' || typeof P.cameraCut !== 'function') return false;
      const cast = castOf(spec, list);
      if (!cast.length) return false; // אין מי שיעמוד בתמונה — קול וכתוביות (comms)
      const vid = P.vehicle && P.vehicle();
      if (vid) { const V = api('vehicles'), v = V.get(vid), sp = v && V.spec(v.type); if (sp && sp.kind === 'boat') return false; }
      if (host.isWater) { const p = P.position(); if (p && !vid && host.isWater(p.x, p.z) && !(p.y > 0.3)) return false; }
      if (S) finish('stop');
      if (CP) endPath('stop');
      // דמויות ישנות של הבמאי שלא בסצנה ולא נראות — מפנות מקום (לא יותר מ-3 בסביבה)
      const st = N.stage(cast.map((a) => a.id));
      if (!st) return false;
      const sp1 = list.find((l) => cast.some((a) => a.id === l.char) && !remoteLine(l));
      const handle = { id: null, done: false, cancelled: false, skipped: false };
      S = {
        m, spec: spec || null, lines: list, cast, st, handle, onDone: opts.onDone || null, owner: opts.owner || (m && m.id) || '', seq: ++seq,
        lead: sp1 ? sp1.char : cast[0].id, phase: 'settle', t: 0, prevCtl: P.controlEnabled ? P.controlEnabled() : true,
        Y: { x: 0, y: 0, z: 0, gy: 0, h: 0, walk: false, sit: false, ride: null }, ym: { x: 0, z: 0 }, yWalk: false, yAct: null, inCar: null,
        ox: 0, oz: 0, oh: 0, rot: 0, ax: 0, az: 0, ux: 0, uz: -1, side: 1, cars: [], extras: [], made: new Set(), hide: null, want: false, asked: false, give: null, nocam: false, pairB: null, propRef: null,
        sh: { on: false, kind: '', spk: null, src: null, x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, fov: 40, p: 0, pmax: 0, dx: 0, dy: 0, dz: 0, ox: 0, oy: 0, oz: 0, pan: 0, p0x: 0, p0y: 0, p0z: 0, p1x: 0, p1y: 0, p1z: 0, rx: 0, ry: 0, rz: 0 }, shT: 0, cuts: 0,
        i: -1, line: null, who: null, to: 'yosef', last: null, run: 0, turns: -1, dur: 0, lt: 0, gap: -1, voice: null, vEnd: false, started: false, wait: 0, mid: false, openSec: 1, closeSec: 0, ct: 0,
      };
      handle.id = S.lead;
      armed = false; holdT = 0; wasDown = false;
      P.setControlEnabled(false);
      for (const a of cast) { try { N.talk(a.id, false); } catch { /* */ } } // הפה עוד זז מהשורה שלפני הסצנה (שיחה בנסיעה, m04)
      cine(true);
      emit('npc:converse-start', { id: S.lead, lines: list.length, seq: S.seq, scene: true });
      emit('scene:start', { id: S.lead, cast: cast.map((a) => a.id), lines: list.length, owner: S.owner, seq: S.seq });
      return handle;
    },
    skipLine, skipAll, camPath,
    // עצירה מיידית (כישלון, טעינה, "נתפסת"): שליטה ומצלמה חוזרות, onDone לא נקרא
    stop() { if (CP) { endPath('stop'); return true; } if (!S) return false; finish('stop'); return true; },
    tick(dt) { try { step(dt); } catch (e) { crash(e); } },
    // אירועי הקול (engine.onEvent מעביר): voice-start / voice-end
    event(type, e) {
      if (!e || !e.id) return;
      if (type === 'audio:voice-start') {
        recent.set(e.id, e);
        if (recent.size > 8) recent.delete(recent.keys().next().value);
        if (S && e.id === S.voice && !S.started) begin(e);
      } else if (type === 'audio:voice-end') {
        if (S && e.id === S.voice) { S.vEnd = true; talk(false); if (S.gap < 0) S.gap = GAP; }
      }
    },
    active: () => !!S || !!CP,
    state: () => (S ? {
      id: S.lead, phase: S.phase, index: S.i, who: S.who, to: S.to, shot: S.sh.on ? S.sh.kind : null, on: S.sh.spk, shotT: Math.round(S.shT * 100) / 100, cuts: S.cuts, side: S.side, voice: S.voice, started: S.started, inCar: !!S.inCar, nocam: S.nocam, hide: S.hide, tries: S.tries, give: S.give ? S.give.phase : null, owner: S.owner,
      cam: S.sh.on ? { x: S.sh.x, y: S.sh.y, z: S.sh.z, tx: S.sh.tx, ty: S.sh.ty, tz: S.sh.tz, fov: S.sh.fov } : null,
      cast: S.cast.map((a) => ({ id: a.id, x: a.x, z: a.z, h: a.h, mx: a.mx, mz: a.mz, arrived: a.arrived, exists: a.exists, gone: a.gone, pending: !!a.pending, pend: a.pending, path: a.path, blockT: a.blockT, look: a.look, stay: a.stay })),
      cars: S.cars, ym: S.ym,
      extras: S.extras.map((e) => ({ id: e.id, x: e.x, z: e.z })),
    } : null),
  };
}
