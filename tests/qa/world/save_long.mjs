// משחק ארוך בחלקים: כל הרצה — דפדפן אחד, ~18 דקות זמן משחק (או עד ‎--sec שניות אמיתיות), שמתחיל מהשמירה של החלק הקודם.
// node tests/qa/world/save_long.mjs <קובץ מצב.json> <מספר חלק> [‎--sec=85]
// מחליף פעילויות (נסיעה, ברגל, מרדף, מונית, משלוח, גרר, משימה, בית, מוסך, סירה, שמירה וטעינה) ומודד אחרי כל סיבוב:
// שגיאות, רכבים, מאזינים, גאומטריות, טקסטורות, אובייקטים בסצנה, צמתי DOM, ערימת JS (אחרי GC).
import fs from 'node:fs';
import { start } from './lib.mjs';
const [file, partS] = process.argv.slice(2);
const part = Number(partS) || 0, SEC = Number((process.argv.find((a) => a.startsWith('--sec=')) || '').slice(6)) || 85;
const src = fs.readFileSync(new URL('../../save/scenes.js', import.meta.url), 'utf8');
const g = await start({ query: 'persist&nosave', view: [320, 180] });
const store = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
if (store) { await g.ev((s) => { for (const [k, v] of Object.entries(s)) localStorage[k] = v; }, store); await g.page.close(); g.page = null; }
await g.open('persist').catch(async () => {});
await g.page.addScriptTag({ content: src });
const cdp = await g.page.context().newCDPSession(g.page);
const measure = async () => {
  await cdp.send('HeapProfiler.collectGarbage');
  const heap = Math.round((await cdp.send('Runtime.getHeapUsage')).usedSize / 1e5) / 10; // performance.memory מעוגל — לא מתאים לזליגה
  return g.ev((heap) => {
    const T = __TC3D, R = T.api('render'), i = R.renderer().info; let n = 0; R.scene().traverse(() => n++);
    return { t: Math.round(T.state().t), heap, geo: i.memory.geometries, tex: i.memory.textures, prog: i.programs.length, obj: n, veh: T.api('vehicles').list().length, dom: document.querySelectorAll('*').length, lis: Object.values(T.listeners()).reduce((a, b) => a + b, 0), mk: T.api('ui').markers().length, idle: T.idle().pending, msg: T.state().ui.messages, money: T.api('economy').money() };
  }, heap);
};
// הציור עצמו (SwiftShader) רק אחת ל-90 פריימים — הקוד של הפריים רץ תמיד. כך דקה אמיתית = כמה וכמה דקות משחק
await g.ev(() => { const r = __TC3D.api('render').renderer(), f = r.render.bind(r); let k = 0; r.render = (...a) => { if (k++ % 90 === 0) f(...a); }; });
// "נהג": גז לאורך הכביש, עם ניווט לכיוון הכביש הקרוב
await g.ev(() => {
  const { T, A } = __S;
  __S.auto = (secs) => {
    const P = A('player'), W = A('world'), up = T.input;
    for (let s = 0; s < secs * 6; s++) {
      const p = P.position(); let steer = 0;
      if (P.vehicle()) { const q = W.nearestRoad(p.x + Math.sin(p.heading) * 18, p.z - Math.cos(p.heading) * 18, 80); if (q) { let h = Math.atan2(q.x - p.x, -(q.z - p.z)); const d = Math.atan2(Math.sin(h - p.heading), Math.cos(h - p.heading)); steer = d > 0.06 ? 1 : d < -0.06 ? -1 : 0; } } else if (s % 40 < 8) steer = 1;
      up.clear(); if ((p.kmh || 0) < 60) up.hold('up'); if (steer) up.hold(steer > 0 ? 'right' : 'left');
      T.stepOnly(10);
    }
    up.clear();
  };
});
const acts = [
  ['drive', () => { __S.toCar(['sedan', 'sport', 'suv', 'motorbike'][Math.floor(__S.n % 4)], A0()); __S.auto(120); function A0() { const p = __S.A('world').pois(); return p[__S.n * 7 % p.length]; } }],
  ['foot', () => { __S.toFoot(); __S.auto(60); }],
  ['chase', () => { __S.scenes.chase(); __S.auto(90); __S.A('police').clear(); }],
  ['taxi', async () => { await __S.scenes.taxi(); __S.auto(90); __S.A('missions').abort(); }],
  ['delivery', async () => { await __S.scenes.delivery(); __S.auto(90); __S.A('missions').complete(); }],
  ['tow', async () => { await __S.scenes.tow(); __S.auto(60); __S.A('missions').complete(); }],
  ['story', async () => { const M = __S.A('missions'), id = 'm' + String(1 + __S.n % 30).padStart(2, '0'); if (M.start(id, { force: true })) { for (let k = 0; k < 6 && M.active(); k++) { __S.auto(15); M.advance(); } M.active() && M.complete(); } __S.auto(20); }],
  ['ambulance', async () => { await __S.scenes.ambulance(); __S.auto(60); __S.A('missions').fail('time'); __S.steps(200); }],
  ['home', async () => { if (!(await __S.scenes.home())) { const w = __S.where(); console.error('הבית לא נפתח ' + JSON.stringify([w, __TC3D.state().home])); return; } __S.auto(20); __S.A('home').exit(); }],
  ['boat', () => { __S.scenes.boat(); __S.auto(60); }],
  ['saveload', () => { __TC3D.save('auto'); __S.auto(5); __TC3D.load('auto'); __S.steps(60); }],
];
const t0 = Date.now(), rows = [await measure()];
console.log('חלק', part, 'התחלה', JSON.stringify(rows[0]));
let n = part * 5;
while ((Date.now() - t0) / 1000 < SEC) {
  const [name, fn] = acts[n % acts.length];
  await g.ev((k) => { __S.n = k; }, n);
  const a = Date.now();
  try { await g.ev(fn); } catch (e) { console.log('חריגה', name, e.message.slice(0, 300)); }
  const m = await measure(); rows.push(m);
  const w = await g.ev(() => __S.where());
  console.log(name.padEnd(9), ((Date.now() - a) / 1000).toFixed(1) + 's', JSON.stringify(m), w.dy > 3 || w.dy < -1 || !w.ctl ? 'חשוד ' + JSON.stringify(w) : '');
  n++;
}
const er = await g.ev(() => __TC3D.errors());
console.log('שגיאות', JSON.stringify(er).slice(0, 1500), g.errors.slice(0, 6).join(' | ').slice(0, 800));
fs.writeFileSync(file, JSON.stringify(await g.ev(() => { __TC3D.save('auto'); return { ...localStorage }; })));
await g.end();
