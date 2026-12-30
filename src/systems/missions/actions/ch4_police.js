// m18 "מרדף משטרה" (docs/v2/ch34_script.md): שני כוכבים ומחסום · החניון המקורה של הקניון — נכנסים מצד אחד, יוצאים מהשני,
// והניידות מאבדות קשר עין (מד) · ובסוף אלון משתכנע: יושב קשוח ליד שולחן בכניסה למטה, פותח את התיק, קורא קבלה,
// שותק על התמונה, מרים טלפון ומבטל, קם ולוחץ יד.
// הוגנות: נזק לרכב מוקטן בזמן הבריחה, אזהרה לפני שנתפסים, ובניסיון חוזר — כוכב אחד.
// כשחדרי מטה המשטרה יגיעו — מחליפים רק את spot() (נקודות העמידה); הכניסה אליהם בהליכה דרך הדלת.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { headingOf, pointAlong, runLengths } from '../roadnet.js';
import { D, clamp, smooth, keyDown, fwdX, fwdZ, rightX, rightZ, createSeq, createCam, cine, linesOf, npcPath, showMeter, stage, sfx, lockPlayer, walkIn, REAL } from './ch34_kit.js';
import { cityBlocks } from './ch4_container.js';
import { bx, cy, part, merged, createRail, smoothPath, paperMesh, litMat, linger, straight } from './ch3_chase.js';

const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial",sans-serif';
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function words(g, s, x, y, size, color, weight = 800) {
  g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.font = `${weight} ${size}px ${FONT}`; g.fillText(s, x, y);
}
const say = (E, M, s, id, kind, done) => { const ls = linesOf(s, id); if (ls.length) E.say(M, { kind, lines: ls }, done); else if (done) done(); };

// ================= החניון המקורה: לאורך החזית הדרומית של הקניון =================
// t — מטרים לאורך החזית (ממערב למזרח), o — מטרים ממנה דרומה
const P0 = { x: 2192.6, z: 1272.4 }, U = { x: 0.99828, z: -0.05863 }, N = { x: 0.05863, z: 0.99828 };
const AT = (t, o) => ({ x: P0.x + U.x * t + N.x * o, z: P0.z + U.z * t + N.z * o });
const TO = (p) => ({ t: (p.x - P0.x) * U.x + (p.z - P0.z) * U.z, o: (p.x - P0.x) * N.x + (p.z - P0.z) * N.z });
// השערים רחוקים מהעמודים של הקניון עצמו: עמוד ב-t 19–21 (o 8.5–11), ומגדל המעלית ב-t 135–140 (o 2.5–7.5). קודם העמוד עמד
// ממש בפתח המערבי והמגדל צמוד למזרחי, ומי שנסע אל הסמן נתקע בהם ונתפס
const T0 = 27, T1 = 123, WIDTH = 11.5, MID = 6.4;
// הקיר שבצד הכביש מתחיל 14 מ' אחרי כל שער: מי שבא מהכביש שמדרום (לשם מוביל ה-GPS) נכנס באלכסון, ולא צריך פנייה של 90 מעלות מול הקניון
const OPEN = 14, walled = (t) => t > T0 + OPEN && t < T1 - OPEN;
const GATE = (k) => (k < 0 ? AT(T0 + 8, 7) : AT(T1 - 8, 7)); // כבר בתוך החניון, מול הפתח
const FAR = (k) => (k < 0 ? AT(T1 + 5, MID) : AT(T0 - 5, 4.6)); // היציאה שממול
const ROT = Math.atan2(-U.z, U.x); // סיבוב קופסה שהאורך שלה ב-X

function buildParking(E) {
  const st = stage(E, 'm18-parking');
  const gy = (p) => REAL.groundY(E, p.x, p.z);
  const parts = [];
  const along = (t, o, w, h, d, color, up = 0, ao) => { const p = AT(t, o); parts.push(bx(w, h, d, color, p.x, gy(p) + up, p.z, ROT, ao)); };
  const L = T1 - T0;
  for (let k = 0; k < L; k += 6) {
    const w = Math.min(6, L - k), t = T0 + k + w / 2;
    along(t, MID, w + 0.05, 0.05, WIDTH - 1.2, '#4a4d52', 0.02, 0); // אספלט
    along(t, MID, w / 2, 0.02, 0.14, '#e8e2c8', 0.075, 0); // קו אמצע מקווקו
    // הקיר שבצד הכביש — זה מה שמנתק את קשר העין
    if (walled(t)) {
      along(t, WIDTH + 0.3, w + 0.02, 3.1, 0.34, '#c9bca2', 0);
      along(t, WIDTH + 0.3, w + 0.04, 0.5, 0.4, '#1d5c8a', 1.15, 0);
      along(t, WIDTH + 0.3, w + 0.04, 0.18, 0.46, '#8d8576', 3.1, 0);
    }
    // הגג: לוחות עם חריצי אור
    for (const dt of [-1.6, 1.4]) along(t + dt, MID - 0.2, 2.2, 0.16, WIDTH + 1.4, '#e7e1d4', 4.15, 0);
    along(t - w / 2, MID - 0.2, 0.28, 0.3, WIDTH + 1.4, '#7c6a52', 3.9, 0);
  }
  for (let k = 0; k <= L; k += 12) {
    along(T0 + k, 1.0, 0.45, 4.1, 0.45, '#b9ab90', 0);
    along(T0 + k, 1.0, 0.5, 0.9, 0.5, '#f2c200', 0.2, 0);
  }
  // שערים בשני הקצוות: עמודים, קורה, זרוע מורמת וחצים על הרצפה
  for (const [t, dir] of [[T0 - 1, -1], [T1 + 1, 1]]) {
    for (const o of [1.0, WIDTH + 0.3]) along(t, o, 0.5, 4.3, 0.5, '#1d5c8a', 0);
    along(t, MID - 0.2, 0.4, 1.15, WIDTH + 1.4, '#1d5c8a', 3.95, 0);
    along(t + dir * 0.5, 1.6, 0.4, 1.1, 0.4, '#f2c200', 0);
    for (let i = 0; i < 6; i++) { const p = AT(t + dir * 0.5, 1.6); parts.push(bx(0.14, 0.5, 0.14, i % 2 ? '#f4f4f0' : '#c8312b', p.x, gy(p) + 1.05 + i * 0.5, p.z, ROT, 0)); }
    for (let i = 0; i < 3; i++) { const a = AT(t + dir * (3 + i * 2.4), MID); const g = new THREE.ConeGeometry(0.7, 1.3, 3); g.rotateZ(-Math.PI / 2); g.scale(dir < 0 ? 1 : -1, 0.04, 1); parts.push(part(g, '#f2c200', a.x, gy(a) + 0.08, a.z, ROT, 0)); }
  }
  st.root.add(merged(parts));
  // שלטים (טקסטורה אחת)
  const tex = canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#10466e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffd34a'; g.fillRect(0, h - 22, w, 22);
    words(g, 'חניון קניון טורבו', w / 2, 82, 110, '#ffffff', 900);
    words(g, 'כניסה ויציאה משני הצדדים', w / 2, 178, 66, '#ffd34a', 800);
  });
  const mat = litMat(tex, 0.45);
  const signs = [];
  for (const [t, dir] of [[T0 - 1, -1], [T1 + 1, 1]]) {
    const p = AT(t + dir * 0.23, MID - 0.2), g = new THREE.PlaneGeometry(6.6, 1.65);
    g.rotateY(dir < 0 ? ROT - Math.PI / 2 : ROT + Math.PI / 2);
    g.translate(p.x, gy(p) + 4.55, p.z);
    signs.push(g);
  }
  const sm = new THREE.Mesh(mergeGeometries(signs), mat);
  for (const g of signs) g.dispose();
  sm.userData.own = [tex, mat];
  st.root.add(sm);
  // התנגשות: הקיר שבצד הכביש, והעמודים
  for (let t = T0; t < T1; t += 3) {
    if (!walled(t) || !walled(t + 3)) continue;
    const a = AT(t, WIDTH + 0.3), b = AT(Math.min(T1, t + 3), WIDTH + 0.3), y = gy(a);
    st.solid({ minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z) - 0.2, maxZ: Math.max(a.z, b.z) + 0.2, y0: y, y1: y + 3.3 });
  }
  for (let k = 0; k <= T1 - T0; k += 12) { const p = AT(T0 + k, 1.0), y = gy(p); st.solid({ minX: p.x - 0.25, maxX: p.x + 0.25, minZ: p.z - 0.25, maxZ: p.z + 0.25, y0: y, y1: y + 4 }); }
  return st;
}

