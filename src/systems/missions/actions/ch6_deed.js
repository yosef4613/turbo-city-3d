// במות: m26 נגד השעון, m27 מכונית המירוץ. החתימה — stage.js; הערכה — ch56_kit.js.
// m26: ארכיון (התיק מיד ליד) → מטה המשטרה (אלון מושיט את תיק המכולה) → הרחוב הישיר סגור, עוקפים מצפון, שלושה ג'יפים שחורים → הטקס ברחבה.
// "סט" (stay) — תפאורה שנשארת בעולם אחרי סוף המשימה (הקהל, הבמה, קו הסיום) עד שמתרחקים; כל השאר נמחק עם השלב.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createCrowd, rel, dist, wrap, clamp, ease, groundY, headingOf, missionNow, rand, LOOKS } from './ch56_kit.js';
import { addFx, removeFx, sceneGroup, mat, box, cyl } from '../jobs/fx.js';
import { carSlotFor, trunkPointOf, shutTrunk } from '../jobs/delivery.js';
import { makeProp } from './props.js';
import { logAction, noTrunk } from './real.js';
import { createDriver } from '../driver.js';
import { runLengths, progressOn, pointAlong } from '../roadnet.js';

const fwdX = (h) => Math.sin(h), fwdZ = (h) => -Math.cos(h);
const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial",sans-serif';

// ---------- ציור מאוחד: כל התפאורה הסטטית ב-Mesh אחד עם צבע לקודקוד ----------
const G_BOX = new THREE.BoxGeometry(1, 1, 1), G_CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 10), G_SPH = new THREE.SphereGeometry(0.5, 10, 8);
const G_TRI = new THREE.BufferGeometry();
G_TRI.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0, -1, 0, 0.5, 0, 0, -0.5, 0, 0, 0, -1, 0], 3));
G_TRI.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1], 3));
G_TRI.setIndex([0, 2, 1, 3, 5, 4]);
const FLAGS = ['#e23b3b', '#f5b700', '#2f7fd1', '#2fa866', '#f3f1ea', '#e07b1a'];
const _o = new THREE.Object3D(), _c = new THREE.Color(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function batch() {
  const L = [];
  const push = (src, color, m) => {
    const g = src.clone();
    g.deleteAttribute('uv');
    g.applyMatrix4(m);
    _c.set(color);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    L.push(g);
  };
  const at = (geo) => (color, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) => { _o.position.set(x, y, z); _o.rotation.set(rx, ry, rz, 'YXZ'); _o.scale.set(w, h, d); _o.updateMatrix(); push(geo, color, _o.matrix); return B; };
  const B = {
    box: at(G_BOX), cyl: at(G_CYL), sph: at(G_SPH), tri: at(G_TRI),
    // צינור בין שתי נקודות
    pipe(color, a, b, r) { _a.set(...a); _b.set(...b); const len = _a.distanceTo(_b); _o.position.copy(_a).add(_b).multiplyScalar(0.5); _o.quaternion.setFromUnitVectors(_up, _b.sub(_a).normalize()); _o.scale.set(r * 2, len, r * 2); _o.updateMatrix(); push(G_CYL, color, _o.matrix); return B; },
    // שרשרת דגלונים בין שתי נקודות, עם שקיעה באמצע
    bunting(a, b, sag = 0.7, step = 0.6) {
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(3, Math.round(len / step)), ry = -Math.atan2(b[2] - a[2], b[0] - a[0]);
      let p = a;
      for (let i = 1; i <= n; i++) {
        const t = i / n, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t];
        B.pipe('#e8e4d8', p, q, 0.012);
        B.tri(FLAGS[i % FLAGS.length], 0.34, 0.42, 1, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, ry);
        p = q;
      }
      return B;
    },
    mesh(o = {}) {
      const geo = mergeGeometries(L, false);
      for (const g of L) g.dispose();
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.r ?? 0.75, metalness: o.m ?? 0.05, emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 1 });
      const mesh = new THREE.Mesh(geo, m);
      mesh.castShadow = o.shadow !== false; mesh.receiveShadow = true;
      mesh.userData.own = [geo, m];
      return mesh;
    },
  };
  return B;
}

// לוח מצויר (קנבס) — שלטים, רקע הבמה
function board(w, h, draw, px = 512) {
  const cv = document.createElement('canvas');
  cv.width = px; cv.height = Math.round((px * h) / w);
  const g = cv.getContext('2d');
  g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
  draw(g, cv.width, cv.height);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.22 });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  o.userData.own = [tex, m, o.geometry];
  return o;
}
const words = (g, s, x, y, size, color, weight = 800) => { g.fillStyle = color; g.font = `${weight} ${Math.round(size)}px ${FONT}`; g.fillText(s, x, y, g.canvas.width * 0.93); };
// שלט דו־צדדי: הכיתוב קריא משני הצדדים
function twoSided(mk, ry) { const g = new THREE.Group(), a = mk(), b = mk(); b.rotation.y = Math.PI; b.position.z = -0.02; a.position.z = 0.02; g.add(a, b); g.rotation.y = ry; return g; }

// ---------- סט שנשאר בעולם (עד שמתרחקים) ----------
const SETS = new Map();
export function setsReset() { for (const S of [...SETS.values()]) S.dispose(); }
function stay(E, name, center, R = 230) {
  let S = SETS.get(name);
  if (S) return S;
  const N = E.api('npc'), V = E.api('vehicles');
  S = { name, center, group: sceneGroup(E, name), crowd: null, npcs: new Set(), statics: [], vids: [], queue: [], ticks: [], props: [], t: 0, dead: false, isNew: true, mission: missionNow(E) };
  S.add = (o) => { S.group.add(o); return o; };
  S.people = (max) => S.crowd || (S.crowd = createCrowd(E, max));
  S.npc = (id, at, o = {}) => { const look = typeof o.look === 'string' ? LOOKS[o.look] : o.look; N.spawn(id, { x: at.x, z: at.z, y: at.y, heading: at.h || 0, look }); S.npcs.add(id); return N.get(id); };
  // קופסה שרכבים לא עוברים (גדר, במה) — נמחקת עם הסט
  S.wall = (id, a, b, half = 0.25, h = 1.1) => {
    const L = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = (-(b.z - a.z) / L) * half, nz = ((b.x - a.x) / L) * half, sid = name + ':' + id;
    if (V.addStatic && V.addStatic([[a.x + nx, a.z + nz], [b.x + nx, b.z + nz], [b.x - nx, b.z - nz], [a.x - nx, a.z - nz]], h, sid, groundY(E, a.x, a.z))) S.statics.push(sid);
  };
  S.after = (sec, f) => { const at = S.t + sec; S.ticks.push(() => { if (S.t < at) return true; f(); return false; }); };
  S.flush = () => { while (S.queue.length) S.queue.shift()(); };
  S.dispose = () => {
    if (S.dead) return;
    S.dead = true;
    SETS.delete(name);
    removeFx(S.fx);
    if (S.crowd) S.crowd.dispose();
    for (const id of S.npcs) { try { N.despawn(id); } catch { /* */ } }
    for (const id of S.statics) { try { V.removeStatic(id); } catch { /* */ } }
    for (const id of S.vids) { try { if (E.api('player').vehicle() !== id) V.despawn(id); } catch { /* */ } }
    for (const p of S.props) { try { p.dispose(); } catch { /* */ } }
    S.group.userData.dispose();
  };
  let chk = 0;
  S.fx = addFx({ frame(dt) {
    S.t += dt;
    if (S.queue.length) S.queue.shift()();
    if (S.ticks.length) { const L = S.ticks; S.ticks = []; S.ticks.push(...L.filter((f) => f(dt) !== false)); }
    if (S.crowd) { S.crowd.tick(dt); S.crowd.frame(); }
    if ((chk += dt) > 1) { chk = 0; if (dist(E.pos(), center) > R && !(S.mission && missionNow(E) === S.mission)) S.dispose(); }
  } });
  SETS.set(name, S);
  return S;
}

// שעה קבועה לסצנה: השעון רץ דקת משחק בשנייה, והכול קורה "בצהריים". בלי מעבר ליום הבא ובלי מסך שחור
function keepTime(E, from, to, set) { const h = E.tod(); if (h < from || h > to) { try { E.api('core').setTime(set); } catch { /* */ } } }
// צליל מתמשך (מנוף, מנוע) — נעצר לבד
function hum(k, id, sec, volume = 0.5) { let h = null; const A = k.E.api('audio'), off = () => { if (h) { try { A.stop(h); } catch { /* */ } h = null; } }; try { h = A.play(id, { loop: true, volume }); } catch { /* */ } k.after(sec, off); k.onDispose(off); }
// יוסף פונה אל מה שהוא עובד עליו
function faceTo(k, at) { const p = k.pos(); if (!p.vid) k.P.teleport(p.x, p.z, headingOf(at.x - p.x, at.z - p.z)); }
// רכב של המשימה שנשאר בעולם יחד עם הסט (לא נעלם מול העיניים כשהמשימה נגמרת)
function leaveCar(k, S, vid) { if (!vid || S.vids.includes(vid)) return; S.vids.push(vid); k.M.npcs = k.M.npcs.filter((v) => v !== vid); }
const acted = (k, action, prop) => logAction(k.M, k.s, k.E, action, prop);
// מסלול דרך כמה נקודות, על הכבישים (raw:true — קו ישר אל הנקודה, דרך שטח פתוח)
function routeVia(E, pts) {
  const net = E.env().net, out = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], r = (b.raw ? null : net.route(a, b)) || [[a.x, a.z], [b.x, b.z]];
    for (const p of r) { const l = out[out.length - 1]; if (!l || Math.hypot(l[0] - p[0], l[1] - p[1]) > 0.5) out.push([p[0], p[1]]); }
  }
  return out;
}

// המהירות המרבית לפי הפניות שבהמשך (בלימה מראש) — הנהג הפשוט מאט רק כשהוא כבר בפנייה, ובמהירות גבוהה יורד מהכביש
function corner(pts, s, want) {
  let v = want;
  for (let d = 6; d <= 78; d += 9) {
    const a = pointAlong(pts, s + d), b = pointAlong(pts, s + d + 13), t = Math.abs(wrap(b.heading - a.heading));
    const c = t > 1.1 ? 7 : t > 0.6 ? 10.5 : t > 0.3 ? 16 : 99;
    v = Math.min(v, Math.sqrt(c * c + 9 * Math.max(0, d - 4)));
  }
  return v;
}

// ---------- התיק הכחול של השטר ----------
const CASE = '#1f3a5a';
// תמיד במקום הגיוני: על המושב ליד הנהג כשנוסעים, ביד של יוסף כשהולכים
function carryCase(k) {
  const p = makeProp('briefcase', { color: CASE });
  let where = null, on = true;
  const C = {
    off() { if (!on) return; on = false; if (where === 'hand') k.pose(null, { prop: null }); p.group.removeFromParent(); where = null; },
    sync() {
      if (!on) return;
      const q = k.pos(), want = q.vid ? 'car:' + q.vid : 'hand';
      if (want === where) return;
      if (where === 'hand') k.pose(null, { prop: null });
      p.group.removeFromParent();
      where = want;
      if (q.vid) {
        const o = k.V.object3d(q.vid), s = k.V.seat ? k.V.seat(q.vid, 'passenger') : null;
        if (o) { o.add(p.group); p.group.position.set(s ? s.x : 0.4, (s ? s.y : 0.5) + 0.06, s ? s.z : 0); p.group.rotation.set(-0.25, 0.1, 0); }
      } else k.pose('carrySmall', { prop: p.group });
    },
  };
  k.onFrame(() => C.sync());
  k.onDispose(() => { C.off(); p.dispose(); });
  return C;
}
// התיק הפתוח על השולחן: מכסה על ציר, ובפנים השטר עם החותמת
function openCase() {
  const g = new THREE.Group(), c = mat(CASE, { r: 0.55 }), inn = mat('#c9b48a', { r: 0.9 }), br = mat('#c8a24a', { m: 0.8, r: 0.3 });
  const base = box(0.5, 0.07, 0.36, c); base.position.y = 0.035; g.add(base);
  const lin = box(0.46, 0.01, 0.32, inn); lin.position.y = 0.072; g.add(lin);
  const lid = new THREE.Group(); lid.position.set(0, 0.07, 0.18); g.add(lid);
  const top = box(0.5, 0.05, 0.36, c); top.position.set(0, 0.025, -0.18); lid.add(top);
  for (const x of [-0.14, 0.14]) { const l = box(0.04, 0.03, 0.02, br); l.position.set(x, 0.02, -0.365); lid.add(l); }
  const deed = makeProp('paper', { kind: 'deed', w: 0.42, d: 0.3 });
  deed.group.position.set(0, 0.08, 0); deed.group.rotation.y = Math.PI; g.add(deed.group);
  return { group: g, open(k) { lid.rotation.x = ease(k) * 1.9; }, dispose() { deed.dispose(); g.removeFromParent(); } };
}
function folder(color = '#8a5a2b', label = 'המכולה') {
  const g = new THREE.Group();
  const a = box(0.34, 0.03, 0.26, mat(color, { r: 0.85, m: 0 })); a.position.y = 0.015; g.add(a);
  const p = box(0.31, 0.012, 0.23, mat('#f2ede0', { r: 0.9, m: 0 })); p.position.set(0.012, 0.034, 0.004); g.add(p);
  const s = board(0.2, 0.08, (q, W, H) => { q.fillStyle = '#fff8e6'; q.fillRect(0, 0, W, H); words(q, label, W / 2, H / 2, H * 0.62, '#8c1d1d', 900); }, 128);
  s.rotation.x = -Math.PI / 2; s.position.y = 0.045; g.add(s);
  return { group: g, dispose() { for (const x of s.userData.own) x.dispose(); g.removeFromParent(); } };
}

// ====================================================================================================
// m26 — נגד השעון
// ====================================================================================================
const PLAZA = { x: 1926, z: 1703.5, h: 1.512 }; // הרחבה שמול העירייה (מערב הכיכר), רחוק מהאנדרטה שבאמצע. h — פונים לקהל (מזרחה), העירייה מאחור
const STOP = { x: 1946, z: 1678 }; // כאן עוצרים: ברחוב שמצפון לרחבה, בנתיב הימני
const STOP_HALL = { x: 1872, z: 1681.9 }, stopAt = (hall) => (hall ? STOP_HALL : STOP); // עם פנים לעירייה: מול הדלת שלה
const SOUTH = Math.PI - 0.06;
const DECK = 0.32;
// העוגנים של הטקס, בשמות של פנים העירייה (council_* במכונה 63): כדי להעביר את הסצנה פנימה מחליפים רק את הפונקציה הזאת.
// כל עוגן {x,y,z,h} (הגובה — הריצוף שרואים). door — הכניסה למעבר שבתוך הקהל (כ-13 מ' מהשולחן); seats — אמצע השורה הראשונה של הקהל; base — מרכז הבמה.
export function signingPlace(E) {
  const y = groundY(E, PLAZA.x, PLAZA.z), at = (r, f, up, dh) => ({ ...rel(PLAZA, r, f), y: y + up, h: PLAZA.h + dh });
  return { door: at(0, 15, 0, Math.PI), table: at(0, 1.75, DECK, 0), mayor: at(0, 0.75, DECK, 0), gideon: at(-1.7, 0.7, DECK, 0.35), alon: at(-2.1, 3.3, 0, Math.PI + 0.35), yosef: at(0, 3.0, 0, Math.PI), seats: at(0, 6.4, 0, Math.PI), base: { ...PLAZA, y } };
}

// הטקס: במה נמוכה, שולחן עם מפה ומסמך, עט מוזהב, רקע, דגלונים, גדר נמוכה, קהל עם מעבר באמצע
function ceremony(E) {
  const S = stay(E, 'm26-plaza', PLAZA);
  if (!S.isNew) return S;
  S.isNew = false;
  const A = signingPlace(E), y0 = A.base.y, h = PLAZA.h, ry = -h;
  const W = (r, f, up = 0) => { const p = rel(PLAZA, r, f); return [p.x, y0 + up, p.z]; };
  const put = (B, color, w, hh, d, r, f, up, extra = 0) => { const p = W(r, f, up); B.box(color, w, hh, d, p[0], p[1], p[2], ry + extra); };
  S.queue.push(() => {
    const B = batch();
    put(B, '#9a6b3f', 10, DECK, 5.4, 0, -0.35, DECK / 2);
    put(B, '#1f3f7a', 10.1, 0.2, 0.05, 0, 2.38, 0.12);
    put(B, '#d9b24a', 10.1, 0.04, 0.06, 0, 2.39, 0.25);
    // השטיח האדום: מהכביש אל המעבר שבקהל, ומשם עד השולחן
    put(B, '#a3202a', 1.8, 0.02, 18, 0, 11.4, 0.03); put(B, '#a3202a', 20, 0.018, 1.8, -10.9, 19.5, 0.03);
    for (const s of [-0.92, 0.92]) { put(B, '#c9a24a', 0.07, 0.024, 17, s, 10.6, 0.03); put(B, '#c9a24a', 18.6, 0.022, 0.07, -10.6, 19.5 + s, 0.03); }
    // השולחן: מפה כחולה, פס זהב
    put(B, '#234a8c', 2.5, 0.72, 0.85, 0, 1.75, DECK + 0.37); put(B, '#f1ecdd', 2.56, 0.04, 0.91, 0, 1.75, DECK + 0.75); put(B, '#d9b24a', 2.51, 0.05, 0.86, 0, 1.75, DECK + 0.62);
    // מסמך המכירה, ומעמד העט המוזהב
    put(B, '#fbf8ef', 0.42, 0.012, 0.3, 0.55, 1.72, DECK + 0.776, Math.PI);
    put(B, '#2b2018', 0.3, 0.05, 0.12, 0.92, 1.6, DECK + 0.795);
    B.pipe('#f2c02e', W(0.92, 1.6, DECK + 0.82), W(1.0, 1.5, DECK + 1.1), 0.014); B.pipe('#fff0b0', W(0.988, 1.515, DECK + 1.055), W(1.0, 1.5, DECK + 1.1), 0.018);
    // מיקרופון לראש העיר, רמקולים משני הצדדים
    B.pipe('#22252a', W(0.42, 1.95, DECK + 0.77), W(0.3, 1.45, DECK + 1.2), 0.012); { const p = W(0.29, 1.42, DECK + 1.23); B.sph('#1a1c20', 0.07, 0.07, 0.07, p[0], p[1], p[2]); }
    for (const r of [-4.6, 4.6]) { put(B, '#1d2025', 0.6, 1.1, 0.5, r, 1.7, DECK + 0.55); const p = W(r, 1.97, DECK + 0.6); B.cyl('#3a3f47', 0.42, 0.04, 0.42, p[0], p[1], p[2], ry, Math.PI / 2); }
    // רקע: מסגרת ועמודים
    for (const r of [-4.3, 4.3]) put(B, '#e9e4d6', 0.16, 3.6, 0.16, r, -2.75, DECK + 1.8);
    put(B, '#e9e4d6', 8.9, 0.14, 0.2, 0, -2.75, DECK + 3.62); put(B, '#c9c3b2', 8.5, 3.3, 0.06, 0, -2.77, DECK + 1.95);
    // דגלים ליד הרקע
    for (const [r, c] of [[-5.4, '#2f7fd1'], [5.4, '#2f7fd1'], [-6.5, '#f5b700'], [6.5, '#f5b700']]) { B.pipe('#d8d8d8', W(r, -2, 0), W(r, -2, 4.4), 0.035); put(B, c, 0.9, 1.5, 0.03, r + 0.48, -2, 3.55); }
    // עמודים ודגלונים מעל הקהל
    const P = []; for (const f of [4.4, 11, 17.6]) for (const r of [-9.4, 9.4]) { B.pipe('#8a8f96', W(r, f, 0), W(r, f, 4.8), 0.05); P.push(W(r, f, 4.7)); }
    for (const [a, b, sag] of [[0, 1, 0.8], [2, 3, 0.9], [4, 5, 0.9], [0, 2, 0.3], [2, 4, 0.3], [1, 3, 0.3], [3, 5, 0.3]]) B.bunting(P[a], P[b], sag);
    B.bunting(W(-4.3, -2.7, DECK + 3.6), P[0], 0.4); B.bunting(W(4.3, -2.7, DECK + 3.6), P[1], 0.4);
    // גדר נמוכה מסביב (עוצרת רכבים) עם פתח למעבר
    const rail = (r0, f0, r1, f1) => { const n = Math.max(1, Math.round(Math.hypot(r1 - r0, f1 - f0) / 2)); for (let i = 0; i <= n; i++) { const t = i / n, a = W(r0 + (r1 - r0) * t, f0 + (f1 - f0) * t, 0); B.cyl('#c9a24a', 0.07, 0.95, 0.07, a[0], a[1] + 0.47, a[2]); } B.pipe('#b3262f', W(r0, f0, 0.86), W(r1, f1, 0.86), 0.028); };
    rail(-9.6, 18, -1.3, 18); rail(1.3, 18, 9.6, 18); rail(-9.6, 4.2, -9.6, 18); rail(9.6, 4.2, 9.6, 18);
    S.add(B.mesh());
  });
  S.queue.push(() => {
    const bd = board(8.4, 3.2, (g, w, hh) => {
      const gr = g.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, '#1b3f7d'); gr.addColorStop(1, '#122a56'); g.fillStyle = gr; g.fillRect(0, 0, w, hh);
      g.strokeStyle = '#d9b24a'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, hh - 28);
      words(g, 'עיריית טורבו סיטי', w / 2, hh * 0.3, hh * 0.2, '#ffffff', 900);
      words(g, 'טקס חתימה', w / 2, hh * 0.58, hh * 0.17, '#f2c94c', 800);
      words(g, 'רחבת העירייה · ערב פסטיבל המגדלור', w / 2, hh * 0.82, hh * 0.095, '#cfe0ff', 700);
    }, 1024);
    const p = W(0, -2.68, DECK + 1.95); bd.position.set(...p); bd.rotation.y = Math.PI - h; S.add(bd);
  });
  // הקהל: שני גושים ומעבר באמצע, ילדים מקדימה, שלושה אנשי צוות בצדי הבמה
  const C = S.people(90), r = rand(2626), men = [];
  C.face = { x: A.mayor.x, z: A.mayor.z }; C.cheer = 0.05;
  for (let row = 0; row < 6; row++) for (let i = 0; i < 6; i++) for (const s of [-1, 1]) men.push([s * (1.75 + i * 1.22 + r() * 0.35), 6.4 + row * 1.35 + r() * 0.4, row === 0 && i < 5 ? 'kid' : null]);
  while (men.length) { const part = men.splice(0, 12); S.queue.push(() => { for (const [a, f, kind] of part) { const p = rel(PLAZA, a, f); C.add({ x: p.x, z: p.z, y: y0, h: h + Math.PI + (r() - 0.5) * 0.5, kind: kind || (r() < 0.16 ? 'elder' : r() < 0.4 ? 'bochur' : 'man') }); } }); }
  S.queue.push(() => { for (const [a, f, dh] of [[-3.9, -1.2, 0.2], [3.7, -1.0, -0.2], [3.0, -1.6, -0.1]]) { const p = rel(PLAZA, a, f); C.add({ x: p.x, z: p.z, y: y0 + DECK, h: h + dh, kind: 'man' }); } });
  S.queue.push(() => S.npc('mayor', A.mayor)); S.queue.push(() => S.npc('gideon', A.gideon));
  // מרדכי משדר מהצד, עם מיקרופון
  S.queue.push(() => {
    const p = { ...rel(PLAZA, 4.6, 3.6), h: h + Math.PI + 0.75 };
    S.npc('mordechai', p);
    const q = rel(p, 0.12, 0.3), mic = cyl(0.018, 0.2, mat('#15171b', { r: 0.4 })), head = new THREE.Mesh(G_SPH, mat('#c0392b', { r: 0.9 }));
    head.scale.setScalar(0.075); mic.position.set(q.x, y0 + 1.36, q.z); head.position.set(q.x, y0 + 1.48, q.z); S.add(mic); S.add(head);
  });
  S.queue.push(() => {
    const w = (id, a, b) => S.wall(id, rel(PLAZA, a[0], a[1]), rel(PLAZA, b[0], b[1]));
    w('e1', [-9.6, 18], [-1.3, 18]); w('e2', [1.3, 18], [9.6, 18]); w('n', [-9.6, -3], [-9.6, 18]); w('s', [9.6, -3], [9.6, 18]); w('w', [-9.6, -3], [9.6, -3]);
  });
  return S;
}

