// הטרמינל מבפנים — שלב 2: מה שזז בצד הנחיתה.
//   · 3 סרטי מזוודות: לוחות הסרט (InstancedMesh) נעים סביב הלולאה, ומזוודות (InstancedMesh, צבע לכל מזוודה) יורדות במסוע ההזנה
//     מהפתח בקיר הדרומי (משם מגיעות העגלות של שירותי הקרקע — אירוע 'airport:bags'), נוחתות על הסרט ומסתובבות עד שנוסע לוקח אותן.
//     מהקוד הישן (074zx_terminal · TMNL.G.carousels/chain, ‏074x · s15jLive, ‏074r2_S15bag_belt, ‏074k · S15GR_BAGC):
//     8 צבעי המזוודות, המידות (0.55×0.4×0.34 מ'), קצב של מזוודה כל 2.2 שניות, והסטטוסים של לוח הסרט (plan.js · BELT_ST).
//   · השערים האוטומטיים בביקורת הגבולות: כנפי זכוכית שנפתחות כשמתקרבים.
//   · הלוחות החיים של הסרטים (קנבס) והחפצים שהדמויות מחזיקות (מזוודה נגררת, עגלה, שלט של מקבל פנים).
import * as THREE from 'three';
import { bagGeos, rollerGeo, cartGeo } from './bags.js';
import { LOWER_Y, XBC, BELT_ST, beltRows, beltStatus, beltOfGate, bagsOf } from './plan.js';
import { hhmm } from '../plan.js';

export const BAG_COLORS = ['#c2333a', '#2f7fbf', '#2e9e3e', '#e8b92b', '#7a4f9e', '#d9822b', '#3b3f46', '#1f8a8a']; // S15GR_BAGC
const LATE = 0.42;   // הסרט אף פעם לא ריק
const LOOP_V = 0.5, FEED_V = 0.65, EVERY = 2.2, SLAT = 0.52, GAP = 0.95;
const FONT = '"Heebo","Assistant","Rubik","Arial Hebrew","Noto Sans Hebrew",Arial,sans-serif';

function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function fnv(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }

/** createArrivalsDynamic(group, A, flights, {layer}) — הסרטים, המזוודות, השערים האוטומטיים והלוחות */
export function createArrivalsDynamic(group, A, getFlights, { layer = 0, propsMat = null } = {}) {
  const Y = LOWER_Y;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.08 }); mat.fog = false;
  const slatMat = new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.82, metalness: 0 }); slatMat.fog = false;
  const kinds = bagGeos();
  const slatGeo = new THREE.BoxGeometry(1.18, 0.05, SLAT - 0.04);   // x — לרוחב הסרט, z — בכיוון התנועה
  const disp = [mat, slatMat, ...kinds, slatGeo];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1), col = new THREE.Color();

  let loopN = 0, feedN = 0, bagN = 0;
  const belts = A.carousels.map((c) => {
    const Ls = c.z1 - c.z0, Lc = Math.PI * c.r, Lp = 2 * Ls + 2 * Lc;
    const fz0 = c.feedZ - 0.1, fz1 = c.z1 + c.r + 0.62 - 0.2, fy0 = 2.1, fy1 = 0.72;
    const Lf = Math.hypot(fz0 - fz1, fy0 - fy1);
    const nS = Math.floor(Lp / SLAT), nF = Math.floor(Lf / 0.38);
    const cap = Math.floor(Lp / GAP);
    const b = { c, Ls, Lc, Lp, Lf, fz0, fz1, fy0, fy1, nS, nF, l0: loopN, f0: feedN, cap, list: [], emitT: 0, pend: 0 };
    loopN += nS; feedN += nF; bagN += cap + 6;
    return b;
  });
  const slatN = loopN + feedN;   // קודם כל לוחות הלולאות (טבלת שלבים מוכנה מראש), אחריהם לוחות ההזנה
  // קריאת ציור אחת לכל הלוחות של שלושת הסרטים, ואחת לכל המזוודות
  const slats = new THREE.InstancedMesh(slatGeo, slatMat, slatN);
  slats.name = 'terminal-belt-slats'; slats.frustumCulled = false;
  // כל סוג מזוודה — קריאת ציור אחת, רק כשיש ממנו על הסרטים
  const bags = kinds.map((g, k) => { const m = new THREE.InstancedMesh(g, mat, bagN); m.name = 'terminal-belt-bags-' + k; m.frustumCulled = false; m.count = 0; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(bagN * 3), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return m; }), cnt = kinds.map(() => 0);
  group.add(slats, ...bags);
  // נקודה על הלולאה (s מ-0 עד Lp): ישר מזרחי (דרומה) ← חצי עיגול דרומי ← ישר מערבי (צפונה) ← חצי עיגול צפוני
  function loopAt(b, s, out) {
    const { c, Ls, Lc } = b; s = ((s % b.Lp) + b.Lp) % b.Lp;
    if (s < Ls) { out.x = c.x + c.r; out.z = c.z0 + s; out.a = 0; }
    else if (s < Ls + Lc) { const t = (s - Ls) / c.r; out.x = c.x + c.r * Math.cos(t); out.z = c.z1 + c.r * Math.sin(t); out.a = t; }
    else if (s < 2 * Ls + Lc) { out.x = c.x - c.r; out.z = c.z1 - (s - Ls - Lc); out.a = Math.PI; }
    else { const t = (s - 2 * Ls - Lc) / c.r; out.x = c.x - c.r * Math.cos(t); out.z = c.z0 - c.r * Math.sin(t); out.a = Math.PI + t; }
    return out;
  }
  const P = { x: 0, z: 0, a: 0 };
  const JOIN = (b) => b.Ls + b.Lc / 2;   // הנקודה הדרומית של הלולאה — שם נוחתות המזוודות מההזנה

  // ---------- השערים האוטומטיים ----------
  const flapGeo = new THREE.BoxGeometry(0.04, 0.85, 0.48);
  const flapMat = new THREE.MeshStandardMaterial({ color: 0xbfe3f0, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.55 }); flapMat.fog = false;
  disp.push(flapGeo, flapMat);
  const flaps = new THREE.InstancedMesh(flapGeo, flapMat, A.egates.length * 2);
  flaps.name = 'terminal-egate-flaps'; flaps.frustumCulled = false; flaps.renderOrder = 3;
  group.add(flaps);
  const gates = A.egates.map((g) => ({ i: g.i, zl: 40.6 + g.i * 2.2, open: 0, want: 0, last: -1 }));
  // כנף: ציר בקצה הנתיב (z של הציר), פונה פנימה (sgn); פתוחה — מסתובבת 90° לאורך הנתיב
  function setFlap(k, hz, sgn, ang) {
    e.set(0, sgn * ang, 0); q.setFromEuler(e);
    v.set(XBC + Math.sin(sgn * ang) * 0.24 * sgn, Y + 0.55, hz + Math.cos(ang) * 0.24 * sgn);
    m4.compose(v, q, sc); flaps.setMatrixAt(k, m4);
  }
  gates.forEach((g, i) => { setFlap(i * 2, g.zl, 1, 0); setFlap(i * 2 + 1, g.zl + 1.0, -1, 0); });

  // ---------- הלוחות החיים של הסרטים ----------
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
  const g2 = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  const RECT = { 'belt-1': [0, 0, 512, 244], 'belt-2': [512, 0, 512, 244], 'belt-3': [0, 256, 512, 244] };
  const T = (s, x, y, maxW, size, color, align = 'right', weight = 700) => {
    g2.save(); g2.direction = 'rtl'; g2.textAlign = align; g2.textBaseline = 'middle';
    let z = size; do { g2.font = `${weight} ${z}px ${FONT}`; if (g2.measureText(s).width <= maxW) break; z -= 2; } while (z > 8);
    g2.fillStyle = color; g2.fillText(s, x, y); g2.restore();
  };
  let lastMin = -1;
  function paintBoards(now) {
    const fl = getFlights();
    g2.fillStyle = '#05080b'; g2.fillRect(0, 0, 1024, 512);
    for (const b of belts) {
      const [x, y, w, h] = RECT['belt-' + b.c.n];
      g2.fillStyle = '#0d1823'; g2.fillRect(x, y, w, h);
      g2.fillStyle = '#F2C230'; g2.fillRect(x + w - 96, y, 96, 60);
      T(String(b.c.n), x + w - 48, y + 31, 80, 44, '#111', 'center', 800);
      T('סרט מזוודות', x + w - 110, y + 30, 220, 30, '#ffffff');
      T('BAGGAGE ' + b.c.n, x + 14, y + 30, 160, 20, '#9fb7cc', 'left', 600);
      const rows = beltRows(fl, b.c.n, now, 3);
      if (!rows.length) T('אין טיסה כרגע', x + w / 2, y + 150, w - 40, 30, '#9aa3ad', 'center', 600);
      rows.forEach((r, k) => {
        const ry = y + 66 + k * 58;
        if (k % 2) { g2.fillStyle = '#12161b'; g2.fillRect(x, ry, w, 58); }
        const st = BELT_ST[r.st];
        T(`${r.f.code} ${r.f.num}`, x + w - 14, ry + 29, 120, 26, '#ffc34d', 'right', 700);
        T(r.f.city, x + w - 150, ry + 29, 150, 28, '#f3f7fa', 'right', 600);
        T(hhmm(r.f.t + (r.f.late || 0)), x + 168, ry + 29, 70, 20, '#8a96a3', 'left', 600);
        T(st.he, x + 14, ry + 29, 140, 22, st.c, 'left', 700);
      });
    }
    tex.needsUpdate = true;
  }

  // ---------- מזוודות: הוספה, מילוי, לקיחה ----------
  const emitted = new Map();     // מזהה טיסה → כמה מזוודות יצאו (בכניסה הזו)
  function addBag(b, onLoop, s, seed, fid) {
    if (b.list.length >= b.cap) return false;
    const r = rng(seed);
    const q = r(), k = q < 0.4 ? 0 : q < 0.62 ? 1 : q < 0.79 ? 2 : q < 0.9 ? 3 : 4; // סוג המזוודה; קשיחה — לפעמים עומדת על הצד
    const bag = { s: onLoop ? s : 0, feed: !onLoop, f: 0, ci: Math.floor(r() * 8), sc: 0.86 + r() * 0.24, yaw: (r() - 0.5) * 0.7, k, up: k < 2 && r() < 0.35, fid };
    if (onLoop) {
      // לא על מזוודה אחרת
      for (const o of b.list) if (!o.feed && Math.abs(((o.s - bag.s + b.Lp * 1.5) % b.Lp) - b.Lp / 2) < GAP * 0.9) return false;
    }
    b.list.push(bag);
    return true;
  }
  // מילוי ראשון (כשנכנסים למפלס): לכל סרט עם טיסה "על הסרט" — כמה מזוודות שכבר מסתובבות
  function prefill(now) {
    const fl = getFlights();
    for (const b of belts) {
      b.list = b.list.filter((o) => o.own);
      for (const f of fl) {
        if (f.kind !== 'arr' || beltOfGate(f.gate) !== b.c.n) continue;
        const st = beltStatus(f, now);
        if (st !== 'belt' && st !== 'done') continue;
        const n = st === 'done' ? Math.floor(b.cap * 0.25) : Math.min(Math.floor(b.cap * 0.6), Math.round(bagsOf(f) * 0.4));
        const r = rng(fnv(f.id));
        for (let k = 0, tries = 0; k < n && tries < n * 6; tries++) if (addBag(b, true, r() * b.Lp, fnv(f.id) + tries * 31, f.id)) k++;
        emitted.set(f.id, Math.round(bagsOf(f) * 0.6));
      }
      for (let t = 0; b.list.length < b.cap * LATE && t < 200; t++) addBag(b, true, rng(b.c.n * 71 + t * 13)() * b.Lp, b.c.n * 7001 + t * 389, 'late');
    }
  }
  // הזנה חיה: מה שעוד לא יצא מהטיסות שעל הסרט, ומה שהגיע בעגלות (pend)
  function feedTick(b, dt, now) {
    b.emitT -= dt;
    if (b.emitT > 0) return;
    b.emitT = EVERY;
    // יש מקום? (הסרט לא מלא, והמזוודה הקודמת כבר התקדמה במסוע ההזנה) — רק אז לוקחים את המזוודה הבאה מהתור
    if (b.list.length >= b.cap) return;
    for (const o of b.list) if (o.feed && o.f < 0.3) return;
    let fid = null;
    if (b.pend > 0) { b.pend--; fid = 'cart'; }
    else {
      for (const f of getFlights()) {
        if (f.kind !== 'arr' || f.live || beltOfGate(f.gate) !== b.c.n || beltStatus(f, now) !== 'belt') continue;   // טיסה חיה — רק מה שהביאה הרכבת (pend)
        const n = emitted.get(f.id) || 0;
        if (n < bagsOf(f)) { emitted.set(f.id, n + 1); fid = f.id; break; }
      }
    }
    if (!fid && b.list.length < b.cap * LATE) fid = 'late' + b.c.n;   // בין טיסה לטיסה: המזוודות האחרונות והמעבר ממטוס למטוס
    if (!fid) return;
    b.seq = (b.seq || 0) + 1;
    addBag(b, false, 0, (fnv(fid) + b.seq * 977) >>> 0, fid);
  }


  // הלוחות שעל הלולאות חוזרים על עצמם כל SLAT מטר: 32 שלבים מחושבים פעם אחת, ובכל צעד — העתקה אחת של מערך
  const PH = 32;
  let phaseTab = null, lastPh = -1;
  function buildPhases() {
    phaseTab = new Float32Array(PH * loopN * 16);
    for (let k = 0; k < PH; k++) for (const b of belts) for (let i = 0; i < b.nS; i++) {
      loopAt(b, i * SLAT + k / PH * SLAT, P);
      e.set(0, -P.a, 0); q.setFromEuler(e); v.set(P.x, Y + 0.38, P.z);
      m4.compose(v, q, sc); m4.toArray(phaseTab, (k * loopN + b.l0 + i) * 16);
    }
  }
  let off = 0, lastNow = 0, own = null; // own — המזוודה של יוסף שעוד בדרך לסרט { b, t }
  let seen = true;
  const api = {
    /** מציירים את המזוודות? */
    show(on) { seen = on; for (const m of bags) m.visible = on && m.count > 0; },
    belts,
    gates,
    tex,
    uvOf(name) { const r = RECT[name]; if (!r) return null; return [r[0] / 1024, 1 - (r[1] + r[3]) / 512, (r[0] + r[2]) / 1024, 1 - r[1] / 512]; },
    prefill,
    // כניסה חדשה לטרמינל (המקום נשאר בזיכרון): סרטים ריקים, שערים סגורים, ומונה המזוודות מתחילת הכניסה
    reset(now) { emitted.clear(); lastNow = now; for (const m of bags) m.count = 0; for (const b of belts) { b.list.length = 0; b.pend = 0; b.emitT = 0; b.seq = 0; } for (const g of gates) g.open = g.want = 0; },
    // סרט "פעיל": יש עליו מזוודות, מזוודות בדרך מעגלה, או טיסה שנחתה ובדרך אליו — רק שם עומדים נוסעים ומחכים
    activeBelt(n) {
      const b = belts.find((x) => x.c.n === n);
      if (!b) return false;
      if (b.list.length || b.pend > 0) return true;
      const now = lastNow;
      return getFlights().some((f) => f.kind === 'arr' && beltOfGate(f.gate) === n && (beltStatus(f, now) === 'way' || beltStatus(f, now) === 'belt'));
    },
    // מזוודות מעגלות המטען (שירותי הקרקע): לפי שער → סרט
    addFromCart(gate, n) { const b = belts.find((x) => x.c.n === beltOfGate(gate)); if (b) b.pend += Math.max(0, Math.min(60, n | 0)); return !!b; },
    // takers: [{x, z, belt, ready, take(colorHex)}] — נוסעים שמחכים ליד הסרט
    update(dt, now, active, takers = []) {
      lastNow = now;
      const m = Math.floor(now); if (active && m !== lastMin) { lastMin = m; paintBoards(m); }   // הלוחות — רק כשרואים את המפלס
      // השערים האוטומטיים — תמיד (זול)
      let fl = false;
      gates.forEach((g, i) => {
        g.open += Math.sign(g.want - g.open) * Math.min(Math.abs(g.want - g.open), dt * 3.2);
        if (g.open === g.last) return;
        g.last = g.open; fl = true;
        const ang = g.open * Math.PI / 2;
        setFlap(i * 2, g.zl, 1, ang); setFlap(i * 2 + 1, g.zl + 1.0, -1, ang);
      });
      if (fl) flaps.instanceMatrix.needsUpdate = true;
      if (!active) return;
      off = (off + dt * LOOP_V) % 1e6;
      if (own && (own.t -= dt) <= 0) { const b = own.b; if (!b.list.some((q) => q.feed && q.f < 0.3)) { if (b.list.length >= b.cap) b.list.pop(); b.list.push({ s: 0, feed: true, f: 0, ci: -1, sc: 1.12, yaw: 0, k: 0, up: false, fid: 'own', own: true }); if (own.cb) own.cb(); own = null; } } // יורדת מהפתח, כמו כולן
      if (!phaseTab) buildPhases();
      const ph = Math.floor(((off % SLAT) / SLAT) * PH) % PH;
      if (ph !== lastPh) { lastPh = ph; slats.instanceMatrix.array.set(phaseTab.subarray(ph * loopN * 16, (ph + 1) * loopN * 16), 0); }
      cnt.fill(0);
      for (const b of belts) {
        feedTick(b, dt, now);
        // לוחות ההזנה (משופע)
        const ang = Math.atan2(b.fy0 - b.fy1, b.fz0 - b.fz1);
        for (let i = 0; i < b.nF; i++) {
          const t = (((i * 0.38 + off * (FEED_V / LOOP_V)) % b.Lf) + b.Lf) % b.Lf / b.Lf;
          e.set(-ang, 0, 0); q.setFromEuler(e); v.set(b.c.x, Y + b.fy0 + (b.fy1 - b.fy0) * t + 0.03, b.fz0 + (b.fz1 - b.fz0) * t);
          m4.compose(v, q, sc); slats.setMatrixAt(loopN + b.f0 + i, m4);
        }
        // המזוודות
        const tk = takers.filter((t) => t.belt === b.c.n && t.ready);
        for (let k = b.list.length - 1; k >= 0; k--) {
          const o = b.list[k];
          if (o.feed) {
            o.f += dt * FEED_V / b.Lf;
            if (o.f >= 1) { o.feed = false; o.s = JOIN(b); if (o.own && api.onOwn) api.onOwn(); }
          } else {
            // לא דוחפים מזוודה שלפנינו (תור על הסרט)
            o.s += dt * LOOP_V;
            if (tk.length) {
              loopAt(b, o.s, P);
              if (!o.own) for (const t of tk) {
                if (Math.hypot(P.x - t.x, P.z - t.z) < 1.25 && t.ready) { t.ready = false; t.take(BAG_COLORS[o.ci]); b.list.splice(k, 1); break; }
              }
            }
          }
        }
        for (const o of b.list) {
          const lift = o.up ? 0.25 * o.sc : 0, tip = o.up ? Math.PI / 2 : 0, dy = o.up ? -0.16 * o.sc : 0;   // עומדת על הצד: מסובבת 90° סביב הציר הארוך
          if (o.feed) { v.set(b.c.x, Y + b.fy0 + (b.fy1 - b.fy0) * o.f + 0.06 + lift, b.fz0 + (b.fz1 - b.fz0) * o.f + dy); e.set(tip - ang, o.up ? 0 : o.yaw, 0, 'YXZ'); }
          else { loopAt(b, o.s, P); const ya = -P.a + o.yaw; v.set(P.x + Math.sin(ya) * dy, Y + 0.41 + lift, P.z + Math.cos(ya) * dy); e.set(tip, ya, 0, 'YXZ'); }
          q.setFromEuler(e); e.order = 'XYZ'; sc.set(o.sc, o.sc, o.sc); m4.compose(v, q, sc); sc.set(1, 1, 1);
          const B = bags[o.k], n = cnt[o.k]; if (n < bagN) { B.setMatrixAt(n, m4); col.set(o.own ? '#ff5a24' : o.k === 3 ? '#c79c66' : BAG_COLORS[o.ci]); B.setColorAt(n, col); cnt[o.k]++; }
        }
      }
      slats.instanceMatrix.needsUpdate = true;
      bags.forEach((m, k) => { m.count = cnt[k]; m.visible = seen && cnt[k] > 0; if (m.visible) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } });
    },
    // השער האוטומטי: נפתח כשמישהו בנתיב (x, z במפלס הנחיתות)
    near(x, z) { for (const g of gates) g.want = Math.abs(z - (g.zl + 0.5)) < 0.55 && Math.abs(x - XBC) < 1.8 ? 1 : 0; },
    flapBlocks(x, z) { for (const g of gates) if (g.open < 0.7 && Math.abs(z - (g.zl + 0.5)) < 0.5 && Math.abs(x - XBC) < 0.12) return true; return false; },
    // המזוודה של יוסף (הטיול — trip.js): עולה על הסרט, נוסעים אחרים לא לוקחים אותה
    addOwn(n, sec = 0) { const b = belts.find((x) => x.c.n === n); if (b) own = { b, t: sec }; },
    ownAt() { for (const b of belts) for (const o of b.list) if (o.own && !o.feed) { loopAt(b, o.s, P); return { x: P.x, z: P.z, belt: b.c.n }; } return null; },
    takeOwn() { for (const b of belts) { const i = b.list.findIndex((o) => o.own); if (i >= 0) { b.list.splice(i, 1); return true; } } return false; },
    stats: () => ({ bags: belts.map((b) => b.list.length), onFeed: belts.map((b) => b.list.filter((o) => o.feed).length), gates: gates.map((g) => Math.round(g.open * 100) / 100), pend: belts.map((b) => b.pend) }),
    rows: (n, now) => beltRows(getFlights(), n, now, 3).map((r) => ({ code: r.f.code, num: r.f.num, city: r.f.city, status: BELT_ST[r.st].he, st: r.st })),
    setLayer(l) { group.traverse((o) => o.layers.set(l)); },
    dispose() { group.remove(slats, ...bags, flaps); slats.dispose(); for (const m of bags) m.dispose(); flaps.dispose(); for (const d of disp) d.dispose(); tex.dispose(); },
  };
  void layer; void propsMat;
  return api;
}

