// מנוע סיפורי הצד: אילו סיפורים פתוחים, איך הם פוגשים את השחקן ברחוב, השהיה והמשך, והסימנים שנשארים בעולם.
// הסיפור עצמו רץ כמשימה רגילה (engine.js): שלבים, סצנות, פעולות, נקודות ביניים ושמירה. המבנה של קובץ: data/story/side/README.md.
//
// איך סיפור מתחיל (start.hook) — בלי תפריט:
//   · דמות (char) שעומדת ב-at, מנופפת וקוראת ליוסף (shout) כשהוא עובר; ניגשים אליה ברגל — והסיפור מתחיל. G — גם מהרכב
//   · חפץ (prop) שמונח ב-at וזוהר קצת; ניגשים — ומתחיל
//   · בלי hook — רק הסימון במפה והטלפון ("צוות טורבו")
// סיפור שמשהים (G פעמיים, או משימה אחרת) — המקום בסיפור נשמר, והסמן עובר לשלב שבו עצרו. כמה סיפורים יכולים להיות פתוחים יחד.
import { condOk } from './cond.js';
import { createSideWorld, fixedSpot, hasMark } from './world.js';
import { makeProp } from '../actions/props.js';
import { here } from '../actions/kit.js';
import { REAL as K } from '../actions/real.js';

export const OPEN_MAX = 2; // כמה סיפורי צד מסומנים יחד במפה (engine.js: בנוסף לעבודות)
const SHOW = 80, HIDE = 110, MEET = 2.9;