// שלב 1: הארכיונאי מחכה בדלת עם התיק מהכספת → F → לרכב
function m26Case(k) {
  const { E, st } = k;
  const door = k.poi('archive'), h = door.heading; // הדלת פונה לרחוב
  const at = { ...rel({ x: door.x, z: door.z, h }, -1.2, 0.9), h };
  const prop = makeProp('briefcase', { color: CASE });
  let given = 0;
  const close = () => !k.pos().vid && dist(k.pos(), at) < 2.6;
  return {
    enter() {
      keepTime(E, 11, 13.5, 11.8);
      st.phase = 'pick';
      const S = stay(E, 'm26-archive', at, 90), fresh = S.isNew; S.isNew = false;
      if (!k.get('archivist')) S.npc('archivist', at, { look: 'elder' });
      k.add(prop.group);
      const p = rel(at, 0.16, 0.36);
      prop.group.position.set(p.x, k.ground(at.x, at.z) + 0.92, p.z); prop.group.rotation.y = -h;
      k.onDispose(() => prop.dispose());
      if (!fresh) return;
      const bg = batch();
      for (const s of [-1, 1]) { const q = rel({ x: door.x, z: door.z, h }, s * 2.1, 0.35), y = k.ground(q.x, q.z); bg.cyl('#7a5236', 0.5, 0.5, 0.5, q.x, y + 0.25, q.z); bg.sph('#3f7a3a', 0.8, 0.8, 0.8, q.x, y + 0.85, q.z); }
      S.add(bg.mesh());
    },
    interact() {
      if (st.phase !== 'pick' || !close()) return false;
      st.phase = 'car'; given = 0.01;
      faceTo(k, at); k.pose('give'); k.N.gesture('archivist', 'thanks', 2);
      acted(k, 'receive', 'briefcase');
      k.after(0.45, () => { prop.group.visible = false; carryCase(k); k.sound('pickup'); });
      k.dirty();
      return true;
    },
    tick(dt) {
      const p = k.pos();
      if (st.phase === 'pick') { st.req = dist(p, at) > 45 ? { vehicle: true } : p.vid && p.kmh < 8 && dist(p, at) < 24 ? { foot: true } : null; k.look('archivist', { x: p.x, z: p.z }); return 'hold'; }
      given += dt;
      if (given > 0.6) st.req = { vehicle: true };
      return given > 0.6 && p.vid ? 'done' : 'hold';
    },
    target() { return st.phase !== 'pick' || dist(k.pos(), at) <= 2.1 ? null : { x: at.x + fwdX(h) * 1.1, z: at.z + fwdZ(h) * 1.1, radius: k.pos().vid ? 14 : 1.3, label: 'הארכיון' }; },
    objective() { return st.phase !== 'pick' ? 'קח את השטר לרכב — אלון מחכה מחוץ למטה' : close() ? 'F — קח את תיק השטר' : 'גש אל הארכיונאי בדלת הארכיון וקח את תיק השטר'; },
  };
}

// ---------- המסלול של m26 ----------
const HQ = { x: 2400.7, z: 1866.2 }, HQ_ALON = { x: 2404.1, z: 1865.2, h: -Math.PI / 2 };
const WAY = [
  { id: 'block', x: 2204, z: 1748.4, r: 26, label: 'הכיכר' },
  { id: 'north', x: 2150, z: 1578, r: 24, label: 'עוקפים מצפון' },
  { id: 'avenue', x: 2003.6, z: 1636, r: 22, label: 'השדרה' },
];
// שלושה ג'יפים: הרחוב שממנו נכנסים (from) ומרכז הצומת שבו הם מצטרפים (join)
const SUVS = [{ from: [2292.8, 1700], join: [2295.6, 1744] }, { from: [2238, 1660.4], join: [2196, 1665.5] }, { from: [2093, 1540], join: [2096, 1581] }];

// הרחוב סגור: משאית במה לרוחב, מחסומים, שלט ופועלים
function closedStreet(k, c, n = 4) {
  const B = batch(), h = c.h, y = k.ground(c.x, c.z);
  const W = (r, f, up) => { const p = rel(c, r, f); return [p.x, y + up, p.z]; };
  for (const r of [-4.2, -1.4, 1.4, 4.2]) {
    for (const s of [-0.95, 0.95]) { B.pipe('#e8e8e8', W(r + s, 0.35, 0), W(r + s, 0, 1.05), 0.03); B.pipe('#e8e8e8', W(r + s, -0.35, 0), W(r + s, 0, 1.05), 0.03); }
    for (let i = 0; i < 6; i++) { const p = W(r - 1.05 + 0.175 + i * 0.35, 0.02, 0.92); B.box(i % 2 ? '#ffffff' : '#d8322f', 0.35, 0.2, 0.05, p[0], p[1], p[2], -h); }
    const p = W(r, 1.0, 0.24); B.cyl('#f06a1a', 0.3, 0.48, 0.3, p[0], p[1], p[2]);
  }
  // חלקי הבמה שפורקים: ערמת קרשים ומסגרות
  for (let i = 0; i < 4; i++) { const p = W(-3.4, -3.2, 0.1 + i * 0.12); B.box(i % 2 ? '#a87a4a' : '#b98a55', 3.2, 0.1, 1.2, p[0], p[1], p[2], -h + i * 0.03); }
  for (let i = 0; i < 3; i++) B.pipe('#aeb4ba', W(1.5 + i * 0.5, -2.6, 0), W(1.7 + i * 0.5, -3.6, 2.6), 0.04);
  for (const r of [-2.2, 2.2]) B.pipe('#c9ccd1', W(r, 0.12, 0), W(r, 0.12, 2.5), 0.04);
  k.add(B.mesh());
  const sg = twoSided(() => board(4.6, 1.35, (g, w, hh) => { g.fillStyle = '#f5b700'; g.fillRect(0, 0, w, hh); g.strokeStyle = '#1b1b1b'; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, hh - 20); words(g, 'הרחוב סגור', w / 2, hh * 0.36, hh * 0.36, '#1b1b1b', 900); words(g, 'מקימים את הפסטיבל', w / 2, hh * 0.72, hh * 0.24, '#7a1f1f', 800); }), -h);
  sg.position.set(...W(0, 0.12, 1.9)); k.add(sg);
  // המשאית חוסמת באמת (רכב אמיתי)
  k.car('works_truck', { ...rel(c, 0.4, -6.2), h: h + Math.PI / 2 });
  const C = k.crowd(16);
  for (let i = 0; i < n; i++) { const a = [[-1.6, 1.9], [2.6, -2.2], [-2.6, -4.2], [3.6, 1.6]][i], q = rel(c, a[0], a[1]); C.add({ x: q.x, z: q.z, h: i === 0 ? h : h + 2 * i, kind: 'man', shirt: [0.98, 0.45, 0.08], pose: i === 0 ? 4 : 0 }); }
}

// ג'יפ שחור: מחכה ברחוב צד, מתפרץ לכביש לפני יוסף, חוסם לו את הנתיב ומאט אותו; כשעוקפים אותו — דוחף מהצד ורודף מאחור.
// נושר אחרי זמן, אחרי כמה מכות, או כשמתחמקים ממנו
function chaser(k, def, route, lens, i, hooks) {
  const [fx, fz] = def.from, [jx, jz] = def.join;
  const j = progressOn(route, lens, jx, jz, 1, route.length), jp = pointAlong(route, j.s + 14);
  const path = [[fx, fz], [jx, jz], [jp.x, jp.z], ...route.slice(jp.i).map((p) => [p[0], p[1]])];
  const JOIN = runLengths(path)[2], drv = createDriver(path, { speed: 20 }), RUN = Math.hypot(jx - fx, jz - fz);
  const E = k.E, c = { state: 'wait', T: 0, vid: null, bump: 0, hits: 0, passed: false, jam: 0 };
  let pi = j.i;
  c.spawn = () => { if (c.vid) return; E.api('traffic').clearArea((fx + jx) / 2, (fz + jz) / 2, RUN / 2 + 8); c.vid = k.car('mm_black_suv', { x: fx, z: fz, h: headingOf(jx - fx, jz - fz) }, { driver: 'ai' }); };
  c.drop = (why) => { if (c.state !== 'go') return; c.state = 'drop'; c.T = 0; hooks.drop(i, why); };
  c.hit = () => { if (c.state === 'go' && c.bump <= 0) { c.hits++; c.bump = 1.8; } };
  c.tick = (dt, ps) => {
    if (c.state === 'gone') return;
    const p = k.pos(), vp = Math.abs(p.speed || 0);
    if (c.state === 'wait') {
      if (ps > j.s - 220) c.spawn();
      // יוצא בזמן כזה שיגיע לצומת כשתי שניות לפני יוסף
      if (c.vid && ps > j.s - Math.max(15, vp) * (RUN / 9 + 2.4)) { c.state = 'go'; if (dist(p, { x: jx, z: jz }) > 55) E.api('traffic').clearArea(jx, jz, 16);  hooks.start(i); }
      return;
    }
    const v = k.vehicle(c.vid);
    if (!v) { c.state = 'gone'; return; }
    c.T += dt;
    const d = dist(v, p);
    if (c.state === 'drop') {
      // יורד מהנתיב אל שפת הכביש ונעצר שם (לא חוסם); נמחק רק כשלא רואים
      const e = rel(drv.poseAt(drv.progress() + 11), 4.3, 0), o = drv.control(v, dt, 9);
      // עצר בדיוק לפני יוסף ותוקע אותו — ממשיך לנסוע ומפנה את הנתיב (קודם עמד שם חצי דקה, והזמן נגמר)
      c.jam = d < 11 && vp < 2 ? c.jam + dt : Math.max(0, c.jam - dt);
      if (c.T >= 3.2 && c.jam > 1.5) { k.V.setControls(c.vid, drv.control(v, dt, 13).controls); return; }
      k.V.setControls(c.vid, c.T < 3.2 ? { ...o.controls, steer: clamp(wrap(headingOf(e.x - v.x, e.z - v.z) - v.heading) * 2.2, -1, 1) } : { brake: 1, handbrake: 1 });
      if (d > 170) { k.V.despawn(c.vid); c.state = 'gone'; }
      return;
    }
    // המרחק ביניהם לאורך המסלול של יוסף (me — הג'יפ; לפני הצומת — כאילו הוא עוד מאחוריו)
    const me = drv.progress(), gap = ps - (j.s + 14 + (me - JOIN)), off = progressOn(route, lens, p.x, p.z, pi, 24); pi = off.i;
    c.bump = Math.max(0, c.bump - dt);
    const joined = me > JOIN - 4;
    if (joined && gap > 9) c.passed = true;
    const want = !joined ? 15 : c.bump > 0 ? Math.max(5, vp - 3) : gap > 40 ? vp + 9 : gap > 9 ? vp + 5 : gap > -8 ? vp + 1.5 : gap > -26 ? Math.max(6, vp * 0.78) : 6;
    const out = drv.control(v, dt, corner(path, me, clamp(want, 5, 25))), ctl = out.controls;
    if (joined && Math.abs(wrap(v.heading - p.heading)) < 1) {
      let aim = null;
      if (gap <= -8 && gap > -34) {
        // לפניו: זז לנתיב שלו וחוסם
        const q = pointAlong(route, ps), lat = (p.x - q.x) * Math.cos(q.heading) + (p.z - q.z) * Math.sin(q.heading), f = drv.poseAt(me + 9 + Math.abs(v.speed) * 0.5);
        aim = rel(f, clamp(lat, -2.8, 2.8), 0);
      } else if (d < 15) aim = c.bump > 0 ? rel(drv.poseAt(me + 14), i % 2 ? 2.4 : -2.4, 0) : rel(p, 0, gap > 9 ? 1 : 3 + vp * 0.25); // לידו או מאחוריו: דוחף, ואחרי מכה מתרחק לרגע
      if (aim) ctl.steer = clamp(wrap(headingOf(aim.x - v.x, aim.z - v.z) - v.heading) * 2.2, -1, 1);
    }
    k.V.setControls(c.vid, ctl);
    if (out.teleport && d > 55) k.V.teleport(c.vid, out.teleport);
    c.jam = d < 10 && vp < 1.6 ? c.jam + dt : 0; // נתקעו זה בזה — הג'יפ מפנה
    if (c.jam > 2.5) c.drop('time');
    else if (c.passed && (d > 60 || off.dist > 90)) c.drop('lost');
    else if (c.T > 20 || c.hits >= 4) c.drop('time');
  };
  c.stop = () => { if (c.vid && c.state !== 'gone') { try { k.V.setControls(c.vid, { brake: 1, handbrake: 1 }); } catch { /* */ } } };
  return c;
}

