// המריץ של קריירות הרחוב (שליחויות, סיורים, עירייה): מצב = רשימת משימות קטנות שרצות בזו אחר זו, והכול מתנקה ב-exit.
//   handlerOf(build) → handler של שלב. build(R) נקרא ב-enter וממלא R.add(task, …).
//   task: { id, req, at() → {x,z} | null, r (מרחק ל-F, מ'), label,
//           go: טקסט / (R) => טקסט — מה עושים עכשיו, f: 'טקסט' — "F — טקסט" כשקרובים, can() → true | 'למה לא',
//           hold: { label, seconds, pose, prop, focus(), onProgress(k) } — מחזיקים F,
//           park: { r, kmh, h?, tol? } — עוצרים במקום (כיוון — רשות), enter(task, R), k ≥ 0 / busy — הפעולה באמצע, tick(dt) → true (נגמר), act() — F (false: לא התקבל), done() }
//   R: E M s st P V N · r() אקראי של העבודה הזו · mesh/group/man/keep/frame · slip(טקסט, נזק) — טעות · hud({…}) · then(task…)
import * as THREE from 'three';
import { addFx, removeFx, groundY, angDiff, padMesh, clamp } from '../fx.js';
import { REAL } from '../../actions/real.js';
import { geo } from '../../actions/geo_kit.js';
import { curbSpot, wallSpot, customerLook } from '../delivery.js';
import { mulberry } from '../taxi.js';
import { ROLES } from '../../story.js';
import { expectedPay } from '../common.js';

export const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const fx = (h) => Math.sin(h), fz = (h) => -Math.cos(h); // קדימה לפי heading
export const hd = (a, b) => Math.atan2(b.x - a.x, -(b.z - a.z)); // הכיוון מ-a אל b
export const ahead = (p, h, f, r = 0) => ({ x: p.x + Math.sin(h) * f + Math.cos(h) * r, z: p.z - Math.cos(h) * f + Math.sin(h) * r, h });
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
export const shuffle = (r, a) => { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
export { groundY, clamp, geo, customerLook };

// ---------- ציור: רשת אחת עם צבעי קודקוד, חומר אחד לכולם, והגאומטריה נשמרת ----------
const ATLAS = { size: 1, cells: { white: [0, 0, 1, 1] } };
let VM = null, VG = null;
export const vmat = () => VM || (VM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0.06 }));
export const glowMat = () => VG || (VG = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
const GEO = new Map();
export function shape(key, fn, glow) {
  let g = GEO.get(key);
  if (!g) { const b = geo(ATLAS); fn(b); g = b.build(); GEO.set(key, g); }
  const m = new THREE.Mesh(g, glow ? glowMat() : vmat());
  m.name = key; m.castShadow = !glow; m.receiveShadow = !glow;
  return m;
}
// לוח קנבס (שלט, מסמך, לוחיות) — draw(g, w, h); redraw() אחרי שינוי
export function board(w, h, px, draw, o = {}) {
  const cv = document.createElement('canvas');
  cv.width = px; cv.height = Math.round((px * h) / w);
  const g = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, transparent: !!o.alpha, alphaTest: o.alpha ? 0.02 : 0, side: o.ds ? THREE.DoubleSide : THREE.FrontSide, polygonOffset: !!o.decal, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: !o.alpha });
  if (o.glow) { m.emissive.set(0xffffff); m.emissiveMap = tex; m.emissiveIntensity = o.glow; }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  mesh.userData.own = [tex, m, mesh.geometry];
  mesh.userData.cv = cv; mesh.userData.g = g;
  mesh.userData.redraw = (fn = draw) => { fn(g, cv.width, cv.height); tex.needsUpdate = true; };
  mesh.userData.redraw();
  return mesh;
}
export const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial","Liberation Sans","DejaVu Sans",sans-serif';
export function txt(g, s, x, y, size, color, weight = 700, align = 'center') {
  g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(s, x, y);
}

