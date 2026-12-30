// גשר המגדלים — מחזור הפתיחה (r4-bridges).
//   אונייה מבקשת (traffic/transit.js → HARBOR.req) → פעמון ורמזור אדום → המחסומים יורדים, התנועה עוצרת בקווי העצירה
//   (traffic/drive.js קורא HARBOR.closed) → מחכים שהכנפיים יתרוקנו → הכנפיים עולות → האונייה עוברת → יורדות → התנועה ממשיכה.
// כללים:
//   · לא יותר מפתיחה אחת ב-MIN_GAP שניות; לא בזמן מרדף, ולא כשיש משימה פעילה שהמסלול/היעד שלה עוברים כאן (blockedBy).
//     האונייה פשוט ממתינה בים (או באגן). משימה שבנויה על זה: city.bigbridges().tower.request('story').
//   · מי שעל הכנפיים (השחקן, ברגל או ברכב; כל רכב אחר) — הן לא עולות. עלה עליהן באמצע (פרץ את המחסום) — הן נעצרות
//     בזווית שלהן ומשמשות רמפה; נשאר עליהן יותר מ-HOLD_MAX — הן יורדות חזרה לאט. לכן אי אפשר להילכד או ליפול דרכן.
//   · הפתח עצמו ריק באמת: מי שלא הגיע לצד השני נופל למים, והחילוץ הרגיל (player/rescue.js) מחזיר אותו לכביש.
// פיזיקה: כל כנף היא "סיפון" נע (env.addDeck — heightOnRoad): אותו קטע משתנה במקום, בלי הקצאות.
import { flightView as FV } from '../../../../shared/flight_view.js';
import * as THREE from 'three';
import { TB, HARBOR } from '../../../../shared/bigbridges.js';
import { leafGeo, armGeo, postGeo, POST, floodLamps, addPlaques, colliderBoxes } from './shape.js';

const MIN_GAP = 260;           // שניות בין סוף פתיחה לתחילת הבאה
const T_BELL = 3.5, T_ARM = 2.6; // פעמון ורמזור לפני שהמחסומים יורדים; משך תנועת המחסום
const RATE = 0.085;            // רדיאנים לשנייה (פתיחה מלאה ב-~16 שנ')
const RAMP_MAX = 0.62;         // עד הזווית הזו (35°) הכנף היא רמפה שאפשר לנסוע עליה; מעליה — קיר
const HOLD_MAX = 9;            // שניות שהכנפיים מחכות למי שעליהן
const NEAR = { low: 95, medium: 240, high: 380 }; // מ' מהציר — מאיפה רואים את הפירוט המלא (נטען 260 מ' לפני כן)
const TINY = 700, SHADOW = 200; // מ': מעבר ל-TINY — צללית זעירה; עד SHADOW — עם צל
const W = TB.hw + TB.sw;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (t) => t * t * (3 - 2 * t);