// רכב שנפל למים — חוזר מיד אל הכביש, בלי "הרכב הושבת"
function dryCar(E, p) {
  if (!p.vid) return;
  const V = E.api('vehicles'), tm = V.telemetry(p.vid);
  if (tm && tm.inWater && tm.kind !== 'boat') { V.respawnNear(p.vid); E.flash('חולצת מהמים', 1400, 'warn'); }
}

// ---------- דרך שנייה: מעל גשר המגדלים הנפתח (city.bigbridges, מכונה 58). אין גשר כזה — אין כלום ----------
const GAP = { x: 965, z: 2895 };
function towerOf(E) { try { const C = E.api('city'); const B = C && C.bigbridges && C.bigbridges(); return B && B.tower && B.tower.request ? B.tower : null; } catch { return null; } }
function bridgeWay(M, s, st, E, dt, level) {
  const tw = towerOf(E);
  if (!tw) return false;
  if (!st.bmark) { st.bmark = true; E.api('ui').setMarker('ch4:bridge', { x: GAP.x, z: GAP.z, kind: 'item', label: 'הגשר הנפתח', color: '#4aa3ff' }); }
  const p = E.pos();
  const onX = Math.abs(p.x - GAP.x) < 16, dz = GAP.z - p.z;
  // 200–250 מ' לפני הפתח, ב-2 כוכבים ובדרך אליו: הכנפיים עולות
  if (!st.jump && level >= 2 && p.vid && onX && Math.abs(dz) > 170 && Math.abs(dz) < 250 && -Math.cos(p.heading) * Math.sign(dz) > 0.7) {
    if (tw.request('jump', { ang: 0.35, wait: 25 })) { st.jump = { side: Math.sign(dz), t: 0 }; E.flash('הגשר נפתח — גז, ותקפוץ!', 2200, 'ok'); sfx(E, 'horn', 0.6); }
  }
  const j = st.jump;
  if (!j) return false;
  j.t += dt;
  // מצלמת קפיצה מהצד
  if (!j.cam && !j.shot && onX && Math.abs(dz) < 14 && p.kmh > 30) { j.cam = createCam(E); j.shot = true; j.ct = 0; }
  if (j.cam) {
    j.ct += dt;
    const y = REAL.groundY(E, p.x, p.z);
    j.cam.hold({ x: GAP.x + 34, y: 11, z: GAP.z + 6, lx: p.x, ly: Math.max(9, y) + 1, lz: p.z, fov: 42 });
    if (j.ct > 2.6) { j.cam.end(); j.cam = null; }
  }
  // נחת בצד השני
  if (Math.sign(dz) === -j.side && onX && Math.abs(dz) > 14) {
    const tm = E.api('vehicles').telemetry(p.vid);
    if (p.vid && !(tm && tm.inWater)) return true;
  }
  if (j.t > 40) st.jump = null;
  return false;
}
function bridgeEnd(E, st) { if (st.jump && st.jump.cam) st.jump.cam.end(); E.api('ui').removeMarker('ch4:bridge'); }

// ================= שלב 1: לברוח =================
// ניידת שרואה את השחקן: עד 60 מ' — תמיד; עד 150 מ' — כשאין בניין ביניהם
function copNear(E, p) {
  const a = { x: p.x, y: (p.y || 0) + 1.3, z: p.z };
  return E.api('vehicles').list().some((v) => { if (!/^police/.test(v.type)) return false; const d = D(v, p); return d < 60 || (d < 150 && !cityBlocks(E, a, { x: v.x, y: (v.y || 0) + 1.3, z: v.z })); });
}
const SHAKE = 25; // שנ' — תקרה: ניידת סיור שבמקרה באזור לא תוקעת את המשימה
let TRIES = 0; // ניסיונות שלא הצליחו — כבר בניסיון החוזר כוכב אחד ובלי מחסום, ומהשלישי הניידות מאבדות אותך מהר יותר
const mall_escape = {
  enter(M, s, st, E) {
    st.phase = 'mini_flee';
    st.req = { vehicle: true };
    st.easy = TRIES++;
    E.api('police').setWanted(st.easy >= 1 ? 1 : 2, 'mission:' + M.id);
    E.say(M, { kind: 'call', lines: [...linesOf(s, 'm18.19'), ...linesOf(s, 'm18.04')] });
    say(E, M, s, 'm18.05', 'call');
    st.from = 0; // הקצה שממנו נכנסו: -1 מערב, 1 מזרח
    st.hidden = 0;
  },
  // "ניתקת אותם" — רק כשבאמת אין ניידת מול העיניים. עד אז: 'mini_shake', "התרחק מהניידות"
  lose(M, s, st, E, how) {
    if (st.phase === 'mini_lost') return;
    if (how !== 'solve' && st.phase !== 'mini_shake' && copNear(E, E.pos())) {
      st.phase = 'mini_shake'; st.how = how; st.shT = 0; st.shC = 0; if (how !== 'away') E.api('police').clear('mission');
      showMeter('m18', null); E.api('ui').removeMarker('ch4:parking'); E.stepChanged(M); return;
    }
    st.phase = 'mini_lost';
    st.req = null;
    TRIES = 0;
    E.setFlag('m18_mall', how === 'mall'); // שוקי שואל על החניון (road.json m18.r13) רק את מי שבאמת עבר בו
    bridgeEnd(E, st);
    if (how === 'mall' || how === 'bridge') { E.api('police').clear('mission'); E.flash('ניתקת קשר עין', 1600, 'ok'); sfx(E, 'checkpoint', 0.7); }
    showMeter('m18', null);
    E.api('ui').removeMarker('ch4:parking');
    st.say16 = true;
    st.lt = 0;
    E.stepChanged(M);
  },
  tick(M, s, st, E, dt) {
    const p = E.pos(), POL = E.api('police'), V = E.api('vehicles');
    const calm = straight(E, st, dt);
    if (st.phase === 'mini_lost') {
      if (st.say16 && (calm || st.lt > 6)) { st.say16 = false; say(E, M, s, 'm18.16', 'msg', () => { st.told = true; }); }
      st.lt += dt; return (st.told && st.lt > 2) || st.lt > 12 ? 'done' : null; }
    if (st.phase === 'mini_shake') { // שתי ניידות המחסום (או רודפת) עוד לפנינו
      st.shT += dt; if ((st.shC -= dt) > 0) return null; st.shC = 0.4; dryCar(E, p);
      if (st.shT > SHAKE || !copNear(E, p)) mall_escape.lose(M, s, st, E, st.how);
      return null;
    }
    const level = POL.wanted() || 0;
    // הניידות לא מרסקות: בזמן הבריחה הרכב של יוסף ניזוק רק ברבע
    if (p.vid && st.soft !== p.vid) { if (st.soft) V.setDamageMul(st.soft, 1); st.soft = p.vid; V.setDamageMul(p.vid, 0.25); }
    dryCar(E, p);
    if (!st.park && D(p, AT(75, MID)) < 420) st.park = buildParking(E);
    if (!st.marked) { st.marked = true; const m = GATE(-1); E.api('ui').setMarker('ch4:parking', { x: m.x, z: m.z, kind: 'item', label: 'חניון הקניון — שתי יציאות', color: '#4aa3ff' }); }
    // מחסום אחד, פעם אחת: שתי ניידות על חלק מהכביש שבדרך (נשאר צד לעבור)
    if (!st.block && !st.easy && M.stepT > 5 && p.vid && p.kmh > 25) roadblockAhead(M, st, E);
    const seen = level > 0 && !(POL.searchArea && POL.searchArea());
    st.slow = p.kmh < 9 && seen && M.stepT > 12 ? (st.slow || 0) + dt : 0;
    st.warnT = (st.warnT || 0) - dt;
    if (st.slow > 0.6 && st.warnT <= 0) { st.warnT = 6; E.flash('אל תעצור — יתפסו אותך!', 1400, 'warn'); }
    const q = TO(p), inside = q.t > T0 && q.t < T1 && q.o > 0.8 && q.o < WIDTH + 0.2;
    if (inside) { if (!st.from) st.from = q.t < (T0 + T1) / 2 ? -1 : 1; st.lastIn = 0; }
    else if (st.from) {
      st.lastIn = (st.lastIn || 0) + dt;
      // יצאו בצד השני — זהו
      if ((st.from < 0 && q.t >= T1 - OPEN) || (st.from > 0 && q.t <= T0 + OPEN)) { mall_escape.lose(M, s, st, E, 'mall'); return null; }
      if (st.lastIn > 1.5) st.from = 0;
    }
    // ליד שער (6 מ' לפניו): מראים את היציאה שממול; התרחקו ממנו — שוב השער הקרוב
    const g0 = !st.from && (D(p, GATE(-1)) < 7 ? -1 : D(p, GATE(1)) < 7 ? 1 : 0);
    if (g0 && g0 !== st.gate) { st.gate = g0; E.stepChanged(M); } else if (st.gate && !inside && D(p, GATE(st.gate)) > 40 && D(p, FAR(st.gate)) > 60) { st.gate = 0; E.stepChanged(M); }
    if (bridgeWay(M, s, st, E, dt, level)) { mall_escape.lose(M, s, st, E, 'bridge'); return null; }
    if (level === 0 && M.stepT > 1) { mall_escape.lose(M, s, st, E, 'away'); return null; }
    if (!seen && level > 0 && M.stepT > 6 && !st.saidLost && !E.busy(M)) { st.saidLost = true; say(E, M, s, 'm18.07', 'radio'); }
    st.hidden = seen ? 0 : st.hidden + dt;
    if (st.easy >= 2 && level > 0 && st.hidden > 7) { mall_escape.lose(M, s, st, E, 'mall'); return null; }
    let k = seen ? 1 : clamp(1 - st.hidden / 18, 0.08, 1);
    if (inside && st.from) k = Math.min(k, clamp(st.from < 0 ? (T1 - q.t) / (T1 - T0) : (q.t - T0) / (T1 - T0), 0.04, 1));
    showMeter('m18', { label: 'קשר עין', k, color: k > 0.66 ? '#e5533d' : k > 0.33 ? '#f2b33a' : '#4cd17b', hint: inside ? 'המשך עד היציאה השנייה' : seen ? '★'.repeat(level) + ' · רואים אותך' : '★'.repeat(level) + ' · מחפשים אותך' });
    return null;
  },
  event(M, s, st, E, type, e) {
    if (type === 'police:wanted' && e.level > e.prev && !st.up && M.stepT > 2) { st.up = true; say(E, M, s, 'm18.06', 'radio'); }
  },
  manual(M, s, st, E, name) {
    if (name !== 'solve') return false;
    if (st.phase !== 'mini_lost') { E.api('police').clear('mission'); mall_escape.lose(M, s, st, E, 'solve'); }
    else { st.told = true; st.lt = 99; }
    return true;
  },
  save: (st) => ({ lost: st.phase === 'mini_lost' || st.phase === 'mini_shake' }),
  restore(M, s, st, E, data) { if (data && data.lost) { E.api('police').clear('mission'); mall_escape.lose(M, s, st, E, 'solve'); } },
  target(M, s, st, E) {
    if (st.phase === 'mini_lost' || st.phase === 'mini_shake') return null;
    const p = E.pos(), q = TO(p);
    // בחוץ: הכניסה הקרובה; בפנים: היציאה שבצד השני
    const west = q.t < (T0 + T1) / 2;
    const way = st.from || st.gate; // הגיעו לשער: היעד עובר מיד ליציאה השנייה (מי שעצר בעיגול שלפני השער נתפס שם)
    return { ...(way ? FAR(way) : GATE(west ? -1 : 1)), radius: 6, label: way ? 'היציאה השנייה' : 'חניון הקניון' };
  },
  objective(M, s, st) { return st.phase === 'mini_lost' ? 'ניתקת אותם' : st.phase === 'mini_shake' ? 'התרחק מהניידות' : st.from || st.gate ? 'סע פנימה, עד היציאה השנייה' : 'ברח מהניידות. החניון המקורה של הקניון הוא מחבוא טוב'; },
  exit(M, s, st, E) {
    showMeter('m18', null);
    E.api('ui').removeMarker('ch4:parking');
    bridgeEnd(E, st);
    if (st.soft) E.api('vehicles').setDamageMul(st.soft, 1);
    if (st.park) linger(E, st.park, AT(75, MID), 130);
  },
};
function roadblockAhead(M, st, E) {
  const p = E.pos(), net = E.env().net;
  st.block = true;
  const path = net.route({ x: p.x, z: p.z }, AT(T0 - 12, MID));
  if (!path || path.length < 2) return;
  const lens = runLengths(path);
  if (lens[lens.length - 1] < 330) return; // קרוב מדי — לא צץ מול העיניים
  const q = pointAlong(path, 210), h = q.heading;
  for (const [o, f] of [[1.2, 0], [5.2, 2.5]]) E.spawnNpc(M, 'police_block', { x: q.x + rightX(h) * o + fwdX(h) * f, z: q.z + rightZ(h) * o + fwdZ(h) * f, heading: h + Math.PI / 2 }, { driver: 'none' });
}