// שלב 2: הנסיעה — מטה המשטרה, הרחוב הסגור, העיקוף והג'יפים
let lateN = 0; // אחרי שני כישלונות על הזמן — עוד 20 שנ', בשקט
function m26Drive(k) {
  const { E, s, st, M } = k, T = (s.time || 175) + (lateN >= 2 ? 20 : 0), say = s.talk || {};
  const hall = cityHall(E), STOP = stopAt(hall), r1 = routeVia(E, [k.poi('archive'), HQ]), r2 = routeVia(E, [HQ, ...WAY, STOP]);
  const l1 = runLengths(r1), l2 = runLengths(r2), L1 = l1[l1.length - 1], L2 = l2[l2.length - 1];
  let clock = 0, i1 = 1, i2 = 1, s2 = 0, way = 0, hand = 0, setup = 0, police = null, pdrv = null, dmg = null, warned = false, plaza = null, stuckT = 0;
  const said = new Set(), once = (id, f) => { if (!said.has(id)) { said.add(id); f(); } };
  const talk = (id) => once(id, () => { if (say[id]) E.say(M, say[id]); });
  const file = folder(), door = signingPlace(E).door;
  const suvs = SUVS.map((d, i) => chaser(k, d, r2, l2, i, {
    start: () => { k.warn(['ג׳יפ שחור מרחוב צד! הוא של גדעון — עקוף אותו', 'עוד אחד! הוא חוסם את הנתיב', 'ג׳יפ שלישי! עוד רגע ברחבה, אל תוותר'][i]); k.sound('horn'); },
    drop: (n, why) => k.note(why === 'lost' ? 'התחמקת ממנו!' : n === 2 ? 'הסירנה של אלון מאחוריך — הג׳יפ עצר' : 'הג׳יפ נשאר מאחור', { urgent: true }),
  }));
  const nearAlon = () => dist(k.pos(), HQ_ALON);
  return {
    enter() {
      keepTime(E, 11, 12.6, 11.9);
      st.phase = 'hq'; st.req = { vehicle: true };
      // אלון מלווה את הנסיעה: המשטרה לא עוצרת את יוסף בגלל המרוץ
      { const Pol = E.api('police'); Pol.clear && Pol.clear('mission:m26'); } // הניידות הרגילות כבויות לכל המשימה (police: false בנתונים)
      carryCase(k);
      talk('go');
      k.npc('alon', HQ_ALON);
      // הניידת של אלון חונה מעבר לכביש (לא בדרך של יוסף), ואחר כך נוסעת אחריו עד הרחבה
      police = k.car('police_block', { x: 2394.3, z: 1868.5, h: -0.06 });
      k.add(file.group); k.onDispose(() => file.dispose());
      k.onFrame(() => { const g = hand < 5 && k.get('alon'); if (g) { file.group.position.set(g.x + fwdX(g.heading) * 0.36, g.y + 1.08, g.z + fwdZ(g.heading) * 0.36); file.group.rotation.set(0.25, -g.heading, 0); } });
    },
    event(type, e) {
      if (type === 'vehicle:collision' && e.vid === k.pos().vid && e.otherVid) for (const c of suvs) if (c.vid === e.otherVid) c.hit();
    },
    tick(dt) {
      const p = k.pos();
      clock += dt;
      // המכות של הג'יפים — רעש ודחיפה, לא הרס של הרכב
      if (p.vid && dmg !== p.vid) { if (dmg) k.V.setDamageMul(dmg, 1); dmg = p.vid; k.V.setDamageMul(dmg, 0.25); }
      const v = p.vid && k.vehicle(p.vid);
      if (v && v.damage >= 0.999) return { fail: 'wrecked' };
      if (clock > T) { lateN++; return { fail: 'time' }; }
      if (!warned && T - clock < 25) { warned = true; k.warn('ראש העיר כבר מחזיק את העט — מהר!'); }
      // הדברים הכבדים — כשמתקרבים, אחד בכל פעם
      if (setup === 0 && clock > 0.3) { setup = 1; if (st.phase === 'hq') closedStreet(k, { x: 1913.4, z: 1838, h: SOUTH }, 2); }
      if (setup === 1 && (st.phase !== 'hq' || p.x > 2150)) { setup = 2; closedStreet(k, { x: 2185.5, z: 1749.4, h: Math.PI / 2 - 0.06 }, 4); }
      if (!plaza && !hall && st.phase !== 'hq' && dist(p, PLAZA) < 190) plaza = ceremony(E);
      if (st.phase === 'hq') {
        const pr = progressOn(r1, l1, p.x, p.z, i1, 14); i1 = pr.i;
        if (pr.s / L1 > 0.12) talk('speech');
        const near = nearAlon() < 11;
        k.look('alon', { x: p.x, z: p.z });
        if (nearAlon() < 45) once('wave', () => k.N.wave('alon', true));
        if (near && p.kmh < 9 && !hand) { hand = 0.01; k.N.wave('alon', false); const g = k.get('alon'), w = v && rel(v, 1.75, 0.35); if (g && w && dist(g, w) < 6) k.N.walkTo('alon', w.x, w.z); }
        if (hand) {
          if (!near) { hand = 0; k.warn('עצור ליד אלון — הוא מחזיק את תיק המכולה'); } else hand += dt;
          if (hand > 1.3) {
            // התיק עובר מהיד שלו אל המושב
            const ob = k.V.object3d(p.vid), seat = k.V.seat(p.vid, 'passenger');
            if (ob) { ob.add(file.group); file.group.position.set((seat ? seat.x : 0.4) - 0.05, (seat ? seat.y : 0.5) + 0.03, (seat ? seat.z : 0) + 0.12); file.group.rotation.set(0, 0.2, 0); }
            hand = 9; k.sound('pickup'); k.note('תיק המכולה אצלך');
            acted(k, 'receive', 'folder');
            talk('file');
            st.phase = 'way';
            k.N.board('alon', { vid: police, seat: 'driver', speed: 2.8 });
            k.after(6.5, () => { const h0 = k.vehicle(police), rd = k.N.riding('alon'); if (!h0) return; if (!rd || rd.phase !== 'in') k.N.board('alon', { vid: police, seat: 'driver', instant: true }); k.V.setSiren(police, true); k.V.setDriver(police, 'ai'); pdrv = createDriver([[h0.x, h0.z], [2396.6, 1852], ...r2.filter((q) => q[1] < 1846 || q[0] < 2380)], { speed: 18 }); });
            k.dirty();
          }
        }
        return 'hold';
      }
      // ---- מהמטה אל הרחבה ----
      const pr = progressOn(r2, l2, p.x, p.z, i2, 16), home = dist(p, STOP); i2 = pr.i; s2 = Math.max(s2, pr.s);
      while (way < WAY.length && (dist(p, WAY[way]) < WAY[way].r || home < 70)) { if (WAY[way].id === 'block') { talk('blocked'); k.note('הרחוב לכיכר סגור — עוקפים מצפון', { urgent: true }); } way++; k.sound('checkpoint'); k.dirty(); }
      for (const c of suvs) { c.tick(dt, home < 90 ? -1e9 : s2); if (home < 150) c.drop('time'); }
      const u = s2 / L2;
      if (way >= 1 && u > 0.42) talk('gideon');
      if (u > 0.88) talk('pen');
      // פקק לפני העירייה (מכוניות שנתקעו זו בזו לרוחב הנתיב): אחרי 3.5 שניות בעמידה הן מתפנות
      stuckT = p.vid && p.kmh < 5 && home > 14 ? stuckT + dt : Math.max(0, stuckT - dt * 2);
      if (stuckT > 3.5) { stuckT = -5; const a = rel({ x: p.x, z: p.z, h: p.heading }, 0, 9); E.api('traffic').clearArea(a.x, a.z, 9); k.note('הסירנה של אלון מפנה לך דרך', { urgent: true }); }
      // הניידת מאחור: שומרת על כ-35 מ', ולא עוקפת — קודם היא המשיכה לעירייה כשיוסף התעכב, ועמדה בנתיב שלו 20 מ' מהדלת עד שנגמר הזמן
      const q = pdrv && k.vehicle(police);
      if (q) { const d = dist(q, p), ahead = progressOn(r2, l2, q.x, q.z, 1, r2.length).s > s2 - 14, end = ahead || dist(q, STOP) < 30 || (d < 12 && p.kmh < 12), o = pdrv.control(q, dt, corner(pdrv.pts, pdrv.progress(), d > 70 ? 23 : d > 32 ? 16 : Math.max(0, p.kmh / 3.6 - 3))); k.V.setControls(police, end ? { brake: 1 } : o.controls); if (o.teleport && d > 40 && !end) k.V.teleport(police, o.teleport); }
      return home < 13 || (!hall && dist(p, door) < 26) ? 'done' : 'hold';
    },
    target() {
      if (st.phase === 'hq') return { x: HQ.x, z: HQ.z, radius: 8, label: 'אלון' };
      const w = WAY[way];
      return w ? { x: w.x, z: w.z, radius: w.r, label: w.label } : { x: STOP.x, z: STOP.z, radius: 13, label: hall ? 'דלת העירייה' : 'רחבת העירייה' };
    },
    objective() {
      // השעון עצמו מוצג בכרטיס המשימה (timeLeft)
      if (st.phase === 'hq') return nearAlon() < 60 ? 'עצור ליד אלון וקח את תיק המכולה' : 'סע למטה המשטרה — אלון מחכה עם תיק המכולה';
      return ['סע לעירייה לפני החתימה', 'הרחוב סגור — עקוף מצפון', 'חזור דרומה בשדרה אל העירייה', hall ? 'ימינה אל העירייה! עצור ליד הדלת' : 'ימינה אל העירייה! עצור ליד השטיח האדום'][way];
    },
    timeLeft: () => Math.max(0, T - clock),
    exit() {
      if (dmg) k.V.setDamageMul(dmg, 1);
      for (const c of suvs) c.stop();
      if (police) { try { k.V.setSiren(police, false); k.V.setControls(police, { brake: 1, handbrake: 1 }); } catch { /* */ } M._alonCar = police; }
    },
  };
}

// ---------- הטקס בפנים: אולם המועצה (החדרים של מכונה 63). קיים מבנה 'cityhall' ב-city.rooms() — הטקס שם; אין — הרחבה שבחוץ ----------
function cityHall(E) { try { const C = E.api('city'), RM = C && typeof C.rooms === 'function' ? C.rooms() : null, d = RM && RM.door ? RM.door('cityhall') : null; return d && Number.isFinite(d.x) ? { RM, door: d } : null; } catch { return null; } }
// o: { phase(), go(p), say, out() } — הבמה מחזיקה את השלב; כאן האנשים, השולחן והצילומים. קואורדינטות: של הערכה (פנימה = z שלילי)
function insideSigning(k, hall, o) {
  const { E, M } = k, { RM } = hall, P = {}, cast = { mayor: 'm26_mayor', gideon: 'm26_gideon', alon: 'm26_alon' }, crowd = [];
  let R = null, talk = null, cheered = false;
  const here = () => R && RM.building && RM.building() === 'cityhall';
  const A = (id) => R.anchor('council_' + id), pt3 = (x, z, up) => ({ x, y: A('table').y + up, z });
  const shot = (x, z, up, lx, lz, lu, fov, sec = 40) => { if (here()) R.shot({ ...pt3(x, z, up), fov }, pt3(lx, lz, lu), sec); };
  const face = (id, fov = 40) => { const q = P[id]; if (!q) return; const s = Math.sin(q.yaw), c = Math.cos(q.yaw); shot(q.x + s * 1.75 + c * 0.55, q.z - c * 1.75 + s * 0.55, 1.68, q.x, q.z, 1.48, fov); };
  const wide = () => { const t = A('table'); shot(t.x + 3.1, t.z + 3.3, 2.1, t.x - 0.2, t.z - 1.2, 1.2, 52); };
  const deed = () => { const t = A('table'); shot(t.x + 0.35, t.z - 0.1, 1.72, t.x + 0.35, t.z - 0.95, 0.8, 44); };
  const hallShot = () => { const m = A('mayor'); shot(m.x - 1.9, m.z - 1.6, 2.6, m.x + 0.4, m.z + 9, 0.8, 58); };
  const lookAll = (id) => { const q = id && P[id]; for (const n of Object.keys(P)) if (P[n].state !== 'walk') P[n].faceT = n === id || !q ? { x: R.st.x, z: R.st.z } : { x: q.x, z: q.z }; };
  // נכנסים (גם שוב, אחרי שיצאו באמצע): מעמידים הכול לפי השלב
  const off = RM.onEnter('cityhall', (r) => {
    if (!k.st || o.phase() === 'end' || o.phase() === 'leave' || o.phase() === 'gideon') return;
    R = r; for (const n of Object.keys(P)) delete P[n]; crowd.length = 0;
    const ph = o.phase();
    if (ph === 'talk' || ph === 'talk2') o.go(ph === 'talk' ? 'run' : 'file');
    const at = o.phase(), t = A('table');
    R.command('mayor_hidden', true); R.command('signing', at === 'out' ? 'cancelled' : 'ready'); if (at !== 'run') R.command('deed_placed', true);
    const man = (n, q, name) => r.addPerson({ id: cast[n], char: n, name, room: 'council', at: { x: q.x, z: q.z, yaw: q.yaw } }).then((x) => { if (R === r) P[n] = x; }).catch(() => {});
    man('mayor', A('mayor'), 'ראש העיר'); man('gideon', A('gideon'), 'גדעון');
    man('alon', at === 'run' ? { x: t.x + 6.5, z: t.z + 4.6, yaw: Math.PI / 2 * -1 } : A('alon'), 'רס״ר אלון');
    // הקהל בשורות הכיסאות
    const rnd = rand(2626), n = E.quality() === 'low' ? 10 : 18, seats = [];
    for (const z of [-26.6, -28.4, -24.8]) for (const s of [-1, 1]) for (let i = 0; i < 8; i++) seats.push({ x: s * 5 - 2.6 + 0.65 * (i + 0.5), z, near: Math.abs(s * 5 - 2.6 + 0.65 * (i + 0.5)) });
    const pick = seats.map((q) => ({ q, w: q.near * 0.35 + rnd() * 2.4 })).sort((a, b) => a.w - b.w).slice(0, n).map((x) => x.q);
    const add = (i) => { if (R !== r || !here() || i >= pick.length) return; const q = pick[i], kind = i % 6 === 5 ? 'boy' : i % 4 === 3 ? 'elder' : 'visitor'; r.addPerson({ id: 'm26_c' + i, role: kind, v: i % 4, room: 'council', at: { x: q.x, z: q.z, yaw: 0, sit: true, seatH: 0.47 } }).then((x) => { if (R === r) { crowd.push({ x, q }); r.after(0.05, () => add(i + 1)); } }).catch(() => {}); };
    add(0);
    r.removeAction('sign_table'); r.removeAction('council');
    k.roomAction(r, { id: 'm26_deed', room: 'council', at: [t.x, t.z], r: 1.9, text: 'להניח את השטר על השולחן', when: () => o.phase() === 'run' && !!P.mayor && !!P.gideon, run: first });
    k.roomAction(r, { id: 'm26_file', room: 'council', at: [A('alon').x, A('alon').z + 0.8], r: 2.4, text: 'לתת לאלון את תיק המכולה', when: () => o.phase() === 'file' && !!P.alon, run: second });
  });
  // שיחה: יוסף עומד, המצלמה על מי שמדבר, F מדלג על שורה (המנוע)
  function dialogue(lines, shots, onLine, then) {
    R.locked = true; k.cinema(true); talk = { lines, shots, onLine };
    E.say(M, { kind: 'scene', lines, npc: false }, () => { talk = null; for (const n of Object.keys(P)) R.people.talk(P[n], false); k.cinema(false); if (here()) { R.shot(pt3(0, 0, 0), pt3(0, 0, 0), 0); R.locked = false; } then(); });
  }
  function voice(e) {
    if (!talk || !here()) return;
    const l = talk.lines.find((x) => x.id === e.lineId); if (!l) return;
    k.alive();
    for (const n of Object.keys(P)) R.people.talk(P[n], n === l.char);
    lookAll(l.char);
    const s = talk.shots[l.id]; if (s) s(); else if (P[l.char]) face(l.char); else wide();
    talk.onLine(l.id);
  }
  function first() {
    const y = A('yosef');
    o.go('talk'); R.command('deed_placed', true); R.command('signing', 'pen_up');
    R.walker.place(y.x, y.z, y.yaw, y.storey); k.sound('clank'); acted(k, 'give', 'briefcase');
    R.after(8, () => { const a = A('alon'); if (P.alon) R.people.go(P.alon, [a.x, a.z, a.yaw]); });
    dialogue((o.say.stop || {}).lines || [], { 'm26.09': wide, 'm26.12': deed }, (id) => {
      if (id === 'm26.12') R.after(3.2, () => { if (talk) face('mayor'); });
      if (id === 'm26.13') R.command('signing', 'pen_down');
    }, () => o.go('file'));
    wide();
  }
  // אלון פונה אל גדעון (לא אל יוסף) ומצביע עליו: שניהם בתמונה, יוסף זז הצידה
  function accuse() {
    const a = P.alon, g = P.gideon;
    if (!a || !g) { face('alon', 46); return; }
    const y = A('alon'), d = Math.sign(a.x - g.x) || -1, mx = (a.x + g.x) / 2, mz = (a.z + g.z) / 2;
    R.walker.place(y.x + d * 1.25, y.z + 0.5, y.yaw, y.storey);
    a.faceT = { x: g.x, z: g.z }; g.faceT = { x: a.x, z: a.z }; a.anim.point(true);
    shot(mx + d * 0.5, mz + 4.1, 1.85, mx + d * 0.15, mz, 1.3, 46);
  }
  function second() {
    o.go('talk2'); acted(k, 'give', 'folder'); k.sound('click');
    dialogue((o.say.cancel || {}).lines || [], { 'm26.15': accuse }, (id) => {
      if (id !== 'm26.16') return;
      if (P.alon) P.alon.anim.point(false);
      R.after(1.6, () => { if (here()) { R.command('signing', 'cancelled'); k.sound('click'); } });
      R.after(3.0, () => { if (here()) { cheer(); if (talk) hallShot(); } });
      R.after(6.4, () => { if (talk) face('mayor', 44); });
    }, () => { cheer(); o.go('out'); });
  }
  function cheer() { if (cheered || !here()) return; cheered = true; k.sound('cheer'); for (const c of crowd) R.people.place(c.x, { x: c.q.x, z: c.q.z - 0.42, yaw: 0 }, 'talk'); R.after(9, () => { for (const c of crowd) if (here()) R.people.talk(c.x, false); }); }
  k.onDispose(() => { if (typeof off === 'function') off(); if (here()) { R.locked = false; R = null; } });
  return {
    here, event(type, e) { if (type === 'audio:voice-start' && e) voice(e); },
    tick() {
      if (here()) { const ph = o.phase(), a = /^(run|file)$/.test(ph) && R.anchor('council_table'), g = a ? { x: a.x, z: a.z, storey: a.storey, label: 'שולחן החתימה' } : null; R.goal = ph === 'file' && P.alon ? { x: P.alon.x, z: P.alon.z, storey: P.alon.si, label: 'רס"ר אלון' } : g; }
      if (o.phase() === 'out' && RM.state && RM.state() === 'out') o.out(); },
    target: () => (here() || (RM.state && RM.state() !== 'out') ? null : { x: hall.door.x, z: hall.door.z, radius: 1.6, label: 'דלת העירייה' }),
    objective() {
      const ph = o.phase(), room = here() ? RM.room() : null;
      if (ph === 'out') return 'האי נשאר של העיר! צא מהעירייה, חזרה לרכב';
      if (!room) return ph === 'run' ? 'רוץ עם התיק אל דלת העירייה, לפני שהעט יורד!' : 'חזור לאולם המועצה';
      if (room !== 'council') return 'עלה במדרגות אל אולם המועצה';
      return ph === 'run' ? 'רוץ אל שולחן החתימה והנח את השטר (F)' : ph === 'file' ? 'גש אל אלון ותן לו את תיק המכולה (F)' : 'אולם המועצה';
    },
  };
}

