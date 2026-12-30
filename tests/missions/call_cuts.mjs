#!/usr/bin/env node
// (הבעלים, 30.12) שיחת טלפון לא נפסקת בלי סיבה שהשחקן מבין: מקרה לכל מה שיכול לקרות באמצע שיחה.
// בכל מקרה: אף משפט לא נחתך, כל השורות נשמעות (כל אחת פעם אחת), והמשימה לא מחכה לשיחה. יציאה מהרכב — call_out.mjs; תזמון בלי דפדפן — travel_node.mjs.
// שימוש: node tests/missions/call_cuts.mjs --dist=<בנייה> [--only=arrive,step,phone,map,indoors,swap,boat,bump,crash,police,side]
import { openB } from './breaker/lib.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const only = opt('only', '').split(',').filter(Boolean);
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const CASES = {
  arrive: 'הגיעו ליעד באמצע השיחה', step: 'השלב התחלף באמצע', phone: 'פתחו את הטלפון', map: 'פתחו את המפה', indoors: 'נכנסו לבניין',
  swap: 'החליפו רכב', boat: 'עלו לסירה', bump: 'מכה קלה', crash: 'מכה חזקה', police: 'ניידת התחילה לרדוף', side: 'התחילו משימת צד',
};
const h = await openB({ dist: opt('dist', 'dist'), fast: false }); // משפטים באורך האמיתי שלהם
try {
  for (const k of Object.keys(CASES)) {
    if (only.length && !only.includes(k)) continue;
    const r = await h.ev(async (k) => {
      const { M, P, V, T } = B, A = (id) => T.api(id), wait = B.wait;
      const [mid, from] = k === 'step' ? ['m25', 2] : ['m21', 0]; // m21.s1: ארבע שורות · m25.s3: שלוש
      await B.begin(mid, from); if (!from && M.active() && !/s1$/.test(M.active().stepId)) { M.abort(true); M.start(mid, { force: true, from: 0 }); T.step(40); }
      if (!P.vehicle()) B.car('hatch');
      const def = M.active(); let seq = (T.events(1)[0] || { seq: 0 }).seq; const log = [];
      const tick = () => { for (const e of T.events(200)) if (e.seq > seq) { seq = e.seq; if (/^audio:voice-(start|end)$/.test(e.type) && (e.payload.channel || 'dialog') !== 'radio') log.push({ t: e.type.slice(12), at: T.state().tick, ...e.payload }); } };
      const run = async (n) => { for (let i = 0; i < n; i++) { T.step(4); tick(); if (i % 5 === 0) await wait(4); } };
      const cur = () => (M.speaking && M.speaking()) || null;
      for (let i = 0; i < 1200 && !(cur() && cur().kind === 'call'); i++) await run(1);
      if (!(cur() && cur().kind === 'call')) return { why: 'השיחה לא התחילה', a: M.active() && M.active().objective };
      await run(10); tick();
      const first = cur().id, all = M.active().stepId === 'm25.s3' ? ['m25.12', 'm25.13', 'm25.14'] : ['m21.03', 'm21.04', 'm21.05', 'm21.06'], sid = def.stepId; let note = '';
      if (k === 'arrive' || k === 'step') {
        const a = M.active(), v = P.vehicle(); V.teleport(v, { x: a.target.x, z: a.target.z, heading: 0 });
        for (let i = 0; i < 120 && M.active() && M.active().stepId === sid; i++) await run(4);
        note = 'שלב ' + sid + ' → ' + (M.active() && M.active().stepId);
        if (k === 'arrive') { for (let i = 0; i < 20 && P.vehicle(); i++) { P.exit(); await run(4); } }
      } else if (k === 'phone') { A('ui').openPhone(); await run(150); note = 'פתוח: ' + A('ui').isOpen(); T.input.tap('phone'); }
      else if (k === 'map') { T.input.tap('map'); await run(150); note = 'פתוח: ' + A('ui').isOpen(); T.input.tap('map'); }
      else if (k === 'indoors') { for (let i = 0; i < 20 && P.vehicle(); i++) { P.exit(); await run(4); } const RM = A('city').rooms(); RM.enter('cityhall', { force: true }); for (let i = 0; i < 300 && !RM.inside(); i++) { await run(1); await wait(20); } note = 'בפנים: ' + (RM.inside() || false); }
      else if (k === 'swap') { P.exit(); await run(40); note = 'רכב: ' + B.car('sedan'); }
      else if (k === 'boat') { for (let i = 0; i < 20 && P.vehicle(); i++) { P.exit(); await run(4); } const p = { x: 855, z: 1191 }; const b = V.spawn('motorboat', { ...p, heading: 0 }, { driver: 'none' }); P.teleport(p.x + 1, p.z, 0); P.enter(b); await run(60); note = 'רכב: ' + (P.vehicle() && V.get(P.vehicle()).type); }
      else if (k === 'bump') { T.emit('vehicle:collision', { vid: P.vehicle(), other: 'building', impulse: 4 }); }
      else if (k === 'crash') { T.emit('vehicle:collision', { vid: P.vehicle(), other: 'building', impulse: 20 }); }
      else if (k === 'police') { T.emit('police:wanted', { level: 1, prev: 0 }); await run(20); }
      else if (k === 'side') { const s = M.list().find((m) => m.kind === 'side'); note = (s && s.id) + ' ' + M.start(s.id, { force: true }); }
      // עד השורה האחרונה של השיחה, או 25 שניות בלי מילה (הפסקה בין שורות היא עד 6), או שמישהו אחר סיים לדבר
      const done = () => { const s = log.filter((e) => e.t === 'start'), l = s.at(-1); return l && (l.lineId === all.at(-1) || (!all.includes(l.lineId) && l.seen)) && log.some((e) => e.t === 'end' && e.id === l.id); };
      for (const e of log) if (e.t === 'start' && !all.includes(e.lineId)) e.old = true;
      for (let i = 0, quiet = 0; i < 1200 && quiet < 95; i++) { await run(4); for (const e of log) if (e.t === 'start' && !e.old) e.seen = true; if (done()) break; quiet = cur() ? 0 : quiet + 1; }
      const st = log.filter((e) => e.t === 'start' && !e.old).map((e) => e.lineId), cuts = log.filter((e) => e.t === 'end' && e.cut).map((e) => e.why + ':' + e.left);
      return { note, first, all, st, cuts, wanted: (A('police').wanted || (() => null))() };
    }, k);
    if (r.why) { ok(`${CASES[k]}: ${r.why}`, false, JSON.stringify(r)); continue; }
    const rest = r.all.slice(r.all.indexOf(r.first) + 1) /* הראשונה כבר נשמעת כשהמדידה מתחילה */, heard = rest.every((x) => r.st.includes(x)), last = r.st.at(-1);
    const other = !r.all.includes(last), info = `${r.note} · ${r.first} | ${r.st.filter((x) => x !== r.first).join(' ')}${r.cuts.length ? ' · נחתך: ' + r.cuts : ''}`;
    if (k === 'crash') { ok(`${CASES[k]}: השיחה חוזרת ונשמעת עד הסוף`, heard, info); continue; }
    ok(`${CASES[k]}: אף משפט לא נחתך`, !r.cuts.length, info);
    // מי שצריך לדבר מיד (השלב הבא, משימה אחרת) בא אחרי המשפט הנוכחי; אחרת — השיחה נשמעת עד הסוף
    ok(`${CASES[k]}: ${heard ? 'השיחה נשמעה עד הסוף' : 'אחרי המשפט מדבר מישהו אחר'}`, (heard || (other && ['arrive', 'step', 'side'].includes(k))) && new Set(r.st).size === r.st.length, heard ? '' : last);
  }
} finally { await h.close(); }
process.exit(bad ? 1 : 0);