// ================= מטה המשטרה: השולחן בכניסה =================
// החזית המערבית של הבניין; FN — החוצה (מערבה).
// כל המקומות של הסצנה נגזרים מ-spot() בלבד: כשחדר המשרד של אלון יגיע (city.rooms(), id 'police') — מחזירים כאן
// את spot('alon_desk') והשאר מהחדר, ומפעילים את הסצנה כשחוצים את הדלת (אירוע rooms:room)
const FACE = { x: 2406.3, z: 1866 }, FN = { x: -0.998, z: 0.0583 };
const FH = headingOf(FN.x, FN.z); // אלון פונה החוצה
export function spot(name) {
  const at = (out, side = 0) => ({ x: FACE.x + FN.x * out - FN.z * side, z: FACE.z + FN.z * out + FN.x * side });
  if (name === 'alon_chair') return { ...at(1.7), heading: FH };
  if (name === 'alon_desk') return { ...at(2.45), heading: FH };
  if (name === 'yosef') return { ...at(3.5), heading: headingOf(-FN.x, -FN.z) };
  if (name === 'alon_stand') return { ...at(2.55, 1.35), heading: FH };
  if (name === 'shake_alon') return { ...at(3.13, 1.5), heading: headingOf(FN.x, FN.z) };
  if (name === 'shake_yosef') return { ...at(3.98, 1.5), heading: headingOf(-FN.x, -FN.z) };
  return { ...at(3), heading: FH };
}
const DESK_H = 0.76;
let DESK = null;
function buildDesk(E) {
  if (DESK) return DESK;
  const st = stage(E, 'm18-desk');
  const c = spot('alon_desk'), y = REAL.groundY(E, c.x, c.z);
  const rot = Math.atan2(FN.x, FN.z); // ציר ה-Z המקומי = החוצה
  const parts = [];
  // local(x — לרוחב, z — החוצה מהשולחן)
  const put = (g, lx, lz) => { g.translate(lx, 0, lz); g.rotateY(rot); g.translate(c.x, y, c.z); parts.push(g); };
  const box = (w, h, d, color, lx, ly, lz, ao) => put(bx(w, h, d, color, 0, ly, 0, 0, ao), lx, lz);
  box(1.5, 0.05, 0.72, '#8a6a45', 0, DESK_H - 0.05, 0, 0);
  for (const sx of [-0.68, 0.68]) for (const sz of [-0.29, 0.29]) box(0.05, DESK_H - 0.05, 0.05, '#3b3f44', sx, 0, sz);
  // הכיסא של אלון (מאחורי השולחן)
  box(0.48, 0.05, 0.46, '#2b3440', 0, 0.44, -0.8, 0);
  box(0.48, 0.55, 0.05, '#2b3440', 0, 0.5, -1.06);
  for (const sx of [-0.2, 0.2]) for (const sz of [-0.99, -0.61]) box(0.04, 0.44, 0.04, '#777d84', sx, 0, sz);
  // מנורה, תיקים, כוס
  put(cy(0.09, 0.11, 0.03, '#22262c', 0, DESK_H, 0, 10), -0.6, -0.18);
  put(cy(0.014, 0.014, 0.34, '#22262c', 0, DESK_H, 0, 6), -0.6, -0.18);
  put(cy(0.06, 0.14, 0.13, '#2f7d5b', 0, DESK_H + 0.31, 0, 12, 0), -0.6, -0.18);
  put(cy(0.05, 0.05, 0.02, '#fff2b8', 0, DESK_H + 0.3, 0, 10, 0), -0.6, -0.18);
  box(0.26, 0.05, 0.34, '#d9b25a', 0.55, DESK_H, -0.08, 0);
  box(0.24, 0.04, 0.32, '#b8c4d0', 0.54, DESK_H + 0.05, -0.07, 0);
  put(cy(0.04, 0.035, 0.1, '#f2f2ee', 0, DESK_H, 0, 10, 0), 0.42, 0.22);
  // סככה כחולה מעל
  for (const sx of [-1.9, 1.9]) box(0.09, 2.7, 0.09, '#c9ced4', sx, 0, -1.5, 0.1);
  for (let i = 0; i < 8; i++) box(0.5, 0.1, 3.3, i % 2 ? '#f2f2ee' : '#1f4f8f', -1.75 + i * 0.5, 2.7, 0, 0);
  // שטיח ושני עציצים
  box(3.6, 0.03, 3.6, '#6d7480', 0, 0.005, 0.35, 0);
  for (const sx of [-1.7, 1.7]) { put(cy(0.24, 0.18, 0.42, '#a8593a', 0, 0, 0, 10), sx, -1.0); put(part(new THREE.IcosahedronGeometry(0.34, 0), '#4d7c3a', 0, 0.72, 0), sx, -1.0); }
  st.root.add(merged(parts));
  const tex = canvasTex(1024, 192, (g, w, h) => {
    g.fillStyle = '#14345c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffd34a'; g.lineWidth = 10; g.strokeRect(10, 10, w - 20, h - 20);
    words(g, 'מטה המשטרה · קבלת קהל', w / 2, h / 2 + 4, 82, '#ffffff', 900);
  });
  const mat = litMat(tex, 0.45);
  const sg = new THREE.PlaneGeometry(3.9, 0.72);
  sg.rotateY(rot);
  sg.translate(c.x + FN.x * 1.53, y + 2.6, c.z + FN.z * 1.53);
  const sm = new THREE.Mesh(sg, mat);
  sm.userData.own = [tex, mat];
  st.root.add(sm);
  st.sign = sm;
  st.solid({ minX: c.x - 0.45, maxX: c.x + 0.45, minZ: c.z - 0.75, maxZ: c.z + 0.75, y0: y, y1: y + DESK_H });
  st.y = y;
  DESK = st;
  const d = st.dispose;
  st.dispose = () => { DESK = null; d(); };
  return st;
}
function seatAlon(E) {
  const Np = REAL.npcOf(E);
  if (!Np) return false;
  const c = spot('alon_chair');
  const g = Np.get('alon');
  if (g && Math.hypot(g.x - c.x, g.z - c.z) > 8) Np.despawn('alon');
  if (!Np.get('alon')) Np.spawn('alon', { x: c.x, z: c.z, heading: c.heading });
  return !!Np.follow('alon', () => ({ x: c.x, z: c.z, heading: c.heading, state: 'sit' }));
}
const dropAlon = (E) => { const Np = REAL.npcOf(E); if (Np) { try { Np.point('alon', false); Np.talk('alon', false); Np.follow('alon', null); Np.despawn('alon'); } catch { /* */ } } };