// שלב 3: רצים עם התיק במעבר שבקהל, מניחים אותו לפני העט, והעיר מקבלת את האי בחזרה
function m26Sign(k) {
  const { E, s, st, M } = k, A = signingPlace(E), say = s.talk || {}, hall = cityHall(E), STOP = stopAt(hall), base = hall ? { x: hall.door.x, z: hall.door.z } : PLAZA;
  let IN = null, line = '', gAt = null, quiet = 0, S = null, cas = null, op = null, file = null, phase = '', C = null, conf = false, tOpen = 0, gasp = false, ph = null;
  const W = (r, f, up) => { const p = rel(PLAZA, r, f); return { x: p.x, y: A.base.y + up, z: p.z }; };
  const shot = (r, f, up, lr, lf, lu, fov) => { const a = W(r, f, up), b = W(lr, lf, lu); return { x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov }; };
  const wide = shot(4.4, 5.0, 2.5, -0.5, 1.0, 1.35, 50), crowdShot = shot(1.9, -1.9, 2.9, -0.4, 9, 0.9, 58);
  const CASE_R = -0.72; // התיק בצד השולחן: המכסה הפתוח לא מסתיר את יוסף
  const go = (p) => { phase = st.phase = p; k.dirty(); };
  const lines = (id) => (say[id] && say[id].lines) || [];
  // הטלפון של יוסף — הקול של ריבי
  function phone(on) {
    if (on === !!(ph && ph.on)) return;
    if (!ph) { const g = new THREE.Group(), b = box(0.075, 0.15, 0.012, mat('#14161a', { r: 0.3 })), sc = box(0.066, 0.135, 0.004, mat('#7fc4ff', { e: 0x3a8fd8, ei: 0.8 })); b.position.y = 0.07; sc.position.set(0, 0.07, -0.008); g.add(b, sc); ph = { g, on: false }; }
    ph.on = on;
    if (on) k.pose('give', { prop: ph.g }); else k.pose(null, { prop: null });
  }
  function close(id) {
    const g = k.get(id); if (!g || phase !== 'talk') return;
    const p = rel({ x: g.x, z: g.z, h: g.heading }, 0.55, 1.75);
    k.cam({ x: p.x, y: g.y + 1.68, z: p.z, lx: g.x, ly: g.y + 1.5, lz: g.z, fov: 38, hold: true });
  }
  function first() {
    go('talk'); st.req = null;
    k.lock(true); k.P.teleport(A.yosef.x, A.yosef.z, A.yosef.h);
    cas.off();
    op = openCase(); S.props.push(op); S.add(op.group);
    { const t = W(CASE_R, 1.9, DECK + 0.785); op.group.position.set(t.x, t.y, t.z); op.group.rotation.y = -PLAZA.h + Math.PI; }
    k.pose('give'); k.sound('clank'); k.after(0.9, () => { if (!ph || !ph.on) k.pose(null); });
    acted(k, 'give', 'briefcase');
    k.onTick((dt) => { if (tOpen < 1) { tOpen = Math.min(1, tOpen + dt / 0.9); op.open(tOpen); } });
    C.face = { x: A.yosef.x, z: A.yosef.z }; C.cheer = 0.12;
    for (const id of ['gideon', 'mayor', 'mordechai']) k.look(id, { x: A.yosef.x, z: A.yosef.z });
    // אלון נכנס מהצד בזמן שראש העיר קורא
    k.npc('alon', { ...rel(PLAZA, -6.2, 4.9), h: PLAZA.h + Math.PI / 2 }, { keep: true }); S.npcs.add('alon');
    k.after(9, () => k.walk('alon', { x: A.alon.x, z: A.alon.z }, { h: A.alon.h }));
    k.dialogue(lines('stop'), {
      wide, alias: { rivi: 'yosef' },
      shots: { 'm26.09': 'wide', 'm26.12': shot(CASE_R - 0.35, 1.05, DECK + 1.5, CASE_R, 1.93, DECK + 0.84, 40) },
      onLine: (id) => {
        line = id;
        phone(id === 'm26.11' || id === 'm26.13');
        if (id === 'm26.12') k.after(3.2, () => { if (line === id) close('mayor'); });
        if (id === 'm26.14') k.N.gesture('gideon', 'brace', 2);
      },
      then: () => { phone(false); go('file'); },
    });
  }
  function second() {
    go('talk2');
    k.pose('give', { prop: file.group });
    acted(k, 'give', 'folder');
    k.after(0.9, () => { k.pose(null, { prop: null }); S.add(file.group); file.held = true; });
    k.onFrame(() => { const q = file.held && k.get('alon'); if (q) { file.group.position.set(q.x + fwdX(q.heading) * 0.34, q.y + 1.05, q.z + fwdZ(q.heading) * 0.34); file.group.rotation.set(0.3, -q.heading, 0); } });
    k.dialogue(lines('cancel'), {
      wide, shots: { 'm26.15': shot(1.2, 4.3, 1.9, -1.9, 1.7, 1.45, 44) },
      onLine: (id) => {
        line = id;
        if (id === 'm26.15') { k.N.point('alon', true); k.look('alon', { x: A.gideon.x, z: A.gideon.z }); k.after(2.4, () => k.N.point('alon', false)); C.face = { x: A.gideon.x, z: A.gideon.z }; }
        if (id === 'm26.16') {
          C.face = { x: A.mayor.x, z: A.mayor.z };
          k.after(1.4, () => { C.cheer = 0.55; });
          k.after(3.0, () => { C.cheer = 1; k.sound('cheer'); confetti(); if (line === id) k.cam({ ...crowdShot, hold: true }); });
          k.after(6.4, () => { if (line !== id) return; k.N.wave('mayor', true); k.cam({ ...shot(-1.1, 3.1, 1.95, 0, 0.75, 1.75, 42), hold: true }); });
        }
      },
      then: () => { line = ''; k.sound('cheer'); leave(); },
    });
  }
  // הטקס נגמר, השליטה חוזרת: מרדכי ברדיו, הקהל מתפזר, וגדעון כבר מחכה ליד הרכב של יוסף
  function leave() {
    C.cheer = 0.7; C.face = { x: A.mayor.x, z: A.mayor.z };
    k.N.wave('mayor', false); k.look('gideon', null);
    if (say.radio) E.say(M, say.radio);
    const v = carV(), y = k.ground(STOP.x, STOP.z), from = hall ? k.pos() : A.yosef;
    gAt = v ? { ...rel({ x: v.x, z: v.z, h: v.heading }, -2.0, -1.4) } : rel(PLAZA, -1.5, 20);
    gAt.h = headingOf(from.x - gAt.x, from.z - gAt.z); gAt.y = E.api('city').onRoad(gAt.x, gAt.z) ? y : undefined;
    S.npc('gideon', gAt);
    k.after(5, () => { C.cheer = 0.35; });
    // חלק מהקהל הולך הביתה, קבוצות קבוצות
    const go2 = C.list.filter((a, n) => n % 3 === 0 && !a.path);
    go2.forEach((a, n) => k.after(1.5 + n * 0.45, () => { const s = n % 2 ? 1 : -1, q1 = rel(PLAZA, s * (11 + (n % 4)), 20 + (n % 5)), q2 = rel(PLAZA, s * 34, 26 + (n % 7) * 2); C.walk(a, [q1, q2], { speed: 1.1 + (n % 5) * 0.12, onEnd: 'remove' }); }));
    go('leave');
  }
  const carV = () => { const id = k.V.nearest(STOP.x, STOP.z, 40, (o) => o.id !== M._alonCar && o.driver !== 'ai'); return id && k.vehicle(id); };
  // רגע לבד: גדעון עוצר את יוסף ליד הרכב
  function last() {
    if (phase === 'gideon') return;
    go('gideon');
    const p = k.pos(), g = k.get('gideon');
    if (p.vid || !g || dist(p, g) > 9) { E.say(M, { kind: 'call', lines: lines('gideon') }, () => go('end')); return; }
    const a = headingOf(p.x - g.x, p.z - g.z);
    S.npc('gideon', { x: g.x, z: g.z, y: g.y, h: a }); k.P.teleport(p.x, p.z, a + Math.PI);
    const c1 = rel({ x: g.x, z: g.z, h: a }, 0.5, 1.6), c2 = rel({ x: g.x, z: g.z, h: a }, 0.95, 2.5);
    k.dialogue(lines('gideon'), { shots: { 'm26.19': 'hold' }, then: () => { k.N.wave('gideon', false); go('end'); } });
    k.dolly({ x: c2.x, y: g.y + 1.75, z: c2.z, lx: g.x, ly: g.y + 1.45, lz: g.z, fov: 40 }, { x: c1.x, y: g.y + 1.66, z: c1.z, lx: g.x, ly: g.y + 1.56, lz: g.z, fov: 34 }, 5.5);
  }
  // נייר צבעוני מעל הקהל — קריאת ציור אחת
  function confetti() {
    if (conf) return;
    conf = true;
    const n = E.quality() === 'low' ? 110 : 200, geo = new THREE.PlaneGeometry(0.11, 0.07), m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), im = new THREE.InstancedMesh(geo, m, n), r = rand(77), P = [];
    im.frustumCulled = false; im.userData.own = [geo, m];
    for (let i = 0; i < n; i++) { const p = W((r() - 0.5) * 17, 1 + r() * 15, 5 + r() * 4); P.push({ x: p.x, y: p.y, z: p.z, a: r() * 6, w: 2 + r() * 4, v: 0.8 + r() * 0.7 }); im.setColorAt(i, _c.set(FLAGS[i % FLAGS.length])); }
    S.add(im);
    let t = 0;
    S.ticks.push((dt) => {
      t += dt; let live = false;
      for (let i = 0; i < n; i++) { const p = P[i]; if (p.y > A.base.y + 0.03) { live = true; p.y -= p.v * dt; p.x += Math.sin(t * 2 + p.a) * 0.4 * dt; p.a += p.w * dt; } _o.position.set(p.x, p.y, p.z); _o.rotation.set(p.a, p.a * 0.7, 0); _o.scale.setScalar(1); _o.updateMatrix(); im.setMatrixAt(i, _o.matrix); }
      im.instanceMatrix.needsUpdate = true;
      return live;
    });
  }
  const off = (p) => Math.abs((p.x - PLAZA.x) * Math.cos(PLAZA.h) + (p.z - PLAZA.z) * Math.sin(PLAZA.h));
  return {
    enter() {
      keepTime(E, 11, 13.6, 12.4);
      if (hall) { S = stay(E, 'm26-hall', base, 150); S.isNew = false; C = S.people(1); }
      else { S = ceremony(E); if (dist(k.pos(), PLAZA) < 45) S.flush(); C = S.people(90); }
      go('run'); st.req = { foot: true };
      if (hall) IN = insideSigning(k, hall, { phase: () => phase, go, say, out: () => { if (cas) cas.off(); leave(); } });
      cas = carryCase(k);
      file = folder(); S.props.push(file);
      // הניידת של אלון ליד הרחבה
      const p0 = k.pos(), mine = p0.vid && k.vehicle(p0.vid), pose = mine ? { ...rel(mine, 0, -13), h: mine.heading } : { x: 1961, z: 1676.8, h: -Math.PI / 2 - 0.06 }, q = M._alonCar && k.vehicle(M._alonCar);
      if (!q) M._alonCar = k.car('police_block', pose); else if (dist(q, STOP) > 60 || dist(q, p0) < 8) k.V.teleport(M._alonCar, { x: pose.x, z: pose.z, heading: pose.h });
    },
    event(type, e) { if (IN) IN.event(type, e); },
    interact() {
      const p = k.pos();
      if (p.vid || IN) return false;
      if (phase === 'run' && dist(p, A.yosef) < 2.6 && k.get('mayor')) { k.N.talk('mayor', false); first(); return true; }
      if (phase === 'file' && dist(p, A.alon) < 3.6) { second(); return true; }
      return false;
    },
    tick(dt) {
      const p = k.pos();
      if (phase === 'end') return 'done';
      if (IN && phase !== 'leave' && phase !== 'gideon') { IN.tick(); return 'hold'; }
      if (phase === 'leave') {
        quiet += dt; k.look('gideon', { x: p.x, z: p.z });
        if (!E.busy(M) && (dist(p, gAt) < 3.4 || p.vid || quiet > 75 || dist(p, base) > 90)) last();
      }
      if (phase === 'run') {
        const d = dist(p, A.yosef);
        C.face = d < 26 ? { x: p.x, z: p.z } : { x: A.mayor.x, z: A.mayor.z }; // הקהל מסתובב אל מי שרץ במעבר
        if (!st._speech && k.get('mayor') && k.get('gideon')) { st._speech = true; k.N.talk('mayor', true); k.N.gesture('gideon', 'watch', 3); k.look('gideon', { x: A.mayor.x, z: A.mayor.z }); }
        if (d < 12 && !gasp) { gasp = true; k.look('mayor', { x: p.x, z: p.z }); k.look('gideon', { x: p.x, z: p.z }); k.N.talk('mayor', false); k.warn('העט כבר ביד שלו — עכשיו!'); }
      }
      return 'hold';
    },
    target() {
      const p = k.pos(), d = dist(p, A.yosef);
      if (IN && phase !== 'leave') return phase === 'gideon' || phase === 'end' ? null : IN.target();
      if (phase === 'run') { const e = rel(PLAZA, 0, 19); return d < 2.3 ? null : d > 17 && off(p) > 1.4 ? { x: e.x, z: e.z, radius: 1.6, label: 'השטיח האדום' } : { x: A.yosef.x, z: A.yosef.z, radius: 1.8, label: 'שולחן החתימה' }; }
      if (phase === 'leave') return { x: gAt.x, z: gAt.z, radius: 2.2, label: 'הרכב שלך' };
      if (phase === 'file') return dist(p, A.alon) < 3.3 ? null : { x: A.alon.x, z: A.alon.z, radius: 2.4, label: 'אלון' };
      return null;
    },
    objective() {
      const p = k.pos();
      if (IN && ['run', 'talk', 'file', 'talk2', 'out'].includes(phase)) return IN.objective();
      if (phase === 'run') return dist(p, A.yosef) < 2.6 ? 'F — הנח את השטר על השולחן' : 'רוץ עם התיק אל השולחן, לפני שהעט יורד!';
      if (phase === 'file') return dist(p, A.alon) < 3.6 ? 'F — תן לאלון את תיק המכולה' : 'גש אל אלון עם תיק המכולה';
      if (phase === 'leave') return 'האי נשאר של העיר! חזור לרכב';
      return hall ? 'ליד העירייה' : 'רחבת העירייה';
    },
    // נטענו אחרי שהאי ניצל (או אחרי שהשטר על השולחן): לא מניחים אותו שוב
    save: () => (/^(out|leave|gideon)$/.test(phase) ? { out: 1 } : /^(file|talk2)$/.test(phase) ? { file: 1 } : null),
    restore(q) { if (q.out) { if (cas) cas.off(); if (IN) go('out'); else leave(); } else if (q.file && IN) go('file'); },
    exit() {
      if (!S || S.dead) return;
      if (phase !== 'end') { if (op) { op.dispose(); S.props = S.props.filter((x) => x !== op); } return; }
      // אחרי הסיום: גדעון הולך, הקהל נרגע, וראש העיר ממשיך לנאום
      C.cheer = 0.3; C.face = { x: A.mayor.x, z: A.mayor.z };
      leaveCar(k, S, M._alonCar);
      const N = k.N, g = N.get('gideon'), q = g && rel({ x: g.x, z: g.z, h: g.heading }, -9, -14);
      S.after(0.6, () => { if (q) N.walkTo('gideon', q.x, q.z); N.talk('mayor', true); });
      S.after(15, () => { N.despawn('gideon'); S.npcs.delete('gideon'); C.cheer = 0.05; });
      S.after(60, () => N.talk('mayor', false));
    },
  };
}


// ====================================================================================================
// m27 — מכונית המירוץ
// ====================================================================================================
// ---------- החלקים שכבר נאספו: נראים ברכב שנוסעים בו (גם אחרי טעינה), עד שהמכונית בנויה ----------
const PARTS = ['fuel', 'turbo', 'wheels', 'chassis'];
const CARGO = { E: null, fx: null, vid: null, have: new Map(), t: 0 };
function wheelGeo(B, x, y, z, ry = 0, flat = false) {
  const rz = flat ? 0 : Math.PI / 2;
  B.cyl('#191a1c', 0.66, 0.27, 0.66, x, y, z, ry, 0, rz); B.cyl('#cfd4d9', 0.46, 0.28, 0.46, x, y, z, ry, 0, rz); B.cyl('#3a3f45', 0.14, 0.295, 0.14, x, y, z, ry, 0, rz);
  return B;
}
function partMesh(kind) {
  if (kind === 'chassis') {
    // שלדת צינורות בגודל אמיתי (3.7 × 1.3 מ'), עם כלוב בטיחות
    const B = batch(), r = '#c0392b', X = 0.62, pipe = (a, b, w = 0.035) => B.pipe(r, a, b, w);
    for (const s of [-1, 1]) {
      pipe([X * s, 0.06, -1.85], [X * s, 0.06, 1.85], 0.04); pipe([X * s, 0.38, -1.0], [X * s, 0.38, 1.2]); pipe([X * s, 0.06, -1.0], [X * s, 0.38, -1.0]); pipe([X * s, 0.06, 1.2], [X * s, 0.38, 1.2]);
      pipe([X * s, 0.06, -1.0], [X * s, 0.38, 0.1], 0.025); pipe([X * s, 0.38, 0.1], [X * s, 0.06, 1.2], 0.025); pipe([X * s, 0.38, 0.35], [X * 0.8 * s, 0.95, 0.35]); pipe([X * s, 0.38, -0.55], [X * 0.8 * s, 0.95, 0.1]); pipe([X * 0.8 * s, 0.95, 0.1], [X * 0.8 * s, 0.95, 0.35]);
      for (const z of [-1.3, 1.3]) pipe([X * s, 0.12, z], [(X + 0.17) * s, 0.16, z], 0.045);
    }
    for (const z of [-1.85, -1.0, 0.1, 1.2, 1.85]) pipe([-X, 0.06, z], [X, 0.06, z]);
    for (const z of [0.1, 0.35]) pipe([-X * 0.8, 0.95, z], [X * 0.8, 0.95, z]);
    pipe([-X, 0.38, -1.0], [X, 0.38, -1.0]);
    return B.mesh({ m: 0.35, r: 0.45 });
  }
  if (kind === 'wheels') { const B = batch(); for (let i = 0; i < 4; i++) wheelGeo(B, (i % 2 ? 0.33 : -0.33), 0.14 + Math.floor(i / 2) * 0.28, 0, 0, true); return B.mesh({ m: 0.3, r: 0.6 }); }
  const p = makeProp(kind === 'fuel' ? 'jerrycan' : 'turbo');
  p.group.userData.prop = p;
  return p.group;
}
const freeMesh = (o) => { if (!o) return; o.removeFromParent(); if (o.userData.prop) o.userData.prop.dispose(); for (const x of o.userData.own || []) x.dispose(); };
function cargoClear() { for (const o of CARGO.have.values()) freeMesh(o); CARGO.have.clear(); CARGO.vid = null; if (CARGO.fx) { removeFx(CARGO.fx); CARGO.fx = null; } }
function cargoHas(E, n, mine) { if (mine) CARGO.vid = mine; for (const kind of PARTS.slice(0, n)) if (!CARGO.have.has(kind)) CARGO.have.set(kind, partMesh(kind)); cargoSync(E, true); }
function cargoSync(E, force) {
  CARGO.E = E;
  if (!CARGO.fx) CARGO.fx = addFx({ frame(dt) { if ((CARGO.t += dt) > 0.3) { CARGO.t = 0; const a = E.api('missions').active(); if (!a || a.id !== 'm27') cargoClear(); else cargoSync(E); } } });
  const V = E.api('vehicles'), p = E.pos(), v = p.vid && V.get(p.vid);
  let vid = v ? p.vid : CARGO.vid && V.get(CARGO.vid) ? CARGO.vid : null;
  if (!vid) vid = V.nearest(p.x, p.z, 40, (o) => o.driver !== 'ai') || null;
  if (!vid || (vid === CARGO.vid && !force)) return;
  CARGO.vid = vid;
  const o = V.object3d(vid), sp = V.spec(V.get(vid).type), small = { fuel: 0, turbo: 1, wheels: 2 };
  if (!o) return;
  for (const [kind, m] of CARGO.have) {
    m.visible = true; o.add(m); m.rotation.set(0, 0, 0); m.scale.setScalar(1);
    if (kind === 'chassis') m.position.set(0, sp.h + 0.03, 0.1);
    else { const s = carSlotFor(E, vid, small[kind], 4, { size: [0.4, 0.4, 0.3] }); m.position.set(kind === 'wheels' ? 0 : s.x, s.y, s.z); m.scale.setScalar(kind === 'wheels' ? Math.min(0.8, s.s || 1) : s.s || 1); }
  }
}
// הרכב שלי כשאני ברגל: האחרון שנהגתי בו, או הקרוב
function myCar(k) {
  const p = k.pos();
  if (p.vid) { k.st._mine = p.vid; return p.vid; }
  if (k.st._mine && k.vehicle(k.st._mine) && !noTrunk(k.E, k.st._mine)) return k.st._mine;
  return (k.st._mine = k.V.nearest(p.x, p.z, 45, (o) => o.driver !== 'ai' && !noTrunk(k.E, o.id)) || null);
}
// חפץ ביד → תא המטען (או פשוט נכנסים לרכב איתו)
function toTrunk(k, group, name, pose, done) {
  const H = { on: false, start() { H.on = true; k.pose(pose, { prop: group }); k.dirty(); }, pt() { const v = myCar(k); return v ? trunkPointOf(k.E, v) : null; },
    near() { const v = k.vehicle(myCar(k)), sp = v && k.V.spec(v.type), p = k.pos(); if (!v) return false; const dx = p.x - v.x, dz = p.z - v.z, f = dx * fwdX(v.heading) + dz * fwdZ(v.heading), r = dx * Math.cos(v.heading) + dz * Math.sin(v.heading); return Math.abs(f) < sp.len / 2 + 1.5 && Math.abs(r) < sp.w / 2 + 1.3 && (sp.frunk ? f > -0.5 : f < 0.5); }, // frunk — התא מקדימה
    finish() { if (!H.on) return; H.on = false; k.pose(null, { prop: null }); if (!(k.pos().vid)) shutTrunk(k.E, myCar(k)); else k.sound('doorClose'); done(); k.dirty(); },
    press() { if (!H.on || !H.near()) return false; H.finish(); return true; },
    tick() { if (H.on && k.pos().vid) H.finish(); },
    target() { const p = H.pt(); return !p || H.near() ? null : { x: p.x, z: p.z, radius: 1.3, label: 'תא המטען' }; },
    objective: () => (H.near() ? `F — העמס את ${name}` : `קח את ${name} לתא המטען`) };
  k.onTick(() => H.tick());
  return H;
}
// דלפק של תחנת דלק: שולחן קטן עם גגון, שלט ובעל התחנה מאחוריו. P — נקודת המקום, הכיוון אל הכביש
function counter(k, P, title, id) {
  const S = stay(k.E, 'm27-' + id, P, 160), fresh = S.isNew; S.isNew = false;
  const B = batch(), y = k.ground(P.x, P.z), W = (r, f, up) => { const p = rel(P, r, f); return [p.x, y + up, p.z]; }, ry = -P.h;
  const put = (c, w, h, d, r, f, up) => { const p = W(r, f, up); B.box(c, w, h, d, p[0], p[1], p[2], ry); };
  if (fresh) {
  put('#c8352e', 1.9, 0.88, 0.55, 0, -0.5, 0.44); put('#f3efe4', 2.0, 0.05, 0.66, 0, -0.5, 0.905); put('#f5b700', 1.92, 0.12, 0.56, 0, -0.5, 0.7);
  for (const r of [-0.98, 0.98]) B.pipe('#d8dbe0', W(r, -0.75, 0), W(r, -0.75, 2.35), 0.03);
  for (let i = 0; i < 8; i++) { const p = W(-0.98 + 0.14 + i * 0.28, -0.45, 2.38); B.box(i % 2 ? '#ffffff' : '#c8352e', 0.28, 0.04, 1.0, p[0], p[1], p[2], ry, 0.12); }
  for (let i = 0; i < 3; i++) { const p = W(-0.75 + i * 0.16, -0.62, 1.02); B.cyl(['#2f7fd1', '#2fa866', '#e07b1a'][i], 0.11, 0.2, 0.11, p[0], p[1], p[2]); }
  S.add(B.mesh());
  const s = twoSided(() => board(1.9, 0.42, (g, w, h) => { g.fillStyle = '#14233f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f5b700'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12); words(g, title, w / 2, h * 0.54, h * 0.52, '#ffd23f', 900); }), Math.PI - P.h);
  s.position.set(...W(0, 0.02, 2.1)); S.add(s);
  }
  if (!k.get(id)) S.npc(id, { ...rel(P, 0, -1.2), h: P.h }, { look: 'driver' });
  return { y, stand: { ...rel(P, 0, 0.55), h: P.h + Math.PI }, top: (r = 0) => { const p = W(r, -0.5, 0.93); return { x: p[0], y: p[1], z: p[2] }; } };
}
// הדיבור בדרך בין התחנות של m27 — data/story/road.json
const dayOnly = (E) => { const h = E.tod(); if (h < 7 || h > 17) { try { E.api('core').setTime(h > 17 ? 16.2 : 8.5); } catch { /* */ } } };
const SUIT = { ...LOOKS.man, outfit: { top: 'suit', shirt: '#f4f4f2', main: '#1c1f25', trousers: '#1c1f25', trim: '#3a3f47', shoes: '#0f0d0c' } };

