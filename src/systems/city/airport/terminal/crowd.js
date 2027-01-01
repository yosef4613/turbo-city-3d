// r10-airport (188): הנוסעים של הטיסות, בכמויות — מחכים ליד השער, נעמדים בתור כשקוראים לעלייה, עוברים בסורק ונכנסים לשרוול;
// ומי שנחת יוצא מהשרוול, הולך בטיילת ויורד במדרגות הנעות אל ביקורת הגבולות. גברים, בחורים, וילדים עם אבא בלבד.
// המקור לכל זה: האירוע 'airport:pax' (traffic/airport/pax.js): כמה, מתי הראשון עובר בדלת, וכל כמה שניות. המקום של כל נוסע הוא
// פונקציה של הזמן בלבד, ולכן אין צעד סימולציה: מי שנכנס לטרמינל באמצע עלייה רואה אותה בדיוק בשלב הנכון, וכשאין אף אחד בפנים — אין עלות.
// הציור: הדמויות של הולכי הרגל (peds/mesh.js), שתי קריאות לכל היותר; המזוודות — בקריאה הקיימת של "מה שביד" (props.js · createHeld).
import * as THREE from 'three';
import { makePedMeshes, putPed, PED_ATTRS, F as FL, STYLE } from '../../../peds/mesh.js';
import { look } from '../../funpark/crowd.js';
import { LOWER_Y } from './walker.js';
import { crewOf, uniformOf } from '../../../../shared/aircrew.js';
import { isOurs } from '../../../../shared/turbo_air.js';

const CAP = { high: { near: 26, far: 110, r: 62, close: 15 }, low: { near: 12, far: 64, r: 46, close: 9 } };
const WALK = 1.32, SPACE = 0.72, LANE = 1.6, SEAT = 0.46, LOOKS = 48;
const BAGC = ['#24406b', '#2b2f36', '#7a1f2f', '#1d7a4c', '#5a5f66', '#c0392b', '#b5672a', '#3f6472'];
const hash = (a, b) => { let t = Math.imul((a ^ (b * 7919)) + 0x6d2b79f5, 0x1b873593); t ^= t >>> 15; t = Math.imul(t, 0x85ebca6b); return ((t ^ (t >>> 13)) >>> 0) / 4294967296; };
const strH = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const climb = (z) => (z > 53.8 ? Math.min(5, Math.ceil((z - 53.8) / 0.28)) * 0.17 : 0);   // המדרגות שמאחורי הדלת (build.js)
const line = (pts) => { const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, S, len: S[S.length - 1] }; };
/** המקום במרחק s על קו שבור: o.x, o.z, o.yaw (הפנים של הדמות אל ‎+z) */
function along(P, s, o) {
  const { pts, S } = P; let i = 1; while (i < S.length - 1 && S[i] < s) i++;
  const a = pts[i - 1], b = pts[i], L = S[i] - S[i - 1] || 1, u = Math.max(0, Math.min(1, (s - S[i - 1]) / L));
  o.x = a[0] + (b[0] - a[0]) * u; o.z = a[1] + (b[1] - a[1]) * u; o.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); return o;
}