// ---------- בתוך המטה (city.rooms(), id 'police') — כשאין, נשארת הגרסה שבחוץ ----------
const UP = 4.2; // רצפת קומה 1
const DK = { x: -11.9, z: -2.9 }; // השולחן של אלון (קואורדינטות המבנה)
// ערכה ישנה (בלי RM.where, R.add ופעולות הדמות) — לא נוגעים בה: נשארים בגרסה שבחוץ, מיד ובלי המתנה
const newKit = (RM) => !!(RM && RM.door && typeof RM.where === 'function');
// true — המטה לא נטען בפעם הזאת: חוזרים לשולחן שבחוץ. (עד r5 היה כבוי תמיד; נבדק מקצה לקצה בלי קריסה)
let HQ_DEAD = false;
export function roomsOf(E) { if (HQ_DEAD) return null; try { const C = E.api('city'); const RM = C && C.rooms && C.rooms(); return newKit(RM) && RM.door('police') ? RM : null; } catch { return null; } }
const insideHQ = (RM) => { const w = RM.where && RM.where(); return !!(w && w.id === 'police'); };
const hqDoor = (RM) => { const d = RM.door('police'); return { x: d.x, z: d.z, radius: 1.5, label: 'מטה המשטרה' }; };

// m18.s4 — הנסיעה מרצון למטה: אלון יושב ומחכה ליד השולחן, וניידות עוברות ומסתכלות
const drive_in = {
  enter(M, s, st, E) {
    st.npcUp = true; // אנחנו שמים את אלון (ולא real.js על המדרכה)
    const RM = roomsOf(E);
    st.rooms = !!RM;
    st.err0 = RM && RM.err ? RM.err() : null;
    if (st.rooms) return;
    drive_in.outside(st);
  },
  outside(st) {
    const y = spot('yosef');
    st.spots = [{ x: y.x, z: y.z, h: y.heading, npc: 'alon' }];
  },
  // עם חדרים: אחרי הפריקה התיק ביד, נכנסים בהליכה, ואצל אלון F (הפעולה 'evidence' של המטה) מקדמת את המשימה
  objective(M, s, st, E) {
    const RM = st.rooms && st.phase === 'place' && roomsOf(E);
    if (!RM) return null;
    if (!insideHQ(RM)) return walkIn(E, 'היכנס למטה עם התיק');
    const at = RM.pos();
    return at && at.storey === 1 ? 'לך אל השולחן של אלון והנח את התיק (F)' : 'עלה במעלית (F) לקומה 2, לאלון';
  },
  help(M, s, st, E) { const RM = st.rooms && st.phase === 'place' && roomsOf(E); return RM && insideHQ(RM) ? 'המעלית במבואה שמשמאל לקבלה. בקומה 2 אלון יושב במשרד שלו' : ''; },
  target(M, s, st, E) { const RM = st.rooms && st.phase === 'place' && roomsOf(E); return RM ? (insideHQ(RM) ? false : hqDoor(RM)) : null; },
  interact(M, s, st) { return !!(st.rooms && st.phase === 'place'); },
  tick(M, s, st, E, dt) {
    const p = E.pos(), c = spot('alon_desk');
    const d = D(p, c);
    dryCar(E, p);
    const calm = straight(E, st, dt);
    if (!st.said18 && st.phase === 'drop' && calm) { st.said18 = true; say(E, M, s, 'm18.18', 'msg'); }
    if (!st.desk && d < 300 && !st.rooms) { st.desk = true; buildDesk(E); seatAlon(E); }
    // פעמיים בדרך: ניידת באה מולך, מאטה, וממשיכה
    st.copT = (st.copT || 0) + dt;
    if (st.phase === 'drop' && p.vid && p.kmh > 20 && !st.cop && (st.cops || 0) < 2 && st.copT > 12 && d > 220) { st.copT = 0; passingCop(M, st, E); }
    if (st.cop) {
      const g = E.api('vehicles').get(st.cop.vid);
      if (!g) st.cop = null;
      else {
        const gd = D(p, g);
        st.cop.rail.step(dt, gd < 25 ? 4 : 11);
        st.cop.t += dt;
        if (st.cop.rail.done() || st.cop.t > 30 || (st.cop.t > 8 && gd > 120)) { E.api('vehicles').despawn(st.cop.vid); st.cop = null; st.copT = 0; }
      }
    }
    if (!st.rooms || st.phase !== 'place') return null;
    const RM = roomsOf(E);
    if (!RM) return null;
    // המטה לא נטען (שגיאה חדשה או מעבר תקוע) — חוזרים לשולחן שבחוץ
    const state = RM.state(), err = RM.err ? RM.err() : null;
    st.load = state === 'entering' ? (st.load || 0) + dt : 0;
    if (st.load > 8 || (state === 'out' && err && err !== st.err0)) { HQ_DEAD = true; st.rooms = false; drive_in.outside(st); buildDesk(E); seatAlon(E); E.stepChanged(M); return null; }
    const cur = REAL.cur();
    if (cur) {
      REAL.setMark(cur, null);
      // הפעולה של המטה שמה את התיק שלה — התיק שלנו יורד מהיד (לא שני תיקים)
      const Rm = insideHQ(RM) && RM.R(); if (Rm) Rm.goal = { ...DK, storey: 1, label: 'השולחן של אלון' };
      if (Rm && cur.hand && Rm.locked && Rm.carrying && Rm.props.folder && Rm.carrying() === Rm.props.folder) {
        REAL.act(M, s, E, 'give', cur.hand);
        REAL.setPose(E, null, { prop: null });
        REAL.dropProp(cur, cur.hand);
        cur.hand = null;
      }
      const R = insideHQ(RM) && RM.R();
      if (R && cur.hand && st.shown !== R) { st.shown = R; try { R.show(cur.hand.group); } catch { /* */ } } // התיק נראה גם בפנים
    }
    if (insideHQ(RM) && RM.mem && (RM.mem('police') || {}).m18) return 'done'; // כבר הונח (טעינה)
    return 'wait'; // ההנחה היא בפנים, לא על המדרכה
  },
  exit(M, s, st, E) {
    if (st.cop) { E.api('vehicles').despawn(st.cop.vid); st.cop = null; }
  },
};
function passingCop(M, st, E) {
  const p = E.pos(), net = E.env().net;
  const a = net.nearest(p.x + fwdX(p.heading) * 90, p.z + fwdZ(p.heading) * 90, { maxDist: 14 });
  const b = net.nearest(p.x - fwdX(p.heading) * 80, p.z - fwdZ(p.heading) * 80, { maxDist: 30 });
  if (!a || !b) return;
  const path = net.route(a, b);
  if (!path || path.length < 2) return;
  const hd = headingOf(path[1][0] - path[0][0], path[1][1] - path[0][1]);
  // בנתיב שמולך (מימין לכיוון הנסיעה שלה)
  const lane = path.map((q, i) => { const n = path[Math.min(path.length - 1, i + 1)], m = path[Math.max(0, i - 1)]; const h = headingOf(n[0] - m[0], n[1] - m[1]); return [q[0] + rightX(h) * 2.6, q[1] + rightZ(h) * 2.6]; });
  const vid = E.spawnNpc(M, 'police', { x: lane[0][0], z: lane[0][1], heading: hd }, { driver: 'none' });
  if (!vid) return;
  E.api('vehicles').setLights(vid, true);
  st.cop = { vid, rail: createRail(E, vid, smoothPath(lane), hd), t: 0 };
  st.cops = (st.cops || 0) + 1;
}

