// במות: m23 האי מנותק (הרוקח והצידנית, השיט בין הגלים, המרפאה). החתימה — stage.js; הערכה — ch56_kit.js.
// הגל: render.waveAt(x, z, t) — אותו גל שמצויר ושמרים את הסירה (vehicles/physics.js). הספירה 1…7 נמדדת ממנו: מחפשים מתי
// הפסגה הבאה תגיע לסירה (במהירות שלה עכשיו), ו-"7" הוא השביעית האחרונה לפניה. "גל ענק" — גל נוסף משלנו: vehicles.setWave + רשת.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dist, rel, rand, clamp, ease, groundY, headingOf, missionNow } from './ch56_kit.js';
import { mat, textSign, beam, cyl, box, sphere, addFx, removeFx, LOOKS, makePerson } from '../jobs/fx.js';
import { makeProp } from './props.js';
import { logAction } from './real.js';
import { pointAlong, runLengths } from '../roadnet.js';
import { coastSigned } from '../../../shared/terrain.js';

const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial",sans-serif';
const COOLER = { shape: 'cooler', label: 'צידנית התרופות', brand: 'vine', size: [0.5, 0.32, 0.34] };
// ---------- מקומות ----------
// הדולפין קשורה ברציף המעבורת: בסערה המעבורת לא יוצאת, וזה הרציף היחיד במרינה בלי סירות צמודות
const BOAT = { x: 878, z: 1227.2, heading: -Math.PI / 2 };
const DECK = { x: 879.4, z: 1230.3, h: 0, y: 1.7 }; // כאן מניחים את הצידנית
const NAHUM = { x: 875.6, z: 1230.2, h: 0.35 };
const PARK = { x: 958, z: 1232 }; // כאן עוצרים, מול הרציף
const BRIDGE = { x: 926, z: 2040 };
const EXIT = { x: 788, z: 1229 }; // היציאה מהמרינה: אחרי שובר הגלים
const DOCK = { x: 562, z: 1790 }; // לצד המזח של האי
const FISHER = { x: 560.6, z: 1787.4, h: 0.9 };
const CLINIC = { x: 492, z: 1816, h: Math.PI / 2 };
const C = 10.3; // מהירות הגל (מ'/ש') — כמו גל־העל של הסערה (render/water.js SWELL: 72 מ' ב-7 שנ')
const WD = { x: 0.98, z: 0.199 };
const SEA_Y = 0.25; // קו המים המצויר (render/water.js)
const DOCTOR = { ...LOOKS.man, height: 1.79, age: 56, hair: { style: 'receding', color: '#b9b5ad' }, beard: { style: 'short', color: '#c4c0b8' }, glasses: { style: 'round', color: '#2a2a2a' }, outfit: { top: 'suit', shirt: '#9fc3dd', main: '#eef1f2', trousers: '#39424e', trim: '#dfe4e6' }, accessories: ['kippah'] };
const PHARM = { ...LOOKS.man, height: 1.74, age: 34, beard: { style: 'short', color: '#33261c' }, outfit: { top: 'suit', shirt: '#dfe9ee', main: '#f1f4f4', trousers: '#2f3742', trim: '#e2e6e8' }, accessories: ['kippah'] };
const FISHERMAN = { ...LOOKS.driver, age: 58, beard: { style: 'full', color: '#b9b2a6' }, outfit: { top: 'suit', shirt: '#7d8a86', main: '#2f4a4c', trousers: '#2a3032', trim: '#c9a13b' }, accessories: ['kippah'] };

// ---------- ציור משותף ----------
let glowT = null;
function glowTex() {
  if (glowT) return glowT;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  glowT = new THREE.CanvasTexture(c);
  return glowT;
}
// הילה של אור (בלי אור אמיתי — מחשב חלש)
function halo(color, size, opacity = 0.9) {
  const m = new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size); s.userData.own = [m]; s.renderOrder = 4;
  return s;
}
// הרבה קופסאות צבועות → רשת אחת. חלק: [רוחב, גובה, עומק, x, y(מרכז), z, צבע, סיבוב x, סיבוב y, סיבוב z]
function boxes(parts, material) {
  const col = new THREE.Color(), e = new THREE.Euler(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
  const g = mergeGeometries(parts.map(([w, h, d, x, y, z, c, rx = 0, ry = 0, rz = 0]) => {
    const b = new THREE.BoxGeometry(w, h, d);
    b.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one));
    col.set(c);
    const n = b.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    b.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return b;
  }), false);
  const o = new THREE.Mesh(g, material);
  o.castShadow = o.receiveShadow = true;
  o.userData.free = true;
  return o;
}
const waveFn = (E) => { const R = E.api('render'); return R && typeof R.waveAt === 'function' ? (x, z, t) => Number(R.waveAt(x, z, t)) || 0 : null; };

// מי שנפל למים (קיר הרציף גבוה, ואין איך לטפס): אחרי ~2 שניות (לפני השומר הכללי, שמחזיר לכביש — player/rescue.js) — החשכה קצרה, ויוסף שוב על הרציף עם מה שהיה בידו.
// spot() → {x, z, h}, או {vid} — חזרה לסירה. רץ בציור ולא ב-tick: כשחסר רכב/סירה (gate) השלב עצמו לא רץ
function outOfWater(k, spot, say) {
  const { E, P } = k;
  let wet = 0, seq = 0, own = false, last = E.clock();
  const fade = (on, ms) => { try { E.api('ui').fade(on, ms); } catch { /* */ } };
  const free = () => { if (own) { own = false; k.lock(false); fade(false, 450); } };
  k.onDispose(free);
  k.onFrame(() => {
    const now = E.clock(), dt = clamp(now - last, 0, 0.5); last = now; // שעון הסימולציה, לא של הציור
    if (seq) {
      seq += dt;
      if (!own) seq = 0;
      else if (seq > 1.75 && own === 'moved') { free(); k.note(say, { ms: 4000 }); k.dirty(); }
      else if (seq > 1.3 && own === true) {
        const q = spot();
        if (q && q.vid) P.enter(q.vid, true); else if (q) P.teleport(q.x, q.z, q.h || 0);
        own = 'moved';
      }
      return;
    }
    const p = E.pos();
    wet = !p.vid && P.controlEnabled() && E.isWater(p.x, p.z) && (p.y || 0) < 0.9 ? wet + dt : 0;
    if (wet > 1.6 && spot()) { wet = 0; seq = 1; own = true; k.lock(true); fade(true, 260); }
  });
}
// ---------- הצידנית על הסירה: על הספסל האחורי, קשורה בחבל לשני הצדדים ----------
// הצידנית נראית גם בלילה: מעט אור עצמי מהציור שלה (מדבקה מחזירת אור)
function brightCooler() {
  const p = makeProp('parcel', COOLER);
  p.group.traverse((o) => { for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) if (m.map && !m.emissiveMap) { m.emissiveMap = m.map; m.emissive.set('#ffffff'); m.emissiveIntensity = 0.4; } });
  return p;
}
// המעבורת וסירות הדייגים (traffic) לא יוצאות בסערה: לא מצוירות ולא חוסמות לזמן השלב — אחרת הן שטות בדיוק במסלול שלנו ועוגנות על המזח
const STORM_SHUT = ['מעבורת האי', 'שחף הים', 'הכריש', 'שושנת הים'];
function harbourClosed(k) {
  const T = k.E.api('traffic');
  if (!T || !T.harbourShut) return;
  T.harbourShut(STORM_SHUT, true);
  k.onDispose(() => T.harbourShut(STORM_SHUT, false));
}
const night = (E) => { if (!E.isPhase('night')) E.setTimeOfDay('night'); };
const BENCH = { y: 1.43, z: 1.62, max: 0.62 };
function boatCooler(k, vid) {
  const obj = k.V.object3d ? k.V.object3d(vid) : null;
  if (!obj) return null;
  const g = new THREE.Group();
  g.name = 'm23-cooler';
  const p = brightCooler();
  const rope = mat('#d9c48e', { r: 0.95, m: 0 });
  const r1 = cyl(0.02, 1, rope), r2 = cyl(0.02, 1, rope), r3 = cyl(0.02, 1, rope);
  g.add(p.group, r1, r2, r3);
  obj.add(g);
  const o = { vid, x: 0, v: 0, group: g, prop: p, hits: 0,
    set() {
      p.group.position.set(o.x, BENCH.y, BENCH.z);
      p.group.rotation.set(0, o.x * 0.35, -o.v * 0.05);
      const y = BENCH.y + 0.24;
      beam(r1, { x: -0.98, y: 1.5, z: BENCH.z }, { x: o.x - 0.26, y, z: BENCH.z }, 0.016);
      beam(r2, { x: 0.98, y: 1.5, z: BENCH.z }, { x: o.x + 0.26, y, z: BENCH.z }, 0.016);
      beam(r3, { x: o.x, y: BENCH.y + 0.335, z: BENCH.z - 0.2 }, { x: o.x, y: BENCH.y + 0.335, z: BENCH.z + 0.2 }, 0.018);
    },
    // הסיפון נוטה — הצידנית מחליקה; החבל עוצר אותה. מחזיר את עוצמת המכה בקצה (0 — אין)
    step(dt, roll) {
      const a = -9.8 * Math.sin(roll), grip = 1.1;
      if (Math.abs(o.v) > 0.05 || Math.abs(a) > grip) o.v += (a - Math.sign(o.v || a) * Math.min(grip, Math.abs(a) + 0.5)) * dt; else o.v = 0;
      o.v -= o.x * 1.6 * dt; o.v *= 1 - 0.9 * dt;
      o.x += o.v * dt;
      if (Math.abs(o.x) > BENCH.max) { const hit = Math.abs(o.v); o.x = Math.sign(o.x) * BENCH.max; o.v *= -0.3; return hit > 0.6 ? hit : 0; }
      return 0;
    },
    dispose() { g.removeFromParent(); p.dispose(); },
  };
  o.set();
  k.onDispose(() => o.dispose());
  return o;
}

