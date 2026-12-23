// כלי רכב — תא הנהג "חי": רק ברכב של השחקן, ורק כשהמצלמה בתוך התא (מצלמת הנהג, hood). בשאר הזמן — אפס עלות.
// ההגה מסתובב עם הפנייה, מחט המהירות ומחט הסל"ד זזות, והמהירות (קמ"ש) מוצגת בספרות בתצוגה שבין השעונים (בחשמלית — על המסך).
// איך: ברשת הפרטים של הרכב ההגה והמחטים מסומנים ב-aGrp (CK ב-mesh_cabin.js). כשנכנסים למבט הנהג, רשת הפרטים מוחלפת ל"מבט" על
// אותם מערכים בדיוק (אינדקס בלי ההגה והמחטים), ונוספות שתי רשתות: ההגה (אינדקס של המשולשים שלו, עם מטריצה), והמחטים
// והספרות (18 + 126 קודקודים שנכתבים ב-CPU, רק כשהערך השתנה). הזכוכית של הרכב מוסתרת (מבפנים היא רק מחשיכה את הכביש).
// סה"כ קריאת ציור אחת נוספת, לרכב אחד, רק במבט הזה.
// בלי חומר חדש ובלי תוכנית שיידר: ההגה — חומר הפרטים; המחטים והספרות — חומר הפנסים של אותו רכב (ספרות: צהוב הלוחית).
import * as THREE from 'three';
import { LG } from './geo.js';
import { surf } from './mesh_car.js';
import { makeShape } from './body.js';
import { CK, GAUGE } from './mesh_cabin.js';

const near = (a, b) => Math.abs(a - b) < 0.02;
// עין הנהג במצלמת hood: העין של seat() מוזזת אחורה, אל משענת הראש — אחרת ההגה קרוב מדי, ולא רואים את השעונים:
// במכונית 20 ס"מ (עד 26 כשההגה קרוב מ-52 ס"מ — מכוניות־על, ג'יפ פתוח), במשאית 10 (המושב זקוף — מאחור משענת הראש);
// לפחות 15 ס"מ לפני הקיר האחורי (טנדר) ו-11 ס"מ מתחת לגג / לשמשה.
// geo — רשת הפרטים הקרובה של הדגם (ממנה מקום ההגה)
const eyes = new Map();
export function cabinEye(info, eye, geo) {
  if (info.form || info.kind === 'boat') return eye;
  let e = eyes.get(info.id);
  if (!e) {
    const v = geo && split(geo), big = info.kind !== 'car' || info.h > 2.2;
    let y = eye.y, z = eye.z + (big ? 0.1 : Math.max(0.2, Math.min(0.26, v ? v.center.z + 0.52 - eye.z : 0)));
    if (info.kind === 'car') {
      const S = makeShape(info.d, info.ds, info.kind);
      if (!big) z = Math.max(eye.z, Math.min(z, (S.boxy ? S.L - 0.14 : S.k3 - 0.04) - 0.15 - S.L / 2));
      const sf = surf(S), d = z + S.L / 2;
      if (!(info.ds.feat || []).includes('openTop')) y = Math.min(y, Math.min(sf.topY(d, Math.abs(eye.x)), sf.topY(d - 0.12, Math.abs(eye.x))) - 0.11);
    }
    e = { x: eye.x, y, z };
    if (v) eyes.set(info.id, e);
  }
  return e;
}

