// משמרת האמבולנס "כמו באמת" (side.json → jobs.ambulance): 4 קריאות, כל אחת שלב מסוג 'ambulance':
//   drive     — סירנה ואורות, נוסעים אל הפצוע (גבר, בחור, ילד או זקן — לעולם לא אישה או בת) ששוכב בצד הכביש.
//   load      — עוצרים לידו: שני חובשים (שמואל — מראה הדמות שלו ממערכת הדמויות — ועוד חובש) יוצאים עם אלונקה,
//               מעלים אותו ומכניסים לאמבולנס. זזים באמצע — מתחילים מחדש.
//   transport — "בדרך למיון": זמן קצוב, ומצב הפצוע (100%) יורד במכות, בבלימות חדות, בפניות חדות ובקפיצות.
//   unload    — עוצרים בכניסת המיון: האלונקה יוצאת ונכנסת פנימה, הפצוע נמסר.
// התשלום: economy.jobQuote('ambulance') בסוף המשמרת (לפי הזמן והמצב הממוצע — בונוס "נסיעה עדינה"), ועוד בונוס זמן
// לכל קריאה שמשולם כאן. מהמשחק הקודם (074x3_events, אירוע "אדם נפל"): השלבים down/coming/load/drive/unload,
// הכריעה ליד הפצוע 2.6 שנ', הנשיאה ב-0.8 ממהירות ההליכה, ההכנסה 1.4 שנ', והטקסטים.
import * as THREE from 'three';
import { addFx, removeFx, groundY, fwd, headingOf, angDiff, clamp, ease, round10, mat, box, cyl, textSign, sceneGroup, makePerson, LOOKS, tiltModel } from './fx.js';
import { expectedPay, roadSpot } from './common.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const fmt = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
// דרגות האמבולנס (הסף — economy: ‏0/300/900/2000/4000 XP; רישיון LIC-07 "חירום" של המשחק הקודם)
export const AMB_RANKS = ['מתנדב', 'חובש', 'חובש בכיר', 'פראמדיק', 'ראש צוות חירום'];
const WALK = 1.4, CARRY = WALK * 0.8; // מ'/שנ'
const KNEEL = 2.6, IN = 1.4; // שנ' (EVT.cfg.fall של המשחק הקודם)
// המטופל לפי הקריאה (side.ambulance.NN) — רק גברים, בחורים וילדים
const PATIENT = { '01': 'youth', '02': 'elder', '03': 'child', '04': 'worker', '05': 'man', '06': 'youth' };
const CYCLE = ['man', 'youth', 'child', 'elder'];
const OUCH = {
  child: ['אאוץ׳! זה כמו רכבת שדים!', 'אפשר לאט? הבטן שלי מסתובבת', 'אני רוצה הביתה…'],
  elder: ['בחור, אני בן תשעים — לא בן תשע!', 'הכובע! תיזהר על הכובע!', 'בזמני נסעו לאט יותר'],
  def: ['אוי! לאט!', 'כל מהמורה מרגישה כמו הר', 'אפשר קצת יותר בעדינות?', 'הראש שלי מסתובב…'],
};