// ================= m18.s5 — אלון משתכנע =================
// תיק פתוח: תחתית עם דפים + מכסה על ציר (שתי רשתות, צבעי קודקוד)
function caseMesh() {
  const g = new THREE.Group();
  const base = merged([part(new THREE.BoxGeometry(0.44, 0.07, 0.3), '#5b3a22', 0, 0.035, 0), part(new THREE.BoxGeometry(0.36, 0.012, 0.24), '#efe8d4', 0, 0.072, 0, 0, 0)]);
  const lid = merged([part(new THREE.BoxGeometry(0.44, 0.05, 0.3), '#5b3a22', 0, 0.025, 0.15)]);
  lid.position.set(0, 0.07, -0.15);
  g.add(base, lid);
  g.userData.lid = lid;
  g.userData.own = [base.geometry, lid.geometry];
  return g;
}
const receiptTex = () => canvasTex(384, 512, (g, w, h) => {
  g.fillStyle = '#f6f2e6'; g.fillRect(0, 0, w, h);
  words(g, 'נמל טורבו — קבלה', w / 2, 46, 36, '#1d2a44', 900);
  g.strokeStyle = '#8b93a5'; g.lineWidth = 2;
  for (let y = 90; y < 290; y += 44) { g.beginPath(); g.moveTo(24, y); g.lineTo(w - 24, y); g.stroke(); }
  ['ערכת בלמים', 'רפידות (4)', 'צינור בלם', 'נוזל בלמים'].forEach((a, i) => { words(g, a, w * 0.66, 112 + i * 44, 28, '#222', 700); words(g, 'שולם', w * 0.2, 112 + i * 44, 28, '#1f6b3a', 800); });
  words(g, 'מקבל: יוסף יהודה', w / 2, 330, 28, '#222', 600);
  words(g, 'יעקב, מנהל משמרת', w / 2, 420, 30, '#1f3380', 700);
  g.strokeStyle = '#1f3380'; g.lineWidth = 3; g.beginPath(); g.moveTo(110, 465); g.bezierCurveTo(150, 440, 170, 490, 220, 458); g.bezierCurveTo(250, 440, 260, 470, 290, 456); g.stroke();
});
// התמונה: גבר בחולצה אדומה של מגה־מוטורס מדבר בטלפון ליד חלון המשרד בנמל
const photoTex = () => canvasTex(512, 384, (g, w, h) => {
  g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#7d98ad'; g.fillRect(20, 20, w - 40, h - 76);
  g.fillStyle = '#5b6770'; g.fillRect(20, 230, w - 40, 78);
  g.fillStyle = '#e8d9a8'; g.fillRect(52, 56, 190, 150); g.strokeStyle = '#3b3128'; g.lineWidth = 10; g.strokeRect(52, 56, 190, 150); g.beginPath(); g.moveTo(147, 56); g.lineTo(147, 206); g.stroke();
  words(g, 'משרד הנמל', 376, 76, 34, '#20303c', 900);
  g.fillStyle = '#c8202a'; g.beginPath(); g.moveTo(280, 308); g.lineTo(292, 190); g.quadraticCurveTo(340, 165, 388, 190); g.lineTo(402, 308); g.fill();
  g.fillStyle = '#c8956f'; g.beginPath(); g.arc(340, 138, 40, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2b221b'; g.beginPath(); g.arc(340, 126, 41, Math.PI, 0); g.fill();
  g.fillStyle = '#1d1f24'; g.beginPath(); g.arc(336, 106, 22, Math.PI, 0); g.fill(); // כיפה
  g.fillRect(366, 118, 17, 52); // טלפון
  g.strokeStyle = '#c8956f'; g.lineWidth = 18; g.beginPath(); g.moveTo(392, 215); g.lineTo(380, 165); g.stroke();
  words(g, 'מגה־מוטורס', 340, 250, 22, '#ffffff', 900);
  words(g, 'מצלמת השער · 07:12', w / 2, h - 28, 30, '#333', 700);
});

function clearSet(E) {
  const V = E.api('vehicles'), c = spot('alon_desk');
  E.api('traffic').clearArea(c.x, c.z, 45);
  for (let k = 0; k < 4; k++) {
    const vid = V.nearest(c.x, c.z, 16);
    if (!vid) return;
    const v = V.get(vid);
    V.teleport(vid, { x: v.x, z: v.z + (v.z >= c.z ? 1 : -1) * (20 + k * 6), heading: v.heading });
  }
}
// פונה אל נקודה (גם בתוך חדר, בקואורדינטות המבנה)
function aim(m, eye) {
  const dx = eye.x - m.position.x, dy = eye.y - m.position.y, dz = eye.z - m.position.z;
  m.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0, 'YXZ');
}
const shot = (a, b, fov = 46) => ({ x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov });
// הזירה: fx(out, side, up) — מהשולחן; out חיובי אל יוסף, שלילי אל אלון
function streetRig(E, st, P) {
  const desk = buildDesk(E), d = spot('alon_desk'), y = desk.y;
  if (E.pos().vid) P.exit(true);
  const ys = spot('yosef');
  P.teleport(ys.x, ys.z, ys.heading);
  clearSet(E);
  seatAlon(E);
  st.stage = stage(E, 'm18-evidence');
  const cs = caseMesh();
  st.stage.add(cs, d.x, y + DESK_H, d.z);
  cs.rotation.y = Math.atan2(FN.x, FN.z) + Math.PI; // המכסה בצד של יוסף — לא מסתיר את אלון
  const fx = (out, side, up) => ({ x: d.x + FN.x * out - FN.z * side, y: y + up, z: d.z + FN.z * out + FN.x * side });
  const Np = REAL.npcOf(E);
  return {
    fx, lid: cs.userData.lid, cam: createCam(E),
    add: (m) => st.stage.root.add(m), rm: () => {},
    look: (p) => { if (Np) Np.lookAt('alon', p.x, p.y, p.z); },
    talk: (on) => { if (Np) Np.talk('alon', on); },
    point: (on) => { if (Np) Np.point('alon', on); },
    stand: () => {
      const a = spot('alon_chair'), e = spot('shake_alon'), beside = { x: a.x - FN.z * 1.2, z: a.z + FN.x * 1.2 };
      if (Np) npcPath(E, 'alon', [beside, spot('alon_stand'), e], { speed: 1.1, face: e.heading });
      const q = spot('shake_yosef');
      P.teleport(q.x, q.z, q.heading);
    },
  };
}
// מצלמה בתוך חדר, עם מצב סצנה — אותו ממשק של createCam, לשימוש createSeq. דרך player.cameraCut ולא R.shot: בזמן R.shot
// יוסף לא מצויר במקום החדש שלו, והחור השקוף שבין המצלמה ליוסף נשאר ומוחק את מי שעומד שם
function roomCam(E, R) {
  const K = ['x', 'y', 'z', 'lx', 'ly', 'lz', 'fov'], P = E.api('player');
  let a = null, b = null, t = 0, T = 0, on = false, now = null;
  const put = (s) => {
    if (!on) { on = true; cine(true); }
    now = s; const p = R.world3(s.x, s.y, s.z), l = R.world3(s.lx, s.ly, s.lz);
    P.cameraCut({ x: p.x, y: p.y, z: p.z, lx: l.x, ly: l.y, lz: l.z, fov: s.fov || 50, duration: 1e6, then: 'hold', hard: true });
  };
  return {
    go(from, to, sec) { a = from || now || to; b = to; t = 0; T = Math.max(0.05, sec); put(a); },
    hold(s) { a = s; b = null; put(s); },
    tick(dt) { if (!on || !b) return; t += dt; const k = smooth(t / T), r = {}; for (const q of K) r[q] = (a[q] ?? 50) + ((b[q] ?? 50) - (a[q] ?? 50)) * k; put(r); },
    on: () => on,
    end() { if (!on) return; on = false; cine(false); try { P.cameraCut(null, { jump: true }); } catch { /* */ } },
  };
}
function roomRig(E, st, RM) {
  const R = RM.R(), who = R.people.get('alon');
  R.locked = true;
  R.move({ x: DK.x, z: DK.z - 1.3, yaw: Math.PI }, 1);
  const fx = (out, side, up) => ({ x: DK.x + side, y: UP + up, z: DK.z - out });
  who.sit([DK.x - 0.1, DK.z + 0.75, 0]); // בחיתוך של תחילת הסצנה: הוא כבר ליד הכיסא
  const cam = roomCam(E, R);
  const added = [];
  return {
    fx, lid: null, cam, R,
    add: (m) => { R.add(m, { x: 0, y: UP, z: 0, storey: 1 }); added.push(m); },
    rm: () => { for (const m of added.splice(0)) R.remove(m); R.locked = false; },
    local: (p) => ({ x: p.x, y: p.y - UP, z: p.z }),
    look: (p) => who.look({ x: p.x, z: p.z }),
    talk: (on) => who.talk(on),
    point: (on) => who.point(on),
    stand: () => {
      who.stand([DK.x + 0.9, DK.z + 0.75, 0]);
      who.go([DK.x + 1.5, DK.z + 0.4, 0]).then(() => who.go([DK.x + 1.5, DK.z - 0.68, 0]));
      R.move({ x: DK.x + 1.5, z: DK.z - 1.53, yaw: Math.PI }, 1);
    },
  };
}
function beats(E, M, s, st, G) {
  const { fx, lid } = G;
  const receipt = paperMesh(receiptTex(), 0.21, 0.28), photo = paperMesh(photoTex(), 0.3, 0.225);
  const phone = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.15, 0.025), new THREE.MeshStandardMaterial({ color: '#15171b', roughness: 0.4 }));
  phone.userData.own = [phone.material, phone.geometry];
  for (const m of [receipt, photo, phone]) { m.visible = false; G.add(m); }
  st.papers = [receipt, photo, phone];
  // בחדר החפצים יושבים בתוך קבוצה בגובה הקומה
  const at = (m, p) => { const q = G.local ? G.local(p) : p; m.position.set(q.x, q.y, q.z); return q; };
  const inHands = (m, up) => {
    at(m, fx(-0.3, 0, up));
    const eye = fx(-0.66, 0.16, up + 0.34);
    m.visible = true;
    aim(m, G.local ? G.local(eye) : eye);
  };
  const side = () => shot(fx(0.35, 2.5, 1.55), fx(0.05, 0, 0.95), 46);
  const yosefEyes = () => fx(1.05, 0, 1.6);
  return createSeq(E, M, [
    {
      name: 'open', min: 2.2, cam: (c) => c.go(shot(fx(2.4, 2.2, 2.0), fx(-0.3, 0, 0.9)), side(), 2),
      start: () => { st.i = 0; sfx(E, 'pop', 0.6); G.look(fx(0, 0, DESK_H)); },
      tick: (dt, t) => { if (lid) lid.rotation.x = -1.9 * clamp((t - 0.4) / 0.8); },
    },
    {
      name: 'receipt', min: 2.6,
      // בתקריבים השלט לא בתמונה — פחות קריאת ציור
      start: () => { if (DESK && DESK.sign) DESK.sign.visible = false; st.i = 1; if (lid) lid.rotation.x = -1.9; inHands(receipt, 1.02); sfx(E, 'pickup', 0.4); REAL.act(M, s, E, 'inspect', { kind: 'receipt' }); },
      cam: (c) => c.go(shot(fx(-0.76, 0.22, 1.54), fx(-0.3, 0, 1.0), 46), shot(fx(-0.68, 0.14, 1.42), fx(-0.3, 0, 1.02), 42), 2.4),
      end: () => { receipt.visible = false; },
    },
    {
      // שתי שניות של שקט על התמונה
      name: 'photo', min: 3.4,
      start: () => { inHands(photo, 1.04); sfx(E, 'pickup', 0.4); REAL.act(M, s, E, 'inspect', { kind: 'photo' }); },
      cam: (c) => c.go(shot(fx(-0.68, 0.14, 1.46), fx(-0.3, 0, 1.04), 40), shot(fx(-0.58, 0.05, 1.32), fx(-0.3, 0, 1.04), 33), 3),
    },
    {
      name: 'look', min: 1.3,
      start: () => { photo.visible = false; G.look(yosefEyes()); },
      cam: (c) => c.go(G.R ? shot(fx(0.45, 1.75, 1.7), fx(-0.75, 0, 1.25), 36) : shot(fx(0.9, 0.85, 1.3), fx(-0.75, 0, 1.16), 38), G.R ? shot(fx(0.2, 1.5, 1.6), fx(-0.78, 0, 1.3), 32) : shot(fx(0.55, 0.6, 1.28), fx(-0.75, 0, 1.17), 34), 1.3),
    },
    {
      name: 'phone', kind: 'scene', min: 2.8, lines: linesOf(s, 'm18.10'),
      start: () => { phone.visible = true; at(phone, fx(-0.8, -0.13, 1.24)); phone.rotation.z = -0.35; sfx(E, 'chirp', 0.4); G.talk(true); },
      cam: (c) => c.go(null, G.R ? shot(fx(0.05, 1.3, 1.55), fx(-0.8, 0, 1.3), 30) : shot(fx(0.62, 0.55, 1.3), fx(-0.74, -0.04, 1.16), 33), 0.9),
      end: () => { phone.visible = false; G.talk(false); },
    },
    {
      name: 'stand', kind: 'scene', min: 3.2, lines: linesOf(s, 'm18.11'),
      start: () => { if (DESK && DESK.sign) DESK.sign.visible = true; st.i = 5; G.stand(); G.look(fx(1.53, 1.5, 1.65)); G.talk(true); },
      cam: (c) => c.go(shot(fx(1.6, 3.1, 1.7), fx(0.2, 0.6, 1.15), 50), shot(fx(1.3, 3.3, 1.55), fx(0.9, 1.3, 1.2), 46), 3),
      end: () => G.talk(false),
    },
    {
      name: 'shake', kind: 'scene', min: 2.6, lines: linesOf(s, 'm18.12'),
      start: () => { REAL.setPose(E, 'give', {}); G.point(true); sfx(E, 'step', 0.5); REAL.act(M, s, E, 'give', { kind: 'handshake' }); },
      cam: (c) => c.go(null, G.R ? shot(fx(1.05, 3.7, 1.6), fx(1.1, 1.5, 1.32), 42) : shot(fx(1.05, 3.3, 1.45), fx(1.1, 1.5, 1.15), 38), 0.8),
    },
    {
      name: 'word', kind: 'scene', min: 2, lines: linesOf(s, 'm18.13'),
      start: () => { REAL.setPose(E, null, {}); G.point(false); G.talk(true); },
      cam: (c) => c.go(null, shot(fx(1.7, 2.55, 1.66), fx(0.4, 1.45, 1.42), 36), 1),
      end: () => G.talk(false),
    },
  ], { cam: G.cam });
}

