// ערכת הבימוי של משימות המוסך g2–g5 (מכונה 60): מצלמה, סצנה עם כמה דמויות, כלי רכב של טורבו עם הלוגו, שיירה, ציור זול
// (גאומטריה אחת לכל קבוצה, חומר משותף אחד), קהל, וניקוי. סוגי השלבים עצמם — ch7_garage.js.
// כללים: הכול לפי זמן המשחק (dt); מה שנוצר נמחק — של שלב ב-exit, של משימה כשהיא נגמרת ויוסף התרחק; בלי אורות חיים ובלי קובצי תמונה.
import * as THREE from 'three';
import { REAL } from './real.js';
import { ACTIONS } from '../../../core/input.js';
import { addFx, removeFx, LOOKS } from '../jobs/fx.js';
import { makePedMeshes, PED_ATTRS, F } from '../../peds/mesh.js';
import { makeLook, pedAttrs } from '../../peds/sim.js';

export { REAL, LOOKS };
export const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
export const fwdX = (h) => Math.sin(h), fwdZ = (h) => -Math.cos(h);
export const headingOf = (dx, dz) => Math.atan2(dx, -dz);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const KEY = (a = 'action') => ((ACTIONS[a] && ACTIONS[a][0]) || 'KeyF').replace(/^Key/, '');
// נקודה יחסית: at + ימינה r, קדימה f (לפי at.h)
export const rel = (at, r, f) => { const h = at.h || 0; return { x: at.x + Math.cos(h) * r + Math.sin(h) * f, z: at.z + Math.sin(h) * r - Math.cos(h) * f, h }; };
export const gy = (E, x, z) => REAL.groundY(E, x, z);
export const P = (E) => E.api('player');
export const V = (E) => E.api('vehicles');
export const N = (E) => REAL.npcOf(E);
export const quiet = (f) => { try { return f(); } catch { return undefined; } };
export const sfx = (E, id, volume = 0.7) => quiet(() => E.api('audio').play(id, { volume }));
export const lock = (E, on) => { const p = P(E); if (p && p.setControlEnabled) p.setControlEnabled(!on); };
export const face = (E, x, z) => { const p = E.pos(); if (!p.vid) quiet(() => P(E).teleport(p.x, p.z, headingOf(x - p.x, z - p.z))); };
// המסך הנקי של קטע מצולם (פסים שחורים, בלי המונים) — רק תצוגה
export function cine(on) {
  const r = typeof document !== 'undefined' && document.querySelector('.tcui'); if (!r) return;
  if (on && !r.dataset.ch7) { r.dataset.ch7 = '1'; r.addEventListener('tc-scene-off', () => cine(false)); }
  // תפריט של מקום שנשאר פתוח (F ליד המוסך) נסגר: קודם הוא הוסתר בסרטון, וחזר אחריו כשהוא חוסם את ההליכה
  if (on && CUR) quiet(() => { const U = CUR.E.api('ui'); if (U.isOpen() === 'phone') U.closePhone(); });
  if (on) r.dataset.hud = 'cine'; else if (r.dataset.hud === 'cine') r.dataset.hud = '';
  // הכתובית מעל הפס השחור (גם כשהממשק מוקטן), וההוראות, המקשים והטלפון לא מכסים את הסצנה
  const sub = r.querySelector('.subs'), card = r.querySelector('.helpl'), ph = r.querySelector('.phone-wrap'); if (ph) ph.style.opacity = on ? '0' : ''; if (sub) sub.style.bottom = on ? 'calc(11.5vh / var(--ui-k, 1))' : ''; if (card) { card.style.opacity = on ? '0' : ''; card.style.pointerEvents = on ? 'none' : ''; }
}
export const dip = (E, on, ms) => quiet(() => E.api('ui').fade(on, ms));

// ---------- מצלמה ----------
const CK = ['x', 'y', 'z', 'lx', 'ly', 'lz', 'fov'];
export function createCam(E) {
  let a = null, b = null, fn = null, t = 0, T = 1, on = false;
  const put = (s) => { on = true; P(E).cameraCut({ ...s, fov: s.fov || 50, duration: 1e6, then: 'hold' }); };
  const cur = () => { if (fn) return fn(t); if (!b) return a; const k = smooth(t / T), o = {}; for (const q of CK) o[q] = lerp(a[q] ?? 50, b[q] ?? a[q] ?? 50, k); return o; };
  return {
    hold(s) { a = s; b = fn = null; t = 0; put(a); },
    go(from, to, sec) { a = from || cur(); b = to; fn = null; t = 0; T = Math.max(0.05, sec); put(cur()); },
    track(f) { fn = f; a = b = null; t = 0; const s = f(0); if (s) put(s); },
    tick(dt) { if (!on) return; t += dt; if (fn || b) { const s = cur(); if (s) put(s); } },
    end() { if (!on) return; on = false; a = b = fn = null; quiet(() => P(E).cameraCut(null)); },
    on: () => on,
  };
}
// שוט במסגרת מקומית: [ימינה, גובה, קדימה, ימינה', גובה', קדימה', fov] — העין והמבט; הגבהים מעל הקרקע של at
export function shotOf(E, at, c) {
  const p = rel(at, c[0], c[2]), q = rel(at, c[3], c[5]), y = Number.isFinite(at.y) ? at.y : gy(E, at.x, at.z);
  return { x: p.x, y: y + c[1], z: p.z, lx: q.x, ly: y + c[4], lz: q.z, fov: c[6] || 50 };
}
function clearRay(E, f, s) { // כמה מהקו מהמטרה אל המצלמה פנוי (0..1)
  const dx = s.x - f.x, dy = s.y - f.y, dz = s.z - f.z, L = Math.hypot(dx, dy, dz);
  const r = L > 0.4 && quiet(() => E.api('city').raycast(f, { x: dx / L, y: dy / L, z: dz / L }, L));
  return r && r.point ? clamp(Math.hypot(r.point.x - f.x, r.point.y - f.y, r.point.z - f.z) / L) : 1;
}