// ---------- ההגדרה (מ-side.js) ----------
// J: { E, t, v, base, here, randomRoad, dist, pickVariant, acts }
// המקום של הקריאה — מה ששמואל אומר בקשר (side.json: place {poi} / {district}); בלי place — רחוב כלשהו ליד בית החולים
function callPlace(E, v, hosp, randomRoad) {
  const pl = (v && v.place) || {};
  const W = E.api('world');
  if (pl.poi) { const q = roadSpot(E, pl.poi); if (q) return q; }
  let p = randomRoad(hosp, 350, 1100, false);
  // בלי מקום בנתונים ("נפל בגינה") — רחוב מגורים, לא גבעה ריקה
  if (!pl.district && W.district) for (let k = 0; k < 24 && ['hills', 'rural', 'port_airport'].includes((W.district(p.x, p.z) || {}).id); k++) p = randomRoad(hosp, 350, 1100, false);
  if (pl.district && W.district) for (let k = 0; k < 24 && (W.district(p.x, p.z) || {}).id !== pl.district; k++) p = randomRoad(hosp, 350, 1500, false);
  return p;
}
const FAR = 1400; // קריאה רחוקה (הנמל, השוק) — לכל היותר אחת במשמרת
export function ambulanceJob(J) {
  const { E, t, v, base, randomRoad, dist, pickVariant } = J;
  const hosp = E.api('world').poi('hospital') || J.here;
  const n = t.shiftLength || 4;
  const medic = (J.acts && J.acts.npcLooks && J.acts.npcLooks.characters && J.acts.npcLooks.characters.shmuel) || null;
  const steps = [];
  let pay = 0, distT = 0, timeT = 0, far = 0;
  for (let i = 0; i < n; i++) {
    let vv = i === 0 ? v : pickVariant('ambulance') || v;
    let p = callPlace(E, vv, hosp, randomRoad);
    for (let k = 0; i > 0 && far && k < 6 && dist(p, hosp) > FAR; k++) { vv = pickVariant('ambulance') || v; p = callPlace(E, vv, hosp, randomRoad); }
    if (dist(p, hosp) > FAR) far++;
    const d = dist(p, hosp) * 1.3;
    const time = Math.round((t.time.base + t.time.perMeter * d * 2) / 5) * 5;
    pay += Math.round((t.reward.base + t.reward.perMeter * d) / 10) * 10;
    distT += d;
    timeT += time;
    const key = String(vv.id || '').slice(-2);
    steps.push({ id: `job.ambulance.s${i + 1}`, type: 'ambulance', vehicle: 'ambulance', pickup: p, dropoff: 'hospital', time, call: i + 1, calls: n, dist: Math.round(d),
      patient: vv.patient || PATIENT[key] || CYCLE[i % CYCLE.length], prop: vv.prop || null, medic, rideSay: vv.ride || null, doneSay: vv.done || null, failSay2: vv.fail || null, roughSay: J.rough || null,
      objective: `קריאה ${i + 1} מתוך ${n}: סע אל הפצוע${p.name ? ' — ' + p.name : ''}`, say: i > 0 ? { kind: 'radio', lines: vv.intro || [] } : null });
  }
  return { ...base, start: { at: 'hospital' }, intro: { kind: 'radio', lines: v.intro || [] }, steps, reward: { money: expectedPay(E, 'ambulance', { distance: distT, timeLimit: timeT }, pay) }, payBonus: (t.reward && t.reward.gentleBonus) || 0,
    quote: { distance: Math.round(distT), timeLimit: timeT, dropoff: 'hospital' },
    done: [{ do: 'radio', lines: (steps[n - 1].doneSay) || [] }], fail: { kind: 'radio', lines: v.fail || [] } };
}

// ---------- הציור ----------
function makeStretcher() {
  const g = new THREE.Group();
  const frame = mat(0xb8bcc2, { m: 0.8, r: 0.3 }), pad = mat(0xe8742a, { r: 0.7 }), wheel = mat(0x1b1b1b, { r: 0.8 }), sheet = mat(0xf4f4f0, { r: 0.8 });
  const top = box(0.62, 0.06, 2.0, frame); top.position.y = 0.72; g.add(top);
  const mattress = box(0.58, 0.09, 1.92, pad); mattress.position.y = 0.795; g.add(mattress);
  const pillow = box(0.5, 0.08, 0.32, sheet); pillow.position.set(0, 0.87, 0.78); g.add(pillow);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = cyl(0.025, 0.62, frame); leg.position.set(sx * 0.26, 0.38, sz * 0.82); g.add(leg);
    const w = cyl(0.06, 0.05, wheel); w.rotation.z = Math.PI / 2; w.position.set(sx * 0.26, 0.06, sz * 0.82); g.add(w);
  }
  const rail = box(0.03, 0.12, 1.4, frame); rail.position.set(0.32, 0.86, 0); g.add(rail);
  const rail2 = rail.clone(); rail2.position.x = -0.32; g.add(rail2);
  return g;
}

// מיקום ובפנים: x,z בעולם, yaw — כיוון "הראש" של האלונקה/הדמות (heading)
const setYaw = (o, h) => { o.rotation.set(0, -h, 0); }; // (set — אחרי הנסיעה בתוך האמבולנס, עם נטייה)

function buildScene(E, s, st) {
  const world = sceneGroup(E, 'job-ambulance');
  st.vis = { world, stretcher: makeStretcher(), patient: null, medics: [], sign: null };
  st.vis.stretcher.visible = false;
  st.vis.stretcher.name = 'amb-stretcher';
  world.add(st.vis.stretcher);
  const look = LOOKS[s.patient] || LOOKS.man;
  makePerson(look, 11 + (s.call || 1)).then((h) => {
    if (!h) return;
    if (!st.vis || st.ended) { h.dispose(); return; }
    // שוכב על הגב: הדמות מסתובבת סביב X (הראש אל +Z), מורמת מעט ומרוכזת
    h.body.rotation.x = Math.PI / 2;
    h.body.position.set(0, 0.12, -(look.height || 1.76) / 2);
    st.vis.patient = h;
    h.root.name = 'amb-patient';
    h.root.userData.look = s.patient;
    world.add(h.root);
    placePatientOnGround(E, st);
  });
  const looks = [s.medic || LOOKS.medic, LOOKS.medic];
  looks.forEach((lk, i) => makePerson(lk, 40 + i).then((h) => {
    if (!h) return;
    if (!st.vis || st.ended) { h.dispose(); return; }
    h.root.visible = false;
    h.root.name = 'amb-medic';
    st.vis.medics[i] = h;
    world.add(h.root);
  }));
}