const alon_desk = {
  enter(M, s, st, E) {
    st.phase = 'mini_scene';
    st.req = null;
    st.i = 0;
    // התיק שביד / אצל אלון — כבר על השולחן
    const cur = REAL.cur();
    if (cur) {
      REAL.setMark(cur, null);
      for (const [p, who] of cur.held) if (who === 'alon') { cur.held.delete(p); REAL.dropProp(cur, p); }
      if (cur.hand) { REAL.setPose(E, null, { prop: null }); REAL.dropProp(cur, cur.hand); cur.hand = null; }
    }
    REAL.setPose(E, null, { prop: null });
    const RM0 = roomsOf(E);
    st.err0 = RM0 && RM0.err ? RM0.err() : null;
    if (!RM0) alon_desk.begin(M, s, st, E, null);
  },
  begin(M, s, st, E, RM) {
    lockPlayer(E, true);
    st.G = RM ? roomRig(E, st, RM) : streetRig(E, st, E.api('player'));
    st.seq = beats(E, M, s, st, st.G);
  },
  tick(M, s, st, E, dt) {
    // יצאו מהמשרד באמצע — מנקים ומשחררים; בכניסה הבאה הסצנה מתחילה שוב
    if (st.seq && st.G && st.G.R) {
      const RM = roomsOf(E);
      if (!RM || !insideHQ(RM)) {
        st.seq.stop(); st.G.rm(); lockPlayer(E, false); REAL.setPose(E, null, {});
        for (const m of st.papers || []) { m.removeFromParent(); for (const q of m.userData.own) q.dispose(); }
        st.seq = null; st.G = null; st.papers = null; E.stepChanged(M);
        return null;
      }
    }
    if (!st.seq) {
      // בחדר: מחכים שיוסף בפנים ושהסצנה של ההנחה נגמרה
      const RM = roomsOf(E);
      // המטה לא נטען — הסצנה ליד השולחן שבחוץ
      if (!RM || (RM.state() === 'out' && RM.err && RM.err() && RM.err() !== st.err0) || (st.load = RM.state() === 'entering' ? (st.load || 0) + dt : 0) > 8) { if (RM) HQ_DEAD = true; alon_desk.begin(M, s, st, E, null); E.stepChanged(M); return null; }
      const R = insideHQ(RM) && RM.R();
      if (R && !R.locked && R.people.get('alon')) { alon_desk.begin(M, s, st, E, RM); E.stepChanged(M); }
      return null;
    }
    if (st.G && !st.G.R && (st.clean = (st.clean || 0) + dt) > 1) { st.clean = 0; E.api('traffic').clearArea(FACE.x, FACE.z, 45); }
    if (st.seq.tick(dt)) { st.done = true; return 'done'; }
    return null;
  },
  manual(M, s, st, E, name) {
    if (name !== 'solve') return false;
    if (st.seq) st.seq.stop();
    st.seq = { tick: () => true, stop() {} };
    return true;
  },
  save: () => ({}),
  objective: (M, s, st) => (st.seq ? 'רס"ר אלון בודק את ההוכחות' : 'חזור למשרד של אלון, בקומה 2'),
  target(M, s, st, E) { const RM = !st.seq && roomsOf(E); return RM && !insideHQ(RM) ? hqDoor(RM) : null; },
  exit(M, s, st, E) {
    if (st.seq) st.seq.stop();
    lockPlayer(E, false);
    REAL.setPose(E, null, {});
    if (st.G) st.G.rm();
    for (const m of st.papers || []) { m.removeFromParent(); for (const q of m.userData.own) q.dispose(); }
    if (st.G && st.G.R) return;
    const c = spot('alon_desk');
    // התיק והשולחן נשארים עד שמתרחקים; אם המשימה נעצרה — נמחקים מיד
    if (st.stage) { if (st.done) linger(E, st.stage, c, 110); else st.stage.dispose(); }
    if (DESK) { if (st.done) linger(E, DESK, c, 110, () => dropAlon(E)); else { DESK.dispose(); dropAlon(E); } }
  },
};