// ---------- ציור זול: תיבות וגלילים בגאומטריה אחת (צבע לקודקוד), חומר אחד משותף; זוהר — חומר שני ----------
let SOLID = null, GLOW = null;
const solidMat = () => SOLID || (SOLID = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.12 }));
const glowMat = () => GLOW || (GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
const _c = new THREE.Color(), _v = new THREE.Vector3();
const FACES = [[[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]], [[1, 0, 0], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]], [[-1, 0, 0], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]], [[0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]], [[0, -1, 0], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]]];
export class Boxes {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  // תיבה: מרכז (x, z), תחתית y, רוחב w (X), גובה h, עומק d (Z), סיבוב ry; m — מטריצה חופשית במקום המיקום
  add(w, h, d, x, y, z, color, ry = 0, m = null) {
    _c.set(color); const r = _c.r, g = _c.g, b = _c.b, s = Math.sin(ry), co = Math.cos(ry);
    for (const [nn, q] of FACES) {
      const k = this.p.length / 3;
      for (const v of q) {
        let X = (v[0] * w) / 2, Y = (v[1] * h) / 2, Z = (v[2] * d) / 2;
        if (m) { _v.set(X, Y, Z).applyMatrix4(m); this.p.push(_v.x, _v.y, _v.z); } else this.p.push(x + X * co + Z * s, y + h / 2 + Y, z - X * s + Z * co);
        this.c.push(r, g, b);
        if (m) { _v.set(nn[0], nn[1], nn[2]).transformDirection(m); this.n.push(_v.x, _v.y, _v.z); } else this.n.push(nn[0] * co + nn[2] * s, nn[1], -nn[0] * s + nn[2] * co);
      }
      this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    return this;
  }
  // קורה בין שתי נקודות
  beam(ax, ay, az, bx, by, bz, t, color) {
    const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz), L = a.distanceTo(b);
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize()), new THREE.Vector3(1, 1, 1));
    return this.add(t, L, t, 0, 0, 0, color, 0, m);
  }
  mesh(glow = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    const o = new THREE.Mesh(g, glow ? glowMat() : solidMat());
    o.userData.own = [g]; if (!glow) { o.castShadow = true; o.receiveShadow = true; }
    return o;
  }
}
// לוח עם ציור (קנבס): plate(w, h, (g, W, H) => …, {glow})
export function plate(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = o.px || 512; c.height = Math.round((c.width * h) / w);
  draw(c.getContext('2d'), c.width, c.height);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: o.glow ?? 0.15, transparent: !!o.alpha, side: o.ds ? THREE.DoubleSide : THREE.FrontSide });
  const g = new THREE.PlaneGeometry(w, h), q = new THREE.Mesh(g, m);
  q.userData.own = [g, m, tex];
  return q;
}
export const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial",sans-serif';
export function txt(g, s, x, y, size, color, weight = 900, maxW = 0) { g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.font = `${weight} ${Math.round(size)}px ${FONT}`; const w = maxW ? g.measureText(s).width : 0; if (w > maxW) g.font = `${weight} ${Math.floor(size * maxW / w)}px ${FONT}`; g.fillText(s, x, y); }
export function disposeTree(o) { o.traverse((q) => { for (const d of q.userData.own || []) quiet(() => d.dispose()); }); o.removeFromParent(); }