// ---- הפירוק של רשת הפרטים (פעם אחת לדגם; המערכים משותפים, רק האינדקסים חדשים) ----
const VIEWS = new WeakMap();
function split(g) {
  let v = VIEWS.get(g);
  if (v) return v;
  const G = g.attributes.aGrp && g.attributes.aGrp.array, P = g.attributes.position.array, N = g.attributes.normal.array;
  if (!G || g.index) return null;
  const n = G.length, body = [], wheel = [], rim = [], marks = { speed: null, rpm: null, digits: null };
  for (let i = 0; i < n; i += 3) {
    const k = G[i];
    if (k > 1.05 && k < 1.45) {
      if (near(k, CK.rim) || near(k, CK.wheel)) { wheel.push(i, i + 1, i + 2); if (near(k, CK.rim)) rim.push(i, i + 1, i + 2); continue; }
      if (near(k, CK.speed)) { marks.speed = i; continue; }
      if (near(k, CK.rpm)) { marks.rpm = i; continue; }
      if (near(k, CK.digits) && marks.digits == null) marks.digits = i;
    }
    body.push(i, i + 1, i + 2);
  }
  if (!wheel.length) return null;
  const vec = (a, i) => new THREE.Vector3(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
  const view = (idx) => {
    const q = new THREE.BufferGeometry();
    for (const k of Object.keys(g.attributes)) q.setAttribute(k, g.attributes[k]);
    q.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
    q.boundingSphere = g.boundingSphere; q.boundingBox = g.boundingBox;
    return q;
  };
  // מרכז ההגה וצירו מהחישוק: המרכז — אמצע התחום לרוחב, הציר — הישר הקצר ביותר (הנורמל של מישור הנקודות)
  const lo = new THREE.Vector3(1e9, 1e9, 1e9), hi = new THREE.Vector3(-1e9, -1e9, -1e9);
  for (const i of rim) { const p = vec(P, i); lo.min(p); hi.max(p); }
  // החישוק סימטרי ב-x; במישור y–z הוא קטע נטוי: הציר ניצב לו. הנטייה — מהפיזור (אוטו־קורלציה) של y ו-z
  let sy = 0, sz = 0; for (const i of rim) { sy += P[i * 3 + 1]; sz += P[i * 3 + 2]; } sy /= rim.length; sz /= rim.length;
  let yy = 0, zz = 0, yz = 0; for (const i of rim) { const a = P[i * 3 + 1] - sy, b = P[i * 3 + 2] - sz; yy += a * a; zz += b * b; yz += a * b; }
  const th = 0.5 * Math.atan2(2 * yz, yy - zz); // זווית הציר הארוך מ-y
  const axis = new THREE.Vector3(0, -Math.sin(th), Math.cos(th)); if (axis.z < 0) axis.negate();
  const center = new THREE.Vector3((lo.x + hi.x) / 2, 0, 0);
  // ההגה הקטום (ספורט) לא סימטרי למעלה/למטה: המרכז לפי הרדיוס לרוחב, מהקצה העליון
  const Rx = (hi.x - lo.x) / 2, V = new THREE.Vector3(0, Math.cos(th), Math.sin(th)); if (V.y < 0) V.negate();
  let mx = -1e9; for (const i of rim) mx = Math.max(mx, V.y * P[i * 3 + 1] + V.z * P[i * 3 + 2]);
  const c0 = axis.y * sy + axis.z * sz;
  center.y = V.y * (mx - Rx) + axis.y * c0; center.z = V.z * (mx - Rx) + axis.z * c0;
  const needle = (i) => {
    if (i == null) return null;
    const a = vec(P, i), b = vec(P, i + 1), t = vec(P, i + 2), c = a.clone().add(b).multiplyScalar(0.5);
    const up = t.clone().sub(c), r = up.length(), nn = vec(N, i), rt = b.clone().sub(a).normalize();
    return { c, up: up.normalize(), rt, n: nn, r, w: b.distanceTo(a) / 2 };
  };
  let dg = null;
  if (marks.digits != null) { const i = marks.digits, a = vec(P, i), b = vec(P, i + 1), t = vec(P, i + 2); dg = { o: a, x: b.clone().sub(a), y: t.clone().sub(b), n: vec(N, i) }; }
  v = { body: view(body), wheel: view(wheel), center, axis, speed: needle(marks.speed), rpm: needle(marks.rpm), dg };
  VIEWS.set(g, v);
  return v;
}

// שבע קטעים לספרה: [x0, y0, x1, y1] בתא של 1×1
const T7 = 0.17, SEG = [[0, 1 - T7, 1, 1], [1 - T7, 0.5, 1, 1], [1 - T7, 0, 1, 0.5], [0, 0, 1, T7], [0, 0, T7, 0.5], [0, 0.5, T7, 1], [0, 0.5 - T7 / 2, 1, 0.5 + T7 / 2]];
const DIG = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111', '1111011'];
const NV = 6 + 3 * 7 * 6; // שתי מחטים + 3 ספרות × 7 קטעים × 2 משולשים

export function createCockpit() {
  let cur = null; // { grp, detail, orig, view, wheel, dyn, P, kmh, sp, rp }
  const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
  let dynGeo = null;

  function geo() {
    if (dynGeo) return dynGeo;
    const g = dynGeo = new THREE.BufferGeometry(), f = (k, w, fn) => { const a = new Float32Array(NV * w); for (let i = 0; i < NV; i++) fn(a, i * w, i); g.setAttribute(k, new THREE.BufferAttribute(a, w)); };
    f('position', 3, () => {}); f('normal', 3, (a, o) => { a[o + 2] = 1; });
    f('color', 3, (a, o, i) => { if (i < 6) { a[o] = 1; a[o + 1] = 0.1; a[o + 2] = 0.01; } else a[o] = a[o + 1] = a[o + 2] = 1; });
    f('aMR', 2, (a, o) => { a[o + 1] = 0.5; }); f('aGrp', 1, (a, o, i) => { a[o] = i < 6 ? LG.aux : LG.plateR; }); f('uv', 2, (a, o) => { a[o] = 0.62; a[o + 1] = 0.9; });
    g.attributes.position.setUsage(THREE.DynamicDrawUsage);
    return g;
  }
  function attach(grp, detail, lightM, glass) {
    const view = split(detail.geometry);
    if (!view) return false;
    const wheel = new THREE.Mesh(view.wheel, detail.material);
    wheel.matrixAutoUpdate = false; wheel.frustumCulled = false; wheel.receiveShadow = true;
    const dyn = new THREE.Mesh(geo(), lightM);
    dyn.frustumCulled = false; dyn.matrixAutoUpdate = false;
    wheel.name = 'cockpit-wheel'; dyn.name = 'cockpit-dials';
    grp.add(wheel, dyn);
    cur = { grp, detail, glass: glass || null, orig: detail.geometry, view, wheel, dyn, kmh: -1, sp: -9, rp: -9, st: 1e9 };
    detail.geometry = view.body;
    if (glass) glass.visible = false; // מבפנים הזכוכית כמעט שקופה: בלי ההכהיה (שקוף מ-30–45%) רואים את הכביש בבהירות, וקריאת ציור פחות
    const n = (view.speed || view.dg || { n: _v.set(0, 0, 1) }).n, N = dynGeo.attributes.normal;
    for (let i = 0; i < NV; i++) N.setXYZ(i, n.x, n.y, n.z);
    N.needsUpdate = true;
    return true;
  }
  function off() {
    if (!cur) return;
    // מישהו אחר כבר החליף את הגאומטריה (רמת פירוט) — לא דורסים
    if (cur.detail.geometry === cur.view.body) cur.detail.geometry = cur.orig;
    if (cur.glass) cur.glass.visible = true;
    cur.grp.remove(cur.wheel, cur.dyn);
    cur = null;
  }
  function needle(P, o, k, d) {
    // d — 0..1 לאורך השעון; במנוחה המחט ב-a0, ומסתובבת עם כיוון השעון
    if (!k) { P.fill(0, o * 3, o * 3 + 9); return; }
    const a = -Math.max(0, Math.min(1.04, d)) * GAUGE.sweep, c = Math.cos(a), s = Math.sin(a);
    // up' = up·cos + (n×up)·sin ; rt' = rt·cos + (n×rt)·sin
    _a.crossVectors(k.n, k.up).multiplyScalar(s).addScaledVector(k.up, c);
    _b.crossVectors(k.n, k.rt).multiplyScalar(s).addScaledVector(k.rt, c);
    const set = (i, x, y) => { P[(o + i) * 3] = k.c.x + _b.x * x + _a.x * y; P[(o + i) * 3 + 1] = k.c.y + _b.y * x + _a.y * y; P[(o + i) * 3 + 2] = k.c.z + _b.z * x + _a.z * y; };
    set(0, -k.w, -k.r * 0.12); set(1, k.w, -k.r * 0.12); set(2, 0, k.r);
  }
  function digits(P, dg, v) {
    P.fill(0, 18, NV * 3);
    if (!dg) return;
    const s = String(v);
    let o = 6;
    for (let k = 0; k < s.length && k < 3; k++) {
      const m = DIG[s.charCodeAt(k) - 48], cell = 3 - s.length + k;
      for (let j = 0; j < 7; j++) {
        if (m[j] !== '1') continue;
        const [x0, y0, x1, y1] = SEG[j];
        for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]]) {
          const u = 0.08 + (cell + 0.08 + x * 0.76) * 0.28, w = 0.16 + y * 0.68;
          P[o * 3] = dg.o.x + dg.x.x * u + dg.y.x * w + dg.n.x * 0.002;
          P[o * 3 + 1] = dg.o.y + dg.x.y * u + dg.y.y * w + dg.n.y * 0.002;
          P[o * 3 + 2] = dg.o.z + dg.x.z * u + dg.y.z * w + dg.n.z * 0.002;
          o++;
        }
      }
    }
  }
  return {
    // כל פריים: hit — { grp, detail, glass, lightM } של הרכב שבתוכו המצלמה, או null. st — { steer (רדיאנים בגלגל), speed (מ"ש), vmax, rpm, redline }
    frame(hit, st) {
      if (cur && (!hit || hit.grp !== cur.grp || cur.detail.geometry !== cur.view.body)) off();
      if (!hit) return false;
      if (!cur && !attach(hit.grp, hit.detail, hit.lightM, hit.glass)) return false;
      const V = cur.view;
      // ההגה: פי 9 מזווית הגלגלים (עד ~±300°); חיובי — ימינה, עם כיוון השעון מצד הנהג
      const a = Math.max(-5.2, Math.min(5.2, -(st.steer || 0) * 9));
      if (Math.abs(a - cur.st) > 1e-3) {
        cur.st = a;
        const m = cur.wheel.matrix;
        m.makeRotationFromQuaternion(_q.setFromAxisAngle(V.axis, a));
        _v.copy(V.center).applyMatrix4(m).negate().add(V.center);
        m.setPosition(_v);
        cur.wheel.matrixWorldNeedsUpdate = true;
      }
      const v = Math.abs(st.speed || 0), sp = v / Math.max(30, (st.vmax || 55) * 1.08), rp = (st.rpm || 0) / Math.max(1000, (st.redline || 6500) * 1.1), kmh = Math.min(999, Math.round(v * 3.6));
      if (Math.abs(sp - cur.sp) > 0.0015 || Math.abs(rp - cur.rp) > 0.003 || kmh !== cur.kmh) {
        const A = dynGeo.attributes.position, P = A.array;
        needle(P, 0, V.speed, sp); needle(P, 3, V.rpm, rp);
        if (kmh !== cur.kmh) digits(P, V.dg, kmh);
        cur.sp = sp; cur.rp = rp; cur.kmh = kmh;
        A.needsUpdate = true;
      }
      return true;
    },
    off,
    on: () => !!cur,
    dispose() { off(); if (dynGeo) { dynGeo.dispose(); dynGeo = null; } },
  };
}