// ---------- מקומות ----------
const freeAt = (E, x, z) => {
  if (E.isWater(x, z)) return false;
  const C = E.api('city');
  try { if (C.onRoad && C.onRoad(x, z)) return false; } catch { /* */ }
  for (const b of (C.collidersNear && C.collidersNear(x, z, 1.4)) || []) if (x > b.minX - 0.5 && x < b.maxX + 0.5 && z > b.minZ - 0.5 && z < b.maxZ + 0.5 && b.type !== 'rail') return false;
  return true;
};
// מקום על המדרכה ליד נקודה: { x, z, h (אל הכביש), road: {x, z, heading, cls}, side } | null. cls — סוגי הכביש המותרים
export function sideSpot(E, x, z, o = {}) {
  const net = E.env().net;
  if (!net || !net.count) return null;
  const ok = (e) => !e.bridge && e.cls !== 'highway' && (!o.cls || o.cls.includes(e.cls));
  const q = net.nearest(x, z, { maxDist: o.maxDist || 60, filter: ok });
  if (!q || E.isWater(q.x, q.z)) return null;
  const e = net.edge(q.edge).pts, b = e[e.length - 1];
  if (Math.min(Math.hypot(q.x - e[0][0], q.z - e[0][1]), Math.hypot(q.x - b[0], q.z - b[1])) < (o.end ?? 9)) return null; // לא על צומת
  const road = { x: q.x, z: q.z, heading: q.heading, cls: q.cls };
  // הצד שבו הנקודה עצמה
  const rx = Math.cos(q.heading), rz = Math.sin(q.heading), side = o.side || ((x - q.x) * rx + (z - q.z) * rz >= 0 ? 1 : -1);
  const c = curbSpot(E, road, o.extra ?? 1.6, side);
  if (!c || !freeAt(E, c.x, c.z) || Math.abs(groundY(E, c.x, c.z) - groundY(E, q.x, q.z)) > 0.7) return null;
  return roomy(E, { x: c.x, z: c.z, h: c.h, road, side: c.side, edge: c.edge }, o.back);
}
// מקום מאחור (דלפק ופקיד, תיבות): back מ' עד הקיר, ועוד חצי מטר — חזיתות של חנויות בולטות מהקיר של הקרן. צר — מתקרבים לכביש; אין — null
function roomy(E, sp, back) {
  if (!back) return sp;
  const C = E.api('city'), y = groundY(E, sp.x, sp.z) + 1.3, need = back + 0.5;
  let b = 9;
  for (const s of [-0.9, 0, 0.9]) { const q = ahead(sp, sp.h, 1, s), hit = C.raycast ? C.raycast({ x: q.x, y, z: q.z }, { x: -fx(sp.h), y: 0, z: -fz(sp.h) }, need + 1) : null; if (hit) b = Math.min(b, hit.distance - 1); }
  if (b >= need) return sp;
  const q = ahead(sp, sp.h, need - b);
  return freeAt(E, q.x, q.z) && freeAt(E, q.x + fx(sp.h) * 0.4, q.z + fz(sp.h) * 0.4) ? { ...sp, x: q.x, z: q.z } : null;
}
export const wallAt = (E, sp) => { try { return wallSpot(E, sp, sp.road); } catch { return null; } };
// שרשרת מקומות: כל אחד במרחק lo..hi מהקודם, ולא קרוב לאחרים. ok(sp) — תנאי נוסף (קיר, פנס…)
export function chain(E, r, from, n, lo, hi, o = {}) {
  const out = [];
  let at = from;
  for (let i = 0; i < n; i++) {
    let got = null;
    for (let k = 0; k < 90 && !got; k++) {
      const a = r() * Math.PI * 2, d = lo + r() * (hi - lo) * (1 + k / 60);
      const sp = sideSpot(E, at.x + Math.cos(a) * d, at.z + Math.sin(a) * d, o);
      if (!sp || D(sp, at) < lo * 0.7 || (o.home && D(sp, from) > o.home) || out.some((q) => D(q, sp) < lo * 0.7)) continue;
      if (o.ok && !(sp.ok = o.ok(sp))) continue;
      got = sp;
    }
    if (!got) continue;
    out.push(got); at = got;
  }
  return out;
}
// החזית של חנות אמיתית מסוג מסוים (city.shops): נקודה על המדרכה מול השלט
export function shopNear(E, kinds, near, lo = 0, hi = 700, r = null) {
  let list = [];
  try { list = E.api('city').shops().filter((s) => s.sign && kinds.includes(s.kind)); } catch { return null; }
  const c = list.map((s) => ({ s, d: D(s.sign, near) })).filter((q) => q.d >= lo && q.d <= hi).sort((a, b) => a.d - b.d);
  for (const { s } of r ? shuffle(r, c.slice(0, 8)) : c.slice(0, 12)) {
    const sp = shopFront(E, s);
    if (sp) return sp;
  }
  return null;
}
// ממש מול השלט של החנות הקרובה ביותר (אותו חישוב כמו ב-depot של הקריירה)
export function shopDoor(E, kind, near) {
  let b = null;
  try { for (const s of E.api('city').shops()) if (s.kind === kind && s.sign && (!b || D(s.sign, near) < D(b.sign, near))) b = s; } catch { return null; }
  if (!b) return null;
  const g = b.sign, h = Math.atan2(g.nx, -g.nz), net = E.env().net;
  const q = net.nearest(g.x + g.nx * 5, g.z + g.nz * 5, { maxDist: 60, filter: (e) => !e.bridge });
  const at = { x: g.x + g.nx * 2.3, z: g.z + g.nz * 2.3 };
  return q && freeAt(E, at.x, at.z) ? { ...at, h, road: { x: q.x, z: q.z, heading: q.heading, cls: q.cls }, side: 1, name: b.name } : null;
}
export function shopFront(E, s) {
  const g = s.sign, sp = sideSpot(E, g.x + g.nx * 3, g.z + g.nz * 3, { end: 5, extra: 1.5, back: 1.3 });
  if (!sp || D(sp, g) > 16) return null;
  return { ...sp, name: s.name, kind: s.kind, shop: s };
}
export function poiSpot(E, id, o = {}) {
  const p = E.api('world').poi(id);
  if (!p) return null;
  for (let k = 0; k < 14; k++) { const a = k * 2.4, d = k * 6, sp = sideSpot(E, p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, { maxDist: 110, end: 7, ...o }); if (sp) return { ...sp, name: p.name, poi: id }; }
  return null;
}