export function createSideStories(E, defs, h) {
  // h: { isDone(id), resumeAt(id) → אינדקס | null, active() → {id,index}|null, calm() → '' | סיבה, start(id), talking(), tod() }
  const world = createSideWorld(E, defs, { active: h.active, talking: h.talking });
  let shown = null; // { id, char?, prop?, pt, waveT, shouted, armed }
  let t = 0, acc = 0;
  const spots = new Map(); // id → המקום של ההתחלה

  const hoursOk = (d) => { const q = d.start.hours; if (!q) return true; const x = h.tod(); return q[0] <= q[1] ? x >= q[0] && x < q[1] : x >= q[0] || x < q[1]; };
  let ready = false; // הקוד של הסיפורים נטען (lazy.js)
  const open = (d) => ready && !h.isDone(d.id) && (d.start.after || []).every((a) => h.isDone(a)) && condOk(d.start.if) && (h.resumeAt(d.id) != null || (hoursOk(d) && !(h.eve && h.eve()))); // ערב שבת או חג: אחריהם
  const startSpot = (d) => { if (!spots.has(d.id)) spots.set(d.id, fixedSpot(E, d.start.at)); return spots.get(d.id); };
  // המקום של שלב: שם ממשיכים סיפור שהושהה
  // שלב בתוך מבנה — הדלת שלו; שלב בלי מקום — המקום האחרון שלפניו (שם עצרו), לא של השלב הבא
  const placeOfStep = (s) => {
    if (s.type === 'room') { try { const RM = E.api('city').rooms(), q = RM && RM.door(s.room, s.door); return q ? { x: q.x, z: q.z } : null; } catch { return null; } }
    return s.near || s.at || s.poi || (s.options && s.options[0].at) || null;
  };
  const stepAt = (d, i) => {
    if (d.steps[i] && d.steps[i].type === 'deliver') return d.steps[i].pickup;
    for (let k = Math.min(i, d.steps.length - 1); k >= 0; k--) { const s = d.steps[k]; if (k < i && !condOk(s.if)) continue; const a = k < i && s.type === 'deliver' ? s.dropoff : placeOfStep(s); if (a) return a; }
    return d.start.at;
  };

  function offers(max = OPEN_MAX) {
    const p = E.pos(), out = [];
    for (const d of defs) {
      if (!open(d)) continue;
      const i = h.resumeAt(d.id), at = i != null ? stepAt(d, i) : d.start.at, q = typeof at === 'string' ? E.place(at, 'road') : at;
      if (!q || !Number.isFinite(q.x)) continue;
      out.push({ d, at, resume: i != null, dist: Math.hypot(q.x - p.x, q.z - p.z) - (i != null ? 5000 : d.start.feast ? 4000 : 0) }); // מה שכבר התחילו — קודם, ואחריו משימת החג של עכשיו
    }
    out.sort((a, b) => a.dist - b.dist);
    // מי שעומדים מולו לא נעלם מהרשימה כשסיפור אחר מתקרב
    return out.slice(0, max).map((o) => ({ id: o.d.id, kind: 'side', at: o.at, resume: o.resume, def: () => o.d }));
  }

  function hide() {
    const s = shown;
    shown = null;
    if (!s) return;
    if (s.char && s.mine) { const N = K.npcOf(E); if (N && !(N.conversing && N.conversing())) N.despawn(s.char); }
    if (s.prop) { const R = E.api('render'); if (R && R.remove) R.remove(s.prop.group); s.prop.dispose(); }
  }
  function show(d) {
    const pt = startSpot(d), k = d.start.hook;
    if (!pt || !k) return;
    if (k.char) {
      const N = K.npcOf(E), look = N && N.lookOf(k.char);
      if (!look) return;
      const had = N.get(k.char);
      if (!had && !N.spawn(k.char, { x: pt.x, y: pt.room ? pt.y : undefined, z: pt.z, heading: pt.h, look })) return;
      shown = { id: d.id, d, char: k.char, mine: !had, pt, waveT: 0, armed: true };
    } else if (k.prop) {
      const p = makeProp(k.prop.kind || 'parcel', { ...k.prop, ...K.propOpts(k.prop) });
      p.group.position.set(pt.x, pt.y + (k.up || 0), pt.z); p.group.rotation.set(0, -pt.h + Math.PI, 0);
      const R = E.api('render'); if (R && R.add) R.add(p.group);
      shown = { id: d.id, d, prop: p, pt, waveT: 0, armed: true };
    }
    // נטענו או קפצו ממש לתוך המקום — לא מתחילים עד שמתרחקים קצת וחוזרים
    if (shown && Math.hypot(here(E).x - pt.x, here(E).z - pt.z) < MEET + 1) shown.armed = false;
  }
  function nearestHook(p, skip) {
    let best = null, bd = SHOW;
    for (const d of defs) {
      if (d.id === skip || !d.start.hook || !open(d) || h.resumeAt(d.id) != null) continue;
      const q = startSpot(d); if (!q) continue;
      const x = Math.hypot(p.x - q.x, p.z - q.z);
      if (x < bd) { bd = x; best = d; }
    }
    return best && { d: best, dist: bd };
  }
  function hookTick(dt) {
    const p = here(E), busy = h.active();
    if (shown) {
      const s = shown, d = Math.hypot(p.x - s.pt.x, p.z - s.pt.z);
      if (busy) { if (busy.id === s.id) { s.mine = false; if (s.char) { const N = K.npcOf(E); if (N) N.wave(s.char, false); } if (s.prop) hide(); shown = null; } else if (d > 25) hide(); return; } // הסיפור שלה התחיל — הדמות עוברת לשלב
      if (d > HIDE || !open(s.d) || h.resumeAt(s.id) != null) { hide(); return; }
      // שתי דמויות קרובות זו לזו (השוק): אם השחקן כבר הרבה יותר קרוב לשנייה — עוברים אליה
      if (d > 20 && (s.look = (s.look || 0) - dt) <= 0) { s.look = 0.5; const n = nearestHook(p, s.id); if (n && n.dist < d - 6 && !h.talking()) { hide(); show(n.d); return; } }
      if (d > MEET + 3) s.armed = true;
      const N = s.char ? K.npcOf(E) : null, calm = !h.calm() && !h.talking();
      if (s.char && N) {
        const g = N.get(s.char);
        if (!g) { shown = null; return; }
        if (d < 30) N.lookAt(s.char, p.x, p.y + 1.6, p.z);
        if ((s.waveT -= dt) <= 0 && d < 45 && d > 4) { s.waveT = 6; N.wave(s.char, true); s.waveOff = 2.2; }
        if (s.waveOff > 0 && (s.waveOff -= dt) <= 0) N.wave(s.char, false);
        const k = s.d.start.hook, r = p.vid ? 24 : 15;
        if (k.shout && !s.shouted && calm && d < r && (!p.vid || p.kmh < 40)) { s.shouted = true; E.sayRaw('ss-hook', { kind: 'scene', lines: [].concat(k.shout) }); }
      } else if (s.prop) s.prop.glow(0.35 + 0.35 * Math.sin(t * 3));
      if (s.armed && calm && !p.vid && d < MEET && Math.abs(p.y - s.pt.y) < 2.5) { s.armed = false; h.start(s.id); }
      return;
    }
    if (busy) return;
    const near = nearestHook(p); const best = near && near.d;
    if (best) show(best);
  }

  return {
    defs, offers, world, setReady() { ready = true; }, isReady: () => ready, hasMark,
    isOpen: (id) => { const d = defs.find((x) => x.id === id); return !!d && open(d); },
    tick(dt) {
      t += dt;
      if (!ready) return;
      world.tick(dt);
      if ((acc += dt) < (shown ? 0.1 : 0.4)) return;
      const s = acc; acc = 0;
      hookTick(s);
    },
    reset() { hide(); world.reset(); spots.clear(); },
    // לבדיקות
    spot: (id) => { const d = defs.find((x) => x.id === id); return d ? startSpot(d) : null; }, mark: (k) => world.spot(k),
    state: () => ({ hook: shown ? { id: shown.id, char: shown.char || null, x: shown.pt.x, z: shown.pt.z, shouted: !!shown.shouted } : null, open: defs.filter(open).map((d) => d.id), world: world.list() }),
  };
}

// הפרס של הסיפור לפי מה שהשחקן בחר: rewards: [{ if, money, unlock }] — הראשון שמתקיים; אחרת reward
export function rewardOf(def) {
  const r = (def.rewards || []).find((x) => condOk(x.if));
  return r ? { ...(def.reward || {}), ...r, if: undefined } : { ...(def.reward || {}) };
}