// ---------- הלוח על המסך: הספירה, הזווית לגל, ומד התרופות ----------
function seaHud(k) {
  if (typeof document === 'undefined') return { draw() {}, hide() {} };
  const el = document.createElement('canvas');
  const S = Math.min(2, window.devicePixelRatio || 1), W = 384, H = 104;
  el.width = W * S; el.height = H * S;
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = `position:fixed;left:50%;top:15%;transform:translateX(-50%);z-index:31;width:${W}px;height:${H}px;pointer-events:none;display:none`;
  document.body.appendChild(el);
  const g = el.getContext('2d');
  let key = '';
  k.onDispose(() => el.remove());
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  return {
    hide() { if (el.style.display !== 'none') { el.style.display = 'none'; key = ''; } },
    // o: { n 0..7, err (מעלות מהיעד: 0 — ישר אליו, חיובי — החרטום ימינה ממנו), from (מאיפה הגל, ביחס ליעד), ok, med 0..100, text, big }
    draw(o) {
      const kk = [o.n, Math.round(o.err / 3), Math.round((o.from || 0) / 6), o.ok, Math.round(o.med), o.text, o.big].join();
      if (el.style.display === 'none') el.style.display = '';
      if (kk === key) return;
      key = kk;
      g.setTransform(S, 0, 0, S, 0, 0);
      g.clearRect(0, 0, W, H);
      rr(1, 1, W - 2, H - 2, 12); g.fillStyle = 'rgba(14,18,24,.8)'; g.fill(); g.lineWidth = 1; g.strokeStyle = o.big ? 'rgba(255,120,90,.9)' : 'rgba(255,255,255,.16)'; g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
      // הכיוון: היעד תמיד למעלה, והסירה מסתובבת ביחס אליו; ירוק — הטווח הטוב. הגלים מצוירים בצד שממנו הם באים
      const cx = 50, cy = 50, R = 36, rad = Math.PI / 180;
      g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
      g.strokeStyle = '#4cd17b';
      g.beginPath(); g.arc(cx, cy, R, (-90 - COURSE) * rad, (-90 + COURSE) * rad); g.stroke();
      g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(cx, cy - R, 5.5, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(14,18,24,.9)'; g.stroke();
      g.strokeStyle = '#7fc4ea'; g.lineWidth = 2; g.save(); g.translate(cx, cy); g.rotate((o.from || 0) * rad);
      for (let i = 0; i < 2; i++) { g.beginPath(); for (let x = -9; x <= 9; x += 2) { const y = -27 + i * 5 + Math.sin(x * 0.6) * 1.5; if (x === -9) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }
      g.restore();
      g.save(); g.translate(cx, cy + 5); g.rotate(o.err * rad); g.fillStyle = o.ok ? '#4cd17b' : '#ff8a5c'; g.beginPath(); g.moveTo(0, -17); g.quadraticCurveTo(9, -4, 6, 13); g.lineTo(-6, 13); g.quadraticCurveTo(-9, -4, 0, -17); g.fill(); g.restore();
      // הספירה (מימין לשמאל, כמו קריאה)
      for (let i = 1; i <= 7; i++) {
        const x = W - 30 - (i - 1) * 40, on = i <= o.n, cur = i === o.n;
        g.beginPath(); g.arc(x, 32, cur ? 17 : 14, 0, 7);
        g.fillStyle = i === 7 ? (on ? '#ffd23f' : 'rgba(255,210,63,.22)') : on ? (cur ? '#f3f1ea' : 'rgba(243,241,234,.5)') : 'rgba(255,255,255,.1)'; g.fill();
        g.fillStyle = on ? '#161a20' : 'rgba(255,255,255,.55)'; g.font = `800 ${cur ? 19 : 15}px ${FONT}`; g.fillText(String(i), x, 33);
      }
      g.fillStyle = o.big ? '#ffb199' : o.ok ? '#d9f7e3' : '#ffe0b5'; g.font = `700 14px ${FONT}`; g.fillText(o.text, 236, 64);
      g.font = `600 11px ${FONT}`; g.fillStyle = 'rgba(255,255,255,.8)'; g.textAlign = 'right'; g.fillText('תרופות', W - 16, 87);
      rr(104, 82, 222, 9, 4.5); g.fillStyle = 'rgba(255,255,255,.16)'; g.fill();
      const w = 222 * clamp(o.med / 100, 0, 1);
      if (w > 9) { rr(326 - w, 82, w, 9, 4.5); g.fillStyle = o.med > 55 ? '#4cd17b' : o.med > 28 ? '#ffd23f' : '#ff6a4d'; g.fill(); }
    },
  };
}
const COURSE = 50; // כמה מעלות מותר לסטות מהיעד: המסלול לאי חוצה את הגלים באלכסון, ומי שמכוון אל המצוף — מכוון נכון

function foamTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), r = rand(41);
  g.fillStyle = '#8f8f8f'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) {
    const x = r() * 256, y = r() * 256, l = 14 + r() * 60, w = 1 + r() * 3.4;
    g.strokeStyle = r() < 0.55 ? `rgba(255,255,255,${0.15 + r() * 0.5})` : `rgba(60,60,60,${0.1 + r() * 0.3})`; g.lineWidth = w; g.lineCap = 'round';
    for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + l * 0.5, y + oy + (r() - 0.5) * 16, x + ox + l, y + oy); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 10); t.anisotropy = 4;
  return t;
}
// ---------- הגל הענק: פסגה אחת שרצה מזרחה. אותה פונקציה לפיזיקה ולציור ----------
function rogueWave(k, at, lead) {
  const E = k.E, V = k.V, t0 = E.clock(), x0 = at.x - lead, z0 = at.z;
  const H = 2.8, L = 11.5, ZW = 95;
  const fade = (x) => clamp((x - x0 + 4) / 26, 0, 1); // נולד בהדרגה
  const extra = (x, z, t) => {
    const u = x - (x0 + C * (t - t0));
    if (u > 60 || u < -60) return 0;
    const dz = Math.abs(z - z0);
    if (dz > ZW) return 0;
    const s = 1 / Math.cosh(u / L);
    const f = 1 - dz / ZW;
    return H * s * s * Math.min(1, f * 2.2) * fade(x0 + C * (t - t0));
  };
  const NX = 34, NZ = 26, WX = 78, geo = new THREE.PlaneGeometry(WX, ZW * 2, NX, NZ);
  geo.rotateX(-Math.PI / 2);
  const P = geo.attributes.position, N = P.count, base = P.array.slice(), col = new Float32Array(N * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // חומר בלי תאורה: בלילה בסערה פני הגל כהים, והקצף — הדבר הבהיר היחיד. הטקסטורה — פסי קצף שנמתחים במורד הגל
  const tex = foamTex(), m = new THREE.MeshBasicMaterial({ vertexColors: true, map: tex });
  const mesh = new THREE.Mesh(geo, m);
  mesh.frustumCulled = false; mesh.userData.free = true; mesh.userData.own = [tex]; mesh.name = 'm23-rogue';
  k.add(mesh);
  const W = waveFn(E), rnd = rand(77), foam = Float32Array.from({ length: N }, () => rnd());
  // פחות מים מהחוף — הגל נשבר ונעלם
  const shore = Float32Array.from({ length: NZ + 1 }, (_, j) => clamp(-coastSigned(x0 + lead, z0 - ZW + (j / NZ) * ZW * 2) / 40, 0, 1));
  const o = { done: false, passed: false, extra,
    center: () => x0 + C * (E.clock() - t0),
    frame() {
      const t = E.clock(), cx = o.center();
      mesh.position.set(cx, 0, z0);
      for (let i = 0; i < N; i++) {
        const x = cx + base[i * 3], z = z0 + base[i * 3 + 2], e = extra(x, z, t), sh = shore[Math.floor(i / (NX + 1))] ?? 1;
        P.array[i * 3 + 1] = SEA_Y + (W ? W(x, z, t) : 0) + e * sh - 0.55 * clamp(1 - e / 0.28, 0, 1);
        // הפסגה לבנה, המדרון שמולנו כהה עם פסים, ומאחור שובל קצף
        const u = base[i * 3] / L, d = e / H, q = clamp(clamp((d - 0.7) * 3.6, 0, 1) * (0.55 + foam[i] * 0.6) + (u > 0 ? 0.14 : 0.05) * d * foam[(i * 7) % N], 0, 1);
        // הצבעים של ים הלילה שמסביב (render/water.js): כחול כהה בבסיס, כחול-אפור על הפנים, וקצף קר למעלה — בלי תפר
        col[i * 3] = 0.004 + 0.03 * d * d + q * 0.95; col[i * 3 + 1] = 0.014 + 0.075 * d * d + q * 1.15; col[i * 3 + 2] = 0.055 + 0.24 * d * d + q * 1.75;
      }
      P.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    },
    end() { if (o.done) return; o.done = true; mesh.visible = false; },
  };
  k.onFrame(() => { if (!o.done) o.frame(); });
  o.frame();
  return o;
}

// ---------- המרפאה: נבנית פעם אחת כשמתקרבים, נשארת אחרי המשימה, ונמחקת לבד כשמתרחקים ----------
let CLN = null;
function windowTex(kind) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 176;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 176); bg.addColorStop(0, '#ffdf9c'); bg.addColorStop(1, '#f2b661'); g.fillStyle = bg; g.fillRect(0, 0, 256, 176);
  if (kind === 'child') {
    // צלליות: מיטה וילד מכוסה, ואבא בכובע יושב לידו עם יד על המצח שלו
    g.fillStyle = 'rgba(96,58,24,.35)'; g.fillRect(20, 20, 46, 40); g.fillRect(176, 26, 60, 6);
    g.fillStyle = '#4a2c16';
    g.fillRect(14, 132, 158, 14); g.fillRect(14, 92, 9, 70); g.fillRect(164, 116, 8, 46);
    g.beginPath(); g.moveTo(60, 134); g.quadraticCurveTo(84, 104, 118, 112); g.quadraticCurveTo(152, 112, 164, 134); g.fill();
    g.fillStyle = '#7a5030'; g.beginPath(); g.ellipse(41, 126, 19, 8, 0, 0, 7); g.fill();
    g.fillStyle = '#3a2110'; g.beginPath(); g.arc(46, 115, 11, 0, 7); g.fill();
    g.beginPath(); g.moveTo(178, 162); g.quadraticCurveTo(172, 90, 200, 82); g.quadraticCurveTo(232, 88, 230, 162); g.fill();
    g.beginPath(); g.arc(196, 66, 14, 0, 7); g.fill();
    g.fillRect(176, 52, 42, 5); g.fillRect(184, 34, 26, 20);
    g.beginPath(); g.moveTo(186, 74); g.lineTo(184, 92); g.lineTo(200, 84); g.fill();
    g.lineWidth = 9; g.lineCap = 'round'; g.strokeStyle = '#3a2110'; g.beginPath(); g.moveTo(190, 96); g.quadraticCurveTo(120, 100, 58, 106); g.stroke();
  } else {
    g.fillStyle = 'rgba(110,66,26,.5)'; g.fillRect(24, 60, 90, 6); g.fillRect(24, 100, 90, 6);
    for (let i = 0; i < 6; i++) { g.fillRect(30 + i * 14, 42 + (i % 3) * 4, 8, 18 - (i % 3) * 4); g.fillRect(32 + i * 14, 84, 7, 16); }
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(150, 0, 80, 176);
  }
  g.fillStyle = '#e9eef0'; g.fillRect(82, 0, 6, 176); g.fillRect(168, 0, 6, 176); // שלוש כנפיים, בלי פס רוחב (הבעלים: בלי חלונות בצורת צלב)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
