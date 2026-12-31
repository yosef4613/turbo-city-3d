// סוגי השלבים (data/story/SCHEMA.md) — כל אחד: enter · tick → null | 'done' | {fail} · target · objective · event · exit.
// E = עזרי המנוע (engine.js): מיקום השחקן, פענוח מקומות, רכבים, דיבור, התראות. כל הזמנים — זמן משחק (dt).
import { buildPath } from './routes.js';
import { createDriver } from './driver.js';
import { runLengths, progressOn, pointAlong, polyLength } from './roadnet.js';
import { ROLES, RIVAL_COLORS } from './story.js';
import { createJumpWatch } from './jump.js';
import { tow } from './jobs/tow.js'; // עבודת הגרר (jobs/tow.js)
import { ambulance } from './jobs/ambulance.js'; // משמרת האמבולנס (jobs/ambulance.js)
import { ground } from './jobs/ground.js'; // שירותי קרקע בשדה התעופה (jobs/ground.js)
import { port } from './jobs/port.js'; // משמרות בנמל (jobs/port.js)
import { DELIVERY_HANDLERS } from './jobs/delivery.js';
import { withTaxi } from './jobs/taxi.js';
import { storyRiders } from './jobs/riders_story.js'; // נוסעים ומטופלים שרואים (r3-companion-riders)
import { withStage, scene, show } from './actions/stage.js'; // במות לשלבים של פרקים 5–6 (stage: '...')
import { withRealDeliver, withHandoff, withCompanion, withRealCollect, inspect, install } from './actions/real.js'; // הפעולות האמיתיות (docs/v2/MISSIONS_REAL.md)
import { KIT_HANDLERS, KIT_TYPES } from './actions/kit.js'; // give · take · put · cable · fit · open · search · peek · hide (docs/v2/story_tools.md §5)
import { CHAPTER_HANDLERS, withChapters } from './actions/index.js'; // קובצי הפרקים (actions/ch*.js)

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const fmtTime = (s) => {
  s = Math.max(0, Math.ceil(s));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
export { fmtTime };

// מה השלב דורש מהשחקן (בודקים לפני tick): {role} רכב מסוים · {boat} · {foot} · {vehicle} רכב כלשהו (+vid — רכב מסוים: המטען בתוכו)
// st.req (רשות) — דרישה שמשתנה לפי השלב הפנימי (הפעולות האמיתיות: ברגל להרים, ברכב לנסוע); null — בלי דרישה
export function requirement(s, st) {
  if (st && st.req !== undefined) return st.req;
  if (HANDLERS[s.type] && HANDLERS[s.type].career) return s.vehicle ? { role: s.vehicle } : null; // הקריירות החדשות — רק מה ש-st.req אומר
  if (s.type === 'talk' && s.foot !== false && (s.interact || s.foot)) return { foot: true }; // פעולה ביד (הידית של המגדלור) — לא מתוך הרכב
  if (s.type === 'talk' || s.type === 'manual' || s.type === 'event' || s.type === 'money' || s.type === 'voice' || s.type === 'timer') return null;
  if (s.type === 'wait_time') return s.vehicle ? { role: s.vehicle } : null;
  if (s.type === 'drive_to' && s.enterVehicle) return null;
  if (s.onFoot) return { foot: true };
  if (s.needVehicle) return { vehicle: true, cargo: (st && st.cargo) || null }; // jobs/delivery.js
  if (s.type === 'boat_to') return { role: s.boat || 'boat_motor', boat: true };
  if (s.type === 'race' && s.boat) return { role: s.boat, boat: true };
  if (s.type === 'collect' && s.winch) return { boat: true, role: 'boat_motor' };
  if (s.type === 'chase' && s.vehicleKind === 'boat') return { boat: true, role: 'boat_motor' };
  if (s.vehicle) return { role: s.vehicle };
  if (s.type === 'deliver' && st && st.phase === 'drop' && st.rd && st.rd.vid) return { vehicle: true, vid: st.rd.vid, rider: true }; // הנוסע יושב ברכב הזה — לא מגיעים בלעדיו ברכב אחר
  if (s.type === 'deliver' || s.type === 'tow' || s.type === 'ambulance' || s.type === 'race' || s.type === 'chase' || s.type === 'follow' || s.type === 'stunt' || s.type === 'speed' || s.type === 'landed') return { vehicle: true };
  return null;
}

// כמה נוסעים צריכים מקום ברכב בשלב הזה (הנהג לא נספר): ride, נוסע / מטופל במשלוח, מנשה בכיסא הגלגלים (m07).
// המנוע (engine.js gate) שולח להחליף רכב כשאין אף מושב — קודם האיש "עלה" על האופניים ונעלם
export function riders(s, st) {
  if (Array.isArray(s.ride) && s.ride.length) return s.ride.length;
  if (s.type === 'wheelchair') return s.mode === 'out' ? 0 : 2;
  if (s.cargoCar || (s.type === 'deliver' && s.prop && s.prop.from !== 'hand' && !s.prop.small)) return 'cargo'; // מטען: כל רכב עם תא מטען — לא אופניים
  if (s.type === 'deliver' && !s.prop && (s.cargo === 'passenger' || s.cargo === 'patient')) return st && st.rd && st.rd.ids ? Math.max(1, st.rd.ids.length) : 1;
  return 0;
}

// ---------- הגעה ----------
const drive_to = {
  enter(M, s, st, E) {
    st.tg = E.place(s.poi || s.at, s.onFoot ? 'foot' : 'road');
    if (s.time) E.setTimeOfDay(s.time);
    if (s.enterVehicle) E.ensureRole(M, s.enterVehicle, st.tg);
  },
  tick(M, s, st, E) {
    if (s.enterVehicle) return E.inRole(M, s.enterVehicle) ? 'done' : null;
    if (!st.tg) return 'done';
    const r = s.radius || 20;
    const p = E.pos();
    const d = D(p, st.tg);
    // מי שמדברים איתו בשלב הבא כבר עומד שם כשמתקרבים (120 מ'), ולא מופיע פתאום
    if (!st.staged && d < 120) { st.staged = true; const n = M.def.steps[M.index + 1]; if (n && n.type === 'talk') E.stage(M, n, st.tg); }
    if (d > r) { st.near = false; return null; }
    // אחרי הנסיעה מדברים עם מישהו או עושים משהו ברגל — עוצרים קודם (השיחה נפתחה בנסיעה של 40 קמ"ש)
    st.near = p.vid && p.kmh > 9 && stopsHere(M, s);
    return st.near ? null : 'done';
  },
  target(M, s, st, E) {
    if (s.enterVehicle) {
      const v = E.roleVehicle(M, s.enterVehicle);
      return v ? { x: v.x, z: v.z, radius: 4, label: (ROLES[s.enterVehicle] || {}).name || '' } : st.tg && { ...st.tg, radius: s.radius || 15 };
    }
    return st.tg ? { ...st.tg, radius: s.radius || 20 } : null;
  },
  objective(M, s, st) { return (s.stealth ? s.objective + ' · בשקט' : s.objective) + (st && st.near ? ' · עצור כאן' : ''); },
};
function stopsHere(M, s) {
  if (s.stop !== undefined) return !!s.stop;
  const n = M.def.steps[M.index + 1];
  if (!n) return !!(M.def.outro && M.def.outro.kind !== 'call' && M.def.outro.kind !== 'radio');
  if (n.type === 'talk') return (n.kind || 'scene') === 'scene' && n.npc !== false;
  const q = requirement(n);
  return !!(q && q.foot) || n.type === 'inspect' || n.type === 'install';
}

// ---------- דיאלוג ----------
// שיחה עם דמות שרואים: הדמות כבר עומדת במקום (E.stage, גם מראש — drive_to), יוסף יוצא מהרכב וניגש אליה, ורק אז מדברים.
// קודם השיחה נפתחה מתוך הרכב, ושמעו מישהו בלי לראות אף אחד. npc:false / שורות מרחוק / טלפון ורדיו — בלי זה.
const TALK_R = 6.5; // talkR על השלב — מרחק אחר (יוני קורא מהסולם, m02.s5)
const talk = {
  enter(M, s, st, E) {
    st.waitInteract = !!s.interact;
    // scene.at עם foot: הסצנה עצמה מעמידה את הדמויות במקום שנכתב — לא הולכים אל מי שחיכה במקום הקודם
    st.who = st.waitInteract || (s.foot === true && s.scene && s.scene.at) ? null : E.stage(M, s);
    if (st.who) { st.phase = 'walk'; st.req = { foot: true }; st.autoExit = true; st.wt = 0; return; }
    // סצנה ברגל: קודם יוסף יוצא מהרכב (לבד, כשעצר), ורק אז מתחילים
    if (s.foot === true && E.pos().vid) { st.autoExit = st.pending = true; return; }
    if (!st.waitInteract) talk.begin(M, s, st, E);
  },
  walkTick(M, s, st, E, dt) {
    const p = E.pos(), g = E.npc(st.who);
    st.wt += dt;
    if (g) st.home = { x: g.x, z: g.z, heading: g.heading || 0 };
    // איננה (פונתה כשהתרחקנו, או מצב אחר): חוזרת למקום שלה כשמתקרבים, ועד אז הסמן שם. קודם השיחה התחילה באמצע הדרך, והדמות צצה מול יוסף
    else if (st.home && D(p, st.home) > 6 && st.wt < 600) { if (D(p, st.home) < 90 && (st.back = (st.back || 0) + 1) % 30 === 1) E.stage(M, s, st.home); return; }
    const d = g ? D(p, g) : 0;
    // הדמות לא חזרה, או שהדרך אליה חסומה (עומדים קרוב הרבה זמן) — מדברים מכאן
    if (g && d > (s.talkR || TALK_R) && !(d < 16 && st.wt > 40)) return;
    st.phase = 'talk'; st.req = undefined;
    talk.begin(M, s, st, E);
    E.stepChanged(M);
  },
  begin(M, s, st, E) {
    // שורות של המשימה עוד מתנגנות — השיחה מתחילה רק אחריהן (ב-tick), כדי שהקולות לא ייערמו
    if (E.busy(M)) { st.pending = true; return; }
    st.pending = false;
    st.playing = true;
    // קטע מצולם (הדלקת המגדלור, m30.s3): קודם רואים אותו — השיחה מתחילה רק אחריו (דוח ch4-6: converse החליף את המצלמה מיד)
    if (s.cinematic && !st.cineDone) { E.cinematic(s.cinematic); st.cineT = 6.2; return; }
    // npc: false — השיחה בלי דמות מול יוסף (קול וכתוביות בלבד)
    const g = { kind: s.kind || 'scene', lines: s.lines || [], npc: s.npc, scene: s.scene };
    // שיחה פנים אל פנים: הדמות (npc) במקום, פונה ליוסף ומדברת; בלי דמות — כתוביות וקול כרגיל
    if (E.converse(M, g, () => { st.finished = true; })) return;
    E.say(M, g, () => { st.finished = true; });
  },
  interact(M, s, st, E) {
    if (!st.waitInteract) return false;
    st.waitInteract = false;
    talk.begin(M, s, st, E);
    return true;
  },
  tick(M, s, st, E, dt) {
    if (st.phase === 'walk') { talk.walkTick(M, s, st, E, dt || 1 / 60); return null; }
    if (st.cineT > 0) { st.cineT -= dt || 1 / 60; if (st.cineT <= 0) { st.cineDone = true; talk.begin(M, s, st, E); } return null; }
    if (st.pending && !E.busy(M)) {
      // השיחה חיכתה לסוף השורות הקודמות, והשחקן בינתיים הלך — חוזרים ל"דבר עם…" במקום לדבר מרחוק
      const g = st.who && (E.npc(st.who) || st.home);
      if (g && D(E.pos(), g) > 16) { st.pending = false; st.phase = 'walk'; st.req = { foot: true }; st.wt = 0; E.stepChanged(M); return null; }
      talk.begin(M, s, st, E);
    }
    return st.finished ? 'done' : null;
  },
  objective(M, s, st, E) {
    if (st.phase === 'walk') return `גש אל ${E ? E.charName(st.who) : ''} ודבר איתו`; // כל מי ששיחה איתו מתחילה כך — גבר (נשים בטלפון בלבד)
    return st.waitInteract ? 'F — ' + s.objective : s.objective;
  },
  target(M, s, st, E) {
    if (st.phase !== 'walk') return null;
    const g = E.npc(st.who) || st.home;
    return g ? { x: g.x, z: g.z, radius: 2, label: E.charName(st.who) } : null;
  },
};

// ---------- משלוח / נוסע / חולה / גרירה ----------
const deliver = {
  enter(M, s, st, E) {
    st.phase = 'pickup';
    st.pick = E.place(s.pickup, 'road');
    st.drop = E.place(s.dropoff, 'road');
    st.dmg = 0;
    st.tow = s.cargo === 'tow';
    st.person = s.cargo === 'passenger' || s.cargo === 'patient';
    if (s.weather) E.weather(s.weather);
    if (st.tow && st.pick) {
      const role = s.car || (M.id === 'm04' ? 'radio_van' : 'broken_car');
      st.towVid = E.spawnNpc(M, role, E.shoulder(st.pick, 2), { driver: 'none' });
      if (s.car && st.towVid) M.vehicles[s.car] = st.towVid; // סיפור צד: הרכב הנגרר ממשיך לשלבים הבאים
      // carAt / truckAt: מקום מדויק — הגרר לפני הרכב, והפנים אל היציאה (לא סיבוב עם רכב נגרר בסמטה)
      const V = E.api('vehicles'), set = (vid, q) => { if (vid && q && E.pos().vid !== vid) V.teleport(vid, { x: q.x, z: q.z, heading: q.h || 0 }); };
      set(st.towVid, s.carAt);
      if (s.truckAt && s.vehicle && !M.vehicles[s.vehicle]) set(E.ensureRole(M, s.vehicle, st.pick), s.truckAt);
    }
    // נוסע / מטופל אמיתי: מחכה על המדרכה, נכנס לרכב, יושב בו ויוצא ביעד (jobs/riders_story.js)
    if (st.person) storyRiders.enter(M, s, st, E);
  },
  exit(M, s, st, E) { if (st.rd) storyRiders.exit(M, s, st, E); },
  tick(M, s, st, E, dt) {
    const p = E.pos();
    const r = s.radius || 15;
    if (st.phase === 'pickup') {
      if (!st.pick) return 'done';
      // נוסע שרואים — מחכה על המדרכה של הכביש הקרוב (לא באמצע כיכר / מתחם): עוצרים לידו
      const tp = st.towVid ? E.vehicle(st.towVid) || st.pick : st.rd ? st.rd.spot : st.pick;
      const there = D(p, tp) <= (st.tow ? 14 : st.rd ? Math.min(r, 12) : r) && (!(st.person || st.tow) || p.kmh < 14) && (!st.tow || p.vid);
      // עם נוסעים שרואים — ממשיכים רק כשהם ישבו ברכב
      if (st.rd ? storyRiders.pickup(M, s, st, E, dt, there) : there) {
        st.phase = 'drop';
        st.t0 = M.t;
        st.d0 = Math.max(50, D(p, st.drop || p));
        if (st.tow && st.towVid) st.realTow = !!E.api('vehicles').attachTow(p.vid, st.towVid);
        if (s.onPickup) E.say(M, s.onPickup);
        else if (st.person) E.notify(s.cargo === 'patient' ? 'המטופל עלה — סע בעדינות' : 'הנוסע עלה');
        else if (st.tow) E.notify('הרכב חובר לגרר');
        else if (s.cargo) E.notify('נאסף: ' + s.cargo);
        if (s.blockers) deliver.blockers(M, s, st, E);
        E.stepChanged(M);
      }
      return null;
    }
    // הגרירה כשאין חיבור אמיתי (הגיבוי של vehicles): הרכב "נגרר" מאחורי הגרר
    if (st.tow && st.towVid && !st.realTow && p.vid) {
      const tv = E.vehicle(p.vid);
      if (tv) {
        const back = 9;
        E.api('vehicles').teleport(st.towVid, { x: tv.x - Math.sin(tv.heading) * back, z: tv.z + Math.cos(tv.heading) * back, heading: tv.heading });
      }
    }
    if (s.time) {
      const left = s.time - (M.t - st.t0);
      if (!st.half && left <= s.time / 2) { st.half = true; if (s.onHalfTime) E.say(M, s.onHalfTime); }
      if (left <= 0) return { fail: 'time' };
    }
    if (!st.mid && st.drop && D(p, st.drop) < st.d0 / 2) { st.mid = true; if (s.onMid) E.say(M, s.onMid); }
    const maxD = s.maxDamage ?? (s.fragile ? 75 : null);
    if (maxD != null && st.dmg > maxD) return { fail: 'damage' }; // ההקלה בניסיון הבא — engine.js, eased
    if (st.alighting || !st.drop || (D(p, st.drop) <= r && (!(st.person || st.tow) || p.kmh < 16))) {
      // הנוסעים יוצאים מהרכב לפני שהצעד נגמר
      if (st.rd && !storyRiders.dropoff(M, s, st, E, dt)) { st.alighting = true; return null; }
      if (st.tow && st.towVid) E.api('vehicles').detachTow(p.vid);
      st.timeLeft = s.time ? s.time - (M.t - st.t0) : null;
      return 'done';
    }
    return null;
  },
  blockers(M, s, st, E) {
    const n = Math.min(4, s.blockers.count || 2);
    const path = E.routePath([st.pick, st.drop]);
    if (!path) return;
    const lens = runLengths(path), L = lens[lens.length - 1];
    for (let k = 0; k < n; k++) {
      const p = pointAlong(path, (L * (k + 1)) / (n + 1));
      // נעמד לרוחב הכביש — חוסם נתיב אחד
      E.spawnNpc(M, s.blockers.car || 'mm_black_suv', { x: p.x + Math.cos(p.heading) * 2, z: p.z + Math.sin(p.heading) * 2, heading: p.heading + Math.PI / 2 }, { driver: 'none' });
    }
  },
  event(M, s, st, E, type, e) {
    // מכה ברכב של השחקן (או ברכב הנגרר) — לא המגע בין הגרר לרכב שהוא גורר, ולא רעד קטן של הכביש
    const mine = e.vid === E.pos().vid || (st.tow && st.towVid && e.vid === st.towVid);
    if (type === 'vehicle:collision' && st.phase === 'drop' && mine && !(st.towVid && (e.otherVid === st.towVid || e.otherVid === E.pos().vid)) && (e.impulse || 4) > (s.fragile ? 3 : 4) && !(e.other === 'terrain' && (e.impulse || 0) < 6)) {
      // מטען עדין / נוסע: מכה של ממש נספרת, רעד של הכביש (terrain) — לא (R5-21: 17 שנ' בכביש ישר הספיקו לכישלון)
      const k = s.fragile ? 1.8 : 1.3;
      st.dmg += ((e.impulse || 4) - (s.fragile ? 2 : 3)) * k;
      if (!st.hit) { st.hit = true; if (s.onDamage) E.say(M, s.onDamage); }
    }
  },
  target(M, s, st, E) {
    if (st.phase === 'pickup') {
      const tp = st.towVid ? E.vehicle(st.towVid) : null;
      if (st.rd && st.rd.spot) return { ...st.pick, x: st.rd.spot.x, z: st.rd.spot.z, radius: Math.min(s.radius || 15, 12) };
      return tp ? { x: tp.x, z: tp.z, radius: 14 } : st.pick && { ...st.pick, radius: s.radius || 15 };
    }
    return st.drop && { ...st.drop, radius: s.radius || 15 };
  },
  objective(M, s, st, E) {
    let o = s.objective;
    if (st.phase === 'pickup' && (st.tow || st.person) && E) {
      const tp = st.towVid ? E.vehicle(st.towVid) : st.rd ? st.rd.spot : st.pick;
      if (tp && D(E.pos(), tp) < 60) o += st.tow ? ' · עצור ליד הרכב — הוא יתחבר לבד' : ' · עצור לידו';
    }
    if (st.phase === 'drop') {
      if (s.time) o += ' · ' + fmtTime(s.time - (M.t - st.t0));
      if (s.maxDamage != null || s.fragile) o += ` · ${st.person ? 'נוחות' : st.tow ? 'הרכב הנגרר' : 'מטען'} ${Math.max(0, Math.round(100 * (1 - st.dmg / (s.maxDamage ?? 75))))}%`; // 0% = הסף לכישלון (קודם נכשלו ב"מטען 30%")
    }
    return o;
  },
  timeLeft(M, s, st) { return st.phase === 'drop' && s.time ? Math.max(0, s.time - (M.t - st.t0)) : null; },
};

// ---------- מירוץ (גם דריפט) ----------
const FAR_START = 1200; // קו זינוק רחוק מזה — G מקפיץ אליו (בלי נסיעה ארוכה ומשעממת)
const RACE_LOST = new Map(); // שלב → כמה פעמים הפסידו בו ברצף (רק מירוצי חובה)
const race = {
  travel(M, s, st, E) {
    if (st.phase !== 'gather' || !st.start) return false;
    // מירוץ סירות והשחקן לא בסירה: לא מקפיצים מכונית לים (דוח ch4-6, m20) — מעלים אותו לסירה של השלב, ורק אז לקו הזינוק
    if (st.boat && !isBoatVid(E, E.pos().vid)) {
      const bv = E.ensureRole(M, s.boat || 'boat_motor', null);
      if (!bv) return false;
      const P = E.api('player');
      if (E.pos().vid) P.exit(true);
      E.api('ui').fade(true, 200);
      P.enter(bv, true);
      E.api('ui').fade(false, 500);
      E.notify('עלית ל' + ((ROLES[s.boat || 'boat_motor'] || {}).name || 'סירה').replace(/^ה/, '') + ' — G שוב לקו הזינוק', { kind: 'ok', urgent: true });
      E.stepChanged(M);
      return true;
    }
    if (D(E.pos(), st.start) <= FAR_START) return false;
    const h = st.start.heading || 0;
    E.travelTo({ x: st.start.x - Math.sin(h) * 30, z: st.start.z + Math.cos(h) * 30, heading: h });
    return true;
  },
  enter(M, s, st, E) {
    const boat = !!s.boat;
    st.boat = boat;
    st.cpR = boat ? 30 : 18;
    st.phase = 'gather';
    st.rivals = [];
    st.place = 1;
    if (s.drift) {
      st.zone = s.drift.zone;
      st.start = { x: st.zone.x, z: st.zone.z, heading: 0 };
      st.score = 0;
      return;
    }
    const c = s.course || E.courseFor(s);
    st.course = c;
    st.start = c ? c.start : E.pos();
    st.cps = c ? c.checkpoints : [];
    st.k = 0;
    // הקו המלא (כל ההקפות), להתקדמות היריבים ולמיקום
    const full = [[st.start.x, st.start.z]];
    for (const cp of st.cps) full.push([cp.x, cp.z]);
    st.full = c && c.path && c.path.length > 2 && !c.loop && (s.laps || 1) === 1 ? c.path : densify(boat ? full : E.alongRoads(full));
    st.lens = runLengths(st.full);
    st.cpS = [];
    let hint = 1;
    for (const cp of st.cps) { const pr = progressOn(st.full, st.lens, cp.x, cp.z, hint, 400); st.cpS.push(pr.s); hint = pr.i; }
    st.pi = 1;
    st.place = 1;
    st.rivals = [];
  },
  tick(M, s, st, E, dt) {
    const p = E.pos();
    if (st.phase === 'gather') {
      // דריפט: מספיק להיכנס לאזור שמסומן; במירוץ — לקו הזינוק
      // נגד השעון (r8-north): הכרטיס נקרא לפני הזינוק ולא מכסה את הדרך — הספירה מתחילה כשסוגרים אותו, ולכל היותר אחרי 9 שניות
      if (s.clock && E.inScene()) return null; // קודם מסיימים את השיחה עם שוקי
      const card = s.clock && E.api('ui');
      if (card && card.briefOpen && card.briefOpen() && (st.read = (st.read || 0) + dt) < 9) return null;
      if (D(p, st.start) <= (s.drift ? Math.max(25, st.zone.radius * 0.8) : 25) && p.vid) { if (card && card.closeBrief) card.closeBrief({ pending: true }); race.setup(M, s, st, E); }
      return null;
    }
    if (st.phase === 'count') {
      st.cd -= dt;
      const n = Math.ceil(st.cd);
      if (n !== st.lastN && n > 0) { st.lastN = n; E.emit('race:count', { n }); }
      for (const r of st.rivals) E.api('vehicles').setControls(r.vid, { brake: 1 });
      if (st.cd <= 0) {
        st.phase = 'run';
        st.t0 = M.t;
        E.emit('race:count', { n: 0 });
        E.api('player').setControlEnabled(true);
        E.emit('race:started', { id: s.raceId || M.id });
        E.stepChanged(M);
      }
      return null;
    }
    const tt = M.t - st.t0;
    st.tNow = tt;
    if (s.drift) {
      // ניקוד דריפט: מהירות הסיבוב × המהירות, כשמחליקים בתוך האזור (עובד גם בלי telemetry.slip)
      const v = E.vehicle(p.vid);
      if (v && st.lastH != null && D(p, st.zone) <= st.zone.radius) {
        let dh = Math.abs(((v.heading - st.lastH + Math.PI * 3) % (Math.PI * 2)) - Math.PI) / dt;
        const tel = E.api('vehicles').telemetry(p.vid);
        const slip = tel && tel.slip ? tel.slip : 0;
        if (Math.abs(v.speed) > 7 && (dh > 0.25 || slip > 0.25)) st.score += (dh + slip * 2) * Math.abs(v.speed) * dt * 40;
      }
      st.lastH = v ? v.heading : null;
      if (st.score >= s.drift.scoreTarget) { st.result = { place: 1, time: tt }; E.emit('race:finished', { id: s.raceId || M.id, place: 1, time: Math.round(tt * 100) / 100 }); return 'done'; }
      if (tt > s.drift.timeLimit) return { fail: 'score' };
      return null;
    }
    // נקודות ביקורת של השחקן
    const cp = st.cps[st.k];
    if (cp && D(p, cp) <= st.cpR) {
      st.k++;
      E.play('checkpoint');
      E.stepChanged(M);
    }
    // התקדמות ומיקום
    const pr = progressOn(st.full, st.lens, p.x, p.z, st.pi, 30);
    st.pi = pr.i;
    const lo = st.k > 0 ? st.cpS[st.k - 1] : 0, hi = st.k < st.cpS.length ? st.cpS[st.k] : st.lens[st.lens.length - 1];
    const ps = Math.max(lo, Math.min(hi, pr.s));
    let ahead = 0;
    for (const r of st.rivals) {
      race.driveRival(M, s, st, E, r, ps, dt);
      if (r.finished != null || r.drv.progress() > ps) ahead++;
    }
    const place = 1 + ahead;
    if (place !== st.place) {
      if (place === 1 && !st.saidLead) { st.saidLead = true; if (s.onLead) E.say(M, s.onLead); }
      if (place > 1 && st.place === 1 && !st.saidBehind && tt > 3) { st.saidBehind = true; if (s.onBehind) E.say(M, s.onBehind); }
      st.place = place;
    }
    if (s.onBridge && !st.saidBridge && (st.bridgeCheck = (st.bridgeCheck || 0) + 1) % 20 === 0) {
      const q = E.env().net.nearest(p.x, p.z, { maxDist: 14 });
      if (q && q.bridge) { st.saidBridge = true; E.say(M, s.onBridge); }
    }
    // חייבים לנצח ומישהו כבר חצה את הקו — נגמר עכשיו ("נסה שוב"), לא אחרי שמסיימים מסלול אבוד
    if (s.mustWin && st.k < st.cps.length && st.rivals.some((r) => r.finished != null)) {
      st.lostT = (st.lostT || 0) + dt;
      if (st.lostT > 1.5) { st.result = { place: 2, time: tt }; E.emit('race:finished', { id: s.raceId || M.id, place: 2, time: Math.round(tt * 100) / 100 }); RACE_LOST.set(s.id, (RACE_LOST.get(s.id) || 0) + 1); return { fail: 'race' }; }
    }
    if (st.k >= st.cps.length) {
      const finishedBefore = st.rivals.filter((r) => r.finished != null).length;
      st.result = { place: finishedBefore + 1, time: tt };
      E.emit('race:finished', { id: s.raceId || M.id, place: st.result.place, time: Math.round(tt * 100) / 100 });
      if (s.mustWin && st.result.place > 1) { RACE_LOST.set(s.id, (RACE_LOST.get(s.id) || 0) + 1); return { fail: 'race' }; }
      RACE_LOST.delete(s.id);
      if (s.timeTarget && tt > s.timeTarget) return { fail: 'slow' };
      return 'done';
    }
    return null;
  },
  setup(M, s, st, E) {
    const V = E.api('vehicles');
    const p = E.pos();
    const h = st.start.heading;
    const fx = Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h);
    // מפנים את קו הזינוק מתנועה; השחקן בשורה הראשונה מימין, היריבים לידו ומאחוריו
    E.api('traffic').clearArea(st.start.x, st.start.z, 45);
    if (!s.drift) E.api('player').teleport(st.start.x + rx * 2.6, st.start.z + rz * 2.6, h); // דריפט: מתחילים איפה שעומדים, בתוך האזור
    const rivals = s.rivals || [];
    rivals.forEach((rv, i) => {
      const row = Math.floor((i + 1) / 2), col = (i + 1) % 2 === 0 ? 1 : -1;
      const pose = { x: st.start.x + rx * 2.6 * col - fx * 9 * row, z: st.start.z + rz * 2.6 * col - fz * 9 * row, heading: h };
      const role = rv.car || rv.boat || 'rival';
      // הצבע של הרכב המוכר (הקופה האדומה של שוקי) — רק יריב כללי מקבל צבע מהרשימה
      const own = (rv.char || role !== 'rival') && ROLES[role] ? ROLES[role].color : null;
      const vid = E.spawnNpc(M, role, pose, { driver: 'ai', color: own != null ? own : rv.char ? undefined : RIVAL_COLORS[i % RIVAL_COLORS.length], ai: { behavior: 'race', route: st.full } });
      if (!vid) return;
      const skill = rv.skill ?? 0.6;
      // הפסידו במירוץ חובה — בניסיון הבא היריב איטי ב-7% (עד שלוש פעמים): הסיפור לא נעצר על מירוץ
      const base = (st.boat ? 13 + skill * 10 : 21 + skill * 20) * (s.mustWin ? 1 - 0.07 * Math.min(3, RACE_LOST.get(s.id) || 0) : 1);
      st.rivals.push({ vid, skill, base, drv: createDriver(st.full, { speed: base }), finished: null, label: rv.label || (rv.char ? E.charName(rv.char) : 'יריב'), own: !E.isTrafficAi(vid) });
    });
    if (st.rivals.length) for (const r of st.rivals) V.setControls(r.vid, { brake: 1 });
    E.api('player').setControlEnabled(false);
    if (p.vid) V.setControls(p.vid, { brake: 1 });
    st.phase = 'count';
    st.cd = 3;
    st.lastN = 0;
    if (s.say && !st.saidStart) st.saidStart = true;
    E.stepChanged(M);
  },
  driveRival(M, s, st, E, r, ps, dt) {
    const v = E.vehicle(r.vid);
    if (!v) return;
    if (r.finished != null) { if (r.own) E.api('vehicles').setControls(r.vid, { brake: 1 }); return; }
    if (!r.own) {
      // התנועה נוהגת — רק מעדכנים התקדמות
      r.drv.control(v, dt, 0);
    } else {
      // "גומייה": יריב רחוק מדי קדימה מאט מעט, ומאחור — מאיץ (המירוץ נשאר צמוד)
      const gap = r.drv.progress() - ps;
      // בסירה המהירות של השחקן בגלים היא כ-15 מ'/שנ' (vmax 21): יריב שמוביל ב-90 מ' ונוסע 15.5 לא נתפס אף פעם, ולכן שם הוא מאט יותר.
      // הסף: מתי היריב מאט. סף קבוע של 25 מ' לפנים היה משאיר אותו תמיד 25 מ' לפנים, גם בקו הסיום. במירוץ חובה הסף יורד
      // בשליש האחרון עד קצת מאחורי השחקן, ומי שכבר הפסיד — כך לכל האורך: המירוץ צמוד, ומי שנוהג נקי עוקף
      const lost = s.mustWin ? RACE_LOST.get(s.id) || 0 : 0, total = st.lens[st.lens.length - 1] || 1;
      const late = Math.max(0, Math.min(1, (ps / total - 0.6) / 0.2)), edge = lost ? -14 : 25 - 39 * late;
      // מי שכבר הפסיד ואיבד רגע בפנייה האחרונה: יריב שמוביל ב-40 מ' חייב להיות איטי בבירור מ-14 מ'/שנ', אחרת לא מדביקים אותו עד הקו
      const k = st.boat && s.mustWin && gap > edge ? (gap > 150 ? 0.6 : gap > 70 ? (lost ? 0.62 : 0.7) : lost && gap > 15 ? 0.68 : 0.8)
        // נהג טוב פתח 200 מ' ולא היה מירוץ: בניסיון הראשון היריב מדביק (ובסוף נשאר קצת מאחור)
        : st.boat && s.mustWin && !lost && gap < (late < 1 ? -15 : -35) ? (gap < -90 ? 1.5 : gap < -45 ? 1.35 : 1.2)
        : gap > 220 ? 0.75 : gap > 90 ? 0.86 : lost && gap > edge ? 0.88 : gap > 40 ? 0.95 : gap < -220 ? 1.18 : gap < -90 ? 1.07 : 1;
      const out = r.drv.control(v, dt, r.base * k);
      E.api('vehicles').setControls(r.vid, out.controls);
      if (out.teleport) E.api('vehicles').teleport(r.vid, out.teleport);
    }
    if (r.drv.state.done) r.finished = M.t - st.t0;
  },
  event() {},
  target(M, s, st) {
    if (st.phase !== 'run') return st.start ? { x: st.start.x, z: st.start.z, radius: 25, label: 'קו הזינוק' } : null;
    if (s.drift) return { x: st.zone.x, z: st.zone.z, radius: st.zone.radius };
    const cp = st.cps[st.k];
    return cp ? { x: cp.x, z: cp.z, radius: st.cpR, checkpoint: true, built: cp.built } : null;
  },
  next(M, s, st) { return st.phase === 'run' && st.cps ? st.cps[st.k + 1] || null : null; },
  objective(M, s, st, E) {
    if (st.phase === 'gather') return (st.start && D(E.pos(), st.start) > FAR_START ? 'G — קפיצה לקו הזינוק · ' : 'סע לקו הזינוק — ') + s.objective;
    // (מירוץ סירות כשהשחקן ביבשה — ה-gate של המנוע מראה "היכנס לדולפין"; G מעלה לסירה)
    if (st.phase === 'count') return s.objective;
    if (s.drift) return `החלק בסיבובים (Space) בתוך האזור · ${Math.round(st.score)} / ${s.drift.scoreTarget} · ${fmtTime(s.drift.timeLimit - (st.tNow || 0))}`;
    const n = st.rivals.length + 1;
    let o = s.objective + ` · נקודה ${Math.min(st.k + 1, st.cps.length)}/${st.cps.length}`;
    if (st.rivals.length) o += ` · מקום ${st.place}/${n}`;
    if (s.timeTarget) o += ` · ${fmtTime(s.timeTarget - (st.tNow || 0))}`;
    if (s.clock) o += ` · ${fmtTime(Math.floor(st.tNow || 0))}` + (s.clock.best != null ? ` · שיא ${fmtTime(s.clock.best)}` : ` · זהב עד ${fmtTime(s.clock.medals[0])}`); // נגד השעון (ראלי היער, r8-north)
    return o;
  },
  exit(M, s, st, E) { E.api('player').setControlEnabled(true); },
};