// ---------- החפצים שהדמויות מחזיקות (נשמרים בין כניסות, כמו הדמויות) ----------
let PROP = null;
export function propFactory() {
  if (!PROP) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05 }); mat.fog = false;
    const signMat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0.15 }); signMat.fog = false;
    PROP = { mat, signMat, roller: rollerGeo(), trolley: cartGeo(), signGeos: new Map() };
  }
  return PROP;
}
/** חפץ לדמות: kind 'suitcase' | 'trolley' | 'sign'; color — צבע המזוודה; uv — [u0,v0,u1,v1] לשלט */
export function makeProp(kind, color, uv) {
  const F = propFactory();
  const g = new THREE.Group();
  g.name = 'terminal-prop-' + kind;
  if (kind === 'suitcase') {
    const m = new THREE.Mesh(F.roller, F.mat.clone()); m.material.color.set(color || '#2f7fbf');
    m.position.set(0.32, 0, 0.34); m.rotation.x = 0.32; g.add(m);
  } else if (kind === 'trolley') {
    const m = new THREE.Mesh(F.trolley, F.mat.clone()); m.material.color.set(color || '#c2333a');
    m.position.set(0, 0, -0.95); g.add(m);
  } else if (kind === 'sign') {
    const key = uv ? uv.map((x) => x.toFixed(4)).join(',') : 'none';
    let geo = F.signGeos.get(key);
    if (!geo) {
      // קופסה דקה אחת (קריאת ציור אחת): כל הפאות מקבלות את אזור השלט באטלס
      geo = new THREE.BoxGeometry(0.7, 0.42, 0.025);
      if (uv) { const a = geo.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, uv[0] + (uv[2] - uv[0]) * a.getX(i), uv[1] + (uv[3] - uv[1]) * a.getY(i)); }
      F.signGeos.set(key, geo);
    }
    const face = new THREE.Mesh(geo, F.signMat); face.position.set(0, 1.22, -0.37); face.rotation.y = Math.PI; g.add(face);
  }
  return g;
}