/** הפריסה ליד שער (קוד טהור, נבדק ב-Node): התור, הדרך פנימה והדרך החוצה. g — שער מ-plan.js עם rot; down — המדרגות הנעות אל הנחיתות */
export function gateWays(g, down) {
  const x = g.rot.x, top = 48.3, bot = 43.7, rows = [], dz = (down.z0 + down.z1) / 2;
  // התור: מקופל לשלושה טורים בין חבלים (build.js), ממערב לדלת (מקום פנוי — המושבים ממזרח). הראש ליד הסורק, והכניסה מהטיילת
  for (let k = 0; k < 3; k++) { const X = x - k * LANE; rows.push(k % 2 ? [X, bot] : [X, top], k % 2 ? [X, top] : [X, bot]); }
  const queue = line([[x, 48.9], ...rows]), slots = Math.floor((queue.len - 0.4) / SPACE);
  const board = line([[x, 48.9], [x, 50.2], [x, 54.6]]);
  // היוצאים: ממערב לתור, אל הרצועה שבין מסועי ההליכה (עד z 42.3) למושבים, ומשם אל ראש המדרגות הנעות
  const mid = 42.9, out = x - 3 * LANE - 0.9, pts = [[x, 54.6], [x - 0.5, 50.6], [out, 49.0], [out, mid]], w = 41.6 * Math.sign(x || 1);
  if (Math.abs(out) > 42) pts.push([w, mid]);
  if (out > 21) pts.push([30, 42.0], [20.6, 42.0]);   // ממזרח לבאר: עוקפים אותה מדרום
  pts.push([20.6, dz], [down.x0 + 0.4, dz], [down.x1 - 0.6, dz]);
  const crew = [[x + 1.5, mid], [x + 1.5, 47.9], [x + 0.9, 49.4], [x, 50.4], [x, 54.6]];   // הצוות: ליד החבלים, ישר אל הדלת
  const exit = line(pts); exit.ramp = exit.S[exit.S.length - 2];
  // מי שבא ברגע האחרון: מהבידוק, דרך אמצע האולם
  const from = x < -42 ? [[-3, 35.8], [-12, 37.6], [w, mid]] : x > 20 ? [[3, 35.8], [14, 37.4], [20.6, 42.0], [w, mid]] : [[x < 0 ? -3 : 3, 35.8], [x < 0 ? -12 : 8, 38.4]];
  return { x, queue, slots, board, exit, mid, from, crew: line([...from, ...crew]) };
}

/** הדרך בתוך החבלים: מהכניסה לתור (הסוף שלו) ועד המקום במרחק s מהראש */
function inward(Q, s) { const L = []; for (let i = Q.pts.length - 1; i > 0 && Q.S[i] > s + 0.05; i--) L.push(Q.pts[i]); const e = along(Q, s, {}); L.push([e.x, e.z]); return L; }