function placePatientOnGround(E, st) {
  const P = st.vis && st.vis.patient;
  if (!P || !st.lie) return;
  P.root.position.set(st.lie.x, groundY(E, st.lie.x, st.lie.z) + 0.02, st.lie.z);
  setYaw(P.root, st.lie.heading);
}

function erSign(E, st, pt) {
  if (!st.drop || !st.vis || st.vis.sign) return;
  // r4-inside-kit: דלת המיון האמיתית של בית החולים (city/rooms, 'er') — האלונקה נכנסת דרכה פנימה, והמטופל מחכה במיון
  try {
    const RM = E.api('city').rooms && E.api('city').rooms(), d = RM && RM.door('hospital', 'er'), A = pt ? pt.A : st.drop;
    if (d && Math.hypot(d.x - A.x, d.z - A.z) < 45) { st.door = { x: d.wx + d.nx * 0.3, z: d.wz + d.nz * 0.3 }; st.mid = { x: d.x + d.nx * 1.5, z: d.z + d.nz * 1.5 }; st.er = RM; RM.hold('hospital', 'er', 22); return; }
  } catch { /* בלי הפנים — העמוד והשלט הישנים */ }
  // דלת המיון: 9 מ' מהגב של האמבולנס — לצד (או לאחור) שהכי רחוק מהכביש, כך שהאלונקה לא עוברת דרך הרכב
  const hp = E.api('world').poi('hospital');
  const net = E.env().net;
  const A = pt ? pt.A : st.drop, h = pt ? pt.h : 0;
  const f = fwd(h);
  const dirs = [{ x: Math.cos(h), z: Math.sin(h) }, { x: -Math.cos(h), z: -Math.sin(h) }, { x: -f.x, z: -f.z }];
  let ux = dirs[0].x, uz = dirs[0].z, best = -1e9;
  for (const d of dirs) {
    const x = A.x + d.x * 9, z = A.z + d.z * 9;
    if (E.isWater(x, z)) continue;
    const q = net.nearest(x, z, { maxDist: 60 });
    let sc = q ? Math.hypot(q.x - x, q.z - z) : 60;
    if (hp) sc += (Math.hypot(hp.x - A.x, hp.z - A.z) - Math.hypot(hp.x - x, hp.z - z)) * 0.3; // מעט לכיוון הבניין
    if (sc > best) { best = sc; ux = d.x; uz = d.z; }
  }
  st.door = { x: A.x + ux * 9, z: A.z + uz * 9 };
  const g = new THREE.Group();
  const sign = textSign(['מיון', 'כניסת אמבולנסים'], { w: 2.2, h: 0.75, magen: true });
  sign.position.y = 2.5;
  const post = cyl(0.05, 2.2, mat(0x9aa0a6, { m: 0.7, r: 0.4 })); post.position.y = 1.1;
  const back = textSign(['מיון', 'כניסת אמבולנסים'], { w: 2.2, h: 0.75, magen: true }); back.rotation.y = Math.PI; back.position.set(0, 2.5, -0.01);
  g.add(post, sign, back);
  g.name = 'amb-sign';
  const sx = st.door.x - uz * 1.8 + ux * 0.6, sz = st.door.z + ux * 1.8 + uz * 0.6;
  g.position.set(sx, groundY(E, sx, sz), sz);
  g.rotation.y = Math.atan2(-ux, -uz); // הפנים אל הכביש
  st.vis.world.add(g);
  st.vis.sign = g;
}