// חלק 1 — דלק המירוצים: אנשי גדעון נוסעים לאותה תחנה. מי שמגיע ראשון לדלפק — זוכה
function m27Fuel(k) {
  const { E, s, st, M } = k, net = E.env().net, poi = k.poi('gas_station_3'), P = { x: poi.x, z: poi.z, h: poi.heading }, say = s.talk || {};
  let D = null, can = null, T = null, rv = null, drv = null, lens = null, i1 = 1, L0 = 1, haggle = 0, man = false, late = false, shown = false;
  const said = new Set(), talk = (id) => { if (!said.has(id) && say[id]) { said.add(id); E.say(M, say[id]); } };
  const go = (p) => { st.phase = p; k.dirty(); };
  return {
    enter() {
      dayOnly(E); go('go'); st.req = { vehicle: true };
      talk('list');
      const p = k.pos(), path = net.route(p, poi) || [];
      const r = path.length > 2 && runLengths(path)[path.length - 1] > 420 ? path : routeVia(E, [k.poi('gas_station_4'), poi]);
      lens = runLengths(r); L0 = lens[lens.length - 1];
      const s0 = r === path ? 95 : Math.max(0, L0 - 380), q = pointAlong(r, s0);
      rv = k.car('mm_black_suv', { x: q.x, z: q.z, h: pointAlong(r, s0 + 2).heading }, { driver: 'ai' });
      drv = createDriver(r, { speed: 17, startS: s0 });
    },
    interact() {
      if (T && T.press()) return true;
      if (st.phase !== 'pick' || k.pos().vid || dist(k.pos(), D.stand) > 2.4) return false;
      can.group.removeFromParent(); faceTo(k, P);
      go('load'); st.req = null; T.start(); acted(k, 'pick', 'jerrycan');
      k.N.gesture('fuel_man', 'thanks', 2); k.sound('pickup');
      if (man) k.after(0.6, () => k.N.gesture('mm_man', 'brace', 2));
      return true;
    },
    tick(dt) {
      const p = k.pos(), d = dist(p, P);
      myCar(k);
      if (!shown && d < 180) {
        shown = true;
        D = counter(k, P, 'דלק מירוצים', 'fuel_man');
        can = makeProp('jerrycan'); k.onDispose(() => can.dispose());
        const t = D.top(-0.35); can.group.position.set(t.x, t.y, t.z); can.group.rotation.y = -P.h; k.add(can.group);
        T = toTrunk(k, can.group, 'הדלק', 'carry', () => { cargoHas(E, 1, myCar(k)); acted(k, 'load', 'jerrycan'); talk('got'); st.phase = 'end'; });
      }
      if (st.phase === 'end') return 'done';
      // הג'יפ של גדעון: נשאר בטווח ראייה, מאט לקראת הסוף, ונעצר מול הדלפק
      const v = rv && k.vehicle(rv);
      if (v) {
        const left = L0 - drv.progress(), pr = progressOn(drv.pts, lens, p.x, p.z, i1, 24); i1 = pr.i;
        const lead = drv.progress() - pr.s;
        if (left > 15) {
          const want = left < 260 ? (lead > 0 ? 11 : 14) : lead > 130 ? 11 : lead > 60 ? 15 : lead > -30 ? 19 : 22;
          const o = drv.control(v, dt, corner(drv.pts, drv.progress(), want)); k.V.setControls(rv, o.controls);
          if (o.teleport && dist(p, v) > 60) k.V.teleport(rv, o.teleport);
          if (lead > 0 && dist(p, v) < 80 && d > 300) talk('jeep');
        } else {
          k.V.setControls(rv, { brake: 1, handbrake: 1 });
          if (!man && Math.abs(v.speed) < 0.6 && D) { man = true; const q = rel(v, -1.7, 0.3), to = rel(P, 1.15, 0.5); stay(E, 'm27-fuel_man', P, 160).npc('mm_man', { ...q, h: v.heading }, { look: SUIT }); k.walk('mm_man', to, { h: P.h + Math.PI }); }
          if (man && st.phase !== 'load') { haggle += dt; if (!late && haggle > 2) { late = true; k.warn('האיש של גדעון כבר ליד הדלפק — מהר אל הדלק!'); } if (haggle > 16) return { fail: 'race' }; }
        }
      }
      if (st.phase === 'go' && D && d < 24 && (!p.vid || p.kmh < 7)) { go('pick'); st.req = { foot: true }; talk('there'); }
      if (st.phase === 'pick') { if (d > 45) { go('go'); st.req = { vehicle: true }; } else if (k.get('fuel_man')) k.look('fuel_man', { x: p.x, z: p.z }); }
      return 'hold';
    },
    target() {
      if (st.phase === 'go') { const r = net.nearest(P.x, P.z, { maxDist: 40 }) || P; return { x: r.x, z: r.z, radius: 14, label: 'דלק מירוצים' }; }
      if (st.phase === 'pick') return dist(k.pos(), D.stand) < 1.9 ? null : { x: D.stand.x, z: D.stand.z, radius: 1.2, label: 'הדלפק' };
      return T ? T.target() : null;
    },
    extra() { const v = st.phase === 'go' && rv && k.vehicle(rv); return v ? [{ x: v.x, z: v.z, label: 'אנשי גדעון' }] : []; },
    objective() {
      if (st.phase === 'go') return 'הגע לדלק המירוצים לפני אנשי גדעון';
      if (st.phase === 'pick') return dist(k.pos(), D.stand) < 2.4 ? 'F — קח את דלק המירוצים' : 'רוץ אל הדלפק — קח את הדלק ראשון';
      return T ? T.objective() : '';
    },
  };
}

// חלק 2 — המגדש: באותה תחנה. בעל התחנה ראה מי ניצח את הג'יפ השחור, ומוציא אותו מתחת לדלפק, "למישהו מיוחד"
function m27Turbo(k) {
  const { E, s, st, M } = k, poi = k.poi('gas_station_3'), P = { x: poi.x, z: poi.z, h: poi.heading }, say = s.talk || {}, net = E.env().net;
  let D = null, tb = null, lid = null, crate = null, T = null, up = 0;
  const go = (p) => { st.phase = p; k.dirty(); };
  return {
    enter() {
      dayOnly(E); go('go'); st.req = dist(k.pos(), P) < 45 ? null : { vehicle: true }; cargoHas(E, 1); // כבר ליד הדלפק — לא שולחים לרכב ובחזרה

    },
    interact() {
      if (T && T.press()) return true;
      if (k.pos().vid || !D || dist(k.pos(), D.stand) > 2.4) return false;
      if (st.phase === 'ask') { go('show'); up = 0.001; k.N.gesture('fuel_man', 'brace', 1.6); k.sound('clank'); return true; }
      if (st.phase === 'take') { tb.group.removeFromParent(); go('load'); st.req = null; T.start(); acted(k, 'pick', 'turbo'); k.sound('pickup'); k.N.wave('fuel_man', true); return true; }
      return false;
    },
    tick(dt) {
      const p = k.pos(), d = dist(p, P);
      myCar(k);
      if (!D && d < 180) {
        D = counter(k, P, 'דלק מירוצים', 'fuel_man'); // אותו דלפק
        crate = new THREE.Group();
        const w = mat('#a9793f', { r: 0.85 }), b = box(0.62, 0.34, 0.42, w); b.position.y = 0.17; crate.add(b);
        const inn = box(0.54, 0.02, 0.34, mat('#e9d9a8', { r: 0.95 })); inn.position.y = 0.345; crate.add(inn);
        lid = new THREE.Group(); lid.position.set(0, 0.35, 0.21); const lb = box(0.64, 0.04, 0.44, w); lb.position.set(0, 0.02, -0.21); lid.add(lb); crate.add(lid);
        crate.rotation.y = -P.h; crate.visible = false; k.add(crate);
        tb = makeProp('turbo'); tb.group.visible = false; k.add(tb.group); k.onDispose(() => tb.dispose());
        T = toTrunk(k, tb.group, 'המגדש', 'carry', () => { cargoHas(E, 2, myCar(k)); acted(k, 'load', 'turbo'); if (say.got) E.say(M, say.got); st.phase = 'end'; });
      }
      if (st.phase === 'end') return 'done';
      if (st.phase === 'go' && D && d < 24 && (!p.vid || p.kmh < 7)) { go('ask'); st.req = { foot: true }; k.N.wave('fuel_man', true); k.after(2.5, () => k.N && k.N.wave('fuel_man', false)); if (say.ask) k.say(say.ask.lines, 'scene'); }
      if (st.phase === 'ask') { if (d > 45) { go('go'); st.req = { vehicle: true }; } else k.look('fuel_man', { x: p.x, z: p.z }); }
      if (st.phase === 'show') {
        // הארגז עולה מתחת לדלפק, המכסה נפתח, והמגדש מבריק בפנים
        up += dt;
        const t = D.top(0.45), a = ease(up / 1.1), b = clamp((up - 1.2) / 0.7, 0, 1), c = ease((up - 1.7) / 0.8);
        crate.visible = true; crate.position.set(t.x, t.y - 0.55 * (1 - a), t.z); lid.rotation.x = -ease(b) * 1.9 * -1;
        tb.group.visible = up > 1.3; tb.group.position.set(t.x, t.y + 0.1 + c * 0.32, t.z); tb.group.rotation.y = -P.h + up * 0.9; tb.glow(0.14 + 0.1 * Math.sin(up * 5));
        if (up > 2.6) go('take');
      }
      if (st.phase === 'take') { up += dt; tb.group.rotation.y = -P.h + up * 0.9; }
      return 'hold';
    },
    target() {
      if (st.phase === 'go') { const r = net.nearest(P.x, P.z, { maxDist: 40 }) || P; return { x: r.x, z: r.z, radius: 14, label: 'המגדש' }; }
      if (st.phase === 'load') return T.target();
      return !D || dist(k.pos(), D.stand) < 1.9 ? null : { x: D.stand.x, z: D.stand.z, radius: 1.2, label: 'הדלפק' };
    },
    objective() {
      if (st.phase === 'go') return 'חזור לדלפק — בעל התחנה קורא לך';
      if (st.phase === 'load') return T.objective();
      if (st.phase === 'show') return 'בעל התחנה מתכופף אל מתחת לדלפק…';
      const n = dist(k.pos(), D.stand) < 2.4;
      return st.phase === 'take' ? (n ? 'F — קח את המגדש' : 'גש אל הדלפק וקח את המגדש') : n ? 'F — שאל על המגדש' : 'גש אל בעל התחנה';
    },
  };
}

// חלק 3 — הגלגלים: המכונאי מגלגל אותם אליך אחד אחד, ואתה תופס. בצד הכביש, מזרחית למזרקה
const ROLL = { stand: { x: 1911.6, z: 3352.2, h: Math.PI / 2 }, from: { x: 1921.4, z: 3352.6, h: -Math.PI / 2 }, road: { x: 1911, z: 3347.6 } };
function m27Wheels(k) {
  const { E, s, st, M } = k, say = s.talk || {}, A = ROLL.stand, F = ROLL.from;
  let rack = null, w = null, got = 0, rt = -1, hop = null, fell = 0, cam = false;
  const go = (p) => { st.phase = p; k.dirty(); };
  const R = 0.33, L = dist(A, F), SPD = 4.1; // מ"ש
  const at = (d) => ({ x: F.x + ((A.x - F.x) * d) / L, z: F.z + ((A.z - F.z) * d) / L });
  const catchable = () => rt >= 0 && !hop && Math.abs(L - 0.45 - rt * SPD) < 2.3;
  const standing = () => !k.pos().vid && dist(k.pos(), A) < 2.2;
  const one = () => { const m = wheelGeo(batch(), 0, 0, 0, 0).mesh({ m: 0.3, r: 0.6 }); m.rotation.order = 'YXZ'; return m; };
  function roll() { faceTo(k, F); if (!w) { w = one(); k.add(w); } w.visible = true; rt = 0; fell = 0; k.pose(null); k.sound('whoosh'); }
  return {
    enter() {
      dayOnly(E); go('go'); st.req = { vehicle: true }; cargoHas(E, 2);
    },
    interact() {
      if (st.phase !== 'catch' || !standing()) return false;
      if (!catchable()) { k.sound('click'); return true; }
      // תפיסה: הגלגל קופץ לתא המטען
      const c = trunkPointOf(E, myCar(k)) || A; got++;
      hop = { t: 0, a: { x: w.position.x, y: w.position.y, z: w.position.z }, b: { x: c.x - fwdX(c.heading || 0) * -0.9, y: k.ground(c.x, c.z) + 0.95, z: c.z - fwdZ(c.heading || 0) * -0.9 } };
      k.pose('carryHeavy'); k.sound('clank'); acted(k, 'pick', 'wheels');
      if (got < 4) k.note(`תפסת! ${got}/4`);
      return true;
    },
    tick(dt) {
      const p = k.pos();
      myCar(k);
      if (!rack && dist(p, A) < 170) {
        const S = stay(E, 'm27-wheels', A, 160), fresh = S.isNew; S.isNew = false;
        const B = batch(), y = k.ground(F.x, F.z), g = rel(F, 0, -1.6);
        B.box('#2f5d8a', 2.2, 0.1, 0.7, g.x, y + 0.45, g.z, -F.h); B.box('#2f5d8a', 2.2, 1.3, 0.06, g.x + 0.34, y + 0.7, g.z, -F.h + 0); for (const r of [-1, 1]) { const q = rel({ ...g, h: F.h }, r, 0.3); B.cyl('#222', 0.18, 0.1, 0.18, q.x, y + 0.1, q.z, 0, Math.PI / 2); B.pipe('#2f5d8a', [q.x, y + 0.1, q.z], [q.x, y + 0.45, q.z], 0.03); }
        B.box('#f5b700', 1.5, 0.02, 1.5, A.x, k.ground(A.x, A.z) + 0.015, A.z); B.box('#30343a', 1.3, 0.022, 1.3, A.x, k.ground(A.x, A.z) + 0.017, A.z);
        if (fresh) S.add(B.mesh());
        rack = [0, 1, 2, 3].map((i) => { const m = one(), q = rel({ ...g, h: F.h }, -0.84 + i * 0.56, 0); m.position.set(q.x, y + 0.84, q.z); k.add(m); return m; });
        if (!k.get('wheel_man')) S.npc('wheel_man', F, { look: 'worker' });
      }
      if (st.phase === 'end') return 'done';
      if (st.phase === 'go' && rack && dist(p, A) < 20 && (!p.vid || p.kmh < 7)) { go('stand'); st.req = { foot: true }; k.N.wave('wheel_man', true); }
      if (st.phase === 'stand') { if (dist(p, A) > 45) { go('go'); st.req = { vehicle: true }; } else if (standing()) { k.N.wave('wheel_man', false); go('catch'); k.after(0.7, () => { rack[got].visible = false; roll(); }); } }
      // מצלמה נמוכה מאחורי הכתף: רואים את הגלגל מתגלגל מהמכונאי
      if (st.phase === 'catch' && standing() !== cam) { cam = !cam; if (cam) { const a = { ...A }, c = rel(a, 1.25, -2.3), l = rel(a, -0.2, 3.2), gy = k.ground(A.x, A.z); k.cam({ x: c.x, y: gy + 1.5, z: c.z, lx: l.x, ly: gy + 0.75, lz: l.z, fov: 56, hold: true }); } else k.cam(null); }
      if (st.phase === 'catch' && w) {
        if (hop) {
          hop.t = Math.min(1, hop.t + dt / 0.75); const u = hop.t, e = ease(u);
          w.position.set(hop.a.x + (hop.b.x - hop.a.x) * e, hop.a.y + (hop.b.y - hop.a.y) * e + Math.sin(u * Math.PI) * 1.1, hop.a.z + (hop.b.z - hop.a.z) * e); w.rotation.x += dt * 5;
          if (u >= 1) {
            hop = null; rt = -1; w.visible = false; k.pose(null); k.sound('doorClose');
            if (got >= 4) { cargoHas(E, 3, myCar(k)); acted(k, 'load', 'wheels'); if (say.got) E.say(M, say.got); k.N.wave('wheel_man', true); st.phase = 'end'; return 'hold'; }
            k.after(0.5, () => { if (rack[got]) rack[got].visible = false; roll(); }); k.dirty();
          }
        } else if (rt >= 0) {
          rt += dt;
          const d = rt * SPD, q = at(Math.min(d, L + 3));
          if (d > L + 2.6) { fell = Math.min(1, fell + dt * 2.2); if (fell >= 1 && !w.userData.wait) { w.userData.wait = true; k.note('הגלגל ברח — הוא מגלגל עוד אחד'); k.after(1, () => { w.userData.wait = false; roll(); }); } }
          w.position.set(q.x, k.ground(q.x, q.z) + R * (1 - fell * 0.6), q.z);
          w.rotation.set(-d / R, -F.h, 0); if (fell) w.rotation.z = fell * 1.4;
          if (Math.floor((rt - dt) * 8) !== Math.floor(rt * 8)) k.dirty();
        }
      }
      return 'hold';
    },
    target() {
      if (st.phase === 'go') return { ...ROLL.road, radius: 12, label: 'גלגלים קלים' };
      return standing() ? null : { x: A.x, z: A.z, radius: 1.1, label: 'עמוד כאן' };
    },
    objective() {
      if (st.phase === 'go') return 'סע לסדנה ליד הטרמינל — הגלגלים מוכנים';
      if (!standing()) return 'לך אל הסימון הצהוב שמול המכונאי ועמוד עליו';
      return catchable() ? `F — תפוס את הגלגל! · ${got}/4` : `הגלגל מתגלגל אליך… · ${got}/4`;
    },
  };
}