/** איפה נוסע i של טיסה e בזמן t (שניות). ממלא o: { x, z, yaw, y, v (מהירות), s (דרך, לקצב הרגליים), pose } — או false: לא נראה */
export function paxAt(e, i, t, W, seat, o) {
  const T = e.t0 + i * e.gap, h = hash(e.h, i), h2 = hash(e.h ^ 0x5bd1, i); o.y = 0; o.pose = 0; o.v = 0; o.s = 0;
  if (e.dir === 'crewOn') { const s = W.crew.len + (t - T) * 1.3 - 4.2; if (s < 0 || s > W.crew.len) return false; along(W.crew, s, o); o.y = climb(o.z); o.v = 1.3; o.s = s + i * 0.3; return true; }   // בטור; בדלת (4.2 מ' לפני הסוף) ב-T
  if (e.dir === 'in' || e.dir === 'crewOff') {
    const v = e.dir === 'in' ? 1.16 + h * 0.36 : 1.3; let s = (t - T) * v; if (s < 0) return false;
    const R = W.exit.ramp; if (s > R) { const u = (s - R) / (W.exit.len - R) * (0.55 / v); if (u >= 1) return false; s = R + u * (W.exit.len - R); along(W.exit, s, o); o.y = u < 0.08 || u > 0.94 ? (u > 0.5 ? LOWER_Y : 0) : LOWER_Y * (u - 0.08) / 0.86; o.v = 0; o.s = 0; return true; }
    along(W.exit, s, o); const side = e.dir !== 'in' ? 0 : (h2 - 0.5) * (s < 9 ? 0.5 : 0.62); o.x += Math.cos(o.yaw) * side; o.z -= Math.sin(o.yaw) * side; o.y = climb(o.z); o.v = v; o.s = s; return true;
  }
  const q = W.slots, tJoin = Math.max(e.t0 - 26 + i * Math.min(1.05, e.gap), T - q * e.gap);   // מתי הוא מגיע לסוף התור
  if (t >= T) { const s = (t - T) * WALK; if (s > W.board.len) return false; along(W.board, s, o); o.y = climb(o.z); o.v = WALK; o.s = s; return true; }
  if (t >= tJoin) {   // בתור: צעד קדימה בכל פעם שמישהו עובר
    const a = (T - t) / e.gap, n = Math.min(i, Math.floor(a)), f = a - n, mv = n < i && f > 0.45 ? 0 : 1, k = n < i ? n + (f > 0.45 ? 1 : f / 0.45) : i;
    const s = Math.min(W.queue.len - 0.2, 0.2 + Math.min(q, k) * SPACE); along(W.queue, s, o); o.yaw += Math.PI; o.v = mv && n < i ? 0.5 : 0; o.s = -s; o.x += (h - 0.5) * 0.16; o.yaw += o.v ? 0 : (h2 - 0.5) * 0.7; return true;
  }
  // לפני התור: יושב ליד השער, ומי שאין לו מושב — בא מהטיילת בדיוק בזמן
  const a = (T - tJoin) / e.gap, n = Math.min(i, Math.floor(a)), k = Math.min(q, n < i ? n + Math.min(1, (a - n) / 0.45) : i), ropes = inward(W.queue, Math.min(W.queue.len - 0.2, 0.2 + k * SPACE)), M = W.mid;
  const from = seat ? [[seat.x, seat.z], [seat.x, seat.z + 0.78], [seat.x0 - 0.95, seat.z + 0.78], [seat.x0 - 0.95, M]] : W.from;
  const P = line([...from, [ropes[0][0], M], ...ropes]), v = 1.15 + h * 0.3, left = (tJoin - t) * v;
  if (left < P.len) { const s = P.len - left, w = Math.min(1, s / 2, Math.max(0, (left - W.queue.len - 2) / 2)) * (seat ? 0 : 0.45); along(P, s, o); o.z += (h2 - 0.5) * 2 * w; o.v = v; o.s = s; return true; }   // בטיילת לא הולכים בשורה אחת
  if (!seat || t < e.t0 - 60 - h2 * 260) return false;          // מגיעים למושבים לאט לאט, בארבע הדקות שלפני הקריאה
  o.x = seat.x; o.z = seat.z; o.yaw = 0; o.pose = h2 < 0.45 ? 13 : 1; return true;   // 13 — יושב ומדבר / שותה (peds/mesh.js · POSE)
}

/** המושבים שליד השערים: זוג לקהל, זוג לנוסעים של people.js (spot.crowd). הזוגות מעורבבים, כדי שלא יתיישבו שורה אחרי שורה */
export function crowdSeats(spots) {
  const by = new Map();
  for (const s of spots) { const m = s.kind === 'sit' && /^gate-(\d+)$/.exec(s.tag || ''); if (m) { if (!by.has(+m[1])) by.set(+m[1], []); by.get(+m[1]).push(s); } }
  for (const [g, L] of by) {
    const x0 = Math.min(...L.map((s) => s.x)) - 0.31, pairs = [];
    for (let i = 0; i + 1 < L.length; i += 4) { L[i].crowd = L[i + 1].crowd = true; pairs.push([hash(g, i), L[i], L[i + 1]]); }
    by.set(g, pairs.sort((a, b) => a[0] - b[0]).flatMap((q) => [q[1], q[2]]).map((s) => ({ x: s.x, z: s.z, x0 })));
  }
  return by;
}