// ---------- החפץ בגב: תיק שליחים (עצם החזה של יוסף) ----------
export function onBack(E, mesh, o = {}) {
  let bone = null;
  try { const y = E.api('render').scene().getObjectByName('yosef-root'); bone = y && y.getObjectByName('chest'); } catch { bone = null; }
  if (!bone) return false;
  mesh.position.set(o.x || 0, o.y ?? 0.06, o.z ?? 0.19);
  if (mesh.parent !== bone) bone.add(mesh);
  return true;
}

// ---------- הלוח בצד המסך ----------
let el = null, elKey = '';
const mmss = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let brief = null; // כרטיס ההוראות פתוח באותה פינה — הלוח שלנו מחכה
function showHud(i) {
  if (typeof document === 'undefined') return;
  if (i) { brief = brief && brief.isConnected ? brief : document.querySelector('.mbrief'); if (brief && brief.classList.contains('on')) i = null; }
  if (!i) { if (el) el.style.display = 'none'; elKey = ''; return; }
  if (!el) {
    const s = document.createElement('style');
    s.textContent = `.tc-crr{position:fixed;left:14px;top:114px;z-index:30;direction:rtl;font-family:${FONT};background:rgba(14,18,24,.9);color:#f3f1ea;border-radius:12px;padding:8px 11px 9px;width:200px;box-shadow:0 4px 18px rgba(0,0,0,.35);pointer-events:none;border:1px solid rgba(255,255,255,.14);border-inline-start:4px solid var(--c,#ffd23f)}
.tc-crr-h{display:flex;justify-content:space-between;gap:8px;font-size:13px;font-weight:700}.tc-crr-h b{color:#ffd23f;font-variant-numeric:tabular-nums}.tc-crr-h b.late{color:#ff6b5e}
.tc-crr-r{display:flex;justify-content:space-between;gap:8px;font-size:12px;margin-top:5px}.tc-crr-r.on{color:#ffd23f;font-weight:700}.tc-crr-r.ok{color:#7fe0a0}
.tc-crr-b{height:7px;border-radius:4px;background:rgba(255,255,255,.16);overflow:hidden;margin-top:3px}.tc-crr-b span{display:block;height:100%;border-radius:4px;transition:width .25s}
.tc-crr-n{font-size:12px;line-height:1.4;margin-top:7px;padding-top:6px;border-top:1px solid rgba(255,255,255,.13)}
@media (max-width:640px){.tc-crr{left:8px;top:auto;bottom:150px;width:160px}}`;
    document.head.appendChild(s);
    el = document.createElement('div'); el.className = 'tc-crr'; el.setAttribute('aria-live', 'polite'); document.body.appendChild(el);
  }
  const rows = (i.rows || []).map((r) => `<div class="tc-crr-r ${r.on ? 'on' : r.ok ? 'ok' : ''}"><span>${esc(r.name)}</span><span>${r.text != null ? esc(r.text) : ''}</span></div>${r.k != null ? `<div class="tc-crr-b"><span style="width:${Math.round(clamp(r.k, 0, 1) * 100)}%;background:${r.col || (r.k > 0.6 ? '#4cd17b' : r.k > 0.35 ? '#f2c14e' : '#ff5e4e')}"></span></div>` : ''}`).join('');
  const html = `<div class="tc-crr-h"><span>${esc(i.title)}</span>${i.left != null ? `<b class="${i.left <= 0 ? 'late' : ''}">${i.left <= 0 ? 'איחור' : mmss(i.left)}</b>` : ''}</div>${rows}${i.note ? `<div class="tc-crr-n">${esc(i.note)}</div>` : ''}`;
  if (html !== elKey) { elKey = html; el.innerHTML = html; el.style.setProperty('--c', i.color || '#ffd23f'); }
  el.style.display = '';
}