export function createTower({ world, env, ctx }) {
  if (!world.bigbridges) return null;
  const ei = world.roads.edges.findIndex((e) => e.id === world.bigbridges.bridgeEdge);
  const q = env.net && env.net.E[ei];
  if (!q || !q.draw || q.draw.length < 4) return null;
  // גובה הסיפון לאורך z (מהדגימות של הכביש)
  const D = q.draw;
  const deck = (z) => {
    if (z <= D[0].z) return D[0].deck;
    for (let i = 0; i + 1 < D.length; i++) if (D[i + 1].z >= z) { const a = D[i], b = D[i + 1]; return a.deck + (b.deck - a.deck) * ((z - a.z) / (b.z - a.z || 1)); }
    return D[D.length - 1].deck;
  };
  const Y0 = deck(TB.zc); // פני הסיפון בפתח (פיזי; המצויר 0.1 מ' מעליו, כמו כל הכביש)
  const LIFT = 0.1, CURB = 0.14;
  const far = { tower: 2, shadow: false }; // מה לצייר ברשת הרחוקה (../index.js)
  const group = new THREE.Group();
  group.name = 'bridge-tower';
  const mat = env.mats.facade;

  // ---------- הציור ----------
  // הגרסה הרחוקה — ברשת המשותפת לשני הגשרים (../far.js). בקרובה הכנפיים הסגורות "אפויות" בסוף הרשת (קריאת ציור אחת);
  // בזמן מחזור — הטווח מתקצר והכנפיים הנעות מצוירות לבד
  const leafG = leafGeo();
  const bakeLeaves = (g) => {
    const n0 = g.count;
    for (const s of [1, -1]) {
      const o = g.count; g.append(leafG);
      const z0 = s > 0 ? TB.hingeN : TB.hingeS;
      for (let i = o; i < g.count; i++) { const k = i * 3; g.p[k] = TB.x + s * g.p[k]; g.p[k + 1] += Y0 + LIFT; g.p[k + 2] = z0 + s * g.p[k + 2]; g.n[k] *= s; g.n[k + 2] *= s; }
    }
    return n0;
  };
  const lg = leafG.build();
  const leaves = [];
  for (const s of [1, -1]) { // 1 — הצפונית (נמשכת דרומה, ‎+z), ‎-1 — הדרומית
    const p = new THREE.Group();
    p.position.set(TB.x, Y0 + LIFT, s > 0 ? TB.hingeN : TB.hingeS);
    p.rotation.order = 'YXZ';
    p.rotation.y = s > 0 ? 0 : Math.PI;
    const m = new THREE.Mesh(lg, mat); m.castShadow = true; m.receiveShadow = true;
    p.add(m); p.visible = false; group.add(p); leaves.push(p);
  }
  // המחסומים: בכל קו עצירה — עמוד וזרוע מכל צד (4 בסך הכול); העמודים אפויים ברשת הקרובה
  const ag = armGeo().build();
  const arms = [];
  for (const [z0, sd] of [[TB.stopN, -1], [TB.stopN, 1], [TB.stopS, -1], [TB.stopS, 1]]) {
    const m = new THREE.Mesh(ag, mat), f = z0 < TB.zc ? -1 : 1; // f — הכיוון אל הנהגים
    const z = z0 - f * 2, y = deck(z) + LIFT + CURB;
    m.position.set(TB.x + sd * 7.7, y + POST.pivotY, z);
    m.rotation.order = 'YXZ';
    m.rotation.y = sd > 0 ? Math.PI : 0;
    m.visible = false;
    group.add(m); arms.push({ m, sd, f, z, y, broken: 0 });
  }
  const postG = postGeo();
  const bakePosts = (g) => { for (const a of arms) { const o = g.count; g.append(postG); for (let i = o; i < g.count; i++) { const k = i * 3; g.p[k] = a.m.position.x + a.f * g.p[k]; g.p[k + 1] += a.y; g.p[k + 2] = a.z + a.f * g.p[k + 2]; g.n[k] *= a.f; g.n[k + 2] *= a.f; } } };
  // עדשות הרמזור: שתיים מהבהבות לסירוגין בכל עמוד — רשת אחת לכל "פאזה", ומצוירות רק מקרוב
  const lampOff = new THREE.Color(0x3a0c08), lampOn = new THREE.Color(0xff3a22).multiplyScalar(2.2);
  const lens = [0, 1].map((ph) => {
    const p = [];
    for (const a of arms) for (let i = 0; i < 8; i++) {
      const c = (k) => [a.m.position.x + Math.cos((k / 8) * Math.PI * 2) * POST.lensR * a.f, a.y + POST.lensY[ph] + Math.sin((k / 8) * Math.PI * 2) * POST.lensR, a.z + a.f * (POST.lensZ + 0.02)];
      p.push(a.m.position.x, a.y + POST.lensY[ph], a.z + a.f * (POST.lensZ + 0.02), ...c(i), ...c(i + 1));
    }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.computeBoundingSphere();
    const m = new THREE.Mesh(b, new THREE.MeshBasicMaterial({ color: 0x3a0c08 })); m.name = 'bridge-tower-lens' + ph; m.userData.shadow = false; m.visible = false;
    group.add(m); return m;
  });
  (env.flood || (env.flood = [])).push(...floodLamps(deck));
  try { addPlaques(env.signBoard, THREE.PlaneGeometry, deck); } catch (e) { ctx.warn('גשר המגדלים: הלוחיות — ' + (e && e.message)); }

  // ---------- הפיזיקה ----------
  // סדר חשוב: קודם הכנפיים ואחריהן קטע ה"ריק" (ext) — heightOnRoad בוחר את הקרוב, ובתיקו את הראשון
  const segN = { ax: TB.x, az: TB.hingeN, bx: TB.x, bz: TB.zc, ya: Y0, yb: Y0, w: W + 0.6, ext: false };
  const segS = { ax: TB.x, az: TB.hingeS, bx: TB.x, bz: TB.zc, ya: Y0, yb: Y0, w: W + 0.6, ext: false };
  env.addDeck(segN); env.addDeck(segS);
  env.addDeck({ ax: TB.x, az: TB.hingeN + 0.02, bx: TB.x, bz: TB.hingeS - 0.02, ya: -9, yb: -9, w: W + 0.6, ext: true });
  const gH = (x, z) => env.H(x, z);
  // h — כמו שההולך קורא אותו: הגג = הקרקע במרכז הקופסה (הסיפון, או קרקעית הים מחוץ לו) + h. בסיס שמתחת לסיפון — h שלילי, לא חוסם מעליו
  const box = (id, x0, x1, z0, z1, y0, y1, seg) => { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, b = { minX: x0, maxX: x1, minZ: z0, maxZ: z1, y0, y1, h: y1 - (Math.abs(cx - TB.x) <= W + 0.6 ? deck(cz) : gH(cx, cz)), id, rail: true }; if (seg) b.seg = seg; return env.addCollider(b, null) || b; };
  // מעקות הכנפיים (קטעים קצרים, כמו מעקות הגשרים)
  for (const s of [-1, 1]) for (let z = TB.hingeN; z < TB.hingeS - 0.1; z += 2) box(`tb-rail:${s}:${z}`, TB.x + s * (W + 0.02) - 0.18, TB.x + s * (W + 0.02) + 0.18, z, z + 2, Y0 - 0.45, Y0 + 1.05, [TB.x + s * (W + 0.02), z, TB.x + s * (W + 0.02), z + 2, 0.18, z > TB.hingeN + 0.1 ? 0 : 1, z + 2 < TB.hingeS - 0.1 ? 0 : 1]); // seg — קו המעקה לרכבים (vehicles/railPoly)
  // רגלי השערים, המגדלונים, הבסיסים והאומנות (shape.js)
  colliderBoxes(deck).forEach((b, i) => box('tb-stone:' + i, ...b));
  // הקיר של כנף זקופה: שני מצבים עם מזהה שונה (הרכבים שומרים קופסאות לפי מזהה)
  const walls = [['n', TB.hingeN], ['s', TB.hingeS]].map(([k, z]) => box('tb-leaf:' + k + ':0', TB.x - W, TB.x + W, z - 0.3, z + 0.3, -30, -29));
  let wallsUp = false;
  function setWalls(on) {
    if (on === wallsUp) return;
    wallsUp = on;
    for (const b of walls) { b.id = b.id.slice(0, -1) + (on ? '1' : '0'); b.y0 = on ? Y0 - 0.5 : -30; b.y1 = on ? Y0 + 20 : -29; b.h = on ? 20 : -20; }
  }

  // ---------- מצב ----------
  const S = { st: 'closed', t: 0, ang: 0, arm: 0, last: -1e9, sim: 0, opens: 0, hold: 0, lower: false, bell: 0, why: '', story: false, jump: null, occ: 0, near: false, wait: 0, log: [] };
  HARBOR.built = true; HARBOR.edge = world.bigbridges.bridgeEdge; HARBOR.closed = false; HARBOR.open = false;
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const go = (st) => { S.st = st; S.t = 0; S.log.push([Math.round(S.sim * 10) / 10, st]); if (S.log.length > 60) S.log.shift(); try { ctx.emit('bridge:harbor', { state: st, angle: S.ang }); } catch { /* */ } };

  // מי נמצא על הקטע שבין קווי העצירה: 1 — רכב/שחקן בין הקווים, 2 — על הכנפיים עצמן
  const vl = [], pp = {};
  function occupancy() {
    let o = 0;
    const chk = (x, y, z, m) => { if (Math.abs(x - TB.x) > W + 0.8 || y < Y0 - 3) return; if (z > TB.hingeN - m && z < TB.hingeS + m) o = Math.max(o, 2); else if (z > TB.stopN + 1 && z < TB.stopS - 1) o = Math.max(o, 1); };
    const V = api('vehicles');
    if (V) { const L = V.listInto ? V.listInto(vl) : V.list(); for (let i = 0; i < L.length; i++) { const v = L[i]; if (Math.abs(v.x - TB.x) < 14 && Math.abs(v.z - TB.zc) < 80) chk(v.x, Number.isFinite(v.y) ? v.y : Y0, v.z, 2.4); } }
    const P = api('player');
    if (P && P.position) { const p = P.positionInto ? (P.positionInto(pp) || pp) : P.position(); if (p) chk(p.x, p.y, p.z, 0.4); }
    return o;
  }
  // האם מותר לפתוח עכשיו. מחזיר '' או הסיבה
  const LX0 = 880, LX1 = 1320, LZ0 = 2380, LZ1 = 3090; // האזור שסביב הגשר והכביש החדש
  const inArea = (x, z) => x > LX0 && x < LX1 && z > LZ0 && z < LZ1;
  function blockedBy() {
    const Po = api('police');
    if (Po && typeof Po.wanted === 'function' && Po.wanted() > 0) return 'pursuit';
    const M = api('missions');
    const a = M && typeof M.active === 'function' ? M.active() : null;
    if (a) {
      // יעד או מסלול שעוברים באזור; משימת רדיפה/מירוץ ליד הנמל — גם כשהמסלול לא ידוע
      const P = api('player'), p = P && P.position ? P.position() : null;
      if (p && Math.abs(p.x - TB.x) < 700 && Math.abs(p.z - TB.zc) < 700) return 'mission-near';
      if (a.target && Number.isFinite(a.target.x) && inArea(a.target.x, a.target.z)) return 'mission-target';
    }
    // המסלול שהמשחק מציג למשימה או לעבודה (ui.gps; לא סימון של השחקן): עובר על הגשר או על שדרת המגדלים
    const u = api('ui'), g = u && typeof u.gps === 'function' ? u.gps() : null;
    if (g && !g.user && g.pts) for (const [x, z] of g.pts) if (Math.abs(x - TB.x) < 10 && z > TB.z0 - 60 && z < TB.z1 + 40) return 'mission-route';
    return '';
  }

  const ring = () => { const A = api('audio'); try { if (A && A.play) A.play('ding', { v: 1.6, rate: 0.6, pos: { x: TB.x, y: Y0 + 8, z: S.sim % 1 < 0.5 ? TB.towerN : TB.towerS } }); } catch { /* */ } };

  function step(dt) {
    S.sim += dt; S.t += dt;
    const active = S.st !== 'closed';
    if (!active) {
      // האונייה מחכה: בודקים פעמיים בשנייה
      S.wait += dt;
      if (S.wait < 0.5) return;
      S.wait = 0;
      if (!HARBOR.req && !S.story) { S.why = ''; return; }
      if (S.sim - S.last < MIN_GAP && !S.story) { S.why = 'gap'; return; }
      S.why = S.story ? '' : blockedBy();
      if (S.why) return;
      go('bell');
      return;
    }
    if (S.st !== 'opened' && S.st !== 'gates-up' && (S.bell -= dt) <= 0) { S.bell = 0.75; ring(); }
    S.occ = occupancy();
    if (S.occ === 2) S.hold += dt; else S.hold = Math.max(0, S.hold - dt * 3);
    switch (S.st) {
      case 'bell': // פעמון ורמזור אדום; התנועה כבר נעצרת בקו
        HARBOR.closed = true;
        if (S.jump) { S.opens++; go('raising'); break; } // קפיצה במשימה: בלי המתנה — המחסומים יורדים תוך כדי העלייה
        if (S.t > T_BELL) go('gates-down');
        break;
      case 'gates-down':
        S.arm = Math.min(1, S.arm + dt / T_ARM);
        if (S.arm >= 1) go('clearing');
        break;
      case 'clearing': { // מחכים שכל מי שבין הקווים ייצא. רכב שנתקע בין הקווים אבל לא על הכנפיים — לא מעכב לנצח
        // לא עלו עוד: אם בינתיים התחילו מרדף או משימה כאן — מבטלים
        const w = S.story ? '' : (S.t % 1 < dt ? blockedBy() : '');
        if (w) { S.why = w; go('gates-up'); break; }
        if (S.occ === 0 || (S.occ === 1 && S.t > 20)) { S.opens++; go('raising'); } else if (S.t > 60) { S.why = 'occupied'; S.last = S.sim - MIN_GAP + 40; go('gates-up'); }
        break;
      }
      case 'raising':
        S.arm = Math.min(1, S.arm + dt / T_ARM);
        if (S.jump) {
          // הכנפיים מחכות בזווית הרמפה; השחקן עבר לצד השני — ממשיכות לעלות (הרודפים נשארים מאחור); לא הגיע בזמן — יורדות
          const J = S.jump, P = api('player'), p = P && P.position ? P.position() : null;
          J.t += dt;
          if (p && (p.z - TB.zc) * J.side < -(TB.half + 14) && Math.abs(p.x - TB.x) < 40 && p.y > Y0 - 2) { S.jump = null; S.hold = 0; break; }
          if (J.t > J.wait) { S.jump = null; S.story = false; go('lowering'); break; }
          if (S.occ !== 2 && S.ang < J.ang) S.ang = Math.min(J.ang, S.ang + 0.12 * dt);
          break;
        }
        if (S.occ === 2) { // מישהו על הכנפיים — עוצרים (רמפה), ואחרי HOLD_MAX מורידים
          if (S.hold > HOLD_MAX) go('lowering');
          break;
        }
        S.ang = Math.min(TB.maxAng, S.ang + RATE * dt * Math.min(1, 0.25 + S.t * 0.4) * clamp((TB.maxAng - S.ang) * 6 + 0.15, 0.15, 1));
        if (S.ang > TB.maxAng - 0.04) HARBOR.open = true;
        if (S.ang >= TB.maxAng - 1e-3) go('opened');
        break;
      case 'opened':
        HARBOR.open = true;
        // נשארים פתוחים כל עוד אונייה בפתח או קרובה מאוד לקו ההמתנה; ולפחות 6 שניות
        if (HARBOR.passing || (HARBOR.req && HARBOR.req.dist < 210)) S.t = Math.min(S.t, 4);
        if (S.t > 6) { HARBOR.open = false; S.story = false; go('lowering'); }
        break;
      case 'lowering':
        HARBOR.open = false;
        if (HARBOR.passing && S.ang > 0.9) { S.ang = Math.min(TB.maxAng, S.ang + RATE * dt); break; } // אונייה עדיין בפתח — לא יורדים עליה
        S.ang = Math.max(0, S.ang - RATE * dt * (S.occ === 2 ? 0.6 : 1) * clamp(S.ang * 5 + 0.12, 0.12, 1));
        if (S.ang <= 1e-4) { S.ang = 0; go('gates-up'); }
        break;
      case 'gates-up':
        S.arm = Math.max(0, S.arm - dt / T_ARM);
        if (S.arm <= 0) { HARBOR.closed = false; S.last = Math.max(S.last, S.why ? S.last : S.sim); S.why = ''; S.hold = 0; for (const a of arms) a.broken = 0; go('closed'); }
        break;
      default:
    }
    // הכנפיים כסיפון נע: מקוצר לפי הזווית, ומעל זווית הרמפה — לא קיים (הקיר עומד במקומו)
    const c = Math.cos(S.ang) * TB.half, h = Math.sin(S.ang) * TB.half;
    const solid = S.ang <= RAMP_MAX;
    HARBOR.ang = S.ang;
    segN.bz = TB.hingeN + (solid ? c - (S.ang > 0 ? 0 : 0) : 0.01); segS.bz = TB.hingeS - (solid ? c : 0.01);
    segN.yb = segS.yb = Y0 + (solid ? h : 0);
    setWalls(!solid);
    // מחסום סגור שרכב פרץ — הזרוע נזרקת הצידה עד סוף המחזור
    if (S.arm > 0.5) breakArms();
  }
  function breakArms() {
    for (let i = 0; i < vl.length; i++) {
      const v = vl[i];
      if (!v || Math.abs(v.x - TB.x) > TB.hw + 1 || v.y < Y0 - 6) continue;
      for (const a of arms) if (!a.broken && Math.abs(v.z - a.m.position.z) < 2.6 && Math.abs(v.speed || 0) > 1 && (v.x - TB.x) * a.sd > -1.2) { a.broken = 0.01; const A = api('audio'); try { if (A && A.play) A.play('crash', { v: 0.5, pos: { x: v.x, y: v.y, z: v.z } }); } catch { /* */ } }
    }
  }

  // ---------- פירוט מקרוב (קובץ נפרד, נבנה בתקציב) ----------
  let near = null, nearN = 0, nearAll = 0, loading = false, nearTries = 0;
  function loadNear() {
    if (near || loading || nearTries > 2) return;
    loading = true; nearTries++;
    import('./near.js').then(({ nearGeo }) => {
      const it = nearGeo(deck);
      let steps = null;
      const job = (deadline) => {
        do {
          const r = (steps || it).next();
          if (r.done) {
            if (!steps) { bakePosts(r.value); nearN = bakeLeaves(r.value); nearAll = r.value.count; steps = r.value.buildSteps(); continue; }
            near = new THREE.Mesh(r.value, mat); near.name = 'bridge-tower-near'; near.castShadow = true; near.receiveShadow = true; near.visible = false;
            group.add(near); loading = false; return false;
          }
        } while (performance.now() < deadline);
        return true;
      };
      ctx.defer(job, { key: 'bridge-tower-near', maxWaitMs: 200 });
    }).catch((e) => { loading = false; try { ctx.warn('גשר המגדלים: הפירוט לא נטען — ' + (e && e.message)); } catch { /* */ } });
  }

  function frame(night, t, cp) {
    const d = Math.hypot(cp.x - TB.x, cp.z - TB.zc);
    const R = api('render'), lim = NEAR[R && R.quality ? R.quality() : 'low'] || NEAR.low;
    // המרחק לקו הגשר כולו (466 מ'), לא רק לאמצע
    const dl = Math.hypot(cp.x - TB.x, cp.y - Y0, cp.z - clamp(cp.z, TB.z0, TB.z1));
    S.near = dl < (S.near ? lim + 8 : lim);
    if (!near && dl < lim + 260 && !FV.fast) loadNear(); // r5-fly: חולפים מהר באוויר — לא בונים (בנייה של 8–16 מ"ש)
    if (near) { near.visible = S.near; near.castShadow = dl < SHADOW; }
    const moving = S.ang > 0;
    far.tower = S.near && near ? 0 : dl > TINY ? 1 : moving ? 3 : 2; far.shadow = dl < SHADOW && far.tower > 1;
    if (near) near.geometry.setDrawRange(0, moving ? nearN : nearAll);
    for (const p of leaves) { p.visible = moving; if (moving) p.rotation.x = -S.ang; } // הקצה (‎+z מקומי) עולה
    const armsOn = S.near || (d < 600 && S.st !== 'closed');
    const e = ease(S.arm);
    for (const a of arms) {
      a.m.visible = armsOn;
      if (!armsOn) continue;
      if (a.broken) a.broken = Math.min(1, a.broken + 0.06);
      a.m.rotation.z = (1 - e) * 1.36;
      a.m.rotation.y = (a.sd > 0 ? Math.PI : 0) + a.broken * 1.25 * (a.sd > 0 ? 1 : -1) * (a.z < TB.zc ? -1 : 1);
    }
    const on = HARBOR.closed, vis = S.near && !!near;
    const f = Math.floor(t * 2.2) % 2;
    for (let i = 0; i < 2; i++) { lens[i].visible = vis; lens[i].material.color.copy(on && f === i ? lampOn : lampOff); }
  }

  const info = () => ({ state: S.st, angle: S.ang, arm: S.arm, opens: S.opens, why: S.why, jump: S.jump ? { ...S.jump } : null, occ: S.occ, req: HARBOR.req ? { ...HARBOR.req } : null, open: HARBOR.open, closed: HARBOR.closed, passing: HARBOR.passing, near: !!(near && near.visible), deck: Y0, sinceLast: S.sim - S.last, log: S.log.slice() });
  return {
    group, step, frame, info, deck, far,
    /** דוחה את הפתיחה הבאה (בדיקות) */
    postpone() { S.last = S.sim; },
    /** פתיחה לפי משימה — גם באמצע משימה או מרדף ובלי אונייה. מחזיר false אם הגשר כבר במחזור.
     *  'story' — מחזור מלא. 'jump' { ang = 0.35 (20°), wait = 25 } — הכנפיים עולות מיד לזווית הרמפה (~3 שנ' ל-20°) ומחכות שם
     *  לשחקן; אחרי שעבר לצד השני הן ממשיכות לעלות. הצד שממנו הוא בא — לפי המקום שלו בזמן הקריאה */
    request(kind = 'story', o = {}) {
      if (S.st !== 'closed') return false;
      if (kind === 'jump') {
        const P = api('player'), p = P && P.position ? P.position() : null;
        S.jump = { ang: clamp(o.ang || 0.35, 0.1, RAMP_MAX - 0.02), wait: o.wait || 25, t: 0, side: p && p.z > TB.zc ? 1 : -1 };
      }
      if (kind === 'story' || kind === 'jump') { S.story = true; S.wait = 1; }
      return true;
    },
    /** לבדיקות: אפס את המרווח מהפתיחה האחרונה */
    resetGap() { S.last = -1e9; },
    blockedBy,
  };
}