/** createCrowd({ group, P, down, seats, held, layer, quality }) — seats: crowdSeats(spots) */
export function createCrowd({ group, P, down, seats, held = null, layer = 0, quality = 'high' }) {
  const Q = CAP[quality === 'low' ? 'low' : 'high'], M = makePedMeshes(Q.near, Q.far, 'terminal-crowd'), flights = new Map(), ways = new Map(); M.material.fog = false;
  let a0 = 40503; const r = () => { a0 = (Math.imul(a0, 1103515245) + 12345) >>> 0; return (a0 >>> 8) / 16777216; };
  const men = Array.from({ length: LOOKS }, (_, i) => { const L = look(i % 4 === 3 ? 'bochur' : i % 11 === 5 ? 'old' : 'man', r); if (i % 5 === 1) L.flags |= FL.PACK; return L; }), kids = Array.from({ length: 12 }, () => look('kid', r));
  for (const m of [M.near, M.far]) { m.layers.set(layer); m.visible = false; m.who = new Array(m === M.near ? Q.near : Q.far).fill(null); group.add(m); }
  for (const g of P.gates) if (g.rot) ways.set(g.gate, gateWays(g, down));
  const bags = held ? BAGC.map((c) => held.make('suitcase', c)) : [], still = held ? BAGC.map((c) => held.make('bagstand', c)) : [];
  // צוות האוויר במדים של החברה שלו. עד שיגיעו הדמויות של 187: חליפה או ז'קט בצבעים, עניבה וכובע
  const uni = new Map();
  function crewLooks(e) {
    const ours = isOurs(e.airline), key = e.airline + e.type + ours; let L = uni.get(key); if (L) return L; const U = uniformOf(e.airline, ours), c = (x) => { const k = new THREE.Color(x); return [k.r, k.g, k.b]; };
    L = crewOf(e.type).map((role, i) => { const q = look('man', r), pilot = role === 'captain' || role === 'copilot'; q.flags = (q.flags & (FL.BEARD | FL.GLASSES)) | FL.JACKET | FL.CAP; q.style = STYLE.TIE; q.shirt = c('#f4f4f0'); q.pants = c(U.pilot); q.coat = c(pilot ? U.pilot : U.cabin); q.acc = c(pilot ? U.pilot : U.accent); q.h = 1.74 + (i % 3) * 0.03; return q; });
    uni.set(key, L); return L;
  }
  const o = {}, m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pv = new THREE.Vector3(), sv = new THREE.Vector3();
  const n = { near: 0, far: 0, seated: 0, queue: 0, walking: 0, out: 0, crew: 0 };
  function put(me, i, L, ph, amp, pose, head, yaw) {
    const k = L.h / 1.75, g = me.geometry.attributes, a = g.iAnim.array, j = i * 4;
    m4.compose(pv.set(o.x, o.pose ? SEAT - L.hip * k : o.y, o.z), q4.setFromAxisAngle(up, yaw), sv.set(k, k, k)); m4.toArray(me.instanceMatrix.array, i * 16);
    if (me.who[i] !== L) { me.who[i] = L; putPed(g, i, L, ph, amp, pose, head); } else { a[j] = ph; a[j + 1] = amp; a[j + 2] = pose; a[j + 3] = head; }
  }
  return {
    near: M.near, far: M.far, material: M.material, counts: n,
    /** האירוע 'airport:pax', עם t — השעון של הטרמינל ברגע שהגיע */
    add(e, t) { flights.set(e.plane + e.dir, { ...e, t0: t + e.at, h: strH(e.plane + e.dir) }); },
    /** מישהו עובר עכשיו בדלת השרוול של השער */
    passing(gate, t) { for (const e of flights.values()) if (e.gate === gate && t > e.t0 - 1.2 && t < e.t0 + e.n * e.gap + 1.5) return true; return false; },
    /** הטיסות שהעלייה אליהן נפתחה בדיוק עכשיו (פעם אחת לכל טיסה) */
    calls(t) { const L = []; for (const e of flights.values()) if (e.dir === 'out' && !e.called && t >= e.t0 - 32) { e.called = true; if (t < e.t0) L.push(e); } return L; },
    /** הטיסה שעולים אליה עכשיו בשער, או null */
    boarding(gate, t) { for (const e of flights.values()) if (e.gate === gate && e.dir === 'out' && t > e.t0 - 26 && t < e.t0 + e.n * e.gap) return { ...e, left: Math.max(0, e.n - Math.max(0, Math.floor((t - e.t0) / e.gap) + 1)) }; return null; },
    /** cam — המצלמה (מקומי), me — השחקן, fx/fz — כיוון המבט, lv — המפלס. נקרא בין held.begin ל-held.end */
    frame(t, cam, me, fx, fz, lv, night) {
      let i = 0, j = 0; n.seated = n.queue = n.walking = n.out = n.crew = 0; M.material.userData.time.value = t; M.material.userData.glow.value = 0.1 + 0.08 * night;
      for (const [k, e] of flights) {
        if (t > e.t0 + e.n * e.gap + (e.dir === 'in' || e.dir === 'crewOff' ? 200 : 6)) { flights.delete(k); continue; }
        const W = ways.get(e.gate); if (!W || lv) continue; if (e.dir === 'out' ? Math.abs(W.x - cam.x) > Q.r + 50 : e.dir === 'crewOn' ? t < e.t0 - 190 : t < e.t0) continue; const crew = e.dir[0] === 'c' ? crewLooks(e) : null;
        const S = seats.get(e.gate) || [];
        for (let p = 0; p < e.n; p++) {
          const fam = !crew && p % 10 === 7;   // ילד — תמיד מיד אחרי אבא שלו, ויושב לידו
          if (!paxAt(e, p, t, W, S.length ? S[p] || null : null, o)) continue;
          const dx = o.x - cam.x, dz = o.z - cam.z, d = Math.hypot(dx, dz); if (d > Q.r || (d > 3 && dx * fx + dz * fz < d * 0.3 - 1)) continue;
          if (d < 0.75 || Math.hypot(o.x - me.x, o.z - me.z) < 0.42) continue;   // לא בתוך השחקן ולא צמוד לעדשה
          const L = crew ? crew[p] : fam ? kids[(e.h + p) % kids.length] : men[(e.h + p * 7) % LOOKS], near = d < Q.close && i < Q.near; if (!near && j >= Q.far) continue;
          const ph = o.v ? o.s * (4.4 / (L.h / 1.6)) : hash(e.h, p) * 6, head = o.v ? 0 : Math.sin(t * 0.4 + p * 1.7) * 0.55;
          put(near ? M.near : M.far, near ? i++ : j++, L, ph, o.v ? Math.min(0.85, o.v * 0.72) : 0, o.pose, head, o.yaw);
          if (crew) n.crew++; else if (o.pose) n.seated++; else if (e.dir === 'in') n.out++; else if (o.v > 0.9) n.walking++; else n.queue++;
          if (!fam && d < 24 && bags.length && (crew || (e.h + p) % 5 < 2)) { m4.makeRotationY(o.yaw + Math.PI); m4.setPosition(o.x, o.y, o.z); held.add((o.v > 0.9 ? bags : still)[crew ? 1 : (e.h + p) % BAGC.length], m4); }   // props.js: ‎-z קדימה
        }
      }
      for (const [me2, c] of [[M.near, i], [M.far, j]]) { me2.count = c; me2.visible = c > 0; if (!c) continue; me2.instanceMatrix.needsUpdate = true; for (const k of PED_ATTRS) me2.geometry.attributes[k].needsUpdate = true; }
      n.near = i; n.far = j;
    },
    stats: () => ({ ...n, flights: flights.size }),
    gate: (k) => ways.get(k), clear() { flights.clear(); },   // לבדיקות
    dispose() { for (const m of [M.near, M.far]) { group.remove(m); m.geometry.dispose(); m.dispose(); } M.material.dispose(); },
  };
}