// הדלתות האחוריות של האמבולנס (vehicles.setDoor 'trunk'): פתוחות כל עוד החובשים מעלים או מוציאים את האלונקה
function rearDoors(E, st, dt) {
  const V = E.api('vehicles'), vid = E.pos().vid, want = vid && (st.phase === 'load' || (st.phase === 'unload' && (st.ut || 0) < 2.6)) ? 1 : 0;
  if (want && st.wingVid !== vid) { shutRear(E, st); st.wingVid = vid; }
  if (!st.wingVid || st.wing === want || !V.setDoor) return;
  st.wing = want > (st.wing || 0) ? Math.min(1, (st.wing || 0) + dt / 0.5) : Math.max(0, st.wing - dt / 0.5);
  V.setDoor(st.wingVid, 'trunk', ease(st.wing));
}
// כמה האלונקה גבוהה יותר בתוך הרכב: על רצפת התא, והרגליים מקופלות
function bedLift(E) { const V = E.api('vehicles'), t = V.trunkOf && V.trunkOf(E.pos().vid); return t ? Math.max(0, t.floor - 0.22) : 0; }
function shutRear(E, st) { if (st.wingVid && st.wing) { try { E.api('vehicles').setDoor(st.wingVid, 'trunk', 0); } catch { /* */ } } st.wing = 0; st.wingVid = null; }
// הצבה של האלונקה, הפצוע (עליה או על הקרקע) והחובשים לפי מצב האנימציה
function poseScene(E, st, dt) {
  const vis = st.vis;
  if (!vis) return;
  rearDoors(E, st, dt);
  const P = vis.patient;
  for (const m of vis.medics) if (m) m.update(dt);
  if (P) P.update(dt);
  const sc = st.scene;
  // בדרך למיון: האלונקה והפצוע בתוך תא המטופל של האמבולנס — צמודים לרכב (זזים ונוטים איתו), רואים אותם דרך החלונות
  if (!sc && st.phase === 'transport' && inAmbulance(E, st, vis, P)) { for (const m of vis.medics) if (m) m.root.visible = false; return; }
  if (!sc) {
    vis.stretcher.visible = false;
    for (const m of vis.medics) if (m) m.root.visible = false;
    if (P) P.root.visible = st.phase === 'drive';
    return;
  }
  const S = vis.stretcher;
  S.visible = sc.show !== false;
  const y = groundY(E, sc.x, sc.z) + (sc.up || 0) * bedLift(E); // עולה אל רצפת האמבולנס
  S.position.set(sc.x, y, sc.z);
  setYaw(S, sc.h);
  if (P) {
    P.root.visible = sc.patient !== 'hidden';
    if (sc.patient === 'stretcher') { P.root.position.set(sc.x, y + 0.72, sc.z); setYaw(P.root, sc.h); }
    else if (sc.patient === 'lift' && st.lie) {
      const k = sc.k;
      const gy = groundY(E, st.lie.x, st.lie.z);
      P.root.position.set(st.lie.x + (sc.x - st.lie.x) * k, gy + 0.02 + (y + 0.72 - gy) * k + Math.sin(k * Math.PI) * 0.25, st.lie.z + (sc.z - st.lie.z) * k);
      setYaw(P.root, st.lie.heading + angDiff(sc.h, st.lie.heading) * k);
    } else if (sc.patient === 'ground') placePatientOnGround(E, st);
  }
  // החובשים: בראש ובסוף האלונקה, פונים לכיוון התנועה
  const f = fwd(sc.h);
  vis.medics.forEach((m, i) => {
    if (!m) return;
    m.root.visible = sc.medics !== false;
    const sgn = i === 0 ? 1 : -1;
    const mx = sc.x + f.x * sgn * 1.3 + (sc.kneel ? Math.cos(sc.h) * 0.8 * sgn : 0), mz = sc.z + f.z * sgn * 1.3 + (sc.kneel ? Math.sin(sc.h) * 0.8 * sgn : 0);
    m.root.position.set(mx, groundY(E, mx, mz), mz);
    setYaw(m.root, sc.kneel && st.lie ? headingOf(st.lie.x - mx, st.lie.z - mz) : sc.moveH ?? sc.h);
    m.set(sc.walking ? 'walk' : 'stand');
  });
}