// ---------- מי שהולך משם אחרי שהעבודה נגמרה ----------
const gone = [];
let goneFx = null;
function walkAway(E, N, id, h, sec = 14) {
  const g = N.get(id);
  if (!g) return;
  if (g.rider) { N.alight(id, { leaveH: h }); return; }
  const l = { id, N, E, x: g.x, z: g.z, h, t: 0, sec };
  gone.push(l);
  N.follow(id, () => ({ x: l.x, z: l.z, heading: l.h, state: 'walk', speed: 1.25 }));
  if (!goneFx) goneFx = addFx({ frame(dt) {
    for (let i = gone.length - 1; i >= 0; i--) {
      const q = gone[i]; q.t += dt;
      const nx = q.x + fx(q.h) * 1.25 * dt, nz = q.z + fz(q.h) * 1.25 * dt;
      if ((q.chk = (q.chk || 0) - dt) <= 0) { q.chk = 0.4; if (!freeAt(q.E, nx + fx(q.h) * 1.2, nz + fz(q.h) * 1.2)) q.h += 1.1; }
      q.x = nx; q.z = nz;
      const p = q.E.pos();
      if (q.t > q.sec || (q.t > 3 && D(p, q) > 60)) { q.N.despawn(q.id); gone.splice(i, 1); }
    }
    if (!gone.length) { removeFx(goneFx); goneFx = null; }
  } });
}
const forget = (id) => { for (let i = gone.length - 1; i >= 0; i--) if (gone[i].id === id) gone.splice(i, 1); };