// ================= המשרד של יעקב (city.rooms(), id 'port') — כשאין, נשארת השיחה בשער =================
function portRooms(E) { if (PORT_DEAD) return null; try { const C = E.api('city'); const RM = C && C.rooms && C.rooms(); return newKit(RM) && RM.door('port') ? RM : null; } catch { return null; } }
const inPort = (RM) => { const w = RM.where && RM.where(); return !!(w && w.id === 'port'); };
const portDoor = (RM) => { const d = RM.door('port'); return { x: d.x, z: d.z, radius: 2, label: 'המשרד של יעקב' }; };
// המבנה לא נטען (שגיאה, או שהמעבר תקוע כמה שניות, או שאין יעקב בפנים) — חוזרים לשיחה בשער
let PORT_DEAD = false;
function portBroken(RM, st, dt) {
  const state = RM.state ? RM.state() : 'out';
  st.load = state === 'entering' || (inPort(RM) && !(RM.R() && RM.R().people.get('yaakov'))) ? (st.load || 0) + dt : 0;
  // שגיאה שנוספה מאז שהשלב התחיל (לא שגיאה ישנה של מבנה אחר)
  const err = RM.err ? RM.err() : null;
  if (st.err0 === undefined) st.err0 = err;
  if (st.load > 8 || (state === 'out' && err && err !== st.err0)) PORT_DEAD = true;
  return PORT_DEAD;
}
// m18.s2 — היעד הוא הדלת, והשלב נגמר כשנכנסים בהליכה
const toPort = {
  enter(M, s, st, E) { const RM = portRooms(E); st.port = !!RM; st.err0 = RM && RM.err ? RM.err() : null; },
  tick(M, s, st, E, dt) {
    const RM = st.port && portRooms(E);
    if (!RM || portBroken(RM, st, dt)) return undefined;
    return inPort(RM) && RM.R() && RM.R().people.get('yaakov') ? 'done' : 'wait';
  },
  target(M, s, st, E) { const RM = st.port && portRooms(E); return RM ? portDoor(RM) : null; },
  objective(M, s, st, E) { const RM = st.port && portRooms(E); if (!RM) return null; const d = RM.door('port'); return D(E.pos(), d) < 60 ? walkIn(E, D(E.pos(), d) < 14 && !E.pos().vid ? 'מחסן 228: ללכת ישר לתוך הפתח, אל המשרד של יעקב' : 'היכנס למחסן 228, למשרד של יעקב') : 'סע לנמל — יעקב מחכה עם ההוכחות'; },
};
const ledgerTex = () => canvasTex(512, 360, (g, w, h) => {
  g.fillStyle = '#f3ecd6'; g.fillRect(0, 0, w, h); g.fillStyle = '#6b4a30'; g.fillRect(w / 2 - 3, 0, 6, h);
  words(g, 'יומן משמרת', w * 0.75, 40, 34, '#1d2a44', 900); words(g, 'נמל טורבו', w * 0.25, 40, 34, '#1d2a44', 900);
  ['בלמים — שולם', 'רפידות — שולם', 'צינור — שולם', 'נוזל — שולם', 'חתום: יעקב'].forEach((t, i) => words(g, t, w * 0.75, 100 + i * 50, 28, i === 4 ? '#1f3380' : '#222', 700));
  ['07:10 — אורח', '07:12 — טלפון', '07:20 — משטרה?!', 'קפה: 3'].forEach((t, i) => words(g, t, w * 0.25, 100 + i * 50, 28, '#7a2f2a', 700));
});
// ההקלטה ביד של השחקן: A/D מריצים אותה, עד הרגע שבו מישהו עומד שם עם טלפון. מי שלא מוצא — אחרי 14 שנ' היא רצה לשם לבד
function windBeat(E, st, R, who) {
  const T = { p: 0.03, tip: '' }, at = R.port && R.port.tape ? R.port.tape.at : 0.62, r = 0.055; let v = 0, on = 0, dt0 = 0;
  return {
    name: 'wind', min: 0.6,
    start: () => { if (!R.port || !R.port.tape) { on = 9; return; } R.port.monitor(true, T); who.talk(false); who.point(true); sfx(E, 'click', 0.5); },
    cam: (c) => c.go(shot({ x: -4.95, y: 1.68, z: -1.55 }, { x: -7, y: 1.6, z: -1.55 }, 44), shot({ x: -5.4, y: 1.63, z: -1.55 }, { x: -7, y: 1.6, z: -1.55 }, 40), 1.2),
    tick: (dt, t) => {
      const l = keyDown(E, 'left'), q = keyDown(E, 'right'), auto = t > 14, key = l === q ? 0 : q ? 1 : -1, off = at - T.p;
      v += ((auto ? Math.sign(off) * 0.16 : key * 0.2) - v) * Math.min(1, dt * 6);
      T.p = clamp(T.p + v * dt, 0, 1);
      T.tip = Math.abs(off) < r ? 'הנה הוא!' : t > 6 ? (off > 0 ? 'D — עוד קדימה' : 'A — חזור אחורה') : 'A / D — הרץ את ההקלטה';
      if ((dt0 += dt) > 0.07) { dt0 = 0; if (R.port && R.port.redraw) R.port.redraw(); }
      if (key && Math.floor(t * 5) !== st.tapeK) { st.tapeK = Math.floor(t * 5); sfx(E, 'click', 0.25); }
      on = Math.abs(off) < r && (!key || auto) ? on + dt : on > 8 ? on : 0;
    },
    until: () => on > 0.5,
    end: () => { if (R.port) R.port.monitor(true); },
  };
}
function portScene(E, M, s, st, RM) {
  const R = RM.R(), who = R.people.get('yaakov');
  R.locked = true;
  lockPlayer(E, true);
  R.move({ x: -2.85, z: -3.1, yaw: -Math.PI / 2 }, 0);
  who.look({ x: -2.85, z: -3.1 });
  const book = paperMesh(ledgerTex(), 0.46, 0.32);
  R.add(book, { x: -3.55, y: 0.82, z: -3.1, storey: 0 });
  book.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
  const cs = caseMesh();
  cs.scale.setScalar(0.8);
  R.add(cs, { x: -4.05, y: 0.79, z: -2.6, storey: 0 });
  st.P = { R, meshes: [book, cs], papers: [book] };
  if (R.removeAction) R.removeAction('sign'); // אין "לחתום ביומן" כשההוכחות בדרך
  const two = () => shot({ x: -3.3, y: 1.95, z: -0.55 }, { x: -3.85, y: 1.34, z: -3.2 }, 54);
  return createSeq(E, M, [
    {
      name: 'ledger', kind: 'scene', min: 3, lines: linesOf(s, 'm18.08'),
      start: () => { who.talk(true); REAL.act(M, s, E, 'inspect', { kind: 'ledger' }); },
      cam: (c) => c.go(two(), shot({ x: -2.95, y: 1.65, z: -2.5 }, { x: -3.6, y: 0.82, z: -3.12 }, 38), 3.5),
    },
    windBeat(E, st, R, who),
    {
      // המסך: הגבר ממגה־מוטורס מתקשר — תקריב שממלא את התמונה
      name: 'monitor', kind: 'scene', min: 3.5, lines: linesOf(s, 'm18.09'),
      start: () => { if (R.port) R.port.monitor(true); who.talk(true); who.point(true); sfx(E, 'chirp', 0.4); },
      cam: (c) => c.go(shot({ x: -4.95, y: 1.68, z: -1.55 }, { x: -7, y: 1.6, z: -1.55 }, 44), shot({ x: -5.4, y: 1.63, z: -1.55 }, { x: -7, y: 1.6, z: -1.55 }, 40), 3),
      end: () => { who.point(false); who.talk(false); },
    },
    {
      name: 'give', min: 2.2,
      start: () => { cs.visible = false; const h = caseMesh(); h.scale.setScalar(0.8); st.P.meshes.push(h); who.give(h); st.P.hand = h; sfx(E, 'pickup', 0.5); },
      cam: (c) => c.go(two(), shot({ x: -3.6, y: 1.7, z: -1.0 }, { x: -3.9, y: 1.05, z: -3.1 }, 46), 2),
      end: () => { who.give(null); if (st.P.hand) st.P.hand.visible = false; portReceive(E, M, s, st, R); },
    },
  ], { cam: roomCam(E, R) });
}
// התיק ביד של יוסף — ומשם (m18.s4) אל הרכב ואל אלון
function portReceive(E, M, s, st, R) {
  if (st.received || st.ending) return; // עצירה באמצע לא "מוסרת" את התיק
  st.received = true;
  const cur = REAL.rt(E), ho = s.handoff || {};
  const pr = REAL.spawnProp(cur, (ho.prop && ho.prop.kind) || 'briefcase', ho.prop || {});
  cur.hand = pr;
  REAL.setPose(E, REAL.carryPose(ho.prop || {}, pr), { prop: pr.group });
  try { R.show(pr.group); } catch { /* */ }
  REAL.act(M, s, E, 'receive', pr);
  E.notify(ho.label || 'קיבלת את ההוכחות', { kind: 'ok' });
}
function portEnd(E, st) {
  st.ending = true;
  if (st.seq) st.seq.stop();
  st.ending = false;
  const P = st.P;
  if (!P) return;
  st.P = null;
  try { if (P.R.port) P.R.port.monitor(false); P.R.locked = false; for (const m of P.meshes) P.R.remove(m); } catch { /* המבנה כבר פורק */ }
  for (const m of P.papers) for (const q of m.userData.own) q.dispose();
  lockPlayer(E, false);
}
// חזרה לשיחה הרגילה בשער: הדמות, התיק בידיה וההליכה אליה (כמו ב-talk של המנוע)
function gateTalk(E, M, s, st) {
  st.port = false;
  const c = REAL.rt(E), ho = s.handoff;
  if (ho) c.held.set(REAL.spawnProp(c, ho.prop.kind, ho.prop), ho.from);
  if (ho && st.ho) st.ho.prop = [...c.held.keys()].pop();
  st.who = E.stage(M, s);
  st.phase = st.who ? 'walk' : 'talk'; st.wt = 0; st.autoExit = true;
  st.req = st.who ? { foot: true } : undefined;
  if (!st.who) st.pending = true;
  E.stepChanged(M);
}
const atPort = {
  enter(M, s, st, E) {
    const RM = portRooms(E);
    st.port = !!RM;
    if (!st.port) return;
    st.err0 = RM.err ? RM.err() : null;
    st.req = undefined; st.who = null; st.phase = 'port';
    // בלי התיק שבידי הדמות שבחוץ — הוא יגיע במשרד
    const cur = REAL.cur();
    if (cur) for (const [p, w] of cur.held) if (w === 'yaakov') { cur.held.delete(p); REAL.dropProp(cur, p); }
  },
  tick(M, s, st, E, dt) {
    if (!st.port) return undefined;
    const RM = portRooms(E);
    if (!RM || (!st.seq && portBroken(RM, st, dt))) { portEnd(E, st); gateTalk(E, M, s, st); return 'wait'; }
    if (st.seq && !inPort(RM)) { if (st.received) return 'done'; portEnd(E, st); st.seq = null; E.stepChanged(M); return 'wait'; }
    if (st.seq) return st.seq.tick(dt) ? 'done' : 'wait';
    const R = inPort(RM) && RM.R();
    if (R) R.goal = { x: -3.5, z: -3, storey: 0, label: 'המשרד של יעקב' };
    if (R && R.room() === 'office' && R.people.get('yaakov') && !R.locked) st.seq = portScene(E, M, s, st, RM);
    return 'wait';
  },
  target(M, s, st, E) { const RM = st.port && portRooms(E); return RM ? (inPort(RM) ? false : portDoor(RM)) : null; },
  objective(M, s, st, E) { const RM = st.port && portRooms(E); return RM ? (st.seq ? 'ההוכחות של יעקב' : inPort(RM) ? 'היכנס למשרד של יעקב, ליד הכניסה למחסן' : 'חזור למשרד של יעקב') : null; },
  interact(M, s, st) { return !!st.port; },
  exit(M, s, st, E) { portEnd(E, st); },
};

export const HANDLERS = { mall_escape, alon_desk };
export const HOOKS = { 'm18.s2': toPort, 'm18.s3': atPort, 'm18.s4': drive_in };