// הפצוע בתוך האמבולנס (r3-companion-riders): במערכת המקומית של object3d (x ימינה, y מהקרקע, z אחורה), כמו נוסעים
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _flip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
function inAmbulance(E, st, vis, P) {
  const V = E.api('vehicles');
  const vid = E.pos().vid || st.ambVid;
  const o = vid ? V.object3d(vid) : null;
  const v = vid ? V.get(vid) : null;
  if (!o || !v) return false;
  st.ambVid = vid;
  const sp = V.spec(v.type) || { len: 6, h: 2.6 };
  const seat = V.seat(vid, 'passenger');
  const T = V.trunkOf && V.trunkOf(vid), floor = T ? T.floor : clamp(seat ? seat.y - 0.05 : 0.7, 0.35, 1.0);
  const lz = (sp.len || 6) / 2 - 1.45, lx = 0.18;
  o.updateMatrixWorld();
  _m4.copy(o.matrixWorld);
  o.getWorldQuaternion(_q);
  _q.multiply(_flip); // הכרית (והראש) אל חזית הרכב
  const S = vis.stretcher;
  S.visible = true;
  // האלונקה מקופלת (גובה הרגליים קטן יותר בתוך הרכב): 0.72 → ‎~0.5 — מורידים אותה
  _v.set(lx, floor - 0.22, lz).applyMatrix4(_m4);
  S.position.copy(_v);
  S.quaternion.copy(_q);
  if (P) {
    P.root.visible = true;
    _v.set(lx, floor - 0.22 + 0.72, lz).applyMatrix4(_m4);
    P.root.position.copy(_v);
    P.root.quaternion.copy(_q);
  }
  return true;
}

// האופניים / הקטנוע שוכבים על הצד (הציור בלבד, אחרי ה-frame של vehicles) — עד שהאמבולנס נוסע משם
function layDown(E, st) {
  if (st.propVid) tiltModel(E.api('vehicles').object3d(st.propVid), 1.35, 0.18);
}

// נקודות סביב האמבולנס: מאחוריו (A) ובתוכו (IN)
function ambPoints(E, st, av) {
  const sp = E.api('vehicles').spec(av.type) || { len: 6 };
  const f = fwd(av.heading), L = (sp.len || 6) / 2;
  return { A: { x: av.x - f.x * (L + 1.3), z: av.z - f.z * (L + 1.3) }, IN: { x: av.x - f.x * (L - 1.4), z: av.z - f.z * (L - 1.4) }, h: av.heading };
}
const lerp2 = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k });