// חלק 4 — השלדה: מנוף הנמל מוריד אותה על גג הרכב. יוסף מסמן למנופאי
const PAD = { x: 1282, z: 2797 };
function m27Chassis(k) {
  const { E, s, st, M } = k, say = s.talk || {}, S = { x: 1286.6, z: 2795.2 }, MAST = { x: 1275.4, z: 2800.4 }, TOP = 12.6;
  let shots = null;
  let ch = null, rope = null, hold = null, low = 0, t = 0, cam = false, y0 = 0, spoke = false;
  const go = (p) => { st.phase = p; k.dirty(); };
  const car = () => { const v = k.vehicle(myCar(k)); return v && dist(v, PAD) < 5 ? v : null; };
  return {
    enter() {
      dayOnly(E); go('go'); st.req = { vehicle: true }; cargoHas(E, 3);
    },
    interact() { if (st.phase !== 'sign' || !hold || !hold.near()) return false; faceTo(k, PAD); return hold.press(); },
    tick(dt) {
      const p = k.pos();
      t += dt; myCar(k);
      if (!ch && dist(p, PAD) < 190) {
        y0 = k.ground(PAD.x, PAD.z);
        const Q = stay(E, 'm27-crane', PAD, 200), fresh = Q.isNew; Q.isNew = false;
        const B = batch(), Y = '#f2b01e', a = (dx, up, dz) => [MAST.x + dx, y0 + up, MAST.z + dz];
        // מנוף צריח קטן: עמוד סבכה, זרוע, משקולת ותא מפעיל
        B.box('#7d8288', 2.6, 0.6, 2.6, MAST.x, y0 + 0.3, MAST.z);
        for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) B.pipe(Y, a(x, 0.5, z), a(x, TOP, z), 0.07);
        for (let i = 0; i < 8; i++) { const y1 = 0.6 + i * 1.5, y2 = y1 + 1.5, f = i % 2 ? 1 : -1; B.pipe(Y, a(-0.6 * f, y1, 0.6), a(0.6 * f, y2, 0.6), 0.035); B.pipe(Y, a(-0.6 * f, y1, -0.6), a(0.6 * f, y2, -0.6), 0.035); B.pipe(Y, a(0.6, y1, -0.6 * f), a(0.6, y2, 0.6 * f), 0.035); B.pipe(Y, a(-0.6, y1, -0.6 * f), a(-0.6, y2, 0.6 * f), 0.035); }
        const dx = PAD.x - MAST.x, dz = PAD.z - MAST.z, n = Math.hypot(dx, dz), ux = dx / n, uz = dz / n, J = (d, up, w = 0) => [MAST.x + ux * d - uz * w, y0 + TOP + up, MAST.z + uz * d + ux * w];
        for (const w of [-0.4, 0.4]) B.pipe(Y, J(-3.6, 0.1, w), J(n + 2.2, 0.1, w), 0.06);
        B.pipe(Y, J(-3.4, 0.9), J(n + 1.8, 0.7), 0.06);
        for (let i = 0; i < 9; i++) { const d = -3 + i * ((n + 4.6) / 9); B.pipe(Y, J(d, 0.1, -0.4), J(d + 0.6, 0.82), 0.03); B.pipe(Y, J(d, 0.1, 0.4), J(d + 0.6, 0.82), 0.03); }
        { const q = J(-3.2, -0.5); B.box('#8b9096', 1.5, 1.3, 1.3, q[0], q[1], q[2], -Math.atan2(uz, ux)); const c = J(0.9, -0.8, 0.95); B.box('#e8ecef', 1.1, 1.3, 1.0, c[0], c[1], c[2], -Math.atan2(uz, ux)); B.box('#26435e', 1.14, 0.6, 1.04, c[0], c[1] + 0.15, c[2], -Math.atan2(uz, ux)); const h = J(n, -0.15); B.box('#33383e', 0.5, 0.3, 0.5, h[0], h[1], h[2]); }
        // המשטח המסומן לרכב
        for (const [w, d, x, z] of [[4.2, 0.16, 0, -3.4], [4.2, 0.16, 0, 3.4], [0.16, 6.9, -2.05, 0], [0.16, 6.9, 2.05, 0]]) B.box('#f5b700', w, 0.02, d, PAD.x + x, y0 + 0.02, PAD.z + z);
        for (let i = 0; i < 5; i++) B.box('#f5b700', 0.12, 0.018, 1.2, PAD.x - 1.6 + i * 0.8, y0 + 0.02, PAD.z, 0.7);
        if (fresh) Q.add(B.mesh());
        ch = partMesh('chassis'); k.add(ch); k.onDispose(() => freeMesh(ch));
        rope = new THREE.Mesh(wheelRope(), mat('#2b2d30', { r: 0.6, m: 0.4 })); k.add(rope);
        if (!k.get('yaakov')) Q.npc('yaakov', { x: S.x + 1.1, z: S.z - 1.3, h: -Math.PI / 2 });
        const C = Q.people(6); if (fresh) for (const [x, z, h] of [[1277.5, 2791.5, 2.2], [1287.5, 2801.6, -1.0]]) C.add({ x, z, h, kind: 'man', shirt: [0.98, 0.75, 0.1] });
      }
      if (st.phase === 'end') return 'done';
      const v = ch && car();
      if (st.phase === 'go' && v && (v.kmh || 0) < 4) {
        go('sign'); st.req = { foot: true };
        // יעקב והעמדה — בצד של דלת הנהג: יוצאים, מסמנים וחוזרים בלי להקיף את הרכב
        for (const [rr, ff] of [[-3.3, 0.4], [-3.3, 3.2], [-3.3, -2.4], [3.3, 0.4]]) { const q = rel({ x: v.x, z: v.z, h: v.heading }, rr, ff); if (dist(q, MAST) < 3.2) continue; S.x = q.x; S.z = q.z; const y = rel({ x: v.x, z: v.z, h: v.heading }, rr * 1.35, ff + 1.9); k.N.walkTo('yaakov', y.x, y.z);
          // המצלמות — מאותו צד, ורחוק מתורן המנוף
          const eye = (a, b) => { const e1 = rel({ x: v.x, z: v.z, h: v.heading }, Math.sign(rr) * a, b), e2 = rel({ x: v.x, z: v.z, h: v.heading }, Math.sign(rr) * a, -b); return dist(e1, MAST) > dist(e2, MAST) - 1 ? e1 : e2; };
          const l = rel({ x: v.x, z: v.z, h: v.heading }, Math.sign(rr) * 1.6, 0.8); shots = { hold: eye(6.6, 7), wide: eye(7, 5.2), l }; break; }
        if (!hold) hold = k.holdF({ at: S, r: 2.2, sec: 5.5, label: 'סמן למנופאי להוריד', pose: 'look', onProgress(q) { low = q; if (!cam) { cam = true; hum(k, 'crane', 5.5); k.cam({ x: shots.hold.x, y: y0 + 2.2, z: shots.hold.z, lx: PAD.x - 0.4, ly: y0 + 3.6, lz: PAD.z, fov: 58, hold: true }); } }, onDone() { go('down'); } });
      }
      if (st.phase === 'sign' && !v) { go('go'); st.req = { vehicle: true }; }
      if (cam && hold && !hold.on && !hold.done) { cam = false; k.cam(null); }
      if (ch) {
        // תלויה על הכבל, מתנדנדת פחות ככל שהיא יורדת, ונוחתת על הגג
        const sp = v && k.V.spec(v.type), roof = v ? v.y + sp.h + 0.04 : y0 + 1.6, yy = y0 + TOP - 3.2 + (roof - (y0 + TOP - 3.2)) * ease(low), sw = (1 - low) * 0.09, cx = v ? v.x : PAD.x, cz = v ? v.z : PAD.z, e = ease(low);
        const x = PAD.x + (cx - PAD.x) * e, z = PAD.z + (cz - PAD.z) * e;
        ch.position.set(x + Math.sin(t * 1.3) * sw * 3, yy, z + Math.cos(t * 1.1) * sw * 2);
        ch.rotation.set(Math.sin(t * 1.3) * sw, v ? -v.heading * e + (1 - e) * 0.5 : 0.5, Math.cos(t * 1.1) * sw);
        rope.visible = st.phase !== 'down' || !spoke;
        const len = y0 + TOP - 0.3 - yy - 0.95; rope.position.set((ch.position.x + PAD.x) / 2, yy + 0.95 + len / 2, (ch.position.z + PAD.z) / 2); rope.scale.set(1, Math.max(0.1, len), 1);
        k.look('yaakov', { x: ch.position.x, y: ch.position.y, z: ch.position.z });
      }
      if (st.phase === 'down' && !spoke) {
        spoke = true; k.sound('clank'); acted(k, 'load', 'chassis');
        ch.visible = false; cargoHas(E, 4, myCar(k));
        k.dialogue((say.got || {}).lines || [], { kind: 'scene', wide: { x: shots.wide.x, y: y0 + 1.9, z: shots.wide.z, lx: shots.l.x, ly: y0 + 1.4, lz: shots.l.z, fov: 50 }, then: () => { st.phase = 'end'; } });
      }
      return 'hold';
    },
    target() {
      if (st.phase === 'go') return { x: PAD.x, z: PAD.z, radius: 3.2, label: 'המשטח מתחת למנוף' };
      return st.phase !== 'sign' || dist(k.pos(), S) < 1.9 ? null : { x: S.x, z: S.z, radius: 1.3, label: 'ליד יעקב' };
    },
    objective() {
      if (st.phase === 'go') return dist(k.pos(), PAD) < 60 ? 'עצור על המשטח הצהוב, מתחת למנוף' : 'סע לאזור המכולות — השלדה תלויה על המנוף';
      if (st.phase !== 'sign') return 'השלדה על הגג';
      return (hold && hold.objective()) || 'עמוד ליד הרכב וסמן למנופאי להוריד';
    },
  };
}
const wheelRope = () => new THREE.CylinderGeometry(0.03, 0.03, 1, 6);

// בחזרה למוסך (drive_to רגיל): הכול נראה ברכב, ושיחה בדרך
function m27Home(k) {
  // עוצרים לפני חצר הבנייה, לא בתוכה: הטנדר עמד על השלדה וחסם את הדרך סביבה
  const park = () => { const y = findYard(k.E); for (const [r, f] of [[0, 14], [9, 9], [-9, 9], [0, 18]]) { const q = rel(y, r, f); if (!k.E.isWater(q.x, q.z) && !(k.E.api('city').collidersNear(q.x, q.z, 2.5) || []).length) return q; } return null; };
  return { enter() { dayOnly(k.E); cargoHas(k.E, 4); const q = park(); if (q && k.st.tg) k.st.tg = { ...k.st.tg, x: q.x, z: q.z, radius: 8, poi: undefined }; }, tick() { return k.st.tg && dist(k.pos(), k.st.tg) < 24 && k.pos().vid && k.pos().kmh > 9 ? 'hold' : undefined; } };
}

// ---------- הבנייה ----------
// מקום פנוי ליד המוסך (המוסך עובר למתחם בשלב 4, ולכן מחפשים): בלי בניין, כביש, מים או מדרגה, והחזית פונה לכביש
const YARDS = new Map();
export function findYard(E, poi = E.api('world').poi('garage_turbo')) { // poi — גם מקום קבוע (המוסך הישן, אחרי המעבר למתחם: st7_pool.js)
  const key = Math.round(poi.x) + ',' + Math.round(poi.z);
  if (YARDS.has(key)) return YARDS.get(key);
  const C = E.api('city'), W = E.api('world'), r = E.env().net.nearest(poi.x, poi.z, { maxDist: 90 }) || poi, bl = ((W.data() || {}).buildings || []).filter((b) => b.poly && Math.hypot(b.poly[0][0] - poi.x, b.poly[0][1] - poi.z) < 110).map((b) => b.poly);
  const inside = (x, z) => bl.some((p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; });
  let best = null;
  // המקום הזה פנוי מצמחייה: world/keepout.js (missionKeepOut) — אם הוא זז, לעדכן שם
  for (let d = 9; d < 62 && !best; d += 2.5) for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, x = poi.x + Math.cos(a) * d, z = poi.z + Math.sin(a) * d, q = E.env().net.nearest(x, z, { maxDist: 60 }) || r;
    const h = headingOf(q.x - x, q.z - z), c = { x, z, h }, y = groundY(E, x, z);
    let ok = !E.isWater(x, z);
    for (let f = -5; f <= 7 && ok; f += 2) for (let s = -4.5; s <= 4.5 && ok; s += 1.5) {
      const p = rel(c, s, f);
      if (E.isWater(p.x, p.z) || inside(p.x, p.z) || (f < 5 && C.onRoad(p.x, p.z)) || Math.abs(groundY(E, p.x, p.z) - y) > 0.3) ok = false;
      else for (const b of C.collidersNear(p.x, p.z, 0.8)) if (p.x > b.minX - 0.5 && p.x < b.maxX + 0.5 && p.z > b.minZ - 0.5 && p.z < b.maxZ + 0.5) { ok = false; break; }
    }
    if (ok) { const sc = d + dist(c, q) * 0.4; if (!best || sc < best.sc) best = { ...c, y, sc }; }
  }
  if (!best) { const p = rel({ x: poi.x, z: poi.z, h: poi.heading }, 0, 5); best = { x: p.x, z: p.z, h: poi.heading + Math.PI / 2, y: groundY(E, p.x, p.z), sc: 99 }; }
  YARDS.set(key, best);
  return best;
}