// חפץ שעף ממקום למקום (עולם): from/to {x,y,z}, קשת קטנה
export function glide(R, o, from, to, sec, done, spin = 0) {
  const a = { ...from }, b = { ...to };
  let t = 0;
  const f = (dt) => {
    t += dt / sec;
    const k = smooth(t);
    o.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k + Math.sin(Math.PI * k) * 0.18, a.z + (b.z - a.z) * k);
    if (spin) o.rotation.x = spin * k;
    if (t >= 1) { R.frames.delete(f); if (done) done(); }
  };
  R.frames.add(f); f(0);
}

// מה שתיקנו נשאר בעולם אחרי העבודה (הטלאי בכביש, הקיר הנקי) — עד שמתרחקים
export function leaveInWorld(R, o, r = 220) {
  const E = R.E, RD = E.api('render'); let t = 0;
  o.name = 'done-' + (o.name || 'work'); R.root.remove(o); RD.add(o);
  const f = addFx({ frame(dt) { if ((t += dt) < 1) return; t = 0; const p = E.pos(); if (D(p, o.position) > r) { removeFx(f); RD.remove(o); o.removeFromParent(); o.traverse((q) => { for (const d of q.userData.own || []) d.dispose(); }); } } });
}

const val = (v, ...a) => (typeof v === 'function' ? v(...a) : v);