// ---------- השלב ----------
export const ambulance = {
  enter(M, s, st, E) {
    st.phase = 'drive';
    st.pick = E.place(s.pickup, 'road');
    st.drop = E.place(s.dropoff, 'road');
    st.cond = 100;
    st.T = s.time || 120;
    st.hitT = 0; st.ouchT = 0;
    const sh = st.pick ? E.shoulder(st.pick, 3.4) : null;
    st.lie = sh ? { x: sh.x, z: sh.z, heading: sh.heading } : null;
    if (!M.amb || s.call === 1) M.amb = { left: 0, T: 0, conds: [], bonus: 0 };
    // מה שכבר נמסר נשמר על ההגדרה (כך "נסה שוב" זוכר), והשכר הסופי הוא רק על הקריאות שבוצעו
    if (s.call === 1) M.def.delivered = [];
    if (s.failSay2) M.def.fail = { kind: 'radio', lines: s.failSay2 };
    const J = (E.api('economy').jobs() || []).find((x) => x.id === 'ambulance');
    st.rank = (J && J.rank) || 1;
    st.fast = st.rank >= 3 ? 0.75 : 1;
    st.soft = st.rank >= 5 ? 0.8 : 1;
    if (s.call === 1) E.notify(`אמבולנס · דרגה ${st.rank}: ${AMB_RANKS[st.rank - 1] || AMB_RANKS[0]}`, { ms: 2600 });
    ambulance.siren(E, true);
    buildScene(E, s, st);
    // מה ששמואל תיאר: האופניים / הקטנוע שמהם נפל — שוכבים לידו
    if (s.prop && st.lie) { const f = fwd(st.lie.heading); st.propVid = E.spawnNpc(M, s.prop, { x: st.lie.x - f.x * 2.6, z: st.lie.z - f.z * 2.6, heading: st.lie.heading + 0.9 }, { driver: 'none' }); }
    st.fx = addFx({ frame: (dt) => { poseScene(E, st, dt); layDown(E, st); } });
  },
  siren(E, on) { const vid = E.pos().vid; if (vid) E.api('vehicles').setSiren(vid, on); },

  tick(M, s, st, E, dt) {
    const p = E.pos();
    const av = p.vid ? E.vehicle(p.vid) : null;
    // סירנה ואורות בנסיעה (גם כשנכנסים לאמבולנס רק אחרי תחילת הקריאה)
    if ((st.phase === 'drive' || st.phase === 'transport') && p.vid && st.sirenVid !== p.vid) { st.sirenVid = p.vid; E.api('vehicles').setSiren(p.vid, true); }
    if (st.phase === 'drive') {
      if (!st.pick) return 'done';
      // גם מי שעצר בתוך העיגול המסומן (סביב מרכז הכביש) בנתיב הנגדי של שדרה: שם הפצוע רחוק יותר מ-13 מ', וקודם לא קרה כלום
      if (av && st.lie && (D(av, st.lie) <= 13 || D(av, st.pick) <= 13) && av.kmh < 3) {
        st.phase = 'load'; st.lt = 0; st.loadPos = { x: av.x, z: av.z };
        ambulance.siren(E, false); st.sirenVid = null;
        E.emit('job:ambulance-load', { state: 'start', call: s.call });
        E.notify('החובשים מעלים אותו על האלונקה');
        E.stepChanged(M);
      }
      return null;
    }
    if (st.phase === 'load') {
      if (!av) return null;
      if (D(av, st.loadPos) > 1.5) {
        st.phase = 'drive'; st.scene = null; st.sirenVid = null;
        E.flash('חכה! החובשים עוד לא סיימו', 1600, 'warn');
        E.emit('job:ambulance-load', { state: 'reset', call: s.call });
        E.stepChanged(M);
        return null;
      }
      st.lt += dt;
      const pt = ambPoints(E, st, av);
      const B = { x: st.lie.x + (pt.A.x - st.lie.x) * (0.9 / Math.max(0.9, D(pt.A, st.lie))), z: st.lie.z + (pt.A.z - st.lie.z) * (0.9 / Math.max(0.9, D(pt.A, st.lie))) };
      const dAB = D(pt.A, B);
      const t1 = clamp(dAB / WALK, 1, 9) * st.fast, t2 = KNEEL * st.fast, t3 = clamp(dAB / CARRY, 1, 11) * st.fast, t4 = IN;
      const hAB = headingOf(B.x - pt.A.x, B.z - pt.A.z);
      let t = st.lt;
      if (t < t1) st.scene = { ...lerp2(pt.A, B, ease(t / t1)), h: hAB, moveH: hAB, walking: true, patient: 'ground' };
      else if ((t -= t1) < t2) st.scene = { ...B, h: st.lie.heading, kneel: true, patient: 'lift', k: ease((t - t2 * 0.45) / (t2 * 0.55)) };
      else if ((t -= t2) < t3) st.scene = { ...lerp2(B, pt.A, ease(t / t3)), h: hAB + Math.PI, moveH: hAB + Math.PI, walking: true, patient: 'stretcher' };
      else if ((t -= t3) < t4) st.scene = { ...lerp2(pt.A, pt.IN, ease(t / t4)), h: pt.h, walking: false, patient: 'stretcher', medics: t < t4 * 0.6, up: ease(clamp(t / (t4 * 0.35), 0, 1)) };
      else {
        st.scene = null; st.phase = 'transport'; st.t0 = M.t;
        st.prev = null;
        E.notify(`בדרך למיון — ${fmt(st.T)}. בלי בלימות חדות!`, { kind: 'ok' });
        E.stepChanged(M);
      }
      return null;
    }
    if (st.phase === 'transport') {
      const left = st.T - (M.t - st.t0);
      if (left <= 0) { E.notify('איחרנו — צוות אחר לקח אותו מאיתנו בדרך', { kind: 'warn' }); return { fail: 'time' }; }
      if (av) ambulance.feel(M, s, st, E, av, dt);
      // הפצוע (או שמואל) אומר משהו בדרך — פעם אחת, אחרי 9 שנ'
      if (s.rideSay && !st.rideSaid && M.t - st.t0 > 9 && !E.busy(M)) { st.rideSaid = true; E.say(M, { kind: 'scene', lines: s.rideSay }); }
      if (st.cond <= 20) { E.notify('מצב הפצוע הידרדר — ניידת טיפול נמרץ לקחה אותו', { kind: 'warn' }); if (s.roughSay) M.def.fail = { kind: 'radio', lines: s.roughSay }; return { fail: 'fail' }; }
      if (av && st.drop && D(av, st.drop) <= 12 && av.kmh < 3) {
        st.phase = 'unload'; st.ut = 0; st.loadPos = { x: av.x, z: av.z }; st.leftAt = left;
        ambulance.siren(E, false); st.sirenVid = null;
        erSign(E, st, ambPoints(E, st, av));
        E.stepChanged(M);
      }
      return null;
    }
    if (st.phase === 'unload') {
      st.ut += dt;
      const pt = av ? ambPoints(E, st, av) : st.lastPt;
      if (!pt) return null;
      st.lastPt = pt;
      if (!st.door) erSign(E, st, pt);
      const door = st.door || pt.A;
      // הדרך של האלונקה: ישר אל הדלת, או אל מפרץ האמבולנסים (st.mid) — ואם הוא בצד החזית של הרכב, מקיפים את הרכב ולא עוברים דרכו
      if (!st.way) {
        st.way = [pt.A];
        if (st.mid) {
          const f = fwd(pt.h), rx = -f.z, rz = f.x, mx = st.mid.x - pt.A.x, mz = st.mid.z - pt.A.z, along = mx * f.x + mz * f.z, side = (mx * rx + mz * rz) >= 0 ? 2.1 : -2.1;
          if (along > 1) { const L = Math.min(along, D(pt.A, pt.IN) * 2 + 4.6); st.way.push({ x: pt.A.x + rx * side, z: pt.A.z + rz * side }, { x: pt.A.x + rx * side + f.x * L, z: pt.A.z + rz * side + f.z * L }); }
          st.way.push(st.mid);
        }
        st.way.push(door);
      }
      const way = st.way; let dD = 0; for (let i = 1; i < way.length; i++) dD += D(way[i - 1], way[i]);
      const t1 = 1.0, t2 = clamp(dD / (st.mid ? 2.1 : 1.3), 1, st.mid ? 16 : 10), t3 = 0.8;
      const hD = way.length > 2 ? headingOf(door.x - way[way.length - 2].x, door.z - way[way.length - 2].z) : headingOf(door.x - pt.A.x, door.z - pt.A.z);
      let t = st.ut;
      if (t < t1) st.scene = { ...lerp2(pt.IN, pt.A, ease(t / t1)), h: pt.h, walking: false, patient: 'stretcher', medics: t > t1 * 0.4, up: ease(clamp((t1 - t) / (t1 * 0.35), 0, 1)) };
      else if ((t -= t1) < t2) {
        let w = ease(t / t2) * dD, i = 1; while (i < way.length - 1 && w > D(way[i - 1], way[i])) { w -= D(way[i - 1], way[i]); i++; }
        const a = way[i - 1], b = way[i], h = headingOf(b.x - a.x, b.z - a.z);
        st.scene = { ...lerp2(a, b, clamp(w / (D(a, b) || 1), 0, 1)), h, moveH: h, walking: true, patient: 'stretcher' };
      }
      else if ((t -= t2) < t3) st.scene = { ...door, h: hD, walking: false, patient: 'stretcher' };
      else {
        st.scene = { ...door, h: hD, show: false, patient: 'hidden', medics: false };
        const T = st.T, left = Math.max(0, st.leftAt);
        M.amb.left += left; M.amb.T += T; M.amb.conds.push(st.cond);
        const dl = M.def.delivered || (M.def.delivered = []);
        if (!dl.some((x) => x.call === s.call)) dl.push({ call: s.call, d: s.dist || 800, T });
        if (s.call === s.calls) M.def.quote = { ...(M.def.quote || {}), distance: dl.reduce((a, x) => a + x.d, 0), timeLimit: dl.reduce((a, x) => a + x.T, 0) };
        else if (s.doneSay) E.say(M, { kind: 'radio', lines: s.doneSay });
        const avg = M.amb.conds.reduce((a, b) => a + b, 0) / M.amb.conds.length;
        st.result = { timeLeft: M.amb.left, time: M.amb.T, dmg: Math.round(100 - avg) };
        // בונוס זמן לקריאה (עד 25% מהחלק שלה בשכר)
        const q = E.api('economy').jobQuote('ambulance', { distance: s.dist || 800, damage: (100 - st.cond) / 100 });
        const bonus = q && q.pay > 0 ? round10(q.pay * 0.25 * clamp((left / T) * 2, 0, 1)) : 0;
        E.notify(`המטופל הגיע למיון בבית החולים · מצב ${Math.round(st.cond)}% · נשאר ${fmt(left)}`, { kind: 'ok', ms: 3500 });
        if (bonus > 0) { M.amb.bonus += bonus; E.api('economy').add(bonus, 'job:ambulance:time'); E.notify(`בונוס זמן, קריאה ${s.call}: ₪${E.nf(bonus)}`, { kind: 'ok' }); }
        E.emit('job:patient-delivered', { call: s.call, cond: Math.round(st.cond), timeLeft: Math.round(left) });
        return 'done';
      }
      return null;
    }
    return null;
  },

  // מצב הפצוע: בלימה חדה, פנייה חדה, מכה, קפיצה — וגם הזמן עצמו (לאט)
  feel(M, s, st, E, av, dt) {
    st.hitT -= dt; st.ouchT -= dt;
    const sp = av.speed || 0;
    if (!st.prev || Math.hypot(av.x - st.prev.x, av.z - st.prev.z) > 15) { st.prev = { x: av.x, z: av.z, sp, h: av.heading, dec: 0, lat: 0 }; return; }
    const pr = st.prev;
    const dec = Math.max(0, (Math.abs(pr.sp) - Math.abs(sp)) / dt);
    const lat = Math.abs(sp * angDiff(av.heading, pr.h) / dt);
    pr.dec = pr.dec * 0.75 + dec * 0.25;
    pr.lat = pr.lat * 0.8 + lat * 0.2;
    pr.x = av.x; pr.z = av.z; pr.sp = sp; pr.h = av.heading;
    let loss = 0.12 * dt; // הפצוע ממתין לטיפול
    // במקלדת הבלם הוא "הכול או כלום" (~10 מ'/שנ'²), ולכן קובעת המהירות שבה בולמים: עד 30 קמ"ש — עדין, מ-80 — חד
    const kf = clamp((Math.abs(sp) * 3.6 - 30) / 50, 0, 1);
    if (pr.dec > 5.5) loss += (pr.dec - 5.5) * 1.3 * kf * dt;
    if (pr.lat > 6.5) loss += (pr.lat - 6.5) * 0.9 * dt;
    st.cond = Math.max(0, st.cond - loss * st.soft);
    if (((pr.dec > 7 && kf > 0.4) || pr.lat > 8.5) && st.ouchT <= 0) ambulance.ouch(M, s, st, E, pr.dec > 7 && kf > 0.4 ? 'בלימה חדה!' : 'פנייה חדה!');
    if (loss > 0.12 * dt) M.dirty = true;
  },
  ouch(M, s, st, E, why) {
    st.ouchT = 3.5;
    const L = OUCH[s.patient] || OUCH.def;
    E.flash(`${why} · "${L[Math.floor(E.rng().next() * L.length)]}"`, 1700, 'warn');
  },

  event(M, s, st, E, type, e) {
    if (st.phase !== 'transport') return;
    if (e.vid !== E.pos().vid) return;
    if (type === 'vehicle:collision') {
      const imp = e.impulse || 4;
      if (imp <= 3 || (e.other === 'terrain' && imp < 6)) return;
      st.cond = Math.max(0, st.cond - (imp - 2) * 1.8 * st.soft);
      if (st.ouchT <= 0) ambulance.ouch(M, s, st, E, 'מכה!');
      M.dirty = true;
    }
    if (type === 'vehicle:landed') { st.cond = Math.max(0, st.cond - 8 * st.soft); ambulance.ouch(M, s, st, E, 'בלי קפיצות!'); M.dirty = true; }
  },

  interact() { return false; },

  target(M, s, st) {
    if (st.phase === 'drive') return st.pick && { ...st.pick, radius: 13, label: 'הפצוע' };
    if (st.phase === 'transport') return st.drop && { ...st.drop, radius: 12, label: 'כניסת המיון' };
    return null; // בזמן הטעינה והמסירה — עומדים במקום
  },
  objective(M, s, st, E) {
    if (st.phase === 'drive') {
      let o = s.objective;
      const av = E && E.pos().vid ? E.vehicle(E.pos().vid) : null;
      if (av && st.lie && D(av, st.lie) < 50) o += ' · עצור לידו';
      return o;
    }
    if (st.phase === 'load') return 'החובשים מעלים אותו לאמבולנס…';
    if (st.phase === 'transport') {
      let o = `קריאה ${s.call} מתוך ${s.calls}: סע בעדינות, בדרך למיון · מצב הפצוע ${Math.round(st.cond)}%`;
      const av = E && E.pos().vid ? E.vehicle(E.pos().vid) : null;
      if (av && st.drop && D(av, st.drop) < 60) o += ' · עצור בכניסת המיון';
      return o;
    }
    if (st.phase === 'unload') return 'נכנס למיון…';
    return s.objective;
  },
  timeLeft(M, s, st) { return st.phase === 'transport' ? Math.max(0, st.T - (M.t - st.t0)) : null; },
  exit(M, s, st, E) {
    shutRear(E, st);
    st.ended = true;
    ambulance.siren(E, false);
    if (st.fx) removeFx(st.fx);
    const vis = st.vis;
    if (vis) {
      if (vis.patient) vis.patient.dispose();
      for (const m of vis.medics) if (m) m.dispose();
      vis.world.userData.dispose();
      st.vis = null;
    }
  },
  debug: (st) => ({ phase: st.phase, cond: Math.round(st.cond), T: st.T, scene: !!st.scene }),
};