// ארבע תחנות סביב המכונית האמיתית: שלדה, גלגלים, מנוע ומגדש, גוף — ואז דלק והתנעה ראשונה. הרכב הוא הרכב של התפקיד:
// החלקים שלו מוסתרים, ומתגלים אחד אחד
const ENG = [-0.95, -4.15, 0]; // המעמד של המנוע: בין השולחן לארון הכלים
// ברזנט על הגוף שתלוי: קו מתאר של מכונית מכוסה, עם קפלים בשוליים
function bodyCover() {
  const P = [], C = [], I = [], prof = [[-2.42, 0.62], [-2.3, 0.86], [-1.35, 0.98], [-0.55, 1.36], [0.55, 1.42], [1.35, 1.12], [2.2, 1.02], [2.42, 0.7]], hem = 0.06, N = 9, col = new THREE.Color();
  const ring = [[-1.06, 0], [-1.04, 0.5], [-0.98, 0.8], [-0.62, 0.985], [0, 1], [0.62, 0.985], [0.98, 0.8], [1.04, 0.5], [1.06, 0]];
  prof.forEach(([z, h], i) => ring.forEach(([x, u], j) => { const e = i === 0 || i === prof.length - 1, w = (j === 0 || j === N - 1) ? ((i % 2) ? 0.05 : -0.04) : 0; P.push(x * (e ? 0.9 : 1) + Math.sign(x) * w, hem + (h - hem) * u + (u === 0 ? (i % 2) * 0.05 : 0), z); col.set(i % 2 ? '#3f5f86' : '#4a6d98').multiplyScalar(0.7 + u * 0.35); C.push(col.r, col.g, col.b); }));
  for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < N - 1; j++) { const a = i * N + j, b = a + 1, c = a + N, d = c + 1; I.push(a, c, b, b, c, d); }
  for (const i of [0, prof.length - 1]) for (let j = 1; j < N - 1; j++) I.push(i * N, i * N + j, i * N + j + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide }), o = new THREE.Mesh(g, m); o.name = 'm27-tarp'; o.userData.own = [g, m]; o.userData.free = true; o.castShadow = true;
  return o;
}
const LIFT = 2.15; // הגוף תלוי על המתלה בגובה הזה עד שמורידים אותו
function m27Build(k) {
  const { E, s, st, M } = k, say = s.talk || {}, Y = findYard(E), y = Y.y;
  const L = (r, f, up = 0) => { const p = rel(Y, r, f); return [p.x, y + up, p.z]; }, spot = (r, f) => rel(Y, r, f);
  let vid = null, frame = null, eng = null, tb = null, cur = -1, hold = null, body = 1, wheels = 0, pop = 0, wp = [], needle = 0, chain = null, puff = null, start = 0, slide = 0, busy = 0, smoke = [], turboIn = 0, engIn = 0, pile = null, tarp = null, drop = 0, yard = null;
  const obj = () => (vid ? k.V.object3d(vid) : null);
  const go = (p) => { st.phase = p; k.dirty(); };
  const say2 = (id) => { if (say[id]) k.dialogue(say[id].lines, { cam: false, lock: false, kind: 'scene' }); };
  const crew = (a, b) => { const L2 = [['shabtai', a], ['yoni', b]]; for (const [id, q] of L2) if (q) k.walk(id, spot(q[0], q[1]), { then: () => k.look(id, { x: Y.x, z: Y.z }) }); };
  // סדר הגלגלים: סיבוב אחד סביב המכונית — שמאל־קדימה, שמאל־אחורה, ימין־אחורה, ימין־קדימה
  const turn = (q) => (q.x < 0 ? (q.f > 0 ? 0 : 1) : q.f > 0 ? 3 : 2);
  const setWheels = (c, L4) => { L4.forEach((q, i) => c.setMatrixAt(i, q.m)); c.instanceMatrix.needsUpdate = true; };
  // המכונית חוסמת את האמצע: אם הקו אל העמדה עובר דרכה — קודם הפינה שמסביב
  const local = (q) => ({ r: (q.x - Y.x) * Math.cos(Y.h) + (q.z - Y.z) * Math.sin(Y.h), f: (q.x - Y.x) * Math.sin(Y.h) - (q.z - Y.z) * Math.cos(Y.h) });
  const crosses = (a, b) => { for (let i = 1; i < 24; i++) { const u = i / 24, rr = a.r + (b.r - a.r) * u, ff = a.f + (b.f - a.f) * u; if (Math.abs(rr) < 1.35 && Math.abs(ff) < 2.65) return true; } return false; };
  function around(goal) {
    const b = local(goal), C4 = [[-1.95, -3.15], [1.95, -3.15], [1.95, 3.15], [-1.95, 3.15]].map(([r, f]) => ({ r, f })), D = (u, v) => Math.hypot(u.r - v.r, u.f - v.f);
    let a = local(k.pos()), best = null, bd = 1e9;
    if (!crosses(a, b)) return null;
    const at = C4.find((c) => D(a, c) < 1.15); // כבר בפינה — ממשיכים ממנה
    if (at) { a = at; if (!crosses(a, b)) return null; }
    for (const c of C4) { if (c === at || crosses(a, c)) continue; const d = D(a, c) + D(c, b) + (crosses(c, b) ? 3.9 : 0); if (d < bd) { bd = d; best = c; } }
    return best && spot(best.r, best.f);
  }
  const wheelAt = (i) => { const w = wp[i]; return w ? spot(w.x + Math.sign(w.x) * 0.85, w.f) : spot(1.9, 0); };
  // הרכב שהגיעו בו עמד בתוך חצר הבנייה, צמוד לשלדה, ולא היה איך להגיע אליה (במתחם, אחרי g4): הוא חוזר אל הכביש
  const clearYard = () => { for (const v of (k.V.list ? k.V.list() : []).filter((o) => o.id !== vid && dist(o, Y) < 8)) { try { k.V.respawnNear(v.id, spot(0, 14)); } catch { /* */ } } };
  const STEPS = [
    { id: 'frame', at: () => spot(-2.15, 0.2), begin() { crew([1.9, -1.4], [1.9, 1.3]); hold = k.holdF({ at: STEPS[0].at(), r: 2.0, sec: 3.4, label: 'הורד את השלדה על המעמדים', pose: 'pull', onProgress: (q) => { slide = q; }, onDone: next }); } },
    { id: 'wheels', at: () => wheelAt(wheels), begin() { say2('wheels'); crew([3.4, 0.3], [-3.4, 3.2]); }, press() { if (busy) return true; busy = 0.95; k.pose('work'); k.lock(true); k.sound('clank'); k.after(0.5, () => { wheels++; pop = 1; k.sound('clank'); }); k.after(0.95, () => { busy = 0; k.pose(null); k.lock(false); if (wheels >= 4) next(); k.dirty(); }); return true; }, label: () => `הברג גלגל ${Math.min(4, wheels + 1)} מתוך 4` },
    { id: 'turbo', at: () => spot(0.2, -2.95), begin() { say2('turbo'); crew([1.9, -4.2], [-1.2, -3.9]); }, press() {
      if (busy) return true;
      const g = Math.abs(gauge() - 0.5) < 0.24;
      busy = 0.6; k.pose('work'); k.lock(true); k.sound(g ? 'clank' : 'click');
      k.after(0.6, () => { busy = 0; k.pose(null); k.lock(false); if (g) { turboIn = 0.01; k.sound('blowoff'); next(); } else k.note('עוד לא — כשהמחוג באמצע'); k.dirty(); });
      return true;
    }, label: () => { const n = 9, i = Math.round(gauge() * (n - 1)); return `הדק את המגדש כשהמחוג באמצע  ${Array.from({ length: n }, (_, q) => (q === i ? '●' : q >= 3 && q <= 5 ? '▰' : '▱')).join('')}`; } },
    { id: 'body', at: () => spot(-2.5, 1.7), begin() { crew([2.4, 1.6], [2.5, -1.4]); hold = k.holdF({ at: STEPS[3].at(), r: 2.0, sec: 4.2, label: 'הורד את הגוף מהמתלה', pose: 'pull', onProgress: (q) => { if (body === 1) hum(k, 'crane', 4); body = 1 - q; }, onDone: next }); } },
    { id: 'fuel', at: () => spot(-1.75, -1.35), begin() { crew([2.0, 2.4], [1.8, 3.1]); hold = k.holdF({ at: STEPS[4].at(), r: 2.0, sec: 2.4, label: 'מלא את דלק המירוצים', pose: 'fuel', onDone: next }); } },
    { id: 'start', at: () => spot(-1.75, 0.35), begin() { crew([2.6, 3.2], [-2.6, 3.6]); }, press() { ignite(); return true; }, label: () => 'התנעה ראשונה' },
  ];
  const gauge = () => 0.5 + 0.5 * Math.sin(needle * 1.9);
  function next() { cur++; hold = null; k.cam(null); const q = STEPS[cur]; if (q) { q.begin(); go(q.id); } }
  function ignite() {
    if (start) return;
    start = 0.01; go('ignite'); parkOld();
    acted(k, 'install', 'race_build');
    k.cam({ ...camAt(3.9, 6.2, 1.5, 0, 0.6, 0.75, 46), hold: true });
    k.lock(true); hum(k, 'motor', 3.2, 0.7);
    k.after(0.5, () => { k.V.setLights(vid, true); k.sound('blowoff'); });
    k.after(1.4, () => { k.N.wave('yoni', true); k.sound('cheer'); });
    for (let i = 0; i < 7; i++) smoke.push({ t: -i * 0.16 });
    const cur2 = (E.api('economy').upgrades && E.api('economy').upgrades()) || {};
    k.V.setUpgrades(vid, { engine: Math.max(1, cur2.engine || 0), brakes: Math.max(1, cur2.brakes || 0) });
    k.note('מכונית המירוץ מוכנה!', { urgent: true });
    k.after(2.6, () => k.dialogue((say.end || {}).lines || [], { wide: camAt(-3.2, 7.2, 1.9, -0.3, 2.6, 1.2, 46), then: () => { st.phase = 'end'; k.N.wave('yoni', false); } }));
  }
  const camAt = (r, f, up, lr, lf, lu, fov) => { const a = L(r, f, up), b = L(lr, lf, lu); return { x: a[0], y: a[1], z: a[2], lx: b[0], ly: b[1], lz: b[2], fov }; };
  const inner = new THREE.Vector3(), im = new THREE.Matrix4();
  return {
    enter() {
      dayOnly(E); cargoHas(E, 4); go('walk'); st.req = null;
      // ---- הסדנה בחצר: רצפה, מתלה, שולחן עבודה, ארון כלים, צמיגים ומנורה ----
      const S = (yard = stay(E, 'm27-yard', Y, 200)), fresh = S.isNew; S.isNew = false;
      const B = batch(), ry = -Y.h, put = (c, w, h, d, r, f, up, e = 0) => { const p = L(r, f, up); B.box(c, w, h, d, p[0], p[1], p[2], ry + e); };
      if (fresh) {
      put('#5b6067', 9, 0.05, 9.6, 0, -0.4, 0.03);
      for (const r of [-1.5, 1.5]) put('#f5b700', 0.1, 0.055, 6.2, r, 0, 0.032);
      for (const f of [-3.1, 3.1]) put('#f5b700', 3.1, 0.055, 0.1, 0, f, 0.032);
      for (const r of [-2.95, 2.95]) { for (const f of [-1.1, 1.1]) B.pipe('#c8352e', L(r + Math.sign(r) * 0.35, f, 0), L(r, 0, 4.15), 0.07); B.pipe('#c8352e', L(r + Math.sign(r) * 0.18, -0.6, 1.9), L(r + Math.sign(r) * 0.18, 0.6, 1.9), 0.04); }
      B.pipe('#c8352e', L(-3.1, 0, 4.15), L(3.1, 0, 4.15), 0.1); put('#2b2f35', 0.5, 0.35, 0.45, 0, 0, 3.95);
      for (const r of [-0.55, 0.55]) for (const f of [-1.3, 1.3]) put('#30343a', 0.24, 0.26, 0.24, r, f, 0.17);
      put('#8a5f38', 2.6, 0.08, 0.8, -3.0, -4.3, 0.9); for (const r of [-4.1, -1.9]) put('#4a4f56', 0.1, 0.88, 0.7, r, -4.3, 0.45); put('#3d4a5c', 2.6, 1.1, 0.06, -3.0, -4.72, 1.6);
      for (let i = 0; i < 7; i++) { const a = L(-4.0 + i * 0.33, -4.68, 1.35 + (i % 2) * 0.1), b = L(-4.0 + i * 0.33, -4.68, 1.8); B.pipe(i % 2 ? '#d5d9dd' : '#e07b1a', a, b, 0.022); }
      put('#c8202a', 0.9, 1.15, 0.55, 0.3, -4.4, 0.6); for (let i = 0; i < 4; i++) put('#d9dde1', 0.7, 0.03, 0.02, 0.3, -4.11, 0.25 + i * 0.26);
      for (let i = 0; i < 3; i++) { const p = L(2.2, -4.3, 0.15 + i * 0.27); wheelGeo(B, p[0], p[1], p[2], 0, true); }
      { const p = L(3.4, -4.2, 0.45); B.cyl('#2f5d8a', 0.6, 0.9, 0.6, p[0], p[1], p[2]); }
      B.pipe('#3a3f45', L(4.1, 3.2, 0), L(4.1, 3.2, 3.2), 0.05);
      S.add(B.mesh());
      const lamp = box(0.8, 0.12, 0.3, mat('#fff4d0', { e: 0xffe6a8, ei: 1.4 })); lamp.position.set(...L(3.9, 3.1, 3.2)); lamp.rotation.y = ry; S.add(lamp);
      const sg = twoSided(() => board(3.4, 0.5, (g, w, h) => { g.fillStyle = '#14233f'; g.fillRect(0, 0, w, h); words(g, 'צוות טורבו · בונים מכונית מירוץ', w / 2, h * 0.54, h * 0.5, '#ffd23f', 900); }), Math.PI - Y.h); sg.position.set(...L(0, 0.14, 3.6)); S.add(sg);
      }
      // המכונית האמיתית
      const pose = { x: Y.x, z: Y.z, heading: Y.h };
      vid = M.vehicles.race_car && k.vehicle(M.vehicles.race_car) && k.pos().vid !== M.vehicles.race_car ? M.vehicles.race_car : null;
      if (vid) k.V.teleport(vid, pose); else { vid = k.car('race_car', pose, { color: 0xf2a33a }); M.vehicles.race_car = vid; }
      k.V.setControls(vid, { brake: 1, handbrake: 1 });
      // השלדה, המנוע והמגדש
      frame = partMesh('chassis'); k.add(frame); k.onDispose(() => freeMesh(frame));
      { const e = batch(); e.box('#3b4047', 0.62, 0.42, 0.7, 0, 0.36, 0.86); e.box('#9aa1a8', 0.5, 0.12, 0.6, 0, 0.62, 0.86); for (const x of [-0.36, 0.36]) for (let i = 0; i < 4; i++) e.pipe('#c9ced3', [x, 0.42, 0.6 + i * 0.17], [x * 1.45, 0.24, 0.68 + i * 0.17], 0.025); e.box('#c8202a', 0.42, 0.05, 0.5, 0, 0.7, 0.86); eng = e.mesh({ m: 0.5, r: 0.4 }); frame.add(eng);
        // המנוע מחכה על מעמד ליד שולחן העבודה, ונכנס לשלדה אחרי שהיא יורדת. ערימת הגלגלים ליד השלדה מתרוקנת גלגל אחרי גלגל
        const sB = batch(), q = L(...ENG); for (const r of [-0.36, 0.36]) for (const f of [-0.36, 0.36]) sB.pipe('#3a3f45', L(ENG[0] + r, ENG[1] + f, 0), L(ENG[0] + r * 0.8, ENG[1] + f * 0.8, 0.5), 0.05); sB.box('#3a3f45', 0.8, 0.06, 0.85, q[0], q[1] + 0.52, q[2], -Y.h); k.add(sB.mesh());
        const wB = wheelGeo(batch(), 0, 0, 0, 0, true).mesh({ m: 0.3, r: 0.6 }); pile = new THREE.InstancedMesh(wB.geometry, wB.material, 4); pile.userData.own = wB.userData.own; pile.frustumCulled = false; pile.name = 'm27-wheels'; const pm = new THREE.Matrix4(); for (let i = 0; i < 4; i++) { const w = L(-2.5, -2.3 + (i % 2) * 0.75, 0.15 + Math.floor(i / 2) * 0.28); pile.setMatrixAt(i, pm.makeTranslation(...w)); } k.add(pile);
        // הגוף על המתלה מכוסה בברזנט עד שמורידים אותו: עוד לא רואים מכונית גמורה
        tarp = bodyCover(); k.add(tarp); }
      tb = makeProp('turbo'); k.add(tb.group); k.onDispose(() => tb.dispose());
      chain = new THREE.Mesh(wheelRope(), mat('#8b9096', { m: 0.7, r: 0.35 })); k.add(chain);
      const sm = new THREE.MeshBasicMaterial({ color: 0xdfe3e6, transparent: true, opacity: 0.35, depthWrite: false }); puff = new THREE.InstancedMesh(G_SPH, sm, 7); puff.userData.own = [sm]; puff.visible = false; puff.frustumCulled = false; k.add(puff);
      S.npc('shabtai', { ...spot(1.5, 4.2), h: Y.h }); S.npc('yoni', { ...spot(2.6, 3.6), h: Y.h - 0.4 });
      k.onFrame(() => draw());
      k.onDispose(() => { body = 0; wheels = 4; reveal(); });
      st.req = null;
    },
    // לבדיקות: מה רואים בכל שלב
    look: () => ({ cur, body, tarp: !!tarp && tarp.visible, eng: engIn, pile: pile ? (pile.visible ? pile.count : 0) : 0, onCar: [...CARGO.have].filter(([, m]) => m.visible).map(([n]) => n) }),
    interact() {
      const q = STEPS[cur];
      if (k.pos().vid || !q || start || dist(k.pos(), q.at()) > 1.95) return false;
      faceTo(k, q.id === 'wheels' && wp[wheels] ? spot(wp[wheels].x, wp[wheels].f) : q.id === 'turbo' ? spot(0.1, -1) : { x: Y.x, z: Y.z });
      return hold ? hold.press() : q.press ? q.press() : false;
    },
    tick(dt) {
      const p = k.pos();
      needle += dt; pop = Math.max(0, pop - dt * 4);
      if (turboIn) turboIn = Math.min(1, turboIn + dt * 2);
      if (cur >= 1 && engIn < 1) { if (!engIn) k.note('שבתאי: "המנוע שלי ראשון. חיכיתי עם זה חצי שנה."', { ms: 3600 }); engIn = Math.min(1, engIn + dt / 1.6); if (engIn >= 1) k.sound('clank'); }
      if (cur >= 3 && drop < 1) { if (!drop) k.sound('pickup'); drop = Math.min(1, drop + dt / 1.1); }
      if (st.phase === 'end') return 'done';
      if (cur < 0) { st.req = p.vid && p.kmh < 8 && dist(p, Y) < 40 ? { foot: true } : dist(p, Y) > 70 ? { vehicle: true } : null; if (!p.vid && dist(p, Y) < 9) { cur = 0; clearYard(); STEPS[0].begin(); go('frame'); } k.look('shabtai', { x: p.x, z: p.z }); k.look('yoni', { x: p.x, z: p.z }); return 'hold'; }
      st.req = start ? null : { foot: true };
      if (start) { start += dt; for (const q of smoke) q.t += dt; }
      if (st.phase === 'turbo' && Math.floor((needle - dt) * 8) !== Math.floor(needle * 8)) k.dirty();
      // צילום מהצד בזמן שמורידים את השלדה והגוף
      if (hold && hold.on && !hold.cam && (cur === 0 || cur === 3)) { hold.cam = true; k.cam({ ...(cur === 0 ? camAt(4.6, 5.0, 1.7, 0, 0, 0.6, 52) : camAt(5.4, 5.8, 1.9, 0, 0, 1.3, 54)), hold: true }); }
      if (hold && !hold.on && hold.cam && !hold.done) { hold.cam = false; k.cam(null); }
      return 'hold';
    },
    target() {
      const p = k.pos();
      if (cur < 0) return dist(p, Y) < 7 && !p.vid ? null : { x: p.vid ? spot(0, 9).x : spot(0, 4.6).x, z: p.vid ? spot(0, 9).z : spot(0, 4.6).z, radius: p.vid ? 16 : 3, label: 'הסדנה' };
      const q = STEPS[cur];
      if (!q || start) return null;
      const a = q.at(), c = dist(p, a) < 1.6 ? null : around(a);
      if (c) return { x: c.x, z: c.z, radius: 1, label: 'סביב המכונית' };
      return dist(p, a) < 1.6 ? null : { x: a.x, z: a.z, radius: 1.1, label: { frame: 'השלדה', wheels: 'הגלגל', turbo: 'המנוע', body: 'המתלה', fuel: 'פתח הדלק', start: 'דלת הנהג' }[q.id] };
    },
    objective() {
      if (cur < 0) return 'גש אל שבתאי ויוני בחצר המוסך — בונים';
      const q = STEPS[cur];
      if (!q || start) return 'מכונית המירוץ מוכנה!';
      const part = ` · שלב ${Math.min(cur + 1, 6)}/6`;
      if (dist(k.pos(), q.at()) > 1.95) return { frame: 'גש אל השלדה', wheels: `גש אל גלגל ${Math.min(4, wheels + 1)}`, turbo: 'גש אל המנוע מאחור', body: 'גש אל ידית המתלה', fuel: 'גש אל פתח הדלק', start: 'גש אל דלת הנהג' }[q.id] + part;
      return hold ? hold.objective() || '' : `F — ${q.label()}`;
    },
    // שמירה וטעינה: מה שכבר הורכב נשאר מורכב (6 שלבים; קודם חוזרים לשלדה)
    save: () => (cur > 0 || wheels ? { cur: Math.min(cur, 5), wheels } : null),
    restore(q) {
      clearYard();
      slide = 1; wheels = q.cur > 1 ? 4 : q.wheels || 0; if (q.cur > 2) turboIn = 1; if (q.cur > 3) body = 0;
      cur = q.cur - 1; next(); draw();
    },
    exit() { cargoClear(); if (yard && !yard.dead) { yard.after(0.2, () => { k.N.wave('yoni', true); k.N.wave('shabtai', true); }); yard.after(7, () => { k.N.wave('yoni', false); k.N.wave('shabtai', false); }); } if (vid) { M.vehicles.race_car = vid; M.touched.add(vid); } },
  };
  // הרכב שהביא את החלקים נשאר באמצע הכביש שבו השיעור מתחיל: בזמן צילום ההתנעה הוא עובר לשולי הכביש, מאחור
  function parkOld() {
    const net = E.env().net, g = k.poi('garage_turbo'), q = net.nearest(g.x, g.z, { maxDist: 90 });
    try { E.api('traffic').clearArea(g.x, g.z, 60); } catch { /* */ }
    if (!q) return;
    const path = net.route(q, { x: 1146, z: 2254 }) || [[q.x, q.z], [q.x - 1, q.z]], h = pointAlong(path, 2).heading, lens = runLengths(path);
    // כל רכב עומד (לא של התנועה) בין החצר לבין שוקי
    const inWay = (v) => { const pr = progressOn(path, lens, v.x, v.z, 1, path.length); return v.id === CARGO.vid ? dist(v, q) < 45 : dist(v, q) < 45 && pr.dist < 5; };
    let back = 48;
    for (const v of (k.V.list ? k.V.list() : []).filter((o) => o.id !== vid && o.driver !== 'ai' && inWay(o))) {
      const far = rel({ x: q.x, z: q.z, h }, 0, -back), n = net.nearest(far.x, far.z, { maxDist: 40 }) || far, s = rel({ x: n.x, z: n.z, h }, 3.4, 0);
      k.V.teleport(v.id, { x: s.x, z: s.z, heading: h }); k.V.setControls(v.id, { brake: 1, handbrake: 1 }); back += 9;
    }
  }
  function reveal() { const o = obj(); if (!o) return; for (const c of o.children) { if (c.isInstancedMesh) c.count = 4; else if (c.position.y) { c.position.y = 0; c.updateMatrix(); } c.visible = c.visible || c.isInstancedMesh; } }
  // בכל פריים, אחרי שהרכב צויר: מה נראה ואיפה
  function draw() {
    const o = obj();
    if (!o) return;
    const up = ease(clamp(body, 0, 1)) * LIFT;
    let n = 0;
    for (const c of o.children) {
      if (c.isInstancedMesh) { if (wp.length < 4) { wp = []; for (let i = 0; i < 4; i++) { c.getMatrixAt(i, im); inner.setFromMatrixPosition(im); wp.push({ x: inner.x, f: -inner.z, y: inner.y, m: im.clone() }); } if (!wp.some((q) => Math.abs(q.f) > 0.5)) wp = []; else wp.sort((a, b) => turn(a) - turn(b)); } if (wp.length === 4) setWheels(c, wp); c.count = wheels; c.visible = wheels > 0; } else { c.position.y = up; c.updateMatrix(); n++; }
    }
    void n;
    const sh = start ? Math.sin(start * 60) * 0.006 * Math.max(0, 1 - start / 4) : 0;
    if (start) o.position.y += sh;
    // השלדה: יורדת מגג הרכב אל המעמדים בזמן ההחזקה
    const e = ease(slide), c = CARGO.have.get('chassis');
    if (c && slide > 0) c.visible = false;
    frame.visible = cur > 0 || slide > 0 || !c;
    frame.position.set(...L(-5.2 * (1 - e), 0, 0.24 + Math.sin(e * Math.PI) * 0.9)); frame.rotation.set(0, -Y.h, 0);
    // המנוע: מהמעמד אל השלדה (מקומי לשלדה — שני הסיבובים אותו כיוון)
    { const u = ease(engIn), q = L(...ENG), f0 = frame.position, dx = q[0] - f0.x, dz = q[2] - f0.z, r = dx * Math.cos(Y.h) + dz * Math.sin(Y.h), f = dx * Math.sin(Y.h) - dz * Math.cos(Y.h); eng.position.set(r * (1 - u), (q[1] + 0.4 - f0.y) * (1 - u) + Math.sin(u * Math.PI) * 0.5, (-f - 0.86) * (1 - u)); eng.visible = frame.visible; }
    // חלק שכבר ירד מהרכב לא נשאר גם עליו
    for (const [n, m] of CARGO.have) if (n !== 'chassis') m.visible = n === 'fuel' ? cur < 4 : cur < 0;
    pile.visible = cur >= 0 && wheels < 4; pile.count = 4 - wheels;
    tarp.visible = drop < 1 && body > 0.02; if (tarp.visible) { const d = drop * drop; tarp.position.set(...L(0, 0, LIFT * (1 - d))); tarp.rotation.set(0, -Y.h, 0); tarp.scale.set(1 + d * 0.12, Math.max(0.04, 1 - d * 0.96), 1 + d * 0.06); }
    // המגדש מחכה על שולחן העבודה, ונכנס למקום ליד המנוע
    const a = L(-2.6, -4.2, 0.95), b = L(0.34, -1.55, 0.42), t = ease(turboIn);
    tb.group.position.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + Math.sin(t * Math.PI) * 0.4, a[2] + (b[2] - a[2]) * t); tb.group.rotation.y = -Y.h; tb.group.visible = cur >= 0 && body > 0.02;
    const top = 3.9, low = 1.25 + up; chain.visible = body > 0.001; chain.position.set(...L(0, 0, (top + low) / 2)); chain.scale.set(1, top - low, 1);
    puff.visible = start > 0 && start < 5;
    if (puff.visible) { smoke.forEach((q, i) => { const u = clamp(q.t / 1.6, 0, 1), p = L((i % 2 ? 0.4 : -0.4) + Math.sin(i * 3) * 0.3 * u, -2.3 - u * 1.6, 0.35 + u * 0.7); _o.position.set(...p); _o.rotation.set(0, 0, 0); _o.scale.setScalar(q.t < 0 || u >= 1 ? 0.0001 : 0.25 + u * 0.9); _o.updateMatrix(); puff.setMatrixAt(i, _o.matrix); }); puff.instanceMatrix.needsUpdate = true; }
  }
}