function isBoatVid(E, vid) {
  if (!vid) return false;
  const V = E.api('vehicles'), v = V.get(vid), sp = v && V.spec ? V.spec(v.type) : null;
  return !!(sp && sp.kind === 'boat');
}

function densify(pts, step = 25) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(L / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

// ---------- מרדף ----------
const chase = {
  enter(M, s, st, E) {
    st.mode = s.mode || 'escape';
    if (st.mode === 'escape') {
      if (s.stars) E.api('police').setWanted(s.stars, 'mission:' + M.id);
      if (s.until === 'reach') st.tg = E.place(s.poi, s.vehicleKind === 'boat' ? 'water' : 'road');
      st.level = E.api('police').wanted() || 0;
      if (s.target && (s.target.boat || s.target.car)) {
        const p = E.pos();
        const role = s.target.boat || s.target.car;
        const behind = { x: p.x - Math.sin(p.heading) * 60, z: p.z + Math.cos(p.heading) * 60, heading: p.heading };
        st.chaser = E.spawnNpc(M, role, s.vehicleKind === 'boat' ? E.place(behind, 'water') : E.shoulder(behind, 0), { driver: 'ai', ai: { behavior: 'follow' } });
      }
      return;
    }
    // pursue: המטרה בורחת לאורך מסלול
    const t = s.target || {};
    const role = t.car || t.boat || 'grey_sedan';
    let path = null;
    if (t.route && t.route.length) path = (buildPath(t.route, E.env()) || {}).path;
    if (!path || path.length < 2) {
      const from = E.place(t.spawnNear || E.pos(), 'road');
      path = E.fleePath(from, t.flee === 'alleys');
    }
    st.path = path;
    // הנמלט מתחיל לפחות 60 מ' לפני השחקן ("נסה שוב" הניח את השחקן 3 מ' ממנו)
    const p0 = E.pos(), lim = polyLength(path) / 3;
    let s0 = 0;
    while (s0 < lim && D(p0, pointAlong(path, s0)) < 60) s0 += 8;
    const q0 = pointAlong(path, s0);
    const sp = { x: q0.x, z: q0.z, heading: pointAlong(path, s0 + 1).heading };
    st.vid = E.spawnNpc(M, role, sp, { driver: 'ai', ai: { behavior: 'flee', route: path } });
    st.drv = createDriver(path, { speed: 19, startS: s0 });
    st.close = 0;
    st.far = 0;
    // המטרה מחכה במקום עד שהשחקן מתקרב (startDist, ברירת מחדל 150 מ') — כמו st.go במעקב; "רחוק מדי" נספר רק אחרי היציאה
    st.go = false;
    st.goT = 0;
  },
  tick(M, s, st, E, dt) {
    const p = E.pos();
    if (st.busted) return { fail: 'busted' };
    if (st.mode === 'escape') {
      if (st.chaser) chase.driveChaser(M, s, st, E, dt);
      if (s.until === 'reach') return st.tg && D(p, st.tg) <= (s.radius || 30) ? 'done' : null;
      return st.escaped || (M.stepT > 1 && (E.api('police').wanted() || 0) === 0) ? 'done' : null;
    }
    const v = E.vehicle(st.vid);
    if (!v) { st.vid = E.spawnNpc(M, (s.target || {}).car || 'grey_sedan', st.drv.poseAt(st.drv.progress() + 10), { driver: 'ai' }); return null; }
    const d = D(p, v);
    // מחכה גם לסוף השיחה של הפתיח, אלא אם השחקן כבר דוהר (קודם מי שהקשיב — איבד אותו)
    if (!st.go && d < (s.startDist || 150) && (!E.busy(M) || p.kmh > 25)) { st.go = true; E.stepChanged(M); }
    if (st.go) st.goT += dt;
    if (!st.go) E.api('vehicles').setControls(st.vid, { brake: 1, handbrake: 1 });
    else if (!st.stopped) {
      // המטרה מאטה כשהשחקן רחוק (המרדף נשאר מעניין), ממהרת כשהוא קרוב
      // rubber-band (STUCK #5): השחקן מאחור/תקוע — האפור כמעט עוצר ומחכה לו
      const want = d > 220 ? 6 : d > 150 ? 9 : d > 90 ? 13 : d < 40 ? 20 : 16;
      if (!E.isTrafficAi(st.vid)) {
        const out = st.drv.control(v, dt, want);
        E.api('vehicles').setControls(st.vid, out.controls);
        if (out.teleport && (d > 30 || out.jam > 1)) E.api('vehicles').teleport(st.vid, out.teleport);
      } else st.drv.control(v, dt, 0);
    } else E.api('vehicles').setControls(st.vid, { brake: 1, handbrake: 1 });
    if (!st.go) return null;
    if (d < 13) st.close += dt;
    else st.close = Math.max(0, st.close - dt * 0.3);
    if (st.close > 3 || st.hits >= 2 || (st.drv.state.done && d < 25)) { st.stopped = true; return 'done'; }
    const maxD = s.maxDistance || 250;
    if (!st.saidFar && d > maxD * 0.65 && st.goT > 6) { st.saidFar = true; if (s.onFar) E.say(M, s.onFar); }
    if (st.goT > 10 && d > maxD) st.far += dt;
    else st.far = 0;
    if (st.far > 4) return { fail: 'lost' };
    return null;
  },
  driveChaser(M, s, st, E, dt) {
    const v = E.vehicle(st.chaser);
    if (!v || E.isTrafficAi(st.chaser)) return;
    const p = E.pos();
    st.rt = (st.rt || 0) - dt;
    if (st.rt <= 0 || !st.cdrv) { st.rt = 1.5; st.cdrv = createDriver([[v.x, v.z], [p.x, p.z]], { speed: 18 }); }
    const out = st.cdrv.control(v, dt, D(v, p) < 25 ? 8 : 20);
    E.api('vehicles').setControls(st.chaser, out.controls);
  },
  event(M, s, st, E, type, e) {
    // נתפסת — כישלון ("נסה שוב" מנקודת הביקורת); ברחת — הצלחה בשלב "לברוח"
    if (type === 'police:busted') st.busted = true;
    if (type === 'police:escaped' && st.mode === 'escape' && M.stepT > 1) st.escaped = true;
    if (type === 'police:wanted' && st.mode === 'escape') {
      if (e.level > e.prev && !st.up && M.stepT > 1) { st.up = true; if (s.onStarUp) E.say(M, s.onStarUp); }
      if (e.level < e.prev && e.level > 0 && !st.down) { st.down = true; if (s.onStarDown) E.say(M, s.onStarDown); }
    }
    if (type === 'vehicle:collision' && st.vid && e.vid === E.pos().vid && e.otherVid === st.vid) st.hits = (st.hits || 0) + 1;
  },
  target(M, s, st, E) {
    if (st.mode === 'escape') return st.tg ? { ...st.tg, radius: s.radius || 30 } : null;
    const v = E.vehicle(st.vid);
    return v ? { x: v.x, z: v.z, radius: 13, label: (ROLES[(s.target || {}).car] || {}).name || '' } : null;
  },
  objective(M, s, st, E) {
    if (st.mode === 'escape' && s.until !== 'reach') return s.objective + ' · ' + '★'.repeat(E.api('police').wanted() || 0);
    if (st.mode === 'pursue' && st.vid) { const v = E.vehicle(st.vid); if (v) return s.objective + ` · ${Math.round(D(E.pos(), v))} מ'` + (st.go ? '' : ' · סע אליו — המרדף מתחיל כשתתקרב'); }
    return s.objective;
  },
};

// ---------- מעקב ----------
const follow = {
  enter(M, s, st, E) {
    const t = s.target || {};
    const b = buildPath(t.route || [], E.env());
    st.path = b && b.path.length > 1 ? b.path : E.fleePath(E.place(E.pos(), 'road'), false);
    // המטרה מתחילה קצת לפני השחקן (לא עליו)
    const p0 = E.pos();
    const s0 = Math.hypot(p0.x - st.path[0][0], p0.z - st.path[0][1]) < 60 ? Math.min(70, polyLength(st.path) / 4) : 0;
    const q = pointAlong(st.path, s0);
    const sp = { x: q.x, z: q.z, heading: pointAlong(st.path, s0 + 1).heading };
    st.vid = E.spawnNpc(M, t.car || 'mm_truck', sp, { driver: 'ai', ai: { behavior: 'cruise', route: st.path } });
    st.drv = createDriver(st.path, { speed: s.lesson ? 17 : 12, startS: s0 });
    st.total = polyLength(st.path);
    st.close = 0;
    st.far = 0;
    st.go = false;
    // sayAt: שורות לפי ההתקדמות — כשהשחקן מגיע למקום (near, ברדיוס r) או לחלק מהמסלול (at: 0–1). השיעור של שוקי (m27)
    st.sayAt = (s.sayAt || []).map((x) => ({ ...x, pt: x.near ? E.place(x.near, 'road') : null, said: false }));
  },
  tick(M, s, st, E, dt) {
    const p = E.pos();
    const v = E.vehicle(st.vid);
    if (!v) { const q = st.drv.poseAt(st.drv.progress()); st.vid = E.spawnNpc(M, (s.target || {}).car || 'mm_truck', q, { driver: 'ai' }); return null; }
    const d = D(p, v);
    const minD = s.minDist || 0, maxD = s.maxDist || 160;
    // המעקב מתחיל רק כשהשחקן מגיע אל המטרה (גם בהמשך משימה, אחרי "נסה שוב" או אחרי שעזב): עד אז היא חונה ומחכה,
    // המטרה על המסך מכוונת אליה, ואין שום כישלון (באג של הבעלים ב-m17: "מצפה שאעקוב מ-2 ק"מ")
    if (!st.go && d < Math.min(110, maxD * 0.8)) { st.go = true; E.stepChanged(M); }
    if (st.go) st.goT = (st.goT || 0) + dt;
    let want = st.go ? (s.lesson ? 17 : 12) : 0;
    if (s.lesson && d > maxD * 0.75) want = d > maxD ? 0 : 6; // השיעור: שוקי מחכה
    if (!E.isTrafficAi(st.vid)) {
      const out = st.drv.control(v, dt, want);
      E.api('vehicles').setControls(st.vid, out.controls);
      if (out.teleport && (d > 20 || out.jam > 1)) E.api('vehicles').teleport(st.vid, out.teleport);
    } else st.drv.control(v, dt, 0);
    if (!st.mid && st.drv.progress() > st.total / 2) { st.mid = true; if (s.onMid) E.say(M, s.onMid); }
    for (const x of st.sayAt) {
      if (x.said) continue;
      const hit = x.pt ? D(p, x.pt) <= (x.r || 80) : Number.isFinite(x.at) && st.drv.progress() >= x.at * st.total;
      if (hit) { x.said = true; E.say(M, x.say); break; }
    }
    if (st.drv.state.done) return d < maxD + 30 ? 'done' : null;
    if (!st.go || st.goT < 6) return null;
    if (minD > 0 && d < minD) {
      if (!st.saidClose) { st.saidClose = true; if (s.onTooClose) E.say(M, s.onTooClose); }
      st.close += dt;
      if (!s.lesson && st.close > (s.detectTime || 4)) return { fail: 'spotted' };
    } else st.close = Math.max(0, st.close - dt * 0.5);
    if (d > maxD) {
      if (!st.saidFar) { st.saidFar = true; if (s.onTooFar) E.say(M, s.onTooFar); }
      st.far += dt;
      if (!s.lesson && st.far > 6) return { fail: 'lost' };
    } else st.far = 0;
    return null;
  },
  target(M, s, st, E) {
    const v = E.vehicle(st.vid);
    if (v && !st.go) return { x: v.x, z: v.z, radius: 25, label: (ROLES[(s.target || {}).car] || {}).name || '' };
    return v ? { x: v.x, z: v.z, radius: s.minDist || 10, label: (ROLES[(s.target || {}).car] || {}).name || '', min: s.minDist || 0, max: s.maxDist || 160 } : null;
  },
  objective(M, s, st, E) {
    const v = E.vehicle(st.vid);
    if (!v) return s.objective;
    const d = Math.round(D(E.pos(), v));
    if (!st.go) return `סע אל ${(ROLES[(s.target || {}).car] || {}).name || 'המטרה'} — המעקב מתחיל כשתתקרב · ${d} מ'`;
    const warn = s.minDist && d < s.minDist ? ' · קרוב מדי!' : d > (s.maxDist || 160) ? ' · רחוק מדי!' : '';
    return `${s.objective} · ${d} מ'${warn}`;
  },
};

// ---------- איסוף ----------
const collect = {
  enter(M, s, st, E) {
    const mode = s.onFoot ? 'foot' : s.winch ? 'water' : 'road';
    st.items = (s.items || []).map((it, i) => {
      const src = it.poi || (Number.isFinite(it.x) ? it : null);
      const q = E.place(src, mode) || E.pos();
      return { id: it.id || 'item' + i, label: it.label || (src && src.label) || '', say: it.say, x: q.x, z: q.z, got: false, hold: 0 };
    });
  },
  tick(M, s, st, E, dt) {
    const p = E.pos();
    const r = s.onFoot ? 4.5 : s.winch ? 25 : 9;
    for (const it of st.items) {
      if (it.got) continue;
      if (D(p, it) > r) { it.hold = 0; continue; }
      if (s.winch) {
        // הכננת: עומדים מעל המקום כמה שניות
        it.hold += dt;
        if (it.hold < 4) { st.winching = it; continue; }
      }
      it.got = true;
      st.winching = null;
      const left = st.items.filter((x) => !x.got).length;
      if (it.say) E.say(M, it.say);
      E.notify(`נמצא: ${it.label || 'פריט'}${st.items.length > 1 ? ` (${st.items.length - left}/${st.items.length})` : ''}`, { kind: 'ok' });
      E.play('pickup');
    }
    if (s.time && (st._act || 0) > s.time) return { fail: 'time' };
    return st.items.every((x) => x.got) ? 'done' : null;
  },
  target(M, s, st, E) {
    const p = E.pos();
    let best = null, bd = Infinity;
    for (const it of st.items) if (!it.got) { const d = D(p, it); if (d < bd) { bd = d; best = it; } }
    return best ? { x: best.x, z: best.z, radius: s.onFoot ? 4.5 : 9, label: best.label } : null;
  },
  extra(M, s, st) { return st.items.filter((x) => !x.got).map((x) => ({ x: x.x, z: x.z, label: x.label })); },
  objective(M, s, st) {
    let o = s.objective;
    if (st.items.length > 1) o += ` · ${st.items.filter((x) => x.got).length}/${st.items.length}`;
    if (st.winching) o += ` · מוריד את הוו… ${Math.max(0, Math.ceil(4 - st.winching.hold))}`;
    return o;
  },
};

// ---------- קפיצה ----------
// דרישת המהירות לפי הרכב (CH3-F-01): לא יותר מ-45% מהמהירות המרבית שלו (מעוגל ל-5), ולא יותר ממה שבנתונים
export function jumpNeed(E, minSpeed, vid0) {
  const want = minSpeed || 0;
  const vid = vid0 !== undefined ? vid0 : E.pos().vid;
  if (!want || !vid) return want;
  try {
    const V = E.api('vehicles');
    const v = V.get(vid);
    const sp = v && V.spec ? V.spec(v.type) : null;
    const vmax = sp && Number(sp.vmax);
    if (vmax > 0) return Math.min(want, Math.max(40, Math.round((vmax * 3.6 * 0.45) / 5) * 5));
  } catch { /* */ }
  return want;
}
// מד מהירות-יעד בגישה לרמפה: ▰▰▰▱▱ 59/85 קמ"ש
export function speedGauge(kmh, need) {
  const n = 8, k = Math.max(0, Math.min(n, Math.round((kmh / Math.max(1, need)) * n)));
  return `${'▰'.repeat(k)}${'▱'.repeat(n - k)} ${Math.round(kmh)}/${need} קמ"ש${kmh >= need ? ' ✓' : ''}`;
}
// טיסה אמיתית (vehicle:airborne/landed, או גובה הגוף מעל הקרקע) — ראו jump.js. בלי ויתור על המהירות.
const stunt = {
  enter(M, s, st, E) {
    const ramp = E.rampFor(M, s);
    st.ramp = ramp;
    st.land = s.landAt ? E.place(s.landAt, 'road') : null;
    st.landR = (s.landAt && s.landAt.radius) || 40;
    st.jw = createJumpWatch(E);
    // נקודת התנופה: ישר מול הרמפה, בכיוון החץ (מ-stunts.json, או 130 מ' לפני הרמפה). G מעביר לשם — בקשת הבעלים: "לא מבין מה לעשות שם"
    // הרמפה של הסיפור עובדת בשני הכיוונים (רוב השחקנים מגיעים מהצומת שבצד השני). נקודת התנופה — על הכביש עצמו,
    // 90–130 מ' מהרמפה, בצד שהגישה בו נוחה יותר (גבוה יותר = פחות עלייה), והרכב מכוון ישר לרמפה
    const h = ramp.heading || 0, fx = Math.sin(h), fz = -Math.cos(h);
    const W = E.api('world');
    let run = null;
    // רמפה חד-כיוונית (m14: הסלעים מאחוריה) — נקודת התנופה רק מהצד של הגישה
    for (const sgn of ramp.oneWay ? [1] : [1, -1]) {
      for (const back of [110, 100, 120, 90, 130]) {
        const x = ramp.x - fx * back * sgn, z = ramp.z - fz * back * sgn;
        const q = W && W.nearestRoad ? W.nearestRoad(x, z, 12) : null;
        if (!q || q.dist >= 8) continue;
        const y = W.heightAt ? W.heightAt(q.x, q.z) || 0 : 0;
        if (!run || y > run.y + 2) run = { x: q.x, z: q.z, y };
        break;
      }
    }
    if (!run) run = ramp.approach && Number.isFinite(ramp.approach.x) ? { x: ramp.approach.x, z: ramp.approach.z } : { x: ramp.x - fx * 110, z: ramp.z - fz * 110 };
    run.heading = Math.atan2(ramp.x - run.x, -(ramp.z - run.z));
    st.run = run;
    st.ramp = { ...ramp, both: !ramp.oneWay, pad: run.heading }; // pad — כיוון החצים על הכביש (markers3d)
  },
  // המהירות הנדרשת בשלב: לפי הרכב (jumpNeed), פחות הקלה של 5 קמ"ש אחרי כל ניסיון איטי (עד 20) — אף אחד לא נתקע כאן
  need(E, s, st) { return Math.max(st.lowNeed || 40, jumpNeed(E, s.minSpeed) - (st.relax || 0)); },
  travel(M, s, st, E) {
    if (!st.run) return false;
    // מכונית קלה מחכה בנקודת התנופה (ch3_jump.js, אחרי שני ניסיונות): G מחליף אליה, והרכב הכבד חונה בצד במקומה
    const p = E.pos(), L = st.light && p.vid !== st.light ? E.vehicle(st.light) : null;
    if (L && p.vid) {
      const V = E.api('vehicles'), P = E.api('player'), old = p.vid, side = { x: L.x, z: L.z, heading: L.heading };
      P.exit(); V.teleport(old, side); V.teleport(L.id, { x: st.run.x, z: st.run.z, heading: st.run.heading }); P.enter(L.id);
      E.notify(`מכונית קלה. גז מלא, ניטרו ב-Shift, ישר לאמצע הרמפה — צריך ${stunt.need(E, s, st)} קמ"ש`, { kind: 'ok', urgent: true, ms: 5000 });
      return true;
    }
    if (D(p, st.run) < 25) return false;
    // רכב מושבת בנקודת התנופה לא זז, והמסך אומר "גז מלא" — שבתאי מתקן אותו בדרך
    { const v = p.vid && E.vehicle(p.vid); if (v && (Number(v.damage) || 0) >= 0.8) E.api('vehicles').repair(p.vid); }
    E.travelTo({ x: st.run.x, z: st.run.z, heading: st.run.heading });
    E.notify(`מול הרמפה. גז מלא, ניטרו ב-Shift, ישר לאמצע הרמפה — צריך ${stunt.need(E, s, st)} קמ"ש`, { kind: 'ok', urgent: true, ms: 5000 });
    return true;
  },
  judge(M, s, st, E, r) {
    if (!r || Math.hypot(r.x0 - st.ramp.x, r.z0 - st.ramp.z) > 45) return;
    const need = stunt.need(E, s, st);
    if (r.wrong) { E.notify('עוברים על הרמפה לאורך הכביש, ישר דרך האמצע — לא מהצד. G — לנקודת התנופה מולה', { kind: 'warn', urgent: true, ms: 5000 }); return; }
    if (r.slow) {
      E.notify(`מהר יותר! צריך ${need} קמ"ש (היית ב-${Math.round(r.kmh)}) — G לנקודת התנופה, ונסה שוב`, { kind: 'warn', urgent: true });
      st.slowN = (st.slowN || 0) + 1;
      if ((st.relax || 0) < 20 && r.kmh > need * 0.6 && need > (st.lowNeed || 40)) { st.relax = (st.relax || 0) + 5; E.notify(`שבתאי חישב שוב: מספיק ${stunt.need(E, s, st)} קמ"ש`, { kind: 'ok', urgent: true }); }
      return;
    }
    const fast = r.kmh >= need;
    let far;
    if (r.virtual) far = true; // אין רמפה פיזית: המרחק נגזר מהמהירות, והמהירות כבר נבדקה
    else if (st.land) {
      // הנקודה שבה הרכב נחת (במדומה — לפי כיוון הרמפה והמרחק המחושב)
      const p = E.pos();
      far = Math.hypot(p.x - st.land.x, p.z - st.land.z) <= st.landR || (s.minDist && r.distance >= s.minDist);
    } else far = (r.distance || 0) >= (s.minDist || 0);
    if (fast && far) st.ok = true;
    else if (r.soft) return; // קפיצונת מקרית — לא נחשבת ניסיון
    else if (!st.failed) { st.failed = true; if (s.failSay) E.say(M, s.failSay); else E.notify(fast ? 'קפיצה קצרה מדי — עוד מהירות' : `מהר יותר: צריך ${need} קמ"ש`); }
    else E.notify(fast ? 'קפיצה קצרה מדי' : `מהר יותר: צריך ${need} קמ"ש`);
  },
  tick(M, s, st, E, dt) {
    if (st.ok) return 'done';
    // STUCK #6: בקול "מאה ועשרים" — אבל הדרישה לפי הרכב שלך. פעם אחת, כשמתקרבים לרמפה ברכב
    if (!st.saidNeed && E.pos().vid && st.ramp && D(E.pos(), st.ramp) < 400) {
      st.saidNeed = true;
      const nd = stunt.need(E, s, st);
      const vs = s.voiceSpeed || s.minSpeed;
      if (vs && nd < vs) E.notify(`שבתאי חישב מחדש לרכב שלך: מספיק ${nd} קמ"ש (ה-${vs} היה למכונית מירוץ)`, { kind: 'ok', urgent: true, ms: 5000 });
    }
    stunt.judge(M, s, st, E, st.jw.tick(dt || 1 / 60, E.pos(), st.ramp, stunt.need(E, s, st)));
    return null;
  },
  event(M, s, st, E, type, e) {
    if (type === 'vehicle:airborne' || type === 'vehicle:landed') stunt.judge(M, s, st, E, st.jw.event(type, e, E.pos()));
  },
  target(M, s, st) { return st.ramp ? { x: st.ramp.x, z: st.ramp.z, radius: 8, label: 'הרמפה', heading: st.ramp.heading } : null; },
  objective(M, s, st, E) {
    if (st.obj) return st.obj; // תוספת של פרק קובעת טקסט קצר (מכונה 66)
    const p = E.pos();
    const g = st.run && D(p, st.run) >= 25 ? ' · G — לנקודת התנופה מול הרמפה' : ' · גז מלא ישר לאמצע הרמפה';
    return (st.ramp && D(p, st.ramp) < 350 ? `${s.objective} · ${speedGauge(p.kmh, stunt.need(E, s, st))}` : s.objective) + g;
  },
};

// ---------- סירה ----------
const boat_to = {
  enter(M, s, st, E) {
    st.tg = E.place(s.poi, 'water');
    if (s.waves === 'storm') E.weather('storm');
  },
  tick(M, s, st, E) {
    const p = E.pos();
    if (s.maxDamage != null && p.vid) {
      const v = E.vehicle(p.vid);
      if (v && v.damage * 100 > s.maxDamage) return { fail: 'damage' };
    }
    return !st.tg || D(p, st.tg) <= (s.radius || 30) ? 'done' : null;
  },
  event(M, s, st, E, type, e) {
    if (type === 'vehicle:collision' && e.vid === E.pos().vid && !st.hit) { st.hit = true; if (s.onDamage) E.say(M, s.onDamage); }
  },
  target(M, s, st) { return st.tg ? { ...st.tg, radius: s.radius || 30 } : null; },
};

// ---------- המתנה ----------
const wait_time = {
  enter(M, s, st, E) {
    st.at = s.at ? E.place(s.at, 'road') : null;
    st.phase = st.at ? 'go' : 'wait';
    st.w = 0;
    if (st.phase === 'wait') wait_time.begin(M, s, st, E);
  },
  begin(M, s, st, E) {
    st.phase = 'wait';
    if (s.say && !st.said) { st.said = true; E.say(M, s.say); }
    if (s.cinematic) E.cinematic(s.cinematic);
    if (s.minigame) E.api('player').setControlEnabled(false);
    E.stepChanged(M);
  },
  tick(M, s, st, E, dt) {
    if (st.phase === 'go') {
      if (D(E.pos(), st.at) <= (s.radius || 18)) wait_time.begin(M, s, st, E);
      return null;
    }
    st.w += dt;
    if (s.seconds) {
      const fin = st.w >= s.seconds && !(s.say && E.busy(M));
      // ההתקנה במוסך (m08): הרכב של השחקן מקבל באמת את השדרוג (מנוע ובלמים רמה 1, לא מוריד רמה קיימת)
      if (fin && s.minigame === 'install' && !st.installed) {
        st.installed = true;
        // installTo: השדרוג נכנס לרכב של התפקיד (מכונית המירוץ ב-m27), לא לרכב שהשחקן הגיע בו
        const vid = s.installTo ? E.ensureRole(M, s.installTo, st.at || E.pos()) : E.pos().vid, V = E.api('vehicles');
        if (vid && V.setUpgrades) {
          const cur = (E.api('economy').upgrades && E.api('economy').upgrades()) || {};
          V.setUpgrades(vid, { engine: Math.max(1, cur.engine || 0), brakes: Math.max(1, cur.brakes || 0) });
          E.notify('השדרוג הותקן: מנוע ובלמים');
        }
      }
      return fin ? 'done' : null;
    }
    if (s.until) {
      if (E.isPhase(s.until)) return 'done';
      // לא מחכים לנצח: אחרי דקה — מקדמים את השעון
      if (st.w > 60) { E.setTimeOfDay(s.until); return 'done'; }
    }
    return null;
  },
  skip(M, s, st, E) {
    if (st.phase !== 'wait') return false;
    if (s.until) E.setTimeOfDay(s.until);
    st.w = 1e9;
    return true;
  },
  target(M, s, st) { return st.phase === 'go' && st.at ? { ...st.at, radius: s.radius || 18 } : null; },
  objective(M, s, st) {
    if (st.phase === 'go') return s.objective;
    if (s.seconds) return `${s.objective} · ${Math.max(0, Math.ceil(s.seconds - st.w))}`;
    return s.skippable ? `${s.objective} · G — לדלג` : s.objective;
  },
  exit(M, s, st, E) { if (s.minigame) E.api('player').setControlEnabled(true); },
};

// ---------- טריגרים כלליים (צורת register, PLAN.md 12.8) ----------
const manual = { enter() {}, tick: (M, s, st) => (st.fired ? 'done' : null), target: () => null, manual(M, s, st, E, name) { if (name === s.trigger || name === s.name) { st.fired = true; return true; } return false; } };
const timer = { enter() {}, tick: (M, s) => (M.stepT >= (s.seconds || 0) ? 'done' : null), target: () => null };
const speed = { enter() {}, tick: (M, s, st, E) => (E.pos().kmh >= (s.minKmh || s.kmh || 0) ? 'done' : null), target: () => null };
const money = { enter() {}, tick: (M, s, st, E) => ((E.api('economy').money() || 0) >= (s.amount || 0) ? 'done' : null), target: () => null };
const wanted = {
  enter() {},
  tick(M, s, st, E) {
    const w = E.api('police').wanted() || 0;
    return (s.cmp === '<=' ? w <= s.level : w >= (s.level || 1)) ? 'done' : null;
  },
  target: () => null,
};
const event = {
  enter() {},
  tick: (M, s, st) => (st.fired ? 'done' : null),
  target: () => null,
  event(M, s, st, E, type, e) {
    if (type !== s.event) return;
    const m = s.match || {};
    if (Object.keys(m).every((k) => e && e[k] === m[k])) st.fired = true;
  },
  events: (s) => [s.event],
};
const voice = {
  enter() {},
  tick: (M, s, st) => (st.fired ? 'done' : null),
  target: () => null,
  event(M, s, st, E, type, e) {
    if (type === 'audio:voice-start' && e.lineId === s.lineId) st.vid = e.id;
    if (type === 'audio:voice-end' && st.vid && e.id === st.vid) st.fired = true;
  },
};
const landed = {
  enter() {},
  tick: (M, s, st) => (st.fired ? 'done' : null),
  target: () => null,
  event(M, s, st, E, type, e) { if (type === 'vehicle:landed' && e.vid === E.pos().vid && (e.distance || 0) >= (s.minDist || 0)) st.fired = true; },
};
const enter = {
  enter() {},
  tick: (M, s, st, E) => {
    const p = E.pos();
    if (!p.vid) return null;
    const v = E.vehicle(p.vid);
    return !s.vehicleType || (v && v.type === s.vehicleType) ? 'done' : null;
  },
  target: () => null,
};

const BASE = withChapters({ drive_to: withCompanion(drive_to), talk: withHandoff(talk), deliver: withTaxi(withRealDeliver(deliver)), inspect, install, race, chase, follow, collect: withRealCollect(collect), stunt, boat_to, wait_time, manual, timer, speed, money, wanted, event, voice, landed, enter, ...DELIVERY_HANDLERS, tow, ambulance, ground, port, ...KIT_HANDLERS, scene, show });
export const HANDLERS = Object.fromEntries(Object.entries(BASE).map(([k, h]) => [k, withStage(h)])); // הבמות של פרקים 5–6 — מבחוץ
export const STORY_TYPES = ['drive_to', 'deliver', 'race', 'chase', 'follow', 'collect', 'stunt', 'boat_to', 'talk', 'wait_time', 'inspect', 'install', 'scene', 'show', ...KIT_TYPES, ...Object.keys(CHAPTER_HANDLERS)];