export function clinicReset() { if (CLN) CLN.dispose(); }
function clinic(E) {
  if (CLN) return CLN;
  const at = CLINIC, y0 = Math.max(groundY(E, rel(at, -2.6, 3).x, rel(at, -2.6, 3).z), groundY(E, at.x, at.z)) + 0.06;
  const root = new THREE.Group();
  root.name = 'm23-clinic';
  root.position.set(at.x, y0, at.z); root.rotation.y = -at.h;
  const wall = '#dfe7e6', trim = '#2f6f86', roof = '#8c4431', wood = '#7a5a3a', stone = '#8f8a80';
  const outM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, emissive: 0x3a2c18, emissiveIntensity: 0.32 });
  const F = -2.5; // החזית (מקומי: קדימה = ‎-z)
  const parts = [
    [9.4, 1.1, 5.4, 0, -0.55, 0, stone],
    [1.4, 2.7, 0.2, -3.8, 1.35, F, wall], [6.6, 2.7, 0.2, 1.2, 1.35, F, wall], [1.0, 0.6, 0.2, -2.6, 2.4, F, wall],
    [9, 2.7, 0.2, 0, 1.35, 2.5, wall], [0.2, 2.7, 5, -4.4, 1.35, 0, wall], [0.2, 2.7, 5, 4.4, 1.35, 0, wall],
    [9.05, 0.24, 0.06, 0, 0.14, F - 0.12, trim],
    [10, 0.16, 3.45, 0, 3.42, -1.55, roof, 0.45], [10, 0.16, 3.45, 0, 3.42, 1.55, roof, -0.45], [10.05, 0.2, 0.3, 0, 4.15, 0, '#6f3426'],
    [0.7, 1.3, 0.7, 2.9, 4.2, 0.9, stone],
    // גמלון: מדרגות של קופסאות מתחת לגג
    ...[-4.4, 4.4].flatMap((x) => [0, 1, 2, 3].map((i) => [0.18, 0.34, 4.4 - i * 1.15, x, 2.86 + i * 0.33, 0, wall])),
    // מסגרת הדלת והחלונות
    [0.12, 2.2, 0.3, -3.16, 1.1, F, trim], [0.12, 2.2, 0.3, -2.04, 1.1, F, trim], [1.24, 0.12, 0.3, -2.6, 2.16, F, trim],
    ...[-0.2, 2.9].flatMap((x) => [[2.1, 0.12, 0.26, x, 2.18, F - 0.04, trim], [2.2, 0.12, 0.36, x, 0.86, F - 0.08, trim], [0.12, 1.34, 0.26, x - 1.0, 1.5, F - 0.04, trim], [0.12, 1.34, 0.26, x + 1.0, 1.5, F - 0.04, trim]]),
    // מרפסת קטנה, מדרגה, ספסל, מצוף ורשת דייגים
    [2.3, 0.1, 1.5, -2.6, 2.52, F - 0.75, roof, 0.12], [0.1, 2.5, 0.1, -3.6, 1.2, F - 1.4, wood], [0.1, 2.5, 0.1, -1.6, 1.2, F - 1.4, wood],
    [1.7, 0.1, 1.5, -2.6, -0.04, F - 0.8, '#a9a294'],
    [1.7, 0.08, 0.42, 0.9, 0.45, F - 0.5, wood], [0.08, 0.45, 0.4, 0.2, 0.22, F - 0.5, wood], [0.08, 0.45, 0.4, 1.6, 0.22, F - 0.5, wood],
    [0.5, 0.42, 0.42, 3.9, 0.2, F - 0.45, '#b98a4e'], [0.42, 0.36, 0.4, 3.85, 0.6, F - 0.45, '#a97b43', 0, 0.3],
  ];
  root.add(boxes(parts, outM));
  // הפנים (רואים דרך הדלת הפתוחה): תמיד מואר בחום — חומר בלי תאורה
  const inM = new THREE.MeshBasicMaterial({ vertexColors: true });
  const inside = boxes([
    [2.9, 0.04, 4.6, -2.9, 0.03, 0.0, '#8a6a48'], [2.9, 2.6, 0.06, -2.9, 1.3, 2.36, '#d9b47c'], [0.06, 2.6, 4.7, -4.27, 1.3, 0, '#c79f68'], [0.06, 2.6, 4.7, -1.5, 1.3, 0, '#c79f68'], [2.9, 0.05, 4.7, -2.9, 2.62, 0, '#b8935f'],
    [1.5, 1.7, 0.4, -2.75, 0.9, 2.1, '#f0ece0'], [1.36, 0.03, 0.42, -2.75, 0.7, 2.08, '#a98f6a'], [1.36, 0.03, 0.42, -2.75, 1.2, 2.08, '#a98f6a'],
    ...[0, 1, 2, 3, 4].map((i) => [0.12, 0.2 + (i % 2) * 0.08, 0.1, -3.2 + i * 0.22, 1.34, 1.86, ['#3f8fb5', '#d9803a', '#5aa06a', '#c9c3b4', '#b8493a'][i]]),
    ...[0, 1, 2, 3].map((i) => [0.15, 0.18, 0.1, -3.15 + i * 0.27, 0.82, 1.86, ['#c9c3b4', '#5aa06a', '#3f8fb5', '#d9803a'][i]]),
    [0.5, 0.05, 1.3, -3.95, 0.8, 0.5, '#7a5230'], [0.05, 0.8, 1.2, -3.75, 0.4, 0.5, '#6b4728'], [0.22, 0.22, 0.22, -2.9, 2.42, 0.4, '#fff3c8'],
  ], inM);
  inside.castShadow = inside.receiveShadow = false;
  root.add(inside);
  // הדלת — נפתחת פנימה
  const door = new THREE.Group(); door.position.set(-3.1, 0, F);
  door.add(boxes([[1.0, 2.06, 0.07, 0.5, 1.05, 0, '#2f6f86'], [0.76, 0.7, 0.09, 0.5, 1.55, 0, '#3f86a0'], [0.76, 0.75, 0.09, 0.5, 0.6, 0, '#3f86a0'], [0.05, 0.16, 0.16, 0.9, 1.05, 0, '#d6b25a']], outM));
  root.add(door);
  // חלונות
  const win = (tex, x, on) => { const m = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(on, on, on * 1.05) }); const o = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.3), m); o.position.set(x, 1.5, F - 0.115); o.rotation.y = Math.PI; o.userData.own = [tex, m, o.geometry]; root.add(o); return m; };
  win(windowTex('room'), -0.2, 1);
  const kid = win(windowTex('child'), 2.9, 0.045);
  const sign = textSign(['מרפאת האי'], { w: 2.5, h: 0.62, bg: '#f4f8f8', fg: '#17607a' });
  sign.position.set(0.95, 2.58, F - 0.2); sign.rotation.y = Math.PI; sign.material.emissiveIntensity = 0.75;
  root.add(sign);
  // האור שיוצא מהדלת כשהיא נפתחת
  const inner = halo('#ffd79a', 3.6, 0); inner.position.set(-2.6, 1.35, F - 0.25); root.add(inner);
  const lamp = halo('#ffc877', 2.6, 0.85); lamp.position.set(-2.6, 2.3, F - 0.75); root.add(lamp);
  const lamp2 = halo('#ffd9a0', 4.2, 0.3); lamp2.position.set(1.2, 1.7, F - 0.5); root.add(lamp2);
  // אור החלון והדלת על האדמה
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(9, 5.5), new THREE.MeshBasicMaterial({ map: glowTex(), color: '#ffb45e', transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(-0.8, 0.05, F - 2.2); pool.userData.own = [pool.material, pool.geometry]; root.add(pool);
  const R = E.api('render'), V = E.api('vehicles');
  R.add(root);
  if (V.addStatic) V.addStatic([[-4.6, -2.6], [4.6, -2.6], [4.6, 2.6], [-4.6, 2.6]].map(([x, z]) => { const p = rel(at, x, -z); return [p.x, p.z]; }), 4.2, 'm23:clinic', y0);
  const o = { root, y: y0, kidLight: 0, kidTo: 0, doorK: 0, doorTo: 0, guests: new Set(), far: 0,
    at: (x, z) => rel(at, x, -z), // מקומי → עולם
    frame(dt) {
      o.doorK += clamp(o.doorTo - o.doorK, -dt * 1.5, dt * 1.5); door.rotation.y = -ease(o.doorK) * 1.75; inner.material.opacity = 0.42 * ease(o.doorK);
      o.kidLight += clamp(o.kidTo - o.kidLight, -dt * 0.8, dt * 0.8); const q = 0.045 + 0.955 * ease(o.kidLight); kid.color.setRGB(q, q, q);
      const p = E.pos();
      if (Math.hypot(p.x - at.x, p.z - at.z) > 420 && (o.far += dt) > 4) { if (missionNow(E) === 'm23') o.far = 0; else o.dispose(); } else if (o.far && Math.hypot(p.x - at.x, p.z - at.z) < 400) o.far = 0;
    },
    dispose() {
      if (CLN !== o) return;
      CLN = null; removeFx(o);
      const N = E.api('npc'); for (const id of o.guests) { try { N.despawn(id); } catch { /* */ } }
      root.traverse((q) => { if (q.userData.free) q.geometry.dispose(); for (const x of q.userData.own || []) x.dispose(); });
      outM.dispose(); inM.dispose();
      R.remove(root); root.removeFromParent();
      if (V.removeStatic) V.removeStatic('m23:clinic');
    } };
  CLN = o;
  addFx(o);
  return o;
}
// הדייג עם הפנס על המזח
function fisherman(k) {
  if (!k.npc('island_fisher', FISHER, { look: FISHERMAN, keep: true, force: false })) return null;
  if (k.N.wave) k.N.wave('island_fisher', true);
  const g = new THREE.Group();
  const post = cyl(0.025, 0.24, mat('#2b2b2b', { r: 0.5, m: 0.6 })); post.position.y = 0.14;
  const bulb = sphere(0.085, mat('#ffe2a0', { e: '#ffcf6b', ei: 2.4 }));
  const h1 = halo('#ffc766', 1.7, 0.75), h2 = halo('#ffb347', 5, 0.14); // קטן: האור לא שוטף את הפנים והמעיל
  g.add(post, bulb, h1, h2);
  k.add(g);
  k.onFrame((dt, t) => {
    const n = k.get('island_fisher'); if (!n) { g.visible = false; return; }
    const p = rel({ x: n.x, z: n.z, h: n.heading }, -0.55, 0.12);
    g.position.set(p.x + Math.sin(t * 2.1) * 0.14, n.y + 1.32 + Math.abs(Math.cos(t * 2.1)) * 0.08, p.z);
    h2.material.opacity = 0.13 + 0.03 * Math.sin(t * 7);
  });
  return g;
}

// ================= שלב 1: בית החולים → המרינה =================
// השיחות שבדרך — data/story/road.json (m23.s1). כאן רק מה שרואים: הרוח, העץ, הים שקופץ על הטיילת
// הרוח בנסיעה: עלים וניירות שעפים על פני הכביש סביב הרכב (קריאת ציור אחת)
function windLeaves(k) {
  const n = 34, r = rand(55), m = new THREE.MeshStandardMaterial({ color: '#8d9a5c', roughness: 0.9, side: THREE.DoubleSide, emissive: '#3c4526', emissiveIntensity: 0.5 }), g = new THREE.PlaneGeometry(0.2, 0.13);
  const im = new THREE.InstancedMesh(g, m, n); im.frustumCulled = false; im.castShadow = false; im.userData.own = [m, g]; k.add(im);
  const L = Array.from({ length: n }, () => ({ x: r() * 60, y: r(), z: r() * 60, s: 0.7 + r() * 1.1, o: r() * 6 }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), mod = (a, b) => ((a % b) + b) % b;
  k.onFrame((dt, t) => {
    const p = k.E.pos(); im.visible = !!p.vid && !k.dead;
    if (!im.visible) return;
    const y0 = p.y || 0;
    L.forEach((f, i) => {
      const x = p.x - 30 + mod(f.x + t * 8.5 * f.s - p.x, 60), z = p.z - 30 + mod(f.z + t * 3.2 * f.s - p.z, 60);
      v.set(x, y0 + 0.25 + f.y * 2.6 + 0.5 * Math.sin(t * 2.3 + f.o), z); q.setFromEuler(e.set(t * 5 * f.s + f.o, t * 3 + f.o, 0)); im.setMatrixAt(i, m4.compose(v, q, sc.setScalar(f.s)));
    });
    im.instanceMatrix.needsUpdate = true;
  });
}
// עץ שנפל על המדרכה, כבאית עם אורות ושני מתנדבים שמפנים אותו — באמצע הדרך למרינה
function fallenTree(k, at) {
  const { E, M, V } = k, sp = E.shoulder({ x: at[0], z: at[1] }, 2.3);
  if (!sp) return;
  const vid = E.spawnNpc(M, 'firetruck', sp, { driver: 'none' }), T = { x: sp.x, z: sp.z, h: sp.heading }, c = rel(T, 1.6, 10.5);
  if (vid) { V.setSiren(vid, true); V.setLights(vid, true); }
  const parts = [[0.42, 0.42, 6.4, 0, 0.32, 0, '#5a4630']], r = rand(17);
  for (let i = 0; i < 13; i++) { const s = 0.7 + r() * 0.9; parts.push([s, s * 0.8, s, (r() - 0.5) * 2.6, 0.5 + r() * 0.9, -3 - r() * 2.4, i % 2 ? '#2f4a2a' : '#3a5a33', r() * 3, r() * 3, 0]); }
  const tree = boxes(parts, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  const y = groundY(E, c.x, c.z);
  tree.position.set(c.x, y, c.z); tree.rotation.y = -(T.h + 1.75); k.add(tree);
  const w = [[-2.6, -1.8], [-2.6, 1.8]].map(([a, f]) => { const p = rel({ ...c, h: T.h }, a, f), cone = cyl(0.16, 0.55, mat('#e8622a', { r: 0.6, e: '#5a1c06', ei: 0.7 })), h = halo('#ffa028', 2.4, 1); cone.position.set(p.x, groundY(E, p.x, p.z) + 0.28, p.z); h.position.set(p.x, cone.position.y + 0.5, p.z); k.add(cone); k.add(h); return h; });
  const C = k.crowd(8);
  for (const [a, f] of [[-0.9, 0.4], [0.7, -1.6]]) { const p = rel({ ...c, h: T.h }, a, f); C.add({ ...p, h: headingOf(c.x - p.x, c.z - p.z), kind: 'man', pose: 4, shirt: [0.85, 0.35, 0.1] }); }
  k.onFrame((dt, t) => { w.forEach((h, i) => { h.material.opacity = (t * 1.6 + i * 0.5) % 1 < 0.45 ? 1 : 0.06; }); });
}
// הים מתנפץ על הרציף — כל שבע שניות, בדיוק: רואים את הגלים של שבתאי עוד לפני שעולים לסירה
// בטיילת הדקלים: הגל עולה על המעקה ונשפך על הכביש, כל שבע שניות. מי שסופר עם שבתאי רואה שהוא צודק
const PROM = [[935, 744], [898, 790], [868, 838], [858, 880], [872, 915], [905, 952], [944, 990], [968, 1052]];
function promenadeSpray(k) {
  const net = k.E.env().net, pts = [];
  for (const [x, z] of PROM) {
    const q = net.nearest(x, z, { maxDist: 60, filter: (e) => !e.bridge }); if (!q) continue;
    // אל הצד של הים: המים הקרובים לכביש
    for (const sd of [-1, 1]) { const w = (d) => ({ x: q.x + Math.cos(q.heading) * sd * d, z: q.z + Math.sin(q.heading) * sd * d }); if ([14, 22, 32, 44].some((d) => { const a = w(d); return k.E.isWater(a.x, a.z); })) { const a = w(9.5); pts.push([a.x, a.z]); break; } }
  }
  if (pts.length) quaySpray(k, pts, { big: 1.9, y: 0.4, near: 70, sound: () => { const p = k.E.pos(); return pts.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 55); } });
}
function quaySpray(k, pts = [[921, 1227.6], [906, 1236.4], [893, 1227.4], [862, 1236.6], [914, 1236.8]], o = {}) {
  const S = [], r = rand(7), G = o.big || 1;
  for (const [x, z] of pts) for (let i = 0; i < 3; i++) { const o = halo('#c9dbe0', 1, 0); o.material.blending = THREE.NormalBlending; k.add(o); S.push({ o, x: x + (r() - 0.5) * 3, z: z + (r() - 0.5) * 1.2, d: r() * 0.5 + Math.abs(x - 900) * 0.006, h: (1.6 + r() * 1.8) * (1 + (G - 1) * 0.5), s: (1.8 + r() * 1.6) * G, y: groundY(k.E, x, z) + (o.y || 0) }); }
  let n0 = -1;
  k.onFrame(() => {
    if (o.near && !pts.some(([x, z]) => Math.hypot(x - k.E.pos().x, z - k.E.pos().z) < 220)) { for (const f of S) f.o.visible = false; return; }
    const c = k.E.clock(), ph = c % 7, n = Math.floor(c / 7);
    if (n !== n0) { n0 = n; if (o.sound ? o.sound() : dist(k.E.pos(), BOAT) < 60) k.sound('splashBig'); }
    for (const f of S) { const u = (ph - f.d) / 1.5, on = u > 0 && u < 1; f.o.visible = on; if (on) { f.o.position.set(f.x + u * 1.2, (o.y != null ? f.y : 1.2) + f.h * 4 * u * (1 - u), f.z); f.o.scale.setScalar(f.s * (0.5 + u)); f.o.material.opacity = 0.5 * (1 - u); } }
  });
}
function coolerStage(k) {
  const { M, s, st, E, V } = k;
  const T = s.talk || {};
  let pharm = null, handed = false, dock = false, sir = false, lights = null, beat = null, cine = false;
  const prop = () => st.rp && st.rp.list[0];
  const boatVid = () => M.vehicles.boat_motor;
  const rope = cyl(0.025, 1, mat('#cbb27a', { r: 0.95, m: 0 })), hand = new THREE.Vector3(), bow = new THREE.Vector3();
  rope.visible = false;
  function rope3d() {
    const n = dock && !k.dead && k.get('nahum'), o = n && boatVid() && V.object3d(boatVid());
    if (!n || !o) { rope.visible = false; return; }
    const p = rel({ x: n.x, z: n.z, h: n.heading }, 0.16, 0.3);
    hand.set(p.x, n.y + 1.02, p.z);
    o.updateMatrixWorld(); bow.set(0.55, 1.25, -2.1).applyMatrix4(o.matrixWorld);
    beam(rope, hand, bow, 0.02);
  }
  // המחסום על הגשר: הניידות של המשימה עם אורות, ואלון ביניהן. רואים אותו כשהוא אומר שהגשר סגור
  function bridgeShot(then) {
    const h = groundY(E, BRIDGE.x + 8, BRIDGE.z);
    if (!sir) { sir = true; for (const id of M.npcs || []) { const v = V.get(id); if (v && dist(v, BRIDGE) < 60) V.setSiren(id, true); } }
    // דמות של npc מצוירת רק עד 60 מ' מהשחקן — אלון על הגשר (1.7 ק"מ) הוא דמות מבוימת, באותו מראה
    const al = { x: BRIDGE.x + 5.2, z: BRIDGE.z - 1.7 };
    let man = null, over = false;
    makePerson(k.N && k.N.lookOf ? k.N.lookOf('alon') || LOOKS.man : LOOKS.man).then((q) => {
      if (!q) return;
      if (over || k.dead) { q.dispose(); return; }
      man = q; q.root.position.set(al.x, groundY(E, al.x, al.z), al.z); q.root.rotation.y = -(Math.PI / 2 - 0.3); k.add(q.root);
      k.onFrame((dt) => { if (!over) q.update(dt); }); k.onDispose(() => { if (!over) { over = true; q.dispose(); } });
    });
    if (!lights) {
      // אורות המחסום: כחול ואדום מתחלפים על הגגות
      lights = [];
      for (let i = 0; i < 6; i++) { const o = halo(i % 2 ? '#3f7dff' : '#ff3b30', 3.4, 1); o.position.set(BRIDGE.x + (i % 2 ? -0.45 : 0.45), h + 1.75, BRIDGE.z + (Math.floor(i / 2) - 1) * 5.4); k.add(o); lights.push(o); }
      k.onFrame((dt, t) => { lights.forEach((o, i) => { o.material.opacity = (Math.floor(t * 5) + i) % 2 ? 1 : 0.05; }); });
    }
    k.lock(true);
    // הגשר רחוק (1.7 ק"מ): המצלמה עוברת לשם ובחזרה מאחורי מסך שחור קצר — אחרת היא טסה דרך הבניינים
    const fade = (on, ms) => { try { E.api('ui').fade(on, ms); } catch { /* */ } };
    k.onDispose(() => fade(false, 200));
    let done = false, dl = null;
    const fin = () => {
      if (done) return; done = true;
      fade(true, 220);
      k.after(0.3, () => { k.cinema(false); if (dl) dl.stop(); if (!over) { over = true; if (man) man.dispose(); } k.P.cameraCut(null); });
      k.after(1.3, () => { fade(false, 400); k.lock(false); then(); });
    };
    fade(true, 220);
    k.after(0.3, () => { k.cinema(true); dl = k.dolly({ x: BRIDGE.x + 17, y: h + 2.1, z: BRIDGE.z - 5.5, lx: BRIDGE.x + 2, ly: h + 1.5, lz: BRIDGE.z - 0.5, fov: 40 }, { x: BRIDGE.x + 12, y: h + 1.8, z: BRIDGE.z - 4.6, lx: BRIDGE.x + 2, ly: h + 1.5, lz: BRIDGE.z - 1.2, fov: 40 }, 6); });
    k.after(1.35, () => { fade(false, 350); k.say(T.bridge || [], 'radio', () => k.after(0.5, fin)); });
    k.after(10, fin);
  }
  // מהרכב אל נחום: קודם תחילת הרציף, ואז לאורכו — לא בקו ישר מעל המים
  const pierWay = () => {
    const p = E.pos();
    if (p.x > 938 || (p.x > 929 && Math.abs(p.z - 1233) > 2)) return { x: 936.5, z: 1233, radius: 2.5, label: 'תחילת הרציף' };
    return p.x > 925.5 ? { x: 923.5, z: 1232.2, radius: 2.2, label: 'הרציף' } : undefined;
  };
  return {
    target: () => (st.phase === 'place' && dock ? pierWay() : undefined),
    enter() {
      E.weather('storm'); night(E);
      k.makeWay('הנהג ראה את הצידנית, ופינה לך דרך', () => st.phase === 'drop' && dist(E.pos(), PARK) > 60);
      outOfWater(k, () => (dock ? { x: 883, z: 1232.2, h: -Math.PI / 2 } : null), 'נחום משך אותך בחבל. "הים רטוב. לידיעתך."');
      // עוצרים מול הרציף של נחום, לא ליד מועדון השייט
      { const r = E.api('world').nearestRoad(PARK.x, PARK.z, 40); if (r && st.drop && !r.bridge) st.drop = { ...st.drop, x: r.x, z: r.z }; }
      k.add(rope); k.onFrame(rope3d);
    },
    tick() {
      const p = E.pos(), pr = prop();
      // הרוקח מחזיק את הצידנית בכניסה, ומושיט אותה כשיוסף מגיע
      if (pr && pr.state === 'shop' && dist(p, pr.group.position) < 190) {
        if (!pharm) {
          const g = pr.group.position, h = st.pick ? headingOf(st.pick.x - g.x, st.pick.z - g.z) : 0;
          pharm = { x: g.x, z: g.z, h };
          k.npc('m23_pharm', pharm, { look: PHARM });
        }
        const n = k.get('m23_pharm');
        if (n) { const q = rel({ x: n.x, z: n.z, h: n.heading }, 0, 0.36); pr.group.position.set(q.x, n.y + 0.98, q.z); pr.group.rotation.set(0, -n.heading, 0); if (dist(p, n) < 14) k.look('m23_pharm', p); }
      }
      if (pr && pr.state !== 'shop' && !handed) {
        handed = true;
        if (k.get('m23_pharm')) { k.N.gesture('m23_pharm', 'thanks', 2.2); k.after(1.2, () => k.note('הרוקח: "לשמור בקור. הילד מחכה."', { ms: 3500 })); }
      }
      // הצידנית ברכב — אלון בקשר: הגשר סגור. ואז שבתאי, והדרך למרינה
      if (st.phase === 'drop' && !cine) {
        cine = true;
        st.t0 = M.t + 6;
        const road = () => {
          const path = st.drop && E.routePath ? E.routePath([E.pos(), st.drop]) : null, lens = path && runLengths(path), on = (u) => { if (!path || path.length < 2) return null; const q = pointAlong(path, lens[lens.length - 1] * u); return [q.x, q.z]; };
          windLeaves(k);
          const t1 = on(0.5);
          if (t1) k.after(0.5, () => fallenTree(k, t1));
          promenadeSpray(k);
        };
        if (p.vid && p.kmh > 6) { k.say(T.bridge || [], 'radio'); road(); } else bridgeShot(road);
      }
      // המרינה: הסירה קשורה, נחום בגשם מחזיק את החבל
      if (!dock && dist(p, BOAT) < 200) {
        dock = true;
        harbourClosed(k); quaySpray(k);
        { const id = E.ensureRole(M, 'boat_motor', { x: BOAT.x, z: BOAT.z }); if (id && id !== p.vid) V.teleport(id, BOAT); }
        k.npc('nahum', NAHUM, { keep: true });
        // פנס סערה על הרציף ליד נחום
        k.linger('m23.quay', BOAT, 170); // הפנס, הרסס והחבל על הרציף נשארים עד שהסירה מתרחקת
        const L = halo('#ffcf86', 3, 0.85), bulb = sphere(0.1, mat('#ffe2a0', { e: '#ffcf6b', ei: 2.4 })), post = cyl(0.035, 1.5, mat('#2b2b2b', { r: 0.5, m: 0.6 }));
        post.position.set(873.9, DECK.y + 0.75, 1231.4); bulb.position.set(873.9, DECK.y + 1.55, 1231.4); L.position.copy(bulb.position); k.add(post); k.add(bulb); k.add(L);
        st.spots = [{ ...DECK }];
      }
      if (dock) { const n = k.get('nahum'); if (n && dist(p, n) < 25 && !beat) k.look('nahum', p); if (st.spots) st.spots[0] = { ...DECK }; }
    },
    objective: (base) => (st.phase === 'pick' ? String(base).replace(/^(\S) — הרם את .*/, '$1 — קח את הצידנית מהרוקח') : st.phase === 'place' && !/—/.test(base) ? 'סחוב את הצידנית אל נחום, על הרציף' : undefined),
    // הצידנית הונחה: נחום מעביר אותה לסירה וקושר
    finish() {
      if (beat) return beat.done;
      beat = { done: false, t: 0 };
      const pr = prop(), vid = boatVid(), o = vid && V.object3d(vid);
      if (!pr || !o || !k.get('nahum')) { beat.done = true; return true; }
      const a = pr.group.position.clone(), b = new THREE.Vector3(), y = DECK.y;
      k.lock(true); k.cinema(true); k.lightYosef(); k.warmFaces();
      k.look('nahum', { x: DECK.x, z: DECK.z });
      k.cam({ x: 884.6, y: y + 2.2, z: 1232.8, lx: 878.4, ly: y + 0.35, lz: 1228.4, fov: 50, sec: 9, hold: true });
      let bc = null;
      k.onTick((dt) => {
        if (beat.done) return;
        beat.t += dt;
        const u = ease(clamp((beat.t - 0.7) / 1.7, 0, 1));
        if (!bc) {
          o.updateMatrixWorld(); b.set(0, BENCH.y, BENCH.z).applyMatrix4(o.matrixWorld);
          pr.group.position.lerpVectors(a, b, u); pr.group.position.y += Math.sin(u * Math.PI) * 0.75;
          if (beat.t > 0.5 && !beat.g) { beat.g = true; k.N.gesture('nahum', 'brace', 2); }
          if (u >= 1) { pr.group.visible = false; bc = boatCooler(k, vid); k.sound('place'); k.look('nahum', E.pos()); }
        }
        if (beat.t > 4.4) { beat.done = true; k.P.cameraCut(null); k.cinema(false); k.lock(false); k.note('נחום קשר את הצידנית לספסל. "שלא תזוז לך בגלים."', { ms: 3500 }); }
      });
      return false;
    },
    exit() { const pr = prop(); if (beat && beat.done && pr) pr.group.visible = false; },
  };
}

// ================= שלב 2: השיט =================
// התנעה בחוט: F — משוך. מקום אחד להחלפה: מכונה 66 בונה startCord(E, st, {pulls: 2}) ב-actions/ch4_boat.js (אותה פעולה כמו ב-m19)
function engineCord(k, { pulls = 2, onPull, onDone }) {
  const o = { n: 0, cool: 0, done: false,
    press() { if (o.done || o.cool > 0 || o.n >= pulls) return; o.n++; o.cool = 0.8; if (onPull) onPull(o.n, pulls); k.dirty(); },
    tick(dt) { o.cool = Math.max(0, o.cool - dt); if (!o.done && o.n >= pulls && o.cool <= 0) { o.done = true; onDone(); } },
    objective: () => `F — משוך בחוט (${Math.min(pulls, o.n + 1)}/${pulls})`,
  };
  return o;
}
// הסלעים: על הקו הישר מהמרינה לאי. המצופים המוארים מקיפים אותם ממערב (מצד אי הדקל)
const GATES = [{ x: 688, z: 1440 }, { x: 610, z: 1622 }];
const ROCKS = [[744, 1400, 5], [752, 1432, 7.5], [734, 1466, 4.5], [712, 1504, 7], [698, 1540, 5], [680, 1582, 8], [662, 1622, 5.5]];
function rocks(k) {
  const r = rand(909), parts = [], V = k.V;
  for (const [x, z, R0] of ROCKS) for (let i = 0; i < 4; i++) {
    const a = r() * 6.28, d = i ? R0 * 0.55 : 0, q = (i ? 0.45 + r() * 0.3 : 0.8) * R0, g = new THREE.IcosahedronGeometry(q, 1), P = g.attributes.position;
    for (let j = 0; j < P.count; j++) { const s = 0.86 + 0.28 * Math.abs(Math.sin(P.getX(j) * 1.7 + P.getZ(j) * 2.3 + P.getY(j))); P.setXYZ(j, P.getX(j) * s, P.getY(j) * s * 0.85, P.getZ(j) * s); }
    g.translate(x + Math.cos(a) * d, SEA_Y - 0.2, z + Math.sin(a) * d);
    parts.push(g.index ? g.toNonIndexed() : g);
  }
  const geo = mergeGeometries(parts, false); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#4d5356', roughness: 0.9, emissive: '#2c3438', emissiveIntensity: 1, flatShading: true }));
  mesh.userData.free = true; k.add(mesh);
  // קצף סביב כל סלע, ופנס אזהרה אדום על שלושה מהם
  const fm = new THREE.MeshBasicMaterial({ map: glowTex(), color: '#b9cdd2', transparent: true, opacity: 0.8, depthWrite: false }), fg = new THREE.PlaneGeometry(1, 1); fg.rotateX(-Math.PI / 2);
  const foam = new THREE.InstancedMesh(fg, fm, ROCKS.length); foam.frustumCulled = false; foam.userData.own = [fm, fg]; foam.renderOrder = 2; k.add(foam);
  const lamps = [0, 2, 5].map((i) => { const [x, z, R0] = ROCKS[i], h = halo('#ff4a35', 7, 1), b = sphere(0.22, mat('#ff6a55', { e: '#ff2a18', ei: 2 })); h.position.set(x, R0 * 0.75 + 1.2, z); b.position.copy(h.position); k.add(h); k.add(b); return h; });
  const m4 = new THREE.Matrix4(), W = waveFn(k.E);
  k.onFrame((dt, t) => {
    ROCKS.forEach(([x, z, R0], i) => { const s = R0 * (3.3 + 0.35 * Math.sin(t * 0.9 + i)); m4.makeScale(s, 1, s); m4.setPosition(x, SEA_Y + 0.12 + (W ? W(x, z, k.E.clock()) : 0), z); foam.setMatrixAt(i, m4); });
    foam.instanceMatrix.needsUpdate = true;
    const on = t % 2 < 0.9 ? 1 : 0.06; for (const h of lamps) h.material.opacity = on;
  });
  if (V.addStatic) {
    ROCKS.forEach(([x, z, R0], i) => V.addStatic(Array.from({ length: 6 }, (_, j) => [x + Math.cos(j * 1.047) * R0 * 0.95, z + Math.sin(j * 1.047) * R0 * 0.95]), 5, 'm23:rock' + i, -2));
    k.onDispose(() => ROCKS.forEach((_, i) => V.removeStatic && V.removeStatic('m23:rock' + i)));
  }
}
const BAD = { side: 7, nogas: 3, crate: 4 };
let goes = 0; // כמה פעמים יצאו לים במשימה הזאת: כל ניסיון נוסף קל יותר (מתאפס בהגעה)
function seaStage(k) {
  const { M, s, st, E, V, P } = k;
  const W = waveFn(E), CALM = 0.5;
  st.phase = 'basin'; st.med = 100;
  let vid = null, cooler = null, crest = null, period = 7, scanAt = 0, good = 0, run = 0, engine = null, rogue = null, rogueSaid = false, counted = false, slow = 0, flash = '', flashT = 0, gasT = 0, placed = false, cast = false, gate = 0, sea = CALM, seaT = 0, gateT = 0, soft = 1, floor = 0, cordT = 0;
  const hud = seaHud(k);
  const tele = {};
  const now = () => E.clock();
  const hAt = (x, z, t) => (W ? W(x, z, t) : 0) + (rogue && !rogue.done ? rogue.extra(x, z, t) : 0);
  // הסטייה מהיעד הנוכחי (המצוף המואר, ואחריו המזח): 0 — ישר אליו, חיובי — החרטום ימינה ממנו.
  // בקשת הבעלים: ההכוונה של הגלים והחץ של המשימה תמיד לאותו כיוון. from — מאיפה באים הגלים, ביחס ליעד
  const toBuoy = () => st.phase !== 'rogue' && gate < GATES.length;
  const goal = () => (toBuoy() ? GATES[gate] : DOCK);
  const wrapDeg = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
  const courseOf = (v) => { const g = goal(), to = Math.atan2(g.x - v.x, -(g.z - v.z)); return { err: wrapDeg(((v.heading - to) * 180) / Math.PI), from: wrapDeg(((Math.atan2(-WD.x, WD.z) - to) * 180) / Math.PI) }; };
  // הים בולם את הסירה: רגיל — ~32 קמ"ש; גל שנשבר עליה — מאט לרגע, ואף פעם לא עוצר; עלתה נכון עם גז — גולשת קדימה
  const bolt = () => { const R = E.api('render'); if (R.strike) R.strike(); };
  const setSea = (v, sec) => { sea = v; seaT = sec; };
  function lose(n, why, sound = 'clank') {
    n *= soft;
    if (n <= 0) return;
    st.med = Math.max(floor, st.med - n);
    flash = why; flashT = 2.2;
    k.sound(sound);
    if (!st.hit && st.med < 80) { st.hit = true; if (s.onDamage && !E.busy(M)) E.say(M, s.onDamage); }
    k.dirty();
  }
  // הפסגה הבאה בנקודה שבה הסירה תהיה: { t (שעון), h }
  function scan(v) {
    const vx = Math.sin(v.heading) * v.speed, vz = -Math.cos(v.heading) * v.speed, t = now();
    if (!W) { const T = Math.ceil((t + 0.3) / 7) * 7; return { t: T, h: 1 }; }
    let best = null, hi = 0; const y = [];
    for (let i = 0; i <= 38; i++) { const d = 0.1 + i * 0.25; y.push(hAt(v.x + vx * d, v.z + vz * d, t + d)); if (y[i] > hi) hi = y[i]; }
    if (hi < 0.3) return null;
    for (let i = 1; i < 38; i++) if (y[i] > 0.62 * hi && y[i] >= y[i - 1] && y[i] >= y[i + 1]) {
      let j = i; for (let q = i + 1; q < Math.min(38, i + 5); q++) if (y[q] > y[j]) j = q; // גלים קטנים על הפסגה
      const a = y[j - 1], b = y[j], c = y[Math.min(38, j + 1)], q = a - 2 * b + c;
      best = { t: t + 0.1 + (j + (Math.abs(q) > 1e-6 ? clamp((0.5 * (a - c)) / q, -0.5, 0.5) : 0)) * 0.25, h: b }; break;
    }
    return best;
  }
  function onCrest(v, h) {
    const { err, from } = courseOf(v), off = Math.abs(err), big = !!rogue && !rogue.passed && Math.abs(v.x - rogue.center()) < 30, H = clamp(h, 0.4, 1.4), m = (big ? 1.8 : 1) * H;
    if (st.phase === 'basin') return;
    run++;
    const first = run <= 2 ? 0.4 : 1; // שני הגלים הראשונים — לומדים
    if (engine && engine.on) { lose(BAD.nogas * m, 'הגל תפס אותך בלי מנוע'); if (cooler) cooler.v += 1; return; }
    if (off > COURSE) {
      const sev = clamp((off - COURSE) / 50, 0.25, 1);
      if (cooler) cooler.v += (from < 0 ? 1 : -1) * (1 + 1.2 * sev) * H;
      lose(BAD.side * sev * m * first, `גל בצד! פנה ${err > 0 ? 'שמאלה' : 'ימינה'}, אל ${toBuoy() ? 'המצוף' : 'האי'}`, 'splashBig'); setSea(0.75 + 0.45 * sev, 1);
    } else if (gasT <= 0.15) { lose(BAD.nogas * m * first, 'בשבע — גז!', 'splash'); setSea(0.8, 0.8); }
    else { good++; setSea(0.3, 2); flash = big ? 'עברת את הגל הענק!' : good % 3 === 1 ? 'יפה! ככה עולים על גל' : 'מצוין — ושוב לספור'; flashT = 1.8; k.sound('splash'); if (st.med < 100) st.med = Math.min(100, st.med + 1.5); }
  }
  // ארגזים וקורות שהסערה תלשה מהמזח
  const FL = [];
  {
    const r = rand(2307);
    for (let i = 0; i < 16; i++) { const pts = [EXIT, ...GATES, DOCK], w = 0.25 + (i / 16) * 2.45, a = pts[Math.floor(w)], b = pts[Math.floor(w) + 1], u = w % 1, ln = i % 3 === 2; FL.push({ x: a.x + (b.x - a.x) * u + (r() - 0.5) * 44, z: a.z + (b.z - a.z) * u + (r() - 0.5) * 24, ry: r() * 6.28, k: ln ? 1 : 0, off: r() * 6, vx: 0.35, vz: 0, hit: false }); }
  }
  let floats = null;
  function buildSea() {
    const wood = new THREE.MeshStandardMaterial({ color: '#b98a4e', roughness: 0.85, emissive: '#6b4a20', emissiveIntensity: 0.35 });
    floats = [new THREE.InstancedMesh(new THREE.BoxGeometry(1.05, 0.85, 1.05), wood, 11), new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.36, 3.6), wood, 5)];
    for (const f of floats) { f.frustumCulled = false; f.userData.free = true; f.castShadow = false; k.add(f); }
    // מצופים עם אור: היציאה מהמרינה, ואמצע הדרך
    const red = mat('#d43a24', { r: 0.5, e: '#5a1208', ei: 0.6 }), buoys = [EXIT, ...GATES].map((b, i) => {
      const g = new THREE.Group(), body = cyl(0.75, 0.9, red), neck = cyl(0.12, 1.7, mat('#e8e4d8', { r: 0.6 })), top = sphere(0.16, mat('#fff3c4', { e: '#ffe08a', ei: 2 })), h = halo(i ? '#ffd27a' : '#8dffb0', i ? 11 : 7, 0.9);
      body.position.y = 0.1; neck.position.y = 1.3; top.position.y = 2.2; h.position.y = 2.2; g.add(body, neck, top, h); g.position.set(b.x + (i ? 13 : 7), 0, b.z + (i ? 0 : -9)); /* השער: עוברים ממערב למצוף */ k.add(g); return { g, h, i };
    });
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    k.onFrame((dt, t) => {
      const T0 = now(), n = [0, 0];
      for (const f of FL) {
        const y = SEA_Y - 0.12 + hAt(f.x, f.z, T0) + 0.07 * Math.sin(t * 1.7 + f.off), sl = hAt(f.x + 1.5, f.z, T0) - hAt(f.x - 1.5, f.z, T0);
        m4.compose(v3.set(f.x, y, f.z), q.setFromEuler(e.set(0.12 * Math.sin(t * 1.1 + f.off), f.ry, Math.atan(sl / 3) + 0.1 * Math.sin(t * 1.4 + f.off * 2))), one);
        floats[f.k].setMatrixAt(n[f.k]++, m4);
      }
      for (let i = 0; i < 2; i++) { floats[i].count = n[i]; floats[i].instanceMatrix.needsUpdate = true; }
      for (const b of buoys) { const p = b.g.position; p.y = SEA_Y + hAt(p.x, p.z, T0); b.g.rotation.z = 0.12 * Math.sin(t * 1.3 + b.i); b.h.material.opacity = (t + b.i * 0.6) % 1.6 < 0.5 ? 1 : 0.12; }
      if (cooler) cooler.set();
    });
  }
  const target = () => (st.phase === 'basin' ? { ...EXIT, radius: 22, label: 'היציאה לים' } : engine && engine.on ? null : st.phase !== 'rogue' && gate < GATES.length ? { ...GATES[gate], radius: 24, label: 'המצוף המואר' } : { ...DOCK, radius: 11, label: 'המזח של הדייגים' });
  return {
    enter() {
      // ניסיון שני ואילך: הנזק קטן יותר, ומהשלישי התרופות כבר לא יכולות להיגמר
      goes++; soft = 1 / (1 + 0.6 * (goes - 1)); floor = goes >= 3 ? 20 : 0;
      night(E); harbourClosed(k);
      buildSea(); rocks(k);
      outOfWater(k, () => { const b = M.vehicles.boat_motor, v = b && V.get(b); return !v || dist(v, BOAT) < 40 ? { x: 883, z: 1232.2, h: -Math.PI / 2 } : { vid: b }; }, 'נחום: "הים רטוב. לידיעתך."');
      k.onDispose(() => { if (V.setWave) V.setWave(null); });
      k.npc('nahum', NAHUM, { force: false });
      if (k.N && k.N.wave) k.N.wave('nahum', true);
      k.onFrame(() => { if (!E.pos().vid || st.phase === 'basin') hud.hide(); });
      // מהאי: הדייג על המזח
      k.onTick(() => { if (!st.fisher && dist(E.pos(), DOCK) < 330) { st.fisher = true; fisherman(k); clinic(E); } });
    },
    tick(dt) {
      const p = E.pos(), v = p.vid && V.get(p.vid);
      if (!v) return 'hold';
      // "נסה שוב" מחזיר לרציף הקרוב, בין הסירות הקשורות — מתחילים תמיד מהרציף של נחום
      if (!placed) { placed = true; if (st.phase === 'basin' && dist(v, { x: 916, z: 1181 }) < 14) { V.teleport(p.vid, BOAT); return 'hold'; } }
      if (vid !== p.vid) { vid = p.vid; if (cooler) cooler.dispose(); cooler = boatCooler(k, vid); }
      Object.assign(tele, V.telemetry(vid));
      gasT = tele.load > 0.5 && v.speed > -0.5 ? Math.min(1, gasT + dt) : Math.max(0, gasT - dt * 2);
      flashT -= dt;
      if (cooler) { const hit = cooler.step(dt, ((tele.roll || 0) * Math.PI) / 180); if (hit > 1.6 && st.phase !== 'basin') lose(Math.min(3, hit), 'הצידנית נחבטה — החזק ישר', 'clank'); }
      const dD = dist(p, DOCK);
      if (st.phase === 'basin') {
        if (!cast && p.kmh > 4) { cast = true; k.say(s.castOff || [], 'radio'); if (k.N && k.N.wave) k.N.wave('nahum', true); }
        if (dist(p, EXIT) < 24 || p.x < EXIT.x - 6 || dD < 480) { st.phase = 'sea'; if (dD < 240) gate = GATES.length; if (p.kmh > 3) k.note('יצאת מהמרינה. שוט ישר אל המצוף המואר, ובספירה שבע — גז', { ms: 4500 }); k.dirty(); }
        return undefined;
      }
      // הים: הבלימה של הרגע הזה, והגל הענק
      seaT -= dt; if (seaT <= 0) sea = CALM;
      if (V.setWave) V.setWave(rogue && !rogue.done ? rogue.extra : null, dD < 70 ? 0.25 : sea);
      // המצופים: עוקפים את הסלעים ממערב. מי שעבר דרומה — ממשיך הלאה
      if (gate < GATES.length && (dist(p, GATES[gate]) < 26 || p.z > GATES[gate].z + 45)) { gate++; gateT = 0; k.dirty(); }
      gateT += dt;
      // הספירה
      if (now() >= scanAt) {
        scanAt = now() + 0.12;
        const c = scan(v);
        if (c && (!crest || crest.gone)) { crest = { ...c }; period = clamp(c.t - now(), 2.5, 8); }
        else if (c && crest && Math.abs(c.t - crest.t) < 1.6) { crest.t += (c.t - crest.t) * 0.5; crest.h = c.h; }
        else if (!c && crest && crest.t - now() > 1) crest = null;
      }
      let n = 0;
      if (crest && !crest.gone) {
        const left = crest.t - now();
        n = clamp(7 - Math.floor(Math.max(0, left) / (Math.max(period, 4.2) / 7)), 1, 7);
        if (crest.n && n < crest.n) n = crest.n; // לא סופרים אחורה
        if (n !== crest.n) { crest.n = n; k.sound(n === 7 ? 'ding' : 'click'); }
        if (left <= 0) { crest.gone = true; onCrest(v, crest.h); }
        // שבתאי סופר איתו בקשר את הגל הראשון (הקריאה "עכשיו" נופלת על הפסגה)
        if (!counted && left > 3 && left < 4.6 && !E.busy(M)) { counted = true; k.say(s.waveLines || [], 'radio'); }
      }
      if (st.med <= 0 || (v.damage || 0) * 100 > (s.maxDamage ?? 60)) return { fail: 'damage' };
      // ארגזים
      for (const f of FL) {
        f.x += f.vx * dt; f.z += f.vz * dt; f.vx += (0.35 - f.vx) * dt * 0.6; f.vz -= f.vz * dt * 0.6;
        const dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz);
        if (d < 2.7) { f.vx = (dx / (d || 1)) * (2 + Math.abs(v.speed) * 0.7); f.vz = (dz / (d || 1)) * (2 + Math.abs(v.speed) * 0.7); if (!f.hit && Math.abs(v.speed) > 3) { f.hit = true; lose(BAD.crate, 'ארגז! עקוף אותם'); if (cooler) cooler.v += 0.9; } } else if (d > 6) f.hit = false;
      }
      // המנוע נכבה — באמצע הדרך, מיד אחרי פסגה (יש זמן עד הבאה)
      if (!engine && !rogue && gate === 1 && dD > 200 && ((crest && crest.gone) || gateT > 6)) {
        engine = { on: true, cord: engineCord(k, {
          onPull: (i, n) => { k.sound(i >= n ? 'nitroOn' : 'clank'); if (i < n) { flash = 'משתעל… עוד משיכה!'; flashT = 1.2; } },
          onDone: () => { engine.on = false; st.phase = 'rocks'; k.lock(false); k.note('המנוע עובד. סלעים משמאל — שוט ישר אל המצוף המואר', { ms: 4000 }); k.dirty(); },
        }) };
        st.phase = 'engine';
        k.lock(true); k.sound('clank'); bolt(); k.warn('המנוע כבה!'); k.dirty();
      }
      // מי שלא מצא את המקש: אחרי 14 שניות נחום מזכיר, ואחרי 26 המנוע נדלק לבד — לא נתקעים באמצע הים
      if (engine && engine.on) { cordT += dt; if (cordT > 14 && !engine.said) { engine.said = true; k.warn('F — משוך בחוט של המנוע, פעמיים'); } if (cordT > 26) engine.cord.press(); engine.cord.tick(dt); }
      // הגל הענק — בכניסה לנמל
      if (!rogue && (gate >= GATES.length || dD < 170) && dD < 215 && dD > 60 && (!engine || !engine.on)) {
        rogue = rogueWave(k, p, 78);
        crest = null; scanAt = 0;
        st.phase = 'rogue'; k.warn('גל ענק ממערב! תחזיק ישר אל האי, וגז'); k.sound('thunder'); bolt(); k.dirty();
      }
      if (rogue && !rogue.done) {
        const c = rogue.center();
        if (!rogue.passed && c > p.x + 14) { rogue.passed = true; st.phase = 'dock'; if (!rogueSaid) { rogueSaid = true; k.note('הדייג מכוון אותך בפנס. היכנס לאט אל המזח', { ms: 4500 }); if (!st.hit) { st.hit = true; if (s.onDamage) k.after(1.2, () => E.say(M, s.onDamage)); } } k.dirty(); }
        if (c > p.x + 75) rogue.end();
      }
      // הלוח
      const a = courseOf(v), ok = Math.abs(a.err) <= COURSE, to = toBuoy() ? 'המצוף המואר' : 'האי';
      if (dD < 60 || (!crest && dD < 130)) hud.hide();
      else hud.draw({ n, err: a.err, from: a.from, ok, med: st.med, big: st.phase === 'rogue',
        text: engine && engine.on ? 'המנוע כבוי — F, פעמיים!' : flashT > 0 ? flash : !ok ? `פנה ${a.err > 0 ? 'שמאלה' : 'ימינה'} — אל ${to}` : !crest ? `ישר אל ${to}` : n === 7 ? 'עכשיו — גז!' : Math.abs(a.err) > 20 ? `קצת ${a.err > 0 ? 'שמאלה' : 'ימינה'} — אל ${to}` : st.phase === 'rogue' ? 'גל ענק — הכיוון טוב, תחזיק' : 'הכיוון טוב — גז בשבע' });
      // הגעה: לצד המזח, לאט
      if (dD < 13 && p.kmh < 13) { slow += dt; if (slow > 0.4) { goes = 0; return 'done'; } } else slow = 0;
      return 'hold';
    },
    interact() {
      if (!engine || !engine.on) return false;
      engine.cord.press();
      return true;
    },
    target,
    objective: () => (engine && engine.on ? engine.cord.objective() : st.phase === 'basin' ? 'צא מהמרינה, מעבר לשובר הגלים' : st.phase === 'rogue' ? 'גל ענק! ישר אל האי, וגז' : dist(E.pos(), DOCK) < 60 ? 'עצור ליד המזח, ליד הפנס' : st.phase === 'rocks' ? `סלעים משמאל! שוט ישר אל המצוף המואר · תרופות ${Math.round(st.med)}%` : `שוט ישר אל ${toBuoy() ? 'המצוף המואר' : 'המזח של הדייגים'}, ובספירה שבע — גז · תרופות ${Math.round(st.med)}%`),
    exit() { hud.hide(); if (rogue) rogue.end(); },
  };
}