// ---------- הלוגו על הדופן: טקסטורה אחת וחומר אחד לכל הצי ----------
export const TURBO = 0xF5B700;
let LOGO = null, MEGA = null, PANEL = null;
function logo(mega) {
  if (mega) { if (!MEGA) { const q = plate(4, 1.5, (g, W, H) => { g.fillStyle = '#12418f'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffffff'; g.fillRect(0, H * 0.86, W, H * 0.05); txt(g, 'מגה־מוטורס', W / 2, H * 0.42, H * 0.42, '#ffffff'); txt(g, 'הכי גדול. הכי חדש. הכי מגה.', W / 2, H * 0.73, H * 0.13, '#bcd4ff', 700); }, { px: 768, glow: 0.2 }); MEGA = { mat: q.material, geo: q.geometry }; } return MEGA; }
  if (LOGO) return LOGO;
  const q = plate(4, 1.2, (g, W, H) => {
    g.fillStyle = '#0d2238'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#62c8f4'; g.fillRect(0, H * 0.9, W, H * 0.1); g.fillRect(0, 0, W, H * 0.05);
    txt(g, 'צוות טורבו', W * 0.57, H * 0.4, H * 0.5, '#f5b700');
    txt(g, 'גרירה · הצלה · משלוחים', W * 0.57, H * 0.76, H * 0.17, '#ffffff', 700);
    // הסמל: ברק בתוך עיגול
    const x = W * 0.12, y = H * 0.47, r = H * 0.34; g.fillStyle = '#f5b700'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = '#0d2238'; g.beginPath(); g.moveTo(x + r * 0.25, y - r * 0.75); g.lineTo(x - r * 0.45, y + r * 0.12); g.lineTo(x - r * 0.02, y + r * 0.12); g.lineTo(x - r * 0.25, y + r * 0.75); g.lineTo(x + r * 0.45, y - r * 0.12); g.lineTo(x + r * 0.02, y - r * 0.12); g.closePath(); g.fill();
  }, { px: 768, glow: 0.28 });
  LOGO = { mat: q.material, geo: q.geometry };
  LOGO.mat.polygonOffset = true; LOGO.mat.polygonOffsetFactor = -2;
  return LOGO;
}
// איפה הלוגו בכל סוג רכב: [רוחב, גובה המרכז מעל הקרקע, z (אחורה +)]
const DECAL = { truck: [4.6, 2.35, 1.15], tow: [1.25, 1.38, -1.85], ambulance: [2.7, 1.95, 0.95], servicevan: [2.2, 1.45, 0.95], van: [2.2, 1.35, 0.6], minivan: [1.7, 0.86, 0.1], pickup: [1.7, 0.86, -0.35], taxi: [1.7, 0.74, 0.1], maint: [1.6, 1.1, 0.4] };
// mega — המשאית של מגה־מוטורס
export function putLogo(E, vid, mega = false) {
  const v = V(E).get(vid), o = v && V(E).object3d(vid);
  if (!o) return;
  // עטיפת הפרסומת שהעיר מלבישה על משאיות ומוניות (city/brands/wraps.js) — לא על רכבי הצוות
  for (const c of o.children) if (c.name === 'brands-wrap') c.visible = false;
  if (o.userData.turboLogo) return;
  o.userData.turboLogo = true;
  const sp = V(E).spec(v.type) || { w: 1.9, h: 1.5 }, d = DECAL[v.type] || [1.6, sp.h * 0.55, 0], L = logo(mega);
  // ארגז המשאית: לוח חלק על כל הדופן (מתחת ללוגו)
  if (v.type === 'truck') { if (!PANEL) PANEL = new THREE.PlaneGeometry(1, 1); const M2 = mega ? new THREE.MeshStandardMaterial({ color: 0x12418f, roughness: 0.6 }) : new THREE.MeshStandardMaterial({ color: TURBO, roughness: 0.55 }); for (const s of [1, -1]) { const m = new THREE.Mesh(PANEL, M2); m.scale.set(5.9, 2.5, 1); m.position.set(s * (sp.w / 2 + 0.025), 2.05, 1.05); m.rotation.y = (s * Math.PI) / 2; o.add(m); } const b = new THREE.Mesh(PANEL, M2); b.scale.set(2.36, 2.4, 1); b.position.set(0, 2.05, sp.len / 2 + 0.03); o.add(b); const c = new THREE.Mesh(L.geo, L.mat); c.scale.setScalar(0.54); c.position.set(0, 2.2, sp.len / 2 + 0.05); o.add(c); }
  for (const s of [1, -1]) { const m = new THREE.Mesh(L.geo, L.mat); m.scale.setScalar(d[0] / 4); m.position.set(s * (sp.w / 2 + 0.045), d[1], d[2]); m.rotation.y = (s * Math.PI) / 2; m.name = 'turbo-logo'; o.add(m); }
}

// ---------- העולם של המשימה: מה שנשאר בין השלבים (ציוד, כלי רכב, דמויות) ----------
let CUR = null;
export function world(M, E) {
  if (CUR && CUR.M !== M) CUR.dispose();
  return CUR || (CUR = makeWorld(M, E));
}
function makeWorld(M, E) {
  const root = new THREE.Group(); root.name = 'ch7';
  const R = E.api('render'); if (R && R.add) R.add(root);
  const cars = new Map(), npcs = new Set(), offs = [], last = [], frames = new Set();
  let chk = 0, over = 0, dead = false;
  // יוני "החבר לדרך" (npc.companion) — במשימות האלה הבימוי מחליט איפה הוא; בסוף הוא חוזר לעצמו
  const cmp = (c) => quiet(() => N(E).companion(c)), had = (cmp() || {}).want !== false; if (had) cmp({ with: false }); offs.push(() => { if (had) cmp({ with: true }); });
  const W = {
    M, E, root, cars, mem: {}, frames,
    onEnd(f) { offs.push(f); }, // רץ מיד כשהמשימה נגמרת או מופסקת
    onDispose(f) { last.push(f); },
    frame(f) { frames.add(f); return () => frames.delete(f); },
    // כלי רכב של טורבו (צבע ולוגו). לא נמחק עם רכבי המשימה — נעלם כשיוסף מתרחק
    car(type, pose, o = {}) {
      const vid = V(E).spawn(type, { x: pose.x, z: pose.z, heading: pose.heading ?? pose.h ?? 0 }, { driver: o.driver || 'none', color: o.plain ? o.color : type === 'ambulance' ? 0xffffff : TURBO });
      if (vid) { cars.set(vid, { type, plain: !!o.plain, x: pose.x, z: pose.z }); if (!o.plain && !type.startsWith('turbo_')) putLogo(E, vid); }
      return vid;
    },
    drop(vid) { const c = cars.get(vid), v = V(E).get(vid); cars.delete(vid); if (c && v && v.type === c.type && v.driver !== 'player' && E.pos().vid !== vid) V(E).despawn(vid); },
    npc(id, at, o = {}) { const n = N(E); if (!n || !at) return null; if (n.unride && n.get(id)) { quiet(() => n.unride(id)); quiet(() => n.follow(id, null)); } n.spawn(id, { x: at.x, z: at.z, y: at.y, heading: at.h || 0, look: typeof o.look === 'string' ? LOOKS[o.look] : o.look }); npcs.add(id); return n.get(id); },
    gone(id) { npcs.delete(id); const n = N(E); if (n) quiet(() => n.despawn(id)); },
    has: (id) => npcs.has(id),
    dispose() {
      if (dead) return; dead = true;
      W.end(); for (const f of last) quiet(f); removeFx(fx); if (CUR === W) CUR = null;
      for (const vid of [...cars.keys()]) W.drop(vid);
      for (const id of [...npcs]) W.gone(id);
      disposeTree(root); if (R && R.remove) R.remove(root);
    },
    end() { for (const f of offs.splice(0)) quiet(f); },
  };
  const fx = addFx({ frame(dt) {
    for (const f of frames) f(dt);
    if ((chk += dt) < 0.5) return;
    const step = chk; chk = 0;
    for (const [vid, c] of cars) { const v = V(E).get(vid); if (!v) { cars.delete(vid); continue; } c.x = v.x; c.z = v.z; if (!c.plain) putLogo(E, vid); }
    const a = E.api('missions').active();
    if (a && a.id === M.id) { over = 0; return; }
    // המשימה נגמרה: משחררים מצלמה ושליטה, והתפאורה נשארת עד שמתרחקים
    if (over === 0) W.end();
    over += step;
    const p = E.pos();
    for (const vid of [...cars.keys()]) { const v = V(E).get(vid); if (!v || v.driver === 'player') { cars.delete(vid); continue; } if (D(v, p) > 170 || over > 240) W.drop(vid); else if (v.driver === 'ai') V(E).setControls(vid, { brake: 1, handbrake: 1 }); }
    for (const id of [...npcs]) { const g = N(E) && N(E).get(id); if (!g || D(g, p) > 80 || over > 90) W.gone(id); }
    if (!cars.size && !npcs.size && over > 20) { let far = true; root.children.forEach((o) => { const q = o.userData.at || o.position; if (Math.hypot(q.x - p.x, q.z - p.z) < 260) far = false; }); if (far || over > 600) W.dispose(); }
  } });
  return W;
}

// ---------- רצף רגעים: [{ start, tick(dt, t), min, until, max, end }] ----------
export function createSeq(beats) {
  let i = -1, t = 0;
  const S = {
    done: false, index: () => i, t: () => t,
    tick(dt) {
      if (S.done) return true;
      if (i < 0) go(0);
      const b = beats[i]; if (!b) return (S.done = true);
      t += dt;
      if (b.tick) b.tick(dt, t);
      if (t >= (b.min ?? 0) && (!b.until || b.until(t) || (b.max && t > b.max))) go(i + 1);
      return S.done;
    },
    stop() { if (!S.done && beats[i] && beats[i].end) beats[i].end(); S.done = true; },
  };
  function go(n) { if (i >= 0 && beats[i] && beats[i].end) beats[i].end(); i = n; t = 0; if (!beats[i]) { S.done = true; return; } if (beats[i].start) beats[i].start(); }
  return S;
}

// ---------- הליכה של דמות במסלול ישר ----------
export function walk(E, id, pts, o = {}) {
  const n = N(E), g = n && n.get(id);
  if (!g) { if (o.onDone) o.onDone(); return null; }
  let x = g.x, z = g.z, h = g.heading || 0, i = 0, end = false;
  const v = o.speed || 1.35;
  n.follow(id, () => {
    let s = v / 60; // follow נקרא בכל צעד סימולציה
    while (!end && s > 0) {
      const q = pts[i], d = Math.hypot(q.x - x, q.z - z);
      if (d <= s) { x = q.x; z = q.z; s -= d; if (++i >= pts.length) { end = true; if (o.onDone) o.onDone(); } } else { h += clamp(wrap(headingOf(q.x - x, q.z - z) - h), -0.16, 0.16); x += ((q.x - x) / d) * s; z += ((q.z - z) / d) * s; s = 0; }
    }
    if (end && Number.isFinite(o.h)) h += clamp(wrap(o.h - h), -0.08, 0.08);
    return { x, z, heading: h, state: end ? 'stand' : 'walk', speed: v };
  });
  return { done: () => end, stop() { const m = N(E); if (m && m.get(id)) m.follow(id, null); } };
}

// ---------- סצנה מבוימת (השדות לפי docs/v2/story_tools.md §1) ----------
// spec: { at:{x,z,h}, cast:[{char, from:[r,f], to:[r,f], look:'yosef'|char|[r,f], as (מראה כללי), stay}], open/close:{cam,to,sec} }
// שורה: act { shot:'wide'|'two'|'over'|'close', cam:[…], to:[…], sec, look, gesture, walk:[r,f], give:true }  (cam/to — shotOf)
// לשורה בלי הקלטה אין קול — הבימוי (מצלמה, פנייה, מחוות) לא תלוי בו.
export function scene(M, E, W, spec, lines, o = {}) {
  const at = spec.at, cam = createCam(E), n = N(E), acts = new Map();
  const cast = (spec.cast || []).filter((c) => c.char !== 'yosef'), me = (spec.cast || []).find((c) => c.char === 'yosef');
  let i = -1, t = 0, talked = true, phase = 'open', holdT = 0, free = false, done = false, side = 1; // free — המקש שוחרר מאז שהסצנה התחילה (הרגע החזיקו אותו בעבודה)
  const p0 = me && me.to ? rel(at, me.to[0], me.to[1]) : null;
  const pos = (id) => { if (id === 'yosef') { const p = E.pos(); return { x: p.x, z: p.z, h: p.heading || 0 }; } if (Array.isArray(id)) return rel(at, id[0], id[1]); const g = n && n.get(id); return g ? { x: g.x, z: g.z, h: g.heading || 0 } : null; };
  const eye = (q) => ({ x: q.x, y: gy(E, q.x, q.z) + 1.52, z: q.z });
  const lookAt = (id, who) => { const q = pos(who); if (!q) return; if (id === 'yosef') face(E, q.x, q.z); else if (n) n.lookAt(id, q.x, gy(E, q.x, q.z) + 1.55, q.z); };
  function up() {
    if (p0) { const f = me.look ? pos(me.look) || rel(at, 0, 5) : rel(at, 0, 5); quiet(() => P(E).teleport(p0.x, p0.z, headingOf(f.x - p0.x, f.z - p0.z))); }
    for (const c of cast) {
      const a = c.from ? rel(at, ...c.from) : rel(at, ...(c.to || [1.5, 1])), b = rel(at, ...(c.to || c.from || [1.5, 1])), f = Array.isArray(c.look) ? rel(at, ...c.look) : p0 || pos('yosef') || at;
      const h = headingOf(f.x - b.x, f.z - b.z);
      if (!(c.keep && n && n.get(c.char))) W.npc(c.char, { ...a, h: c.from ? headingOf(b.x - a.x, b.z - a.z) : h }, { look: c.as });
      else W.npc(c.char, { x: n.get(c.char).x, z: n.get(c.char).z, h: n.get(c.char).heading });
      if (c.from || c.keep) acts.set(c.char, walk(E, c.char, [b], { h, speed: c.speed })); else quiet(() => n.follow(c.char, null));
    }
    for (const c of cast) lookAt(c.char, c.look && !Array.isArray(c.look) ? c.look : 'yosef');
  }
  // צד המצלמה: זה שבו הקו פתוח יותר
  function auto(kind, who, other) {
    const a = pos(who) || pos('yosef'), b = pos(other) || pos('yosef');
    if (kind === 'wide' || !a || !b || D(a, b) < 0.2) {
      const all = ['yosef', ...cast.map((c) => c.char)].map(pos).filter(Boolean); const cx = all.reduce((s, q) => s + q.x, 0) / all.length, cz = all.reduce((s, q) => s + q.z, 0) / all.length;
      const r = Math.max(1.4, ...all.map((q) => Math.hypot(q.x - cx, q.z - cz))), L = 2.4 + r * 1.7, y = gy(E, cx, cz), f = { x: cx, y: y + 1.35, z: cz };
      let best = null, bs = -1; for (const da of [0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, 3.1]) { const h = (at.h || 0) + da, s = { x: cx + fwdX(h) * L, y: y + 1.9, z: cz + fwdZ(h) * L }, k = clearRay(E, f, s) - Math.abs(da) * 0.02; if (k > bs + 0.02) { bs = k; best = s; } }
      return { ...best, lx: cx, ly: y + 1.2, lz: cz, fov: 46 };
    }
    const L = D(a, b), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, sx = -uz * side, sz = ux * side, ea = eye(a), eb = eye(b);
    if (kind === 'two') { const l = 1.6 + L * 1.15, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; return { x: mx + sx * l + ux * 0.5, y: ea.y + 0.05, z: mz + sz * l + uz * 0.5, lx: mx, ly: ea.y - 0.12, lz: mz, fov: 42 }; }
    if (kind === 'over' && L < 6) return { x: eb.x + ux * 0.9 + sx * 0.5, y: eb.y + 0.16, z: eb.z + uz * 0.9 + sz * 0.5, lx: ea.x, ly: ea.y - 0.06, lz: ea.z, fov: 36 };
    return { x: a.x + ux * 1.5 + sx * 0.75, y: ea.y + 0.02, z: a.z + uz * 1.5 + sz * 0.75, lx: ea.x, ly: ea.y - 0.1, lz: ea.z, fov: 40 };
  }
  function shot(sp, who, other) {
    if (sp && sp.cam) { const s = shotOf(E, at, sp.cam); if (sp.to) cam.go(s, shotOf(E, at, sp.to), sp.sec || 4); else cam.hold(s); return; }
    if (sp && sp.shot === 'stay') return;
    cam.hold(auto((sp && sp.shot) || (i % 3 === 0 ? 'two' : i % 2 ? 'over' : 'close'), who, other));
  }
  function line(k) {
    i = k; t = 0; talked = false;
    const l = lines[k], a = l.act || {}, here = l.char === 'yosef' || cast.some((c) => c.char === l.char);
    const prev = k > 0 ? lines[k - 1].char : null, other = a.look && !Array.isArray(a.look) ? a.look : l.char === 'yosef' ? (prev && prev !== 'yosef' && pos(prev) ? prev : cast[0] && cast[0].char) : 'yosef';
    if (here) {
      if (!a.look || !Array.isArray(a.look)) lookAt(l.char, other); else if (l.char === 'yosef') { const q = rel(at, ...a.look); face(E, q.x, q.z); } else if (n) { const q = rel(at, ...a.look); n.lookAt(l.char, q.x, gy(E, q.x, q.z) + 1.4, q.z); }
      for (const c of cast) if (c.char !== l.char) lookAt(c.char, l.char);
      if (l.char !== 'yosef' && other !== 'yosef' ? false : l.char !== 'yosef') lookAt('yosef', l.char);
      if (n && l.char !== 'yosef') { n.talk(l.char, true); if (a.gesture === 'point') n.point(l.char, true); else if (a.gesture === 'wave') n.wave(l.char, true); else if (a.gesture) n.gesture(l.char, a.gesture, 2.2); }
      if (a.walk && l.char !== 'yosef') acts.set(l.char, walk(E, l.char, [rel(at, ...a.walk)]));
    }
    shot(a, here ? l.char : 'yosef', here ? other : cast[0] ? cast[0].char : 'yosef');
    if (o.onLine) o.onLine(l, k);
    E.say(M, { kind: a.kind || spec.kind || (here ? 'scene' : 'call'), lines: [l] }, () => { if (i === k) talked = true; });
  }
  function quietNpc() { const l = lines[i]; if (n && l && n.get(l.char)) { n.talk(l.char, false); n.point(l.char, false); n.wave(l.char, false); } }
  const S = {
    cam,
    start() { lock(E, true); cine(true); up(); { const a = pos('yosef'), b = cast[0] && pos(cast[0].char); if (a && b) { const f = eye(a); let k0 = -1; for (const s of [1, -1]) { side = s; const q = auto('two', cast[0].char, 'yosef'), k = clearRay(E, f, q); if (k > k0 + 0.05) { k0 = k; S._side = s; } } side = S._side || 1; } } if (spec.open) { shot(spec.open, 'yosef', cast[0] && cast[0].char); phase = 'open'; } else phase = 'open'; },
    tick(dt) {
      if (done) return true;
      t += dt; cam.tick(dt);
      quiet(() => E.api('peds').keepClear(at.x, at.z, spec.clearR || 9, 0.6)); // עוברי אורח לא נכנסים לשיחה
      // החזקת F — דילוג על כל הסצנה
      { const dn = !!(E.actionDown && E.actionDown()); if (!dn) free = true; holdT = dn && free ? holdT + dt : 0; }
      if (holdT > 1.1 && phase !== 'close') { quietNpc(); phase = 'close'; t = 99; }
      if (phase === 'open') { if (t >= (spec.open ? spec.open.sec || 2.4 : 0.3)) { phase = 'talk'; if (lines.length) line(0); else { phase = 'close'; t = 0; } } return false; }
      if (phase === 'talk') {
        if (!talked || t < 0.8) return false;
        quietNpc();
        if (i + 1 < lines.length) { line(i + 1); return false; }
        phase = 'close'; t = 0;
        if (spec.close && !spec.close.after) shot(spec.close, 'yosef', cast[0] && cast[0].char);
        return false;
      }
      if (t >= (spec.close ? spec.close.sec || 1.5 : 0.25)) done = true;
      return done;
    },
    stop() { quietNpc(); for (const a of acts.values()) if (a) a.stop(); for (const c of cast) if (!c.stay) W.gone(c.char); cam.end(); cine(false); lock(E, false); },
  };
  return S;
}

// ---------- קו נסיעה: הנתיב הימני של הכביש ----------
export function lane(pts, off = 2.6) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    out.push([pts[i][0] - ((b[1] - a[1]) / L) * off, pts[i][1] + ((b[0] - a[0]) / L) * off]);
  }
  return out;
}
const lens = (p) => { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return c; };
export function along(p, L, s) {
  let lo = 1, hi = p.length - 1; s = clamp(s, 0, L[hi]); while (lo < hi) { const m = (lo + hi) >> 1; if (L[m] < s) lo = m + 1; else hi = m; }
  const a = p[lo - 1], b = p[lo], k = clamp((s - L[lo - 1]) / (L[lo] - L[lo - 1] || 1)); return { x: lerp(a[0], b[0], k), z: lerp(a[1], b[1], k), heading: headingOf(b[0] - a[0], b[1] - a[1]) };
}
// ---------- שיירה: כל כלי נוסע בעקבות הקו שהמוביל השאיר, ברווח קבוע ----------
// add(vid, {s}) · leave(vid, path) — יוצא מהשיירה ונוסע במסלול משלו · hold — כולם עוצרים
export function createConvoy(E, o = {}) {
  const gap = o.gap || 15, first = o.first || 15;
  let tr = [], L = [0], leader = null, spd = 0;
  const cars = [];
  const push = (x, z) => { const q = tr[tr.length - 1]; if (q) { const d = Math.hypot(x - q[0], z - q[1]); if (d < 1.6) return; L.push(L[L.length - 1] + d); } tr.push([x, z]); if (tr.length > 900) { const cut = L[300]; tr.splice(0, 300); L.splice(0, 300); L = L.map((v) => v - cut); for (const c of cars) if (!c.own) c.s = Math.max(0, c.s - cut); } };
  function steer(c, v, path, PL, want, dt, stopAt) {
    // ההתקדמות על הקו: מהמקום הקודם קדימה
    let bs = c.s, bd = 1e9; for (let s = c.s - 3; s <= c.s + 8; s += 1) { const q = along(path, PL, s), d = (q.x - v.x) ** 2 + (q.z - v.z) ** 2; if (d < bd) { bd = d; bs = s; } } c.s = Math.max(c.s, Math.min(bs, PL[PL.length - 1]));
    const sp = Math.abs(v.speed || 0), tp = along(path, PL, c.s + 5.5 + sp * 0.55), far = along(path, PL, c.s + 14 + sp * 1.2);
    const err = wrap(headingOf(tp.x - v.x, tp.z - v.z) - v.heading), turn = Math.abs(wrap(far.heading - v.heading));
    let to = want * (turn > 0.9 ? 0.4 : turn > 0.5 ? 0.6 : turn > 0.25 ? 0.82 : 1);
    if (Number.isFinite(stopAt)) to = Math.min(to, Math.sqrt(Math.max(0, stopAt - c.s - 1) * 4));
    // לא נוסעים לתוך מי שלפנינו
    for (const q of cars) if (q !== c) { const w = V(E).get(q.vid); if (!w) continue; const dx = w.x - v.x, dz = w.z - v.z, f = dx * fwdX(v.heading) + dz * fwdZ(v.heading), r = Math.abs(dx * Math.cos(v.heading) + dz * Math.sin(v.heading)); if (f > 1 && f < 9 + sp * 0.8 && r < 2.2) to = Math.min(to, Math.max(0, (f - 9.5) * 0.8)); }
    if (E.pos().vid) { const w = E.pos(), dx = w.x - v.x, dz = w.z - v.z, f = dx * fwdX(v.heading) + dz * fwdZ(v.heading), r = Math.abs(dx * Math.cos(v.heading) + dz * Math.sin(v.heading)); if (f > 1 && f < 10 + sp && r < 2.3) to = Math.min(to, Math.max(0, (f - 10) * 0.7)); }
    const ct = { steer: clamp(err * 2.1, -1, 1), throttle: 0, brake: 0, handbrake: 0 };
    if (to < 0.35) { ct.brake = 1; ct.handbrake = sp < 1 ? 1 : 0; } else if (sp < to - 0.4) ct.throttle = clamp((to - sp) / 4 + 0.35); else if (sp > to + 1) ct.brake = clamp((sp - to) / 5);
    V(E).setControls(c.vid, ct);
    c.stuck = ct.throttle > 0.3 && sp < 0.5 ? (c.stuck || 0) + dt : 0;
  }
  return {
    cars, gap,
    trail: (pts) => { tr = []; L = [0]; for (const q of pts) push(q[0], q[1]); },
    lead(vid) { leader = vid; },
    add(vid, s) { cars.push({ vid, s: s ?? 0 }); quiet(() => V(E).setDriver(vid, 'ai')); quiet(() => V(E).setLights(vid, true)); },
    leave(vid, path) { const c = cars.find((q) => q.vid === vid); if (c && path && path.length > 1) { c.own = path; c.L = lens(path); c.s = 0; } return !!c; },
    remove(vid) { const i = cars.findIndex((q) => q.vid === vid); if (i >= 0) cars.splice(i, 1); },
    speed: () => spd, length: () => L[L.length - 1], hold: false,
    tick(dt) {
      const v = leader && V(E).get(leader);
      if (v) { spd = Math.abs(v.speed || 0); const q = tr[tr.length - 1]; if (q && Math.hypot(v.x - q[0], v.z - q[1]) > 45) { const h = v.heading; tr = []; L = [0]; for (let k = 130; k >= 0; k -= 6) push(v.x - fwdX(h) * k, v.z - fwdZ(h) * k); cars.filter((c) => !c.own).forEach((c, i) => { c.s = Math.max(0, L[L.length - 1] - first - i * gap); const a = along(tr, L, c.s); V(E).teleport(c.vid, a); }); } else push(v.x, v.z); }
      const S = L[L.length - 1]; let k = 0;
      for (let i = cars.length - 1; i >= 0; i--) if (!V(E).get(cars[i].vid)) cars.splice(i, 1);
      for (const c of cars) {
        const w = V(E).get(c.vid);
        if (c.own) { steer(c, w, c.own, c.L, c.speed || 13, dt, c.L[c.L.length - 1]); if (c.stuck > 3) { c.stuck = 0; const a = along(c.own, c.L, c.s + 8); V(E).teleport(c.vid, a); } continue; }
        const want = S - first - k++ * gap;
        if (this.hold || tr.length < 2) { V(E).setControls(c.vid, { brake: 1, handbrake: 1 }); continue; }
        const e = want - c.s;
        steer(c, w, tr, L, e < 0.5 ? 0 : clamp(spd + e * 0.45, 0, 27), dt, want);
        // התרחק או נתקע מאחור — חוזר למקום שלו (מאחורי יוסף)
        if ((c.stuck > 3 && e > 12) || e > 75) { c.stuck = 0; c.s = Math.max(0, want - 4); V(E).teleport(c.vid, along(tr, L, c.s)); }
      }
    },
  };
}

// ---------- קהל: שתי קריאות ציור. גברים, בחורים וילדים בלבד ----------
export function createCrowd(E, W, max = 60) {
  const Q = makePedMeshes(max, max, 'ch7-crowd'), root = new THREE.Group(), list = []; root.name = 'ch7-crowd'; root.add(Q.near, Q.far); W.root.add(root);
  Q.near.userData.own = [Q.near.geometry, Q.material]; Q.far.userData.own = [Q.far.geometry];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), Yv = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
  let seed = 77, t = 0, A = null, ix = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const put = (k, v) => A[k].setXYZW(ix, v[0], v[1], v[2], v[3]);
  let C; const stop = W.frame((dt) => {
    t += dt; const cam = E.api('render').camera().position; let n = 0, f = 0;
    for (const a of list) {
      const d = (a.x - cam.x) ** 2 + (a.z - cam.z) ** 2; if (d > 220 * 220) continue;
      const near = d < 20 * 20, me = near ? Q.near : Q.far, ch = C.cheer * a.e; ix = near ? n++ : f++; A = me.geometry.attributes;
      if (C.face) a.h += clamp(wrap(headingOf(C.face.x - a.x, C.face.z - a.z) + a.turn - a.h), -dt * 2.5, dt * 2.5);
      p.set(a.x, a.y + (a.kid && ch > 0.4 ? Math.abs(Math.sin(t * 6 + a.o)) * 0.16 : 0), a.z); q.setFromAxisAngle(Yv, Math.PI - a.h); s.setScalar(a.k); m4.compose(p, q, s); me.setMatrixAt(ix, m4);
      pedAttrs(a.look, put);
      // מדי פעם מסתכלים אל מי שעומד ליד; בשמחה — כל אחד מתחיל ברגע אחר, וחלק רק מנופפים ביד
      const talk = Math.sin(t * 0.23 + a.o) > 0.55 ? a.side * 0.7 : Math.sin(t * 0.5 + a.o) * 0.12, up = ch > 0.75 && a.o < 4.2 ? 2 : ch > 0.35 ? 4 : 0;
      A.iAnim.setXYZW(ix, t * (1.4 + ch * 2) + a.o, 0, up, up ? 0 : talk);
    }
    for (const [me, c] of [[Q.near, n], [Q.far, f]]) { me.count = c; me.visible = c > 0; if (!c) continue; me.instanceMatrix.needsUpdate = true; for (const k of PED_ATTRS) me.geometry.attributes[k].needsUpdate = true; }
  });
  C = { cheer: 0, face: null, list,
    add(x, z, h) {
      if (list.length >= max) return;
      const u = rnd(), kid = u < 0.2, look = makeLook(4200 + list.length * 37, false, kid ? 'kid' : u < 0.42 ? 'teen' : u < 0.88 ? 'man' : 'old');
      look.flags &= ~(F.CART | F.SHOPBAG);
      list.push({ x, z, y: gy(E, x, z), h, kid, look, k: look.h / 1.75, o: rnd() * 6.3, e: 0.6 + rnd() * 0.6, turn: (rnd() - 0.5) * 0.7, side: rnd() < 0.5 ? -1 : 1 });
    },
    dispose() { stop(); disposeTree(root); } };
  return C;
}
