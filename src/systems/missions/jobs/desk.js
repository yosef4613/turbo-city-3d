// "לוח העבודות" (r5-careers): מה שמשותף לכל הקריירות —
//   · המקומות בעולם שבהם מתחילים כל קריירה חדשה (ui.addPlace — "F — תחנת האוטובוסים"), חוץ מהטלפון;
//   · משימה מיוחדת לכל דרגה 2–5 (074v_econ econSpecialFor / econArm / econOnPay): מקבלים אותה בצוות טורבו, והעבודה הבאה במקצוע
//     בלי אף פגיעה משלמת פי 2. לא נקייה — היא נשארת פתוחה. בדרגה 5 — תג זהב;
//   · תוספת 10% למי שעבר מבחן רישוי במקצוע הוותיק שלו (licenses/index.js PRO_BONUS).
import { PRO_BONUS } from '../licenses/index.js';

const ECON = { races: 'racing' };
// יעקב, מנהל המשמרת, על המדרכה של שער הנמל (jobs/port.js)
const PORT_DESK = { id: 'port', name: 'משמרת בנמל', depot: { x: 1400, z: 2792.1, r: 8, name: 'משמרת בנמל', sub: 'יעקב: הובלה, ספירה, מלגזה או מנוף' } };
export function createDesk(ctx, eng, lic, careers) {
  let S = { arm: {}, sp: {} }; // arm: job → דרגה שהמשימה המיוחדת שלה פתוחה · sp: job → {דרגה: 1}
  let hits = 0, t = 0;
  const econ = () => ctx.api('economy');
  const ui = () => ctx.api('ui');
  const jobOf = (id) => ((econ().jobs && econ().jobs()) || []).find((j) => j.id === (ECON[id] || id)) || null;
  const say = (text, kind) => { try { ui().toast(text, { kind: kind || 'ok', ms: 5000 }); } catch { /* */ } };

  // הדרגה הנמוכה ביותר שעוד לא עשו את המשימה המיוחדת שלה (0 — אין)
  function specialRank(id) {
    const j = jobOf(id);
    if (!j || id === 'races' || id === 'photo') return 0;
    for (let r = 2; r <= j.rank; r++) if (!(S.sp[id] || {})[r]) return r;
    return 0;
  }
  function reason(id) {
    const c = careers.find((x) => x.id === id);
    if (c && c.lic && !lic.owned(c.lic)) return `נדרש רישיון ${lic.nameOf(c.lic)} — מרכז הרישוי`;
    return null;
  }
  function start(id) {
    const a = eng().api;
    if (a.active()) { say('קודם לסיים את המשימה הפעילה', 'warn'); return false; }
    const why = reason(id);
    if (why) { say(why, 'warn'); return false; }
    return a.startJob(id);
  }

  ctx.on('job:started', () => { hits = 0; });
  ctx.on('vehicle:collision', (e) => { if (e && e.vid && e.vid === ctx.api('player').vehicle() && (e.impulse == null || (e.speed || 9) > 2)) hits++; });
  ctx.on('job:completed', (e) => {
    if (!e || !e.job || !(e.pay > 0)) return;
    const l = lic.forJob(e.job);
    if (l && lic.owned(l.id)) { const b = Math.round((e.pay * PRO_BONUS) / 10) * 10; if (b > 0) econ().add(b, `job:${e.job}:license`); }
    const r = S.arm[e.job];
    if (!r) return;
    if (hits) { say('המשימה המיוחדת דורשת עבודה בלי פגיעה — היא נשארת פתוחה', 'warn'); return; }
    delete S.arm[e.job];
    (S.sp[e.job] || (S.sp[e.job] = {}))[r] = 1;
    econ().add(e.pay, `job:${e.job}:special`);
    say(`משימה מיוחדת · דרגה ${r} — בלי פגיעה, פי 2 בשכר${r === 5 ? ' · תג זהב!' : ''}`);
    ctx.emit('job:special', { job: e.job, rank: r, pay: e.pay });
  });

  // ---------- המקומות ----------
  const placed = new Set();
  function places() {
    if (!ui().addPlace) return;
    for (const c of [...careers, PORT_DESK]) {
      const on = eng().api.jobs().some((j) => j.id === c.id && (j.career ? j.open : j.available));
      if (!on || placed.has(c.id)) continue;
      const d = typeof c.depot === 'function' ? c.depot(ctx) : c.depot;
      if (!d || !Number.isFinite(d.x)) continue;
      placed.add(c.id);
      ui().addPlace({ id: 'career:' + c.id, name: d.name || c.name, sub: d.sub || 'להתחיל משמרת', x: d.x, z: d.z, r: d.r || 14, when: () => !eng().api.active(), open: () => start(c.id) });
      // (r9-depots) נקודת התחלה נוספת לאותה עבודה: חניון האוטובוסים, חניון המשאיות
      for (const [i, a] of (c.also || []).entries()) ui().addPlace({ id: `career:${c.id}:${i + 2}`, name: a.name || c.name, sub: a.sub || 'להתחיל משמרת', x: a.x, z: a.z, r: a.r || 12, when: () => !eng().api.active(), open: () => start(c.id) });
    }
  }

  return {
    special: (id) => ({ rank: specialRank(id), armed: S.arm[id] || 0, gold: !!(S.sp[id] || {})[5] }),
    arm(id) {
      const r = specialRank(id);
      if (!r || S.arm[id]) return false;
      S.arm[id] = r;
      say('קיבלת את המשימה המיוחדת — העבודה הבאה במקצוע, בלי אף פגיעה, משלמת פי 2');
      return true;
    },
    reason, start,
    update(dt) { t -= dt; if (t <= 0) { t = 2; places(); } for (const c of careers) if (c.world) c.world(ctx, dt); },
    save: () => JSON.parse(JSON.stringify(S)),
    load(s) { S = { arm: {}, sp: {}, ...(s || {}) }; },
  };
}
