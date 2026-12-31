// ערכת הבמה של פרקים 5–6: דמויות, קהל, שיחה עם כמה דוברים ומצלמות, דיבור לאורך הנסיעה, החזקת F, ציור, וניקוי אוטומטי בסוף השלב.
// כל מה שנוצר דרך k נמחק ב-k.dispose() (סוף השלב, כישלון, טעינה). מה שצריך להישאר — keep:true, או בתפאורה (ch56_ambient.js).
// מוסכמות: מטרים, Y למעלה, heading: קדימה = (sin h, -cos h).
import * as THREE from 'three';
import { addFx, removeFx, sceneGroup, groundY, LOOKS, headingOf, clamp, ease } from '../jobs/fx.js';
import { makePedMeshes, pedBody, putPed, PED_ATTRS, F, POSE, poseK } from '../../peds/mesh.js';
import { PED_CROWDS } from '../../../shared/ped_crowds.js';

// התפאורה עוד בשימוש: המשימה שבנתה אותה פעילה (התרחקו וחוזרים — היא חייבת להיות שם; קודם המרפאה ב-m23 נעלמה, והרופא קיבל את התרופות בשדה)
export const missionNow = (E) => { try { return (E.api('missions').active() || {}).id || ''; } catch { return ''; } };
// האיכות בפועל: ההגדרה היא בדרך כלל 'auto', ורק render יודע אם זה עכשיו low
export const isLow = (E) => { try { const R = E.api('render'); return (R.quality ? R.quality() : E.quality()) === 'low'; } catch { return false; } };
export { groundY, headingOf, clamp, ease, F, LOOKS };
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const fx = (h) => Math.sin(h), fz = (h) => -Math.cos(h);
// נקודה יחסית: at + ימינה r, קדימה f (לפי at.h)
export const rel = (at, r, f) => { const h = at.h ?? at.heading ?? 0; return { x: at.x + Math.cos(h) * r + Math.sin(h) * f, z: at.z + Math.sin(h) * r - Math.cos(h) * f, h }; };
export function rand(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const REMOTE = /בטלפון|בקשר|בשידור|מרחוק|ברדיו/;

// ---------- קהל: מאות אנשים בשתי קריאות ציור (אותה גאומטריה ואותו שיידר של הולכי הרגל). גברים, בחורים וילדים בלבד ----------
const SH = [[0.93, 0.93, 0.9], [0.9, 0.92, 0.95], [0.62, 0.72, 0.84], [0.85, 0.8, 0.7], [0.55, 0.62, 0.7], [0.75, 0.82, 0.78]];
const PT = [[0.07, 0.07, 0.09], [0.12, 0.13, 0.17], [0.2, 0.19, 0.17], [0.1, 0.12, 0.2]];
const SK = [[0.93, 0.75, 0.61], [0.95, 0.79, 0.66], [0.85, 0.65, 0.51], [0.96, 0.81, 0.69]]; // בהיר: בלילה פנים בגוון אמיתי נראות שחורות ליד חולצה לבנה
const SK_KID = [[0.98, 0.82, 0.69], [0.96, 0.78, 0.64], [0.94, 0.75, 0.6], [1, 0.85, 0.73]];
const AC = [[0.08, 0.08, 0.1], [0.1, 0.12, 0.22], [0.25, 0.1, 0.1], [0.12, 0.2, 0.14]];
const sq = (c) => c.map((v) => v * v); // sRGB → ליניארי בקירוב
export function createCrowd(E, max = 200) {
  const M = makePedMeshes(max, max, 'ch56-crowd');
  const R = E.api('render');
  const root = new THREE.Group();
  root.name = 'ch56-crowd';
  root.add(M.near, M.far);
  PED_CROWDS.add(M.near); PED_CROWDS.add(M.far); // צל מגע מתחת לרגליים
  if (R && R.add) R.add(root);
  const list = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
  const rnd = rand(max * 7919 + 13);
  let t = 0, dirty = true;
  const put = (mesh, i, a) => {
    p.set(a.x, a.y + (a.hop || 0), a.z); q.setFromAxisAngle(up, Math.PI - a.h); s.setScalar(a.k);
    m4.compose(p, q, s);
    mesh.setMatrixAt(i, m4);
    putPed(mesh.geometry.attributes, i, a.L, a.ph, a.amp, a.pose, a.yaw || 0);
  };
  const C = {
    list, root,
    // o: { x, z, y?, h, kind: 'man'|'bochur'|'kid'|'elder'|'choir', pose?: 0 עמידה|1 ישיבה|2 ידיים למעלה|4 נפנוף, umbrella?, path?: [{x,z}], speed?, loop?, onEnd?, scale? }
    add(o) {
      if (list.length >= max) return null;
      const r = rnd, kind = o.kind || (r() < 0.22 ? 'kid' : r() < 0.5 ? 'bochur' : 'man');
      const pick = (L) => sq(L[Math.floor(r() * L.length)]);
      const d = { sh: pick(SH), pt: pick(PT), sk: pick(SK), ac: pick(AC), hair: kind === 'elder' ? 0.9 : kind === 'man' ? r() * r() * 0.35 : r() * 0.05, fl: F.KIPPAH }; // hair: 0 שחור-חום … 1 לבן; אפור — רק למבוגרים
      if (kind === 'man' || kind === 'elder') d.fl = (r() < 0.6 ? F.HAT : F.KIPPAH) | (r() < 0.75 ? F.BEARD : 0) | (r() < 0.6 ? F.JACKET : 0);
      if (kind === 'bochur') { d.sh = sq(SH[0]); d.fl = (r() < 0.5 ? F.HAT : F.KIPPAH) | (r() < 0.5 ? F.JACKET : 0); }
      if (kind === 'choir') { d.sh = sq([0.97, 0.97, 0.95]); d.pt = sq([0.06, 0.07, 0.12]); d.ac = sq([0.05, 0.06, 0.12]); d.fl = F.KIPPAH | F.VEST | F.PEOT; d.pat = 5; d.hair = r() < 0.35 ? r() * 0.06 : 1.05 + r() * 0.7; d.sk = pick(SK_KID); }
      if (kind === 'kid') { d.fl |= F.PEOT | F.TUCK; d.sk = pick(SK_KID); if (r() < 0.6) d.hair = 1.05 + r() * 0.7; } // כיפה גדולה, פאות ונעליים שחורות // תלבושת אחידה: חולצה לבנה, אפודה כחולה ועניבת זהב
      if (o.umbrella) d.fl |= F.UMB;
      if (o.shirt) d.sh = sq(o.shirt);
      // בגד עליון בצבע המכנסיים (חליפה)
      d.ct = kind === 'choir' ? sq([0.09, 0.24, 0.54]) : d.pt; d.style = (d.fl & F.JACKET) && r() < 0.4 ? 1 : 0;
      const k0 = kind === 'kid' ? 0.64 + r() * 0.16 : kind === 'choir' ? 0.72 + r() * 0.12 : 0.97 + r() * 0.08;
      const a = { x: o.x, z: o.z, y: Number.isFinite(o.y) ? o.y : groundY(E, o.x, o.z), fy: Number.isFinite(o.y), h: o.h || 0, k: o.scale || k0, kind, d, ph: r() * 6.28, amp: 0, pose: o.pose || 0, base: o.pose || 0, yaw: 0, off: r() * 6.28, path: o.path || null, pi: 0, speed: o.speed || 1.3, loop: !!o.loop, onEnd: o.onEnd || null, cheerK: 0.35 + r() * 0.65, sty: r(), gone: false };
      // הגוף (רוחב, ראש, רגליים) — חובה בשיידר של הולכי הרגל: בלעדיו הדמות מצוירת מתוחה ובלי ראש
      a.L = pedBody({ kind: kind === 'elder' ? 'old' : kind === 'choir' ? 'kid' : kind, h: a.k * 1.765, shirt: d.sh, pants: d.pt, skin: d.sk, hair: d.hair, acc: d.ac, flags: d.fl, coat: d.ct, style: d.style, pat: d.pat });
      list.push(a); dirty = true;
      return a;
    },
    remove(a) { const i = list.indexOf(a); if (i >= 0) { list.splice(i, 1); dirty = true; } },
    clear() { list.length = 0; dirty = true; },
    walk(a, path, o = {}) { a.path = path; a.pi = 0; a.speed = o.speed || a.speed; a.loop = !!o.loop; a.onEnd = o.onEnd || null; },
    // רמת התלהבות 0..1 (נפנופים, ידיים למעלה, קפיצות ילדים) · face — לאן מסתכלים {x,z}
    // party: { b — הפעימה, sway, clap — איזה חלק מהקהל (0..1) מניף ידיים / מוחא כפיים, hop } — הופעה חיה (ch56_show.js)
    party: null,
    cheer: 0, face: null, sing(v) { M.material.userData.sing.value = v; }, glow(v) { M.material.userData.glow.value = v; },
    tick(dt) {
      t += dt;
      for (let i = list.length - 1; i >= 0; i--) {
        const a = list[i];
        if (a.path) {
          const w = a.path[a.pi];
          const dx = w.x - a.x, dz = w.z - a.z, L = Math.hypot(dx, dz);
          if (L < 0.35) { a.pi++; if (a.pi >= a.path.length) { if (a.loop) a.pi = 0; else { const f = a.onEnd; a.path = null; a.amp = 0; if (f === 'remove') { C.remove(a); continue; } if (typeof f === 'function') f(a); } } }
          else {
            const v = Math.min(L, a.speed * dt), h = headingOf(dx, dz);
            a.h += wrap(h - a.h) * Math.min(1, dt * 6);
            a.x += (dx / L) * v; a.z += (dz / L) * v;
            if (!a.fy) a.y = groundY(E, a.x, a.z);
            a.ph += dt * a.speed * 3.9; a.amp = Math.min(1.5, 0.55 + a.speed * 0.35); a.pose = 0; a.hop = 0;
          }
          continue;
        }
        const ch = clamp(C.cheer * a.cheerK * 1.5 + 0.35 * Math.sin(t * 0.7 + a.off) * C.cheer, 0, 1);
        a.ph += dt * (1 + ch * 2);
        if (a.base === 1) a.pose = 1; else {
          // כל אחד שמח אחרת: שתי ידיים למעלה, נפנוף, מחיאות כפיים (הידיים קדימה, בקצב), או סתם עומד ומסתכל — ומתחלף כל כמה שניות
          const w = (a.sty + Math.floor(t * 0.35 + a.off) * 0.381) % 1;
          a.pose = ch < 0.4 ? a.base : w < 0.2 ? (ch > 0.65 ? 2 : 4) : w < 0.5 ? 4 : w < 0.82 ? (Math.sin(t * 11 + a.off) > -0.2 ? 3 : 0) : a.base;
        }
        const Y = C.party;
        if (Y && a.base !== 1 && a.kind !== 'choir') {
          // כל אחד מצטרף בזמן שלו, ולא כולם: מי שסטייתו מתחת לחלק המבוקש. המעבר רך (jk)
          const on = a.sty < Y.sway ? POSE.SWAY : a.sty > 1 - Y.clap ? POSE.CLAP : 0;
          if (on === a.jp || !on) a.jk = Math.max(0, Math.min(1, (a.jk || 0) + (on ? dt * 1.6 : -dt * 1.6))); else { a.jk = Math.max(0, (a.jk || 0) - dt * 3); if (!a.jk) a.jp = on; }
          if (a.jk > 0 && a.jp) { a.pose = poseK(a.jp, a.jk); a.ph = a.jp === POSE.SWAY ? Y.b * 1.5708 + a.off * 0.07 : Y.b * 1.5708 + (a.off - 3.1) * 0.05; }
          if (Y.hop && (a.kind === 'kid' || a.cheerK > 0.7)) { a.hop = Math.abs(Math.sin(Y.b * 3.1416 + a.off * 0.1)) * 0.13 * Y.hop; continue; }
        }
        a.hop = ch > 0.6 && (a.kind === 'kid' || a.cheerK > 0.8) ? Math.abs(Math.sin(t * 6 + a.off)) * 0.16 * ch : 0;
        const f = a.face || C.face;
        if (f) { const d = wrap(headingOf(f.x - a.x, f.z - a.z) - a.h); if (Math.abs(d) > 1.1 && a.base !== 1) a.h += d * Math.min(1, dt * 2); a.yaw = clamp(-d, -1.1, 1.1); }
      }
    },
    frame() {
      const cam = R && R.camera ? R.camera() : null;
      const cx = cam ? cam.position.x : 0, cz = cam ? cam.position.z : 0;
      let n = 0, f = 0; const NR = isLow(E) ? 12 * 12 : 24 * 24; // הפירוט המלא — רוב העלות של קהל גדול
      for (const a of list) { const d2 = (a.x - cx) ** 2 + (a.z - cz) ** 2; if (d2 > 260 * 260) continue; if (d2 < NR) put(M.near, n++, a); else put(M.far, f++, a); }
      for (const [mesh, c] of [[M.near, n], [M.far, f]]) {
        mesh.count = c; mesh.visible = c > 0;
        if (!c) continue;
        mesh.instanceMatrix.needsUpdate = true;
        for (const k of PED_ATTRS) mesh.geometry.attributes[k].needsUpdate = true;
      }
      const tod = E.tod ? E.tod() : 12;
      if (C.autoGlow !== false) M.material.userData.glow.value = tod < 6 || tod > 19 ? 0.32 : tod > 17.5 ? 0.14 : 0;
      dirty = false;
    },
    dispose() { PED_CROWDS.delete(M.near); PED_CROWDS.delete(M.far); if (R && R.remove) R.remove(root); M.near.geometry.dispose(); M.far.geometry.dispose(); M.material.dispose(); list.length = 0; },
  };
  void dirty;
  return C;
}

// ---------- מה שנשאר בעולם אחרי השלב (k.linger): המים, הפנסים והאנשים לא נעלמים מול העיניים ----------
// נמחק רק כשהשחקן רחוק מ-at יותר מ-R, כשבונים שם מחדש את אותו מקום (k.unlinger), או באיפוס (clearLingers)
const LEFT = new Map(); // id → { at, R, data, gone() }
export const lingering = (id) => LEFT.get(id) || null;
export function tickLingers(dt) { for (const L of [...LEFT.values()]) L.step(dt); } // מ-ambient, בכל צעד
export function clearLingers() { for (const L of [...LEFT.values()]) L.gone(); }

// ---------- הערכה לשלב ----------
export function createKit(M, s, st, E) {
  const N = (() => { try { const n = E.api('npc'); return n && typeof n.get === 'function' ? n : null; } catch { return null; } })();
  const P = E.api('player'), V = E.api('vehicles');
  const offs = [], late = [], ticks = [], frames = [];
  let stayOn = null; // { id, at, R, data, tick } — k.linger
  const again = new Map();
  const npcs = new Map(); // id → {keep}
  const vids = new Set();
  const timers = [];
  let group = null, crowd = null, lockN = 0, cine = false, t = 0, clr = 0, dead = false, talk = null, locked = false, yl = null, wf = null, fxo = null;
  const k = {
    M, s, st, E, N, P, V, THREE,
    get t() { return t; },
    get dead() { return dead; },
    pos: () => E.pos(),
    poi: (id) => E.api('world').poi(id),
    place: (spec, mode) => E.place(spec, mode),
    ground: (x, z) => groundY(E, x, z),
    // קבוצה בסצנה — כל מה שנכנס אליה נמחק בסוף השלב
    group() { if (!group) { group = sceneGroup(E, 'stage-' + s.stage); } return group; },
    add(o) { k.group().add(o); return o; },
    crowd(max) { if (!crowd) { crowd = createCrowd(E, max || 160); k.onFrame(() => crowd.frame()); ticks.push((dt) => crowd.tick(dt)); late.push(() => crowd.dispose()); } return crowd; },
    onTick(f) { ticks.push(f); return f; },
    onFrame(f) { frames.push(f); if (!fxo) { fxo = addFx({ frame: (dt) => { for (const g of frames) g(dt, t); } }); } return f; },
    onDispose(f) { offs.push(f); },
    // onGone — כמו onDispose, אבל בבמה שהתבקשה להישאר (linger) נקרא רק כשהיא נעלמת באמת
    onGone(f) { late.push(f); },
    // להשאיר את כל מה שבנינו (קבוצה, קהל, דמויות npc) עד שהשחקן מתרחק R מטרים מ-at. o.tick(dt, שניות) — מה ממשיך לזוז · o.data — למי שבונה שם אחר כך
    linger(id, at, R = 190, o = {}) { stayOn = { id, at, R, ...o }; },
    unlinger(id) { const L = LEFT.get(id); if (L) L.gone(); },
    lingering,
    after(sec, f) { const o = { at: t + sec, f }; timers.push(o); return o; },
    // נסיעה דחופה: עומדים מאחורי רכב שלא זז יותר מ-3 שנ' — מפנים לנו דרך (כמו הסירנה של אלון ב-m26). text — פעם אחת. ok() — רק כשזה נכון עכשיו
    makeWay(text, ok) {
      let still = 0, told = false;
      ticks.push((dt) => {
        const p = E.pos();
        if (!p.vid || (ok && !ok())) { still = 0; return; }
        still = p.kmh < 5 ? still + dt : Math.max(0, still - dt * 2);
        if (still < 3) return;
        still = -4;
        const q = rel({ x: p.x, z: p.z, h: p.heading }, 0, 9); let n = 0;
        try { n = E.api('traffic').clearArea(q.x, q.z, 9); } catch { /* */ }
        if (n > 0 && text && !told) { told = true; E.notify(text, { kind: 'ok' }); }
      });
    },
    // הגיעו ברגל (או שהרכב נעלם), והמטען כבר ביד — בלי רכב בסביבה אין לאן להעמיס. ok() — מתי זה חשוב. text — מי הביא אותו
    needCar(at, text, ok) {
      let n = 0;
      ticks.push(() => {
        if (++n % 60 || !ok()) return;
        const p = E.pos(); if (p.vid) return;
        if (V.nearest(p.x, p.z, 45, (v) => v.kind !== 'boat' && !(V.spec(v.type) || {}).form && v.driver !== 'ai' && !(E.isTrafficAi && E.isTrafficAi(v.id)))) return;
        const sp = E.shoulder(at, 0.3); if (!sp) return;
        if (V.spawn('oldpickup', { x: sp.x, z: sp.z, heading: sp.heading }, { driver: 'none' })) { k.note(text); k.dirty(); }
      });
    },
    every(sec, f) { let n = t + sec; ticks.push(() => { if (t >= n) { n = t + sec; f(); } }); },

    // ---- דמויות ----
    // look: שם מ-LOOKS (man / youth / child / elder / worker / medic / driver) או מראה מלא — לדמות שאינה בסיפור. נשים: לעולם לא
    npc(id, at, o = {}) {
      if (!N || !at) return null;
      if (id === 'rivi' || id === 'chani' || id === 'esti' || id === 'malki') return null;
      const lk = typeof o.look === 'string' ? LOOKS[o.look] : o.look;
      const g = N.get(id);
      if (!g || o.force !== false) N.spawn(id, { x: at.x, z: at.z, y: at.y, heading: at.h ?? at.heading ?? 0, look: lk, state: o.state });
      npcs.set(id, { keep: !!o.keep, at: { x: at.x, z: at.z, y: at.y, heading: at.h ?? at.heading ?? 0 }, look: lk });
      return N.get(id);
    },
    ashore, // לפני שמחשבים צילום לפי המקום של הדמות
    keep(id) { const n = npcs.get(id); if (n) n.keep = true; },
    gone(id) { npcs.delete(id); if (N) N.despawn(id); },
    get: (id) => (N ? N.get(id) : null),
    // הליכה במסלול (קווים ישרים), עם פונקציה בסוף
    walk(id, path, o = {}) {
      const pts = Array.isArray(path) ? path.slice() : [path];
      const w = { id, pts, done: false, t: 0 };
      const go = () => { const p = w.pts[0]; if (p) N.walkTo(id, p.x, p.z); };
      if (!N || !N.get(id)) { w.done = true; if (o.then) o.then(); return w; }
      go();
      if (o.again) again.set(id, w);
      const f = () => {
        if (w.done) return;
        if (o.again && again.get(id) !== w) { w.done = true; return; } // הליכה חדשה של אותה דמות מחליפה את הקודמת
        const g = N.get(id);
        if (!g) { w.done = true; if (o.then) o.then(); return; }
        const p = w.pts[0];
        w.t += 1 / 60;
        // again: מי שנעצר באמצע (פנה לדבר) ממשיך אל המקום שלו, ולא נשאר לעמוד בדרך
        if (o.again && p && g.state !== 'walk' && w.t > 0.5 && dist(g, p) > 0.6 && (w.n = (w.n || 0) + 1) < 40) { w.t = 0; go(); return; }
        if (!p || dist(g, p) < 0.4 || (g.state !== 'walk' && w.t > 0.5)) { w.pts.shift(); w.t = 0; if (w.pts.length) go(); else { w.done = true; if (Number.isFinite(o.h)) N.spawn(id, { x: g.x, z: g.z, y: g.y, heading: o.h }); if (o.then) o.then(); } }
      };
      ticks.push(f);
      return w;
    },
    // פעולה (F) בתוך מבנה, עד סוף השלב. הכישלון לא מוציא מהמבנה: בלי ההסרה, "נסה שוב" (או F אחרי הכישלון) הפעיל את הפעולה
    // של הניסיון הקודם — יוסף ננעל, הקולנוע נפתח, והמשימה עמדה במקום (m25.s4)
    roomAction(R, a) { R.removeAction(a.id); offs.push(() => { try { R.removeAction(a.id); } catch { /* המבנה כבר נסגר */ } }); return R.addAction({ ...a, when: () => !dead && (!a.when || a.when()) }); },
    look(id, at) { if (N && at) N.lookAt(id, at.x, at.y ?? null, at.z); },

    // ---- רכבים ----
    car(role, pose, o = {}) { const vid = E.spawnNpc(M, role, { ...pose, heading: pose.heading ?? pose.h ?? 0 }, { driver: o.driver || 'none', color: o.color }); if (vid) vids.add(vid); return vid; },
    vehicle: (vid) => E.vehicle(vid),

    // ---- שליטה, מצלמה, הודעות ----
    // st.stgLock — מונה התקדמות לשומר השליטה (player/rescue.js): נעילה מכוונת לא משתחררת אחרי 6 שנ'; 90 שנ' בלי שורה חדשה — כן
    lock(on) { if (locked === !!on || (dead && on)) return; locked = !!on; st.stgLock = on ? (lockN += 1) : 0; P.setControlEnabled(!on); },
    // רצף ארוך בלי דיבור (הסיום, זיקוקים): לקרוא מדי פעם כדי לומר "הבמה חיה"
    alive() { if (locked) st.stgLock = (lockN += 1); },
    // מצב קולנוע: פסים שחורים, בלי מד מהירות, מפה וכרטיס המשימה (ui.cine); המשחק ממשיך לרוץ, הכתוביות נשארות, F מדלג.
    // (לא core 'cutscene' — הוא עוצר את הסימולציה). שיחה (dialogue) מפעילה לבד
    cinema(on) {
      if (dead && on) return;
      if (cine === !!on && !(on && E.api('ui').isCine?.() === false)) return; // השומר (player/rescue.js) יכול לסגור קולנוע שנשכח — הסצנה הבאה פותחת אותו שוב
      cine = !!on;
      try { const U = E.api('ui'); if (U.cine) U.cine(cine); } catch { /* */ }
    },
    // המצלמה: {x,y,z, lx,ly,lz, fov, sec, hold}
    cam(c) { if (!c) { P.cameraCut(null); return; } P.cameraCut({ x: c.x, y: c.y, z: c.z, lx: c.lx, ly: c.ly, lz: c.lz, fov: c.fov || 48, duration: c.sec || 3, then: c.hold ? 'hold' : 'back' }); },
    // תנועת מצלמה חלקה בין שני צילומים (מתעדכנת בכל צעד)
    dolly(a, b, sec, then) {
      let u = 0; const mix = (x, y, e) => x + (y - x) * e;
      const f = (dt) => { if (u >= 1) return; u = Math.min(1, u + dt / sec); const e = ease(u), c = {}; for (const q of ['x', 'y', 'z', 'lx', 'ly', 'lz']) c[q] = mix(a[q], b[q], e); c.fov = mix(a.fov || 48, b.fov || a.fov || 48, e); P.cameraCut({ ...c, duration: 1, then: 'hold' }); if (u >= 1 && then) then(); };
      ticks.push(f); f(0);
      return { stop() { u = 1; } };
    },
    note: (text, o) => E.notify(text, { kind: 'ok', ...o }),
    warn: (text) => E.notify(text, { kind: 'warn', urgent: true }),
    dirty: () => E.stepChanged(M),
    pose(kind, o) { if (P.setAction) P.setAction(kind, o || {}); st._kitPose = !!kind; },
    // תאורת מילוי עדינה ליוסף בצילומי לילה (לדמויות יש מילוי משלהן, לו אין): פליטה קבועה בחומרים שלו, מוחזרת בסוף השלב
    lightYosef(on = true) {
      if (!yl && on) {
        const sc = k.group().parent, root = sc && sc.getObjectByName('yosef-root'), mats = new Set();
        if (root) root.traverse((o) => { if (o.isSkinnedMesh || o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && m.emissive && m.vertexColors) mats.add(m); });
        yl = [...mats].map((m) => ({ m, c: m.emissive.clone(), i: m.emissiveIntensity }));
        offs.push(() => k.lightYosef(false));
      }
      for (const q of yl || []) { if (on) { q.m.emissive.setRGB(0.011, 0.009, 0.007); q.m.emissiveIntensity = 1; } else { q.m.emissive.copy(q.c); q.m.emissiveIntensity = q.i; } }
      if (!on) yl = null;
    },
    // אור חם של מנורה על הפנים של הדמויות (npc): פליטה קטנה בחומרים המשותפים שלהן, בלי אור בסצנה ובלי קומפילציה. מתאפס בסוף השלב
    warmFaces(on = true) {
      if (!wf && on) {
        const sc = k.group().parent, root = sc && sc.getObjectByName('npc'), mats = new Set();
        if (root) root.traverse((o) => { for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && m.emissive && /^npc-/.test(m.name)) mats.add(m); });
        if (!mats.size) return;
        wf = [...mats]; offs.push(() => k.warmFaces(false));
      }
      for (const m of wf || []) m.emissive.setRGB(...(on ? (m.name === 'npc-skin' ? [0.045, 0.024, 0.011] : [0.008, 0.005, 0.003]) : [0, 0, 0]));
      if (!on) wf = null;
    },
    sound(id) { try { E.play(id); } catch { /* */ } },

    // ---- דיבור ----
    // שורות בלי צילום (רדיו, טלפון, ליד) — התור הרגיל
    say(lines, kind = 'radio', then) { E.say(M, { kind, lines }, then); },
    busy: () => E.busy(M),
    // הדיבור לאורך הדרך — לא כאן: data/story/road.json (ch1_road.js), מקור אחד לכל שלב
    // שיחה בתמונה עם כמה דוברים: cast — דמויות שכבר הועמדו (k.npc). מי שמדבר זז, כולם מסתכלים עליו, והמצלמה עוברת אליו.
    // shots: { '<מזהה שורה>': {x,y,z,lx,ly,lz,fov} | 'wide' | 'yosef' | 'close' (תקריב על הדובר) | 'hold' } · onLine(id, who) · wide: צילום כללי · lock (ברירת מחדל true)
    // נגמר: then(). F מדלג על שורה (המנוע)
    dialogue(lines, o = {}) {
      ashore(lines);
      const c = { lines, o, done: false, who: null, i: -1 };
      talk = c;
      if (o.lock !== false) k.lock(true);
      const own = o.lock !== false && o.cam !== false && o.cine !== false && !cine; // רצף שכבר בקולנוע — הבמה מכבה בעצמה
      if (own) k.cinema(true);
      E.say(M, { kind: o.kind || 'scene', lines, npc: false }, () => { c.done = true; if (talk === c) endTalk(); if (own && !o.holdCam) k.cinema(false); if (o.lock !== false) k.lock(false); if (o.cam !== false && !o.holdCam) P.cameraCut(null); if (o.then) o.then(); });
      return c;
    },
    // החזקת F: holdF({ at:{x,z}, r, sec, label, pose, onProgress(k), onDone }) — מחזיר עצם עם tick פנימי; objective() ו-near() לשימוש הבמה
    holdF(o) {
      const h = { k: 0, on: false, done: false, near: () => dist(E.pos(), o.at) <= (o.r || 2.4) && !E.pos().vid, press() { if (h.done || !h.near()) return false; h.on = true; h.auto = !E.actionDown(); k.pose(o.pose || 'work'); k.lock(true); return true; }, objective: () => (h.done ? undefined : !h.near() ? undefined : h.on ? `${o.label}… ${Math.round(h.k * 100)}%` : `F — החזק: ${o.label}`) };
      ticks.push((dt) => {
        if (!h.on || h.done) return;
        if (!h.auto && !E.actionDown()) { h.on = false; k.pose(null); k.lock(false); k.dirty(); return; }
        h.k = Math.min(1, h.k + dt / (o.sec || 3));
        if (o.onProgress) o.onProgress(h.k);
        if (h.k >= 1) { h.done = true; h.on = false; k.pose(null); k.lock(false); if (o.onDone) o.onDone(); k.dirty(); }
      });
      return h;
    },

    // ---- פנימי (stage.js) ----
    tick(dt) {
      t += dt;
      for (let i = 0; i < timers.length; i++) if (t >= timers[i].at) { const f = timers.splice(i--, 1)[0].f; f(); if (dead) return; }
      for (const f of ticks.slice()) { f(dt); if (dead) return; }
      if (locked && t > clr) { clr = t + 0.2; clearPeds(); }
      // שורה שעוד לא הוקלטה (כתובית בלבד): אין לה audio:voice-start — לוקחים אותה מהתור, כדי שהמצלמה והדמויות יגיבו גם אליה
      if (talk) { const c = E.speaking && E.speaking(); if (c && c.id !== talk.seen) { talk.seen = c.id; const i = talk.lines.findIndex((l) => l.id === c.id); if (i > talk.i) onLine(talk.lines[i], i); } }
      if (talk && talk.who && N) shootTick();
    },
    event(type, e) {
      if (!talk || !e) return;
      if (type === 'audio:voice-start') { const i = talk.lines.findIndex((l) => l.id === e.lineId); if (i >= 0 && i !== talk.i) onLine(talk.lines[i], i); }
      if (type === 'audio:voice-end' && talk.who && N && N.get(talk.who)) N.talk(talk.who, false);
    },
    dispose() {
      if (dead) return;
      dead = true;
      const S = stayOn && dist(E.pos(), stayOn.at) < stayOn.R ? stayOn : null;
      if (fxo) removeFx(fxo);
      if (talk) endTalk();
      k.cinema(false);
      if (locked) { locked = false; st.stgLock = 0; P.setControlEnabled(true); }
      try { P.cameraCut(null); } catch { /* */ }
      if (st._kitPose && P.setAction) P.setAction(null, {});
      for (const f of offs.splice(0)) { try { f(); } catch { /* */ } }
      const g0 = group; group = null;
      const wipe = () => {
        for (const f of late.splice(0)) { try { f(); } catch { /* */ } }
        if (g0) { g0.traverse((o) => { if (o.userData.free && o.geometry) o.geometry.dispose(); if (o.userData.free && o.material) o.material.dispose(); }); g0.userData.dispose(); }
      };
      const mine = [...npcs].filter(([, n]) => !n.keep).map(([id]) => id);
      if (!S) { wipe(); if (N) for (const id of mine) N.despawn(id); return; }
      if (LEFT.has(S.id)) LEFT.get(S.id).gone();
      let t1 = 0;
      const fr = addFx({ frame: (dt) => { for (const f of frames) { try { f(dt, t); } catch { /* */ } } } });
      const L = { ...S, step(dt) {
        t += dt; t1 += dt;
        if (crowd) crowd.tick(dt);
        if (S.tick) { try { S.tick(dt, t1); } catch { /* */ } }
        if (dist(E.pos(), S.at) > S.R) L.gone();
      }, gone() {
        if (LEFT.get(S.id) !== L) return;
        LEFT.delete(S.id); removeFx(fr); wipe();
        const p = E.pos(); if (N) for (const id of mine) { const n = N.get(id); if (n && dist(n, p) > 60) N.despawn(id); } // מי שכבר הלך עם השחקן — לא שלנו
      } };
      LEFT.set(S.id, L);
    },
  };
  function endTalk() { const c = talk; talk = null; if (P.gaze) P.gaze(null); if (c && c.who && N && N.get(c.who)) N.talk(c.who, false); }
  function headAt(who) {
    if (who === 'yosef') { const p = E.pos(); return { x: p.x, y: (p.y || groundY(E, p.x, p.z)) + 1.62, z: p.z, h: p.heading }; }
    const g = N && N.get(who);
    return g ? { x: g.x, y: g.y + (g.state === 'sit' ? 1.2 : 1.6), z: g.z, h: g.heading } : null;
  }
  function onLine(l, i) {
    const c = talk, prev = c.who;
    k.alive();
    const remote = REMOTE.test(String(l.note || ''));
    const who = !remote && (l.char === 'yosef' || (N && N.get(l.char))) ? l.char : c.o.alias && c.o.alias[l.char] ? c.o.alias[l.char] : null;
    if (prev && prev !== 'yosef' && N && N.get(prev)) N.talk(prev, false);
    c.i = i; c.last = c.who || c.last; c.who = who;
    if (who && who !== 'yosef' && N) N.talk(who, true);
    const hd = who && headAt(who);
    if (hd && N) for (const id of npcs.keys()) if (id !== who && N.get(id)) N.lookAt(id, hd.x, hd.y, hd.z);
    if (who && who !== 'yosef') { const y = headAt(c.last && c.last !== who ? c.last : 'yosef') || headAt('yosef'); N.lookAt(who, y.x, y.y, y.z); }
    // יוסף מסתובב אל מי שמדבר, וכשהוא מדבר — אל מי שדיבר לפניו (קודם עמד כמו שהוצב, ודיבר לפעמים עם הגב למצלמה)
    if (hd && locked && P.gaze && !E.pos().vid && !(P.puppetOn && P.puppetOn())) { const q = who === 'yosef' ? headAt(c.last && c.last !== who ? c.last : [...npcs.keys()][0]) : hd; if (q && Math.hypot(q.x - E.pos().x, q.z - E.pos().z) > 0.4) P.gaze(q.x, q.y, q.z); }
    if (c.o.onLine) c.o.onLine(l.id, who, i);
    if (c.o.cam === false) return;
    const sh = c.o.shots && c.o.shots[l.id];
    if (sh === 'hold') return;
    if (sh === 'close' && who) { closeUp(who, c); return; } // גם בשורה הראשונה, שבדרך כלל כללית
    if (sh && typeof sh === 'object') { P.cameraCut({ fov: 44, ...sh, duration: 3, then: 'hold' }); return; }
    if (sh === 'wide' || !who || (i === 0 && c.o.wide)) { if (c.o.wide) P.cameraCut({ fov: 46, ...c.o.wide, duration: 3, then: 'hold' }); return; }
    closeUp(sh === 'yosef' ? 'yosef' : who, c);
  }
  // גובה העיניים של הדמות כמו שהיא מצוירת (עצם הראש): ברחבת המוסך ועל מדרכה הציור גבוה מקרקע המשחק, והמסגרת חתכה את הכיפה
  function eyeOf(who) {
    const sc = k.group().parent, g = sc && sc.getObjectByName(who === 'yosef' ? 'yosef-root' : 'npc-' + who); let b = null;
    if (g) g.traverse((o) => { if (!b && o.isBone && o.name === 'head') b = o; });
    if (!b) return null;
    b.updateWorldMatrix(true, false);
    const y = b.matrixWorld.elements[13] + 0.09, h = headAt(who);
    return h && Math.abs(y - h.y) < 0.7 ? y : null;
  }
  // תקריב על הדובר, מעל הכתף של מי שהוא מביט בו (הדובר הקודם, ואם אין — יוסף); הצד — לפי הצילום הכללי (לא חוצים את הקו).
  // מישהו עומד באמצע או צמוד לעדשה — זווית אחרת, ורק אם אין ברירה הצד השני
  function closeUp(who, c) {
    const a = headAt(who);
    if (!a) return;
    const other = c.last && c.last !== who ? c.last : who === 'yosef' ? [...npcs.keys()][0] : 'yosef';
    const o = headAt(other) || { x: a.x + fx(a.h), z: a.z + fz(a.h), y: a.y };
    a.y = eyeOf(who) ?? a.y + 0.07;
    let dx = o.x - a.x, dz = o.z - a.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    const w = c.o.wide, side = w && ((w.x - a.x) * -dz + (w.z - a.z) * dx) < 0 ? -1 : 1;
    const heads = ['yosef', ...npcs.keys()].filter((id) => id !== who).map(headAt).filter(Boolean);
    let best = null, bs = 1e9;
    for (const [D, off, cost] of [[1.75, 0.62, 0], [1.6, 0.95, 0.5], [1.4, 1.25, 1], [1.95, 0.35, 1.2], [1.75, -0.62, 2], [1.5, -1.1, 2.4]]) {
      const x = a.x + dx * D - dz * off * side, z = a.z + dz * D + dx * off * side, vx = a.x - x, vz = a.z - z, F = Math.hypot(vx, vz) || 1; let s = cost;
      for (const h of heads) {
        const hx = h.x - x, hz = h.z - z, k = (hx * vx + hz * vz) / F, side2 = Math.abs(hx * vz - hz * vx) / F;
        if (k > 0.1 && k < F - 0.3 && side2 < 0.32) s += 8; else if (Math.hypot(hx, hz) < 0.55 && k > -0.1) s += 5;
      }
      const g = groundY(E, x, z); if (Number.isFinite(g) && a.y < g + 0.4) s += 6;
      try { const r = E.api('city').raycast({ x: a.x, y: a.y, z: a.z }, { x: -vx / F, y: 0, z: -vz / F }, F); if (r && r.point) s += 7; } catch { /* */ }
      if (s < bs - 0.01) { bs = s; best = { x, z }; }
    }
    P.cameraCut({ x: best.x, y: a.y + 0.05, z: best.z, lx: a.x, ly: a.y - 0.1, lz: a.z, fov: 38, duration: 3, then: 'hold' });
  }
  // יוני "החבר לדרך" לפעמים חוזר לרכב רגע לפני הצילום, ואז רואים אותו מדבר דרך השמשה. מי שהבמה העמידה ומדבר עכשיו — עומד במקומו
  function ashore(lines) {
    if (!N || !N.riding || E.pos().vid) return;
    for (const id of new Set(lines.map((l) => l.char))) { const q = npcs.get(id); if (q && q.at && N.riding(id)) { if (N.unride) N.unride(id); N.spawn(id, { ...q.at, look: q.look }); } }
  }
  function shootTick() { /* מקום להרחבה: תנועת מצלמה עדינה */ }
  // עוברי אורח לא נכנסים לשיחה: לא בין המצלמה לדובר ולא אל תוך השולחן (הקהל של הבמה — k.crowd — לא מושפע)
  function clearPeds() { const p = E.pos(); try { E.api('peds').keepClear(p.x, p.z, 7, 0.6); } catch { /* */ } }
  return k;
}