// ---------- השיעור של שוקי ----------
// המסלול הוא החלק של המירוץ הגדול שסביב הנהר, בכיוון ההפוך: הגשר המערבי ← קיצור בחניון ← קיצור בטיילת הנהר ← הגשר התלוי ← הכיכר
// הנקודות שבשטח (raw) עוברות בין העצים, העמודים והבניינים: לפחות 2.8 מ' מכל אחד
const pt = (x, z, raw = true) => ({ x, z, raw });
const LOT = [pt(1190, 2397), pt(1214, 2403), pt(1286, 2431), pt(1303, 2435), pt(1313, 2467), pt(1319, 2473)];
const PARK = [pt(1536.3, 2352, false), pt(1541, 2334), pt(1553, 2331), pt(1572, 2319), pt(1620, 2301), pt(1722, 2248), pt(1739, 2249), pt(1744, 2256)];
const FINISH = { x: 1966, z: 1763.8 };
export const LESSON = { LOT, PARK, FINISH }; // לכלי המשחק (tests/missions/play_ch56.mjs)
const GATES = [
  { x: 1234, z: 2410.8, say: 'lot', label: 'קיצור: דרך החניון' }, { x: 1307.5, z: 2449.4, after: 'straight', label: 'היציאה מהחניון' }, { x: 1590, z: 2312.2, say: 'park', label: 'קיצור: טיילת הנהר' }, { x: 1690, z: 2265.3, after: 'legal', label: 'סוף הטיילת' },
  { x: 2038.5, z: 2145, say: 'bridge', road: true, label: 'הגשר התלוי' }, { x: 2012.6, z: 1792, say: 'corner', road: true, label: 'הפנייה ליד הכיכר' },
];
function m27Lesson(k) {
  const { E, s, st, M } = k, say = s.talk || {}, net = E.env().net, g0 = k.poi('garage_turbo'), old = g0.z < 2400;
  const near = net.nearest(g0.x, g0.z, { maxDist: 90 }) || g0;
  const pts = old ? [near, { x: 1146, z: 2254 }, { x: 1180, z: 2378 }, ...LOT, { x: 1462, z: 2421 }, ...PARK, { x: 2045, z: 2252 }, { x: 2011.5, z: 1775 }, FINISH] : [near, ...PARK, { x: 2045, z: 2252 }, { x: 2011.5, z: 1775 }, FINISH];
  const path = routeVia(E, pts), lens = runLengths(path), LEN = lens[lens.length - 1];
  const gates = GATES.filter((g) => old || g.x > 1400).map((g) => { const pr = progressOn(path, lens, g.x, g.z, 1, path.length), q = pointAlong(path, pr.s); return { ...g, x: q.x, z: q.z, h: q.heading, s: pr.s, W: g.road ? 7.6 : 4.2, state: 0, mesh: null }; });
  let vid = null, drv = null, i1 = 1, ps = 0, gi = 0, wait = 0, missed = 0, end = null, fin = false, farSaid = false, go = false, offT = 0, lost = 0;
  const said = new Set(), talk = (id, f) => { if (id && !said.has(id) && (say[id] || f)) { said.add(id); if (say[id]) E.say(M, say[id]); if (f) f(); } };
  // הקיצורים נראים בשטח: רחבת חניה עם סימוני חניה, ושביל חצץ לאורך הנהר
  const strips = [{ pts: LOT.slice(1), w: 8.5, c: '#4c5056', lot: true }, { pts: PARK.slice(1), w: 5.2, c: '#b7a88a' }];
  function strip(o) {
    const C0 = E.api('city'), B = batch(), P = o.pts.map((q) => [q.x, q.z]), L = runLengths(P), T2 = L[L.length - 1];
    for (let s = 0; s < T2; s += 3) {
      const q = pointAlong(P, s + 1.5), y = k.ground(q.x, q.z), c = { x: q.x, z: q.z, h: q.heading };
      if ((C0.standLift ? C0.standLift(q.x, q.z) : 0) > 0.2 || C0.onRoad(q.x, q.z)) continue; // על מדרכה וכביש — לא מכסים
      B.box(o.c, o.w, 0.08, 3.5, q.x, y + 0.03, q.z, -q.heading);
      if (o.lot) { for (const sd of [-1, 1]) { const e = rel(c, sd * (o.w / 2 - 1.1), 0); B.box('#f2f2ee', 2.0, 0.085, 0.12, e.x, y + 0.035, e.z, -q.heading); } } else for (const sd of [-1, 1]) { const e = rel(c, sd * (o.w / 2), 0); B.box('#e9e2cf', 0.16, 0.12, 3.5, e.x, y + 0.05, e.z, -q.heading); }
    }
    const m = B.mesh({ shadow: false, r: 0.95 }); k.add(m); o.done = true;
    if (o.lot) { const a = o.pts[0], y = k.ground(a.x, a.z), g = new THREE.Group(), s = twoSided(() => board(1.0, 1.0, (c, w, h) => { c.fillStyle = '#1d57b8'; c.fillRect(0, 0, w, h); words(c, 'P', w / 2, h * 0.54, h * 0.8, '#ffffff', 900); }, 128), 0.9); const po = cyl(0.05, 2.6, mat('#8a8f96', { m: 0.5, r: 0.4 })); po.position.y = 1.3; s.position.y = 2.7; g.add(po, s); g.position.set(a.x + 1, y, a.z - 7); k.add(g); }
  }
  function gateMesh(g) {
    const B = batch(), y = k.ground(g.x, g.z), W = (r, up) => { const p = rel(g, r, 0); return [p.x, y + up, p.z]; };
    for (const sgn of [-1, 1]) { const p = W(sgn * g.W, 0.15); B.cyl('#30343a', 0.7, 0.3, 0.7, p[0], p[1], p[2]); B.pipe('#f5b700', W(sgn * g.W, 0.2), W(sgn * g.W, 4.6), 0.09); for (let i = 0; i < 4; i++) { const q = W(sgn * g.W, 0.8 + i * 1.0); B.cyl('#1b1b1b', 0.2, 0.32, 0.2, q[0], q[1], q[2]); } }
    const n = Math.round((g.W * 2) / 0.6); for (let i = 0; i < n; i++) for (const row of [0, 1]) { const p = W(-g.W + 0.3 + i * 0.6 * ((g.W * 2 - 0.6) / ((n - 1) * 0.6)), 4.25 + row * 0.36); B.box((i + row) % 2 ? '#f7f4ea' : '#1b1b1b', 0.6, 0.36, 0.06, p[0], p[1], p[2], -g.h); }
    g.mesh = B.mesh({ e: 0x332600, ei: 1 }); k.add(g.mesh);
  }
  // קו הסיום בכיכר: שער, דגלונים, ילדים ואבות מנופפים (נשאר אחרי סוף המשימה)
  function finishSet() {
    const S = stay(E, 'm27-finish', FINISH);
    if (!S.isNew) return S;
    S.isNew = false;
    const c = { ...FINISH, h: pointAlong(path, LEN - 3).heading }, y = groundY(E, c.x, c.z), W = (r, f, up) => { const p = rel(c, r, f); return [p.x, y + up, p.z]; };
    S.queue.push(() => {
      const B = batch();
      for (const sgn of [-1, 1]) { B.pipe('#c8352e', W(sgn * 6.8, 0, 0), W(sgn * 6.8, 0, 5.4), 0.13); for (const f of [-1.2, 1.2]) B.pipe('#c8352e', W(sgn * 6.8, f, 0), W(sgn * 6.8, 0, 2.2), 0.05); }
      B.pipe('#c8352e', W(-6.8, 0, 5.35), W(6.8, 0, 5.35), 0.1);
      for (let i = 0; i < 20; i++) for (const row of [0, 1]) { const p = W(-5.2 + i * 0.55, -0.27 + row * 0.55, 0.02); B.box((i + row) % 2 ? '#f7f4ea' : '#1b1b1b', 0.55, 0.02, 0.55, p[0], p[1], p[2], -c.h); }
      for (const [a, b] of [[-6.8, 8], [-6.8, -8]]) { B.pipe('#8a8f96', W(7.4, b, 0), W(7.4, b, 4), 0.05); B.bunting(W(6.8, 0, 5.2), W(7.4, b, 3.9), 0.3); void a; }
      S.add(B.mesh());
      const sg = twoSided(() => board(9, 1.0, (g, w, h) => { g.fillStyle = '#14233f'; g.fillRect(0, 0, w, h); words(g, 'סוף השיעור · בהצלחה במירוץ!', w / 2, h * 0.54, h * 0.62, '#ffd23f', 900); }, 1024), Math.PI - c.h); sg.position.set(...W(0, 0, 4.7)); S.add(sg);
    });
    const C = S.people(40), r = rand(2727); C.cheer = 0.45; C.face = { x: c.x, z: c.z };
    S.queue.push(() => { for (let i = 0; i < 30; i++) { const p = rel(c, 8.1 + (i % 3) * 0.95 + r() * 0.3, -8 + Math.floor(i / 3) * 1.75 + r() * 0.5); C.add({ x: p.x, z: p.z, h: c.h - Math.PI / 2, kind: i % 3 === 2 ? 'man' : 'kid', pose: 4 }); } });
    return S;
  }
  return {
    enter() {
      const h = E.tod(); if (h < 7 || h > 17.2) { try { E.api('core').setTime(16.4); } catch { /* */ } }
      st.phase = 'gather';
      const s0 = 34, q = pointAlong(path, s0);
      vid = k.car('shuki_coupe', { ...rel({ x: q.x, z: q.z, h: q.heading }, 1.8, 0), h: q.heading }, { driver: 'ai' });
      drv = createDriver(path, { speed: 17, startS: s0 });
      k.npc('shuki', { x: q.x + 3, z: q.z, h: q.heading }); k.N.board('shuki', { vid, seat: 'driver', instant: true });
      k.V.setUpgrades(vid, { engine: 1, brakes: 3, grip: 3 }); // הרכב שלו משופר — הוא זה שמוביל
      // בשיעור הכביש כמעט ריק: פחות תנועה, ופנוי לפני שוקי
      const T = E.api('traffic'), old0 = T.density ? T.density() : null;
      if (old0 != null) { T.setDensity(Math.min(old0, 0.3)); k.onDispose(() => T.setDensity(old0 === 0.3 ? 1 : old0)); }
      k.every(1.2, () => { const v = go && k.vehicle(vid); if (!v) return; const a = pointAlong(path, Math.min(LEN, drv.progress() + 75)); if (dist(a, k.pos()) > 85) T.clearArea(a.x, a.z, 32); });
    },
    tick(dt) {
      const p = k.pos(), v = k.vehicle(vid);
      if (!v) { const q = drv.poseAt(drv.progress()); vid = k.car('shuki_coupe', { x: q.x, z: q.z, h: q.heading }, { driver: 'ai' }); return 'hold'; }
      const me = p.vid && k.vehicle(p.vid); if (me && me.damage >= 0.999) return { fail: 'wrecked' };
      const d = dist(p, v), pr = progressOn(path, lens, p.x, p.z, i1, 26);
      if (pr.dist < 60) { i1 = pr.i; ps = Math.max(ps, pr.s); }
      // בחר דרך אחרת וחזר למסלול בהמשך: מוצאים אותו שוב, אחרת שוקי עומד ושותק עד הסוף
      else if ((lost += dt) > 1) { lost = 0; const q = progressOn(path, lens, p.x, p.z, 1, path.length); if (q.dist < 25 && q.s > ps - 60) { i1 = q.i; ps = Math.max(ps, q.s); } }
      if (!go) { k.V.setControls(vid, { brake: 1, handbrake: 1 }); if (d < 30 && p.kmh < 60) { go = true; st.phase = 'gates'; talk('first'); k.sound('horn'); k.dirty(); } return 'hold'; }
      for (const g of gates) if (!g.mesh && dist(p, g) < 260) { gateMesh(g); break; }
      for (const o of strips) if (!o.done && (old || !o.lot) && dist(p, o.pts[0]) < 230) { strip(o); break; }
      if (!end && dist(p, FINISH) < 190) end = finishSet();
      const g = gates[gi];
      if (g) {
        if (dist(p, g) < g.W + 1.4) { g.state = 1; gi++; missed = 0; k.sound('checkpoint'); if (g.mesh) g.mesh.material.emissive.set(0x0d4a1c); k.note(`שער ${gi}/${gates.length}`); if (g.after) k.after(3, () => talk(g.after)); k.dirty(); }
        else if (ps > g.s + 32) { if (!missed) { missed = 0.01; talk('missed', null); k.warn('פספסת את הקיצור — שוקי מחכה לך בשער'); } missed += dt; if (missed > 25) { gi++; missed = 0; k.note('שוקי: ממשיכים. במירוץ — דרך השער!'); k.dirty(); } }
        const n = gates[gi]; if (n && ps > n.s - 105) talk(n.say);
      }
      // שוקי: נוסע לפניך, מאט כשאתה רחוק, ועוצר כשפספסת שער
      const gap = drv.progress() - ps, home = LEN - drv.progress() < 6;
      let want = missed ? 0 : gap > 75 ? 0 : gap > 50 ? 8 : gap < 16 ? 27 : gap < 30 ? 24 : 18;
      if (g && !missed && drv.progress() > g.s + 45) want = 0;
      wait = want === 0 ? wait + dt : 0;
      if (wait > 7 && gap > 75 && !farSaid) { farSaid = true; talk('far'); }
      const here = pointAlong(path, drv.progress()), side = (q) => (q.x - here.x) * Math.cos(here.heading) + (q.z - here.z) * Math.sin(here.heading);
      const mine = side(v), his = side(p), off = strips.some((o) => o.pts.some((q) => dist(v, q) < 26)), back = gap < 3 && gap > -32 && d < 36;
      if (Math.abs(mine) > 3.8 + (back ? 2 : 0)) want = Math.min(want, 12); // סטה מהקו — קודם מתיישר
      if (back && d < 11 && Math.abs(mine - his) < 2.4) want = Math.min(want, Math.max(4, p.kmh / 3.6 - 1)); // לא דוחף מאחור
      const o = drv.control(v, dt, corner(path, drv.progress(), want));
      // יוסף לפניו: בכביש — עובר לנתיב הפנוי ועוקף (הוא המורה). בשבילים הצרים נשאר מאחור
      if (back && !off && want > 0) {
        const to = his > 0 ? his - 3.5 : his + 3.5, q = rel(pointAlong(path, drv.progress() + 9 + Math.abs(v.speed) * 0.5), clamp(to, -4.4, 4.4), 0);
        o.controls.steer = clamp(wrap(headingOf(q.x - v.x, q.z - v.z) - v.heading) * 2, -1, 1);
      }
      o.controls.throttle *= 1 - 0.65 * Math.abs(o.controls.steer);
      // הודף מהמסלול (תנועה, מדרכה): אחרי רגע חוזר אליו
      const at = pointAlong(path, drv.progress());
      // נשאר הרבה מאחור (נתקע): מחכה לך בהמשך הדרך, מעבר לפנייה או רחוק
      if (gap < -45 && d > 45 && !missed) {
        let s2 = ps + 200;
        for (let q = 110; q < 200; q += 10) { const b = pointAlong(path, Math.min(LEN - 8, ps + q)); if (Math.abs(wrap(headingOf(b.x - p.x, b.z - p.z) - (p.heading ?? v.heading))) > 0.75) { s2 = ps + q; break; } }
        if (g) s2 = Math.min(s2, Math.max(g.s + 40, ps + 110));
        if (s2 < LEN - 12) { drv = createDriver(path, { speed: 17, startS: s2 }); const b = pointAlong(path, s2); offT = 0; k.V.teleport(vid, { x: b.x, z: b.z, heading: b.heading }); return 'hold'; }
      }
      offT = dist(v, at) > 13 ? offT + dt : 0;
      if (offT > 1.8 && d > 16) { offT = 0; o.teleport = { x: at.x, z: at.z, heading: at.heading }; }
      k.V.setControls(vid, home || want === 0 ? { brake: 1 } : o.controls);
      if (o.teleport && d > 16) k.V.teleport(vid, o.teleport);
      if (gi >= gates.length && !fin && dist(p, FINISH) < 11) {
        fin = true; st.phase = 'finish'; if (end) { end.flush(); end.crowd.cheer = 1; const C = end.crowd; end.after(9, () => { C.cheer = 0.35; }); }
        k.sound('cheer'); k.note('סיימת את השיעור!', { urgent: true }); k.after(3.2, () => { st.phase = 'end'; });
      }
      return st.phase === 'end' ? 'done' : 'hold';
    },
    target() {
      if (!go) { const v = k.vehicle(vid); return v ? { x: v.x, z: v.z, radius: 22, label: 'שוקי' } : null; }
      const g = gates[gi];
      return g ? { x: g.x, z: g.z, radius: g.W, label: g.label, heading: g.h, checkpoint: true } : { x: FINISH.x, z: FINISH.z, radius: 9, label: 'הסיום בכיכר', checkpoint: true };
    },
    extra() { const v = go && k.vehicle(vid); return v ? [{ x: v.x, z: v.z, label: 'שוקי' }] : []; },
    objective() {
      if (!go) return 'עצור מאחורי שוקי — השיעור מתחיל';
      if (st.phase !== 'gates') return 'סיום השיעור';
      return gates[gi] ? `${missed ? 'חזור לשער שפספסת' : 'סע אחרי שוקי ועבור בשער'} · ${gi}/${gates.length}` : 'סע אל קו הסיום בכיכר';
    },
    // שמירה וטעינה באמצע השיעור: אותו שער, ושוקי לפניך. קודם כל השערים מההתחלה
    save: () => (!go ? null : { gi, ps: Math.round(ps), s: Math.round(drv.progress()), said: [...said], fin: fin ? 1 : 0 }),
    restore(q) {
      go = true; st.phase = 'gates'; gi = Math.min(q.gi || 0, gates.length); ps = q.ps || 0; for (const x of q.said || []) said.add(x);
      gates.forEach((g, i) => { if (i < gi) g.state = 1; });
      i1 = 1; while (i1 < lens.length - 1 && lens[i1] < ps) i1++;
      const s0 = clamp(q.s || 0, ps + 12, LEN - 4), b = pointAlong(path, s0); drv = createDriver(path, { speed: 17, startS: s0 });
      if (vid) k.V.teleport(vid, { x: b.x, z: b.z, heading: b.heading });
      if (q.fin) { fin = true; st.phase = 'finish'; k.after(1.5, () => { st.phase = 'end'; }); }
      k.dirty();
    },
    exit() { if (!vid) return; try { k.V.setControls(vid, { brake: 1, handbrake: 1 }); } catch { /* */ } if (st.phase === 'end' && end && !end.dead) { leaveCar(k, end, vid); k.keep('shuki'); end.npcs.add('shuki'); } },
  };
}

export const STAGES = {
  m26_case: m26Case, m26_drive: m26Drive, m26_sign: m26Sign,
  m27_fuel: m27Fuel, m27_turbo: m27Turbo, m27_wheels: m27Wheels, m27_chassis: m27Chassis, m27_home: m27Home, m27_build: m27Build, m27_lesson: m27Lesson,
};
// כלי הציור של הבמות — גם לפרק 7 (st7_*.js)
export { batch, board, words, twoSided, hum, toTrunk, myCar };