export function handlerOf(build, color) {
  const makeR = (M, s, st, E) => {
    const P = E.api('player'), root = new THREE.Group(), bag = [], men = new Set(), RD = E.api('render');
    let N = null;
    try { N = E.api('npc'); if (!N || typeof N.spawn !== 'function') N = null; } catch { N = null; }
    root.name = 'career-' + s.id;
    RD.add(root);
    const R = {
      E, M, s, st, P, N, V: E.api('vehicles'), root, tasks: [], cur: null, frames: new Set(), men, T: s.time || 240, t0: M.t, errs: 0, dmg: 0, hudI: null,
      r: mulberry((s.seed || 1) >>> 0), color,
      add(...l) { R.tasks.push(...l.filter(Boolean)); return R; },
      then(...l) { R.tasks.unshift(...l.filter(Boolean)); return R; },
      keep(f) { bag.push(f); return f; },
      put(o, x, z, h = 0, dy = 0) { o.position.set(x, groundY(E, x, z) + dy, z); o.rotation.y = -h; if (o.parent !== root) root.add(o); return o; },
      drop(o) { if (!o) return; o.removeFromParent(); o.traverse((q) => { for (const d of q.userData.own || []) d.dispose(); if (q.userData.own) q.userData.own = null; }); },
      // דמות: גבר / בחור / ילד. מוצבת על המדרכה
      man(id, at, look) {
        if (!N) return null;
        forget(id);
        N.follow(id, null); N.despawn(id);
        if (N.spawn(id, { x: at.x, z: at.z, heading: at.h || 0, look }) === false) return null;
        men.add(id);
        return id;
      },
      move(id, at) { try { if (N && N.get(id)) { N.follow(id, null); N.spawn(id, { x: at.x, z: at.z, heading: at.h || 0 }); } } catch { /* */ } },
      bye(id, h) { if (N && men.has(id)) { men.delete(id); walkAway(E, N, id, h == null ? (N.get(id) || {}).heading || 0 : h); } },
      say(id, text, char = 'client', sec) { // דמות אומרת שורה: כתובית, הפה זז
        E.say(M, { kind: 'scene', lines: [{ id: `crr.${M.def.job}.${(R.sn = (R.sn || 0) + 1)}`, char, text }] });
        const t = sec || clamp(text.length * 0.07, 1.6, 6);
        if (N && id && N.get(id)) { N.talk(id, true, text, t); R.after(t, () => N && N.get(id) && N.talk(id, false)); }
        return t;
      },
      after(sec, f) { const e = { t: sec, f }; (R.timers || (R.timers = [])).push(e); return e; },
      gesture(id, k, sec) { try { if (N && id) N.gesture(id, k, sec); } catch { /* */ } },
      slip(text, d = 12, bad = true) { // טעות: פחות שכר; שלוש חמורות — העבודה נכשלת
        R.dmg = clamp(R.dmg + d, 0, 100);
        if (bad) R.errs++;
        E.notify(text + (bad ? ` · טעות ${R.errs} מתוך 3` : ''), { kind: 'warn', urgent: true, ms: 3200 });
        if (R.errs >= 3) R.failed = 'fail';
        E.stepChanged(M);
      },
      left: () => R.T - (R.tEnd != null ? R.tEnd : M.t - R.t0),
      hud(i) { R.hudI = i; },
      lock(on) { if (!!R.locked === on) return; R.locked = on; P.setControlEnabled(!on); E.lockMark(on); },
      cam(a, l, o = {}) { P.cameraCut({ x: a.x, y: a.y, z: a.z, lx: l.x, ly: l.y, lz: l.z, duration: o.sec || 4, then: 'back', fov: o.fov || 50, blend: o.blend, hard: o.hard }); },
      hand(kind, mesh, o = {}) { P.setAction(kind, { prop: mesh || null, ...o }); },
      vid: (role) => M.vehicles[role] || null,
      // רכב של העבודה ליד מקום (במרחק) — או הקיים
      car(role, near) {
        const v0 = M.vehicles[role], had = v0 && E.vehicle(v0);
        if (!had && near) E.api('traffic').clearArea(near.x, near.z, 12);
        return E.ensureRole(M, role, near ? { ...near, poi: true } : null);
      },
      pad(p) { // סימון חנייה: {x, z, h?}
        if (!R.padM) { R.padM = padMesh(E, 'career-pad', s.padW || 2.8, s.padL || 6); bag.push(() => R.padM.userData.dispose()); }
        R.padM.visible = !!p;
        if (p) { R.padM.position.set(p.x, groundY(E, p.x, p.z) + 0.05, p.z); R.padM.rotation.y = -(p.h || 0); }
      },
      next() {
        const o = R.cur;
        if (o) { REAL.showBar(null); if (o.done) o.done(R); }
        R.cur = R.tasks.shift() || null;
        const t = R.cur;
        R.near = false; R.why = null;
        st.phase = t ? t.id : 'end';
        if (!t) return;
        // רחוק, והמשימה ברגל: קודם נוסעים לשם (הרכב שלך, או רכב שמחכה ליד)
        { const q = !t.arrived && val(t.req, R), v = q && q.role && E.pos().vid !== M.vehicles[q.role] ? E.roleVehicle(M, q.role) : null, at = v ? () => E.roleVehicle(M, q.role) || v : t.at;
          const a = q && at && (q.foot || v) ? at(R) : null;
          if (a && D(E.pos(), a) > 120) { t.arrived = true; R.tasks.unshift(t); R.cur = { id: 'go', req: { vehicle: true }, at, r: 45, label: v ? (ROLES[q.role] || {}).name : t.label, go: () => `סע אל ${v ? (ROLES[q.role] || {}).name : val(t.label, R) || 'הסימון'}`, tick: () => { const w = at(R); return !w || D(E.pos(), w) < 45; } }; return R.begin(R.cur); } }
        R.begin(t);
      },
      begin(t) {
        st.phase = t.id;
        t.t = 0; t.h = {};
        st.req = t.req === undefined ? null : val(t.req, R);
        if (t.enter) t.enter(t, R);
        E.stepChanged(M);
      },
      close() {
        REAL.showBar(null); showHud(null);
        for (const f of bag.splice(0).reverse()) { try { f(); } catch (e) { console.warn('ניקוי קריירה:', e); } }
        try { P.setAction(null, { prop: null }); P.cameraCut(null); if (R.locked) R.lock(false); } catch { /* */ }
        if (R.choosing) { R.choosing = null; try { E.api('ui').closeChoice(CHOICE); } catch { /* */ } }
        if (N) for (const id of men) { try { if (N.riding(id)) N.unride(id); N.follow(id, null); N.despawn(id); } catch { /* */ } }
        men.clear(); R.frames.clear();
        root.traverse((q) => { for (const d of q.userData.own || []) d.dispose(); });
        RD.remove(root); root.removeFromParent();
      },
      // שאלה על המסך: options, on(i) → true (נענתה) / false (שואלים שוב)
      ask(q, options, on) { R.choosing = { q, options, on, t: 0 }; E.api('ui').choice(CHOICE, q, options); },
    };
    return R;
  };
  const CHOICE = 'missions:career';
  const frame = (R, dt) => {
    for (const f of R.frames) f(dt);
  };
  return {
    events: () => ['ui:choice'],
    enter(M, s, st, E) {
      const R = st.R = makeR(M, s, st, E);
      if (typeof window !== 'undefined' && window.__TC3D && /[?&]test\b/.test(location.search)) window.__CAREER = R;
      build(R);
      R.fx = addFx({ frame: (dt) => frame(R, dt) });
      R.next();
    },
    tick(M, s, st, E, dt) {
      const R = st.R, t = R && R.cur;
      if (!R) return 'done';
      if (R.timers) for (let i = R.timers.length - 1; i >= 0; i--) { const q = R.timers[i]; if ((q.t -= dt) <= 0) { R.timers.splice(i, 1); q.f(); } }
      if (R.every) { const f = R.every(dt, R); if (f) return f; }
      if (R.run === false) R.t0 = M.t; // השעון מתחיל רק כשהעבודה באמת מתחילה
      if (R.failed) return { fail: R.failed };
      if ((R.hudT = (R.hudT || 0) - dt) <= 0) { R.hudT = 0.2; const h = R.hudI && val(R.hudI, R); showHud(h ? { color: R.color, ...h, left: h.left === undefined ? R.left() : h.left } : null); }
      if (R.choosing) { R.choosing.t += dt; return null; }
      if (t) {
        t.t += dt;
        const p = E.pos(), at = t.at ? t.at(R) : null;
        let near = !at || D(p, at) <= (t.r || 2.2);
        if (t.park) {
          near = !!at && D(p, at) <= t.park.r;
          let turn = false;
          if (near && t.park.h !== undefined) { const h = val(t.park.h, R), a = Math.abs(angDiff(p.heading, h)); turn = Math.min(a, t.park.both ? Math.PI - a : 9) > (t.park.tol || 0.5); }
          if (turn !== !!R.turn) { R.turn = turn; E.stepChanged(M); }
          if (near !== R.near) { R.near = near; E.stepChanged(M); }
          if (near && !turn && p.kmh < (t.park.kmh || 6)) { R.next(); return R.cur ? null : finish(R); }
          return null;
        }
        if (t.f || t.hold) {
          const why = near && t.can ? t.can(R) : true;
          const w = why === true ? null : why || '';
          if (near !== R.near || w !== R.why) { R.near = near; R.why = w; E.stepChanged(M); }
        }
        if (t.hold) {
          const h = t.hold, ok = near && !R.why && p.mode === 'foot';
          if (REAL.holdTick(M, s, t.h, E, dt, ok || !!t.h.posed, { label: val(h.label, R), seconds: h.seconds, pose: h.pose, prop: h.prop ? { group: val(h.prop, R) } : h.prop, focus: h.focus ? h.focus(R) : null, stand: h.stand ? h.stand(R) : null, camDist: h.camDist, onProgress: h.onProgress, onStart: h.onStart })) { R.next(); return R.cur ? null : finish(R); }
        }
        if (t.tick && t.tick(dt, R)) R.next();
        else if (!t.tick && !t.f && !t.hold) R.next();
      }
      return R.cur ? null : finish(R);
    },
    event(M, s, st, E, type, e) {
      const R = st.R;
      if (!R) return;
      if (type === 'ui:choice' && e && e.id === CHOICE && R.choosing) {
        const c = R.choosing;
        if (e.expired || e.index < 0) { // נסגר לבד — שואלים שוב
          if (e.reason === 'mission' || e.reason === 'api') return;
          R.after(0.6, () => { if (R.choosing === c) E.api('ui').choice(CHOICE, c.q, c.options); });
          return;
        }
        R.choosing = null;
        c.on(e.index);
        return;
      }
      if (R.onEvent) R.onEvent(type, e, R);
    },
    target(M, s, st) {
      const R = st.R, t = R && R.cur;
      if (!t || !t.at || t.k >= 0 || t.busy || (t.h && t.h.posed)) return null; // הפעולה כבר קורית — בלי הסימון
      const a = t.at(R);
      return a ? { x: a.x, z: a.z, radius: t.park ? t.park.r : Math.max(2, t.r || 2.2), label: val(t.label, R) || '' } : null;
    },
    extra(M, s, st) { const R = st.R; return R && R.extra ? R.extra(R) : []; },
    objective(M, s, st) {
      const R = st.R, t = R && R.cur;
      if (!t) return s.objective;
      if (R.choosing) return 'בחר תשובה: 1, 2, 3';
      if (t.hold) return t.h.holding ? `${val(t.hold.label, R)}…` : R.near ? R.why || `F — החזק: ${val(t.hold.label, R)}` : val(t.go, R) || s.objective;
      if (t.f && (t.k >= 0 || t.busy)) return val(t.now, R) || M.def.title; // הפעולה כבר קורית
      if (t.f && R.near) return R.why || 'F — ' + val(t.f, R);
      if (t.park && R.near) return R.turn ? 'אתה במקום — סובב את הרכב לכיוון החץ הצהוב' : 'עצור כאן';
      return val(t.go, R) || s.objective;
    },
    timeLeft(M, s, st) { return st.R && st.R.run !== false ? Math.max(0, st.R.left()) : null; },
    exit(M, s, st) { const R = st.R; if (!R) return; if (R.fx) removeFx(R.fx); R.close(); st.R = null; },
    debug: (st) => (st.R ? { task: st.R.cur && st.R.cur.id, left: st.R.tasks.length, errs: st.R.errs, dmg: st.R.dmg } : null),
    // F
    interact(M, s, st, E) {
      const R = st.R, t = R && R.cur;
      if (!t || R.choosing) return false;
      if (!R.near || E.pos().mode !== 'foot' && st.req && st.req.foot) return false;
      if (R.why) { E.flash(R.why, 1500, 'warn'); return true; }
      if (t.hold) return REAL.holdStart(M, s, t.h, E);
      if (!t.f) return false;
      if (t.act && t.act(R) === false) return true;
      if (!t.wait && R.cur === t) R.next();
      return true;
    },
  };
}
function finish(R) {
  const left = R.left();
  R.st.result = { timeLeft: Math.max(0, left), time: R.T, dmg: Math.round(clamp(R.dmg, 0, 100)) };
  if (R.onDone) R.onDone(R);
  return 'done';
}

// ההגדרה של העבודה: שלב אחד, השכר הצפוי לפי הזמן והמרחק
export function jobDef(J, type, o) {
  const { E, base } = J, time = Math.round(o.time / 5) * 5, distance = Math.round(o.distance || 500);
  return {
    ...base, start: o.start || {}, intro: { kind: 'msg', lines: o.intro || [] }, summary: o.summary || '',
    steps: [{ id: `job.${base.job}.s1`, type, interact: true, mode: J.v.id, time, seed: 1 + Math.floor(E.rng().next() * 1e9), objective: o.objective || base.title, help: o.help, ...o.step }],
    reward: { money: expectedPay(E, base.job, { distance, timeLimit: time }, 200) }, quote: { distance, timeLimit: time },
    done: [{ do: 'msg', lines: o.done || [] }], fail: { kind: 'msg', lines: o.fail || [] },
  };
}