// ================= שלב 3: המרפאה =================
function clinicStage(k) {
  const { M, s, st, E, V, P } = k;
  let cl = null, vid = null, cooler = null, inHand = null, given = false, said = false, moved = 0;
  const by = (...ids) => (s.lines || []).filter((l) => ids.includes(l.id));
  // ליד הסירה: מהמזח (כשהסירה קשורה בו), אחרת — ליד הסירה עצמה
  const PIER = { x: 556.8, z: 1790.8 };
  const atBoat = () => { const v = vid && V.get(vid), p = E.pos(); return !v || dist(p, v) <= 5.8 || (dist(v, PIER) < 16 && dist(p, PIER) < 3.5); };
  st.phase = 'land';
  st.req = { foot: true };
  function build() { if (!cl || CLN !== cl) { cl = clinic(E); cl.guests.add('island_fisher'); cl.guests.add('island_doctor'); fisherman(k); } }
  // הרופא שומע אותו בא: הדלת נפתחת כשיוסף עוד בדרך, והרופא יוצא אל האור. הצילום מתחיל רק כששניהם שם
  let came = false;
  function welcome() {
    if (came) return; came = true;
    cl.doorTo = 1; k.sound('doorOpen');
    k.npc('island_doctor', { ...cl.at(-2.6, -1.2), h: CLINIC.h }, { look: DOCTOR, keep: true });
    k.after(0.5, () => k.walk('island_doctor', [cl.at(-2.6, -3.35)], { h: CLINIC.h }));
  }
  function meet() {
    st.phase = 'door';
    k.dirty();
    k.lock(true); k.lightYosef(); k.warmFaces();
    const me = cl.at(-2.55, -5.0), out = cl.at(-2.6, -3.35), h = CLINIC.h, y = groundY(E, me.x, me.z);
    const w = cl.at(0.4, -8.4), l = cl.at(-2.5, -3.7);
    const wide = { x: w.x, y: y + 1.7, z: w.z, lx: l.x, ly: y + 1.2, lz: l.z, fov: 44 };
    P.teleport(me.x, me.z, h + Math.PI);
    k.pose('carry', { prop: inHand.group });
    let go = false;
    const start = () => { if (go) return; go = true; k.cinema(true); k.cam({ ...wide, sec: 40, hold: true }); k.after(0.9, talk); };
    k.onTick(() => { const n = k.get('island_doctor'); if (!go && cl.doorK > 0.95 && n && dist(n, out) < 0.7) start(); });
    k.after(5, start); // הרופא נתקע בדרך — ממשיכים
    function talk() {
      if (said) return; said = true;
      const kw = cl.at(5.0, -7.2), kl = cl.at(2.7, -2.6);
      k.dialogue(by('m23.08', 'm23.09', 'm23.10'), { wide, alias: { client: 'island_doctor' }, holdCam: true,
        shots: { 'm23.08': 'wide', 'm23.09': 'wide', 'm23.10': { x: kw.x, y: y + 1.75, z: kw.z, lx: kl.x, ly: y + 1.45, lz: kl.z, fov: 38 } },
        onLine: (id) => { if (id === 'm23.09') give(); if (id === 'm23.10') k.after(0.7, () => { cl.kidTo = 1; k.sound('click'); }); },
        then: () => { give(); cl.kidTo = 1; k.after(1.3, rivi); } });
    }
  }
  function give() {
    if (given) return; given = true;
    k.pose(null, { prop: null });
    k.add(inHand.group);
    k.onFrame(() => { const n = k.get('island_doctor'); if (!n) return; const q = rel({ x: n.x, z: n.z, h: n.heading }, 0, 0.36); inHand.group.position.set(q.x, n.y + 0.98, q.z); inHand.group.rotation.set(0, -n.heading, 0); });
    logAction(M, s, E, 'give', 'parcel');
    k.sound('place');
  }
  // ריבי: המגדלור. הרופא חוזר פנימה אל הילד, והמצלמה עולה ומראה לאן
  function rivi() {
    st.phase = 'rivi';
    k.dirty(); k.cinema(true);
    const inn = cl.at(-2.6, -1.0);
    k.walk('island_doctor', [inn], { then: () => { k.gone('island_doctor'); inHand.group.visible = false; cl.doorTo = 0; } });
    const L = k.poi('lighthouse') || { x: 208, z: 2050 }, b = E.pos(), y = groundY(E, b.x, b.z);
    const d = dist(b, L), ux = (L.x - b.x) / d, uz = (L.z - b.z) / d;
    const dl = k.dolly({ x: b.x - ux * 16, y: y + 9, z: b.z - uz * 16, lx: b.x + ux * 20, ly: y + 6, lz: b.z + uz * 20, fov: 50 }, { x: b.x - ux * 6, y: y + 34, z: b.z - uz * 6, lx: L.x, ly: 24, lz: L.z, fov: 24 }, 5.5);
    let fin = false;
    const end = () => { if (fin) return; fin = true; dl.stop(); P.cameraCut(null); k.cinema(false); k.lock(false); st.phase = 'over'; };
    k.say(s.rivi || [], 'call', () => k.after(0.4, end));
    k.after(22, end);
  }
  return {
    enter() {
      night(E); E.weather('storm'); harbourClosed(k);
      build();
      outOfWater(k, () => ({ x: 552, z: 1796, h: -2.3 }), 'הדייג משך אותך אל המזח: "הים רטוב. לידיעתך."');
      cl.kidTo = cl.kidLight = cl.doorTo = 0; // משחקים שוב — החלון חשוך והדלת סגורה
      // הסירה ליד המזח (גם כשמתחילים כאן ישר)
      vid = E.ensureRole(M, 'boat_motor', { x: DOCK.x, z: DOCK.z });
      const v = vid && V.get(vid);
      if (v && dist(v, DOCK) > 70) V.teleport(vid, { x: 559.3, z: 1795.3, heading: Math.PI / 4 });
      if (v) cooler = boatCooler(k, vid);
      if (!E.pos().vid && dist(E.pos(), DOCK) > 260) P.teleport(552, 1794, -2.3);
      if (k.N && k.N.point) k.after(2.5, () => { k.N.wave('island_fisher', false); k.N.point('island_fisher', true); });
    },
    tick(dt) {
      const p = E.pos();
      if (st.phase === 'land') {
        // ירד למזח: לוקח את הצידנית מהסירה
        if (!p.vid) { moved += dt; if (moved > 0.5) { st.phase = 'take'; k.dirty(); } }
        return 'hold';
      }
      if (st.phase === 'carry') {
        const f = cl.at(-2.6, -3.6);
        if (dist(p, f) < 11) welcome();
        if (dist(p, f) < 2.6 && !p.vid) meet();
        return 'hold';
      }
      return st.phase === 'over' ? 'done' : 'hold';
    },
    interact() {
      if (st.phase !== 'take') return false;
      if (!atBoat()) return false;
      if (cooler) { cooler.dispose(); cooler = null; }
      inHand = brightCooler();
      k.onDispose(() => inHand.dispose());
      k.pose('carry', { prop: inHand.group });
      logAction(M, s, E, 'unload', 'parcel');
      k.sound('place');
      st.phase = 'carry'; st.req = { foot: true };
      k.note('הדייג: "המרפאה למעלה — הבית עם החלון המואר! רוץ!"', { ms: 4500 });
      k.dirty();
      return true;
    },
    target() {
      if (st.phase === 'land') return { x: PIER.x, z: PIER.z, radius: 3, label: 'המזח' };
      if (st.phase === 'take') { if (atBoat()) return null; const v = V.get(vid), q = dist(v, PIER) < 16 ? PIER : v; return { x: q.x, z: q.z, radius: 2.5, label: 'הסירה' }; }
      if (st.phase === 'carry') { const f = cl.at(-2.6, -3.9); return { x: f.x, z: f.z, radius: 1.6, label: 'המרפאה' }; }
      return null;
    },
    objective() {
      if (st.phase === 'land') return 'רד מהסירה אל המזח (E)';
      if (st.phase === 'take') return atBoat() ? 'F — קח את הצידנית מהסירה' : 'חזור אל הסירה — הצידנית שם';
      if (st.phase === 'carry') return 'רוץ אל המרפאה — הבית עם החלון המואר';
      return /rivi|over/.test(st.phase) ? 'הקשב לריבי בטלפון' : 'מסור את התרופות לרופא';
    },
  };
}

export const STAGES = { m23_cooler: coolerStage, m23_sea: seaStage, m23_clinic: clinicStage };
