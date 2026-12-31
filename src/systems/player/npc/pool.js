// דמויות שנבנות מראש (r4-stall-warp): בניית דמות אחת היא 25–60 מ"ש (פי 4 במחשב חלש), וקודם היא קרתה בתוך הפריים שבו המשימה,
// העבודה או השיחה התחילה. כאן: מי שיודע שדמות עומדת להופיע מבקש אותה מראש (כשהמשימה מתחילה, כשמתקרבים לדלת), והיא נבנית
// בפריים משלה — דמות אחת בכל פעם, עם פריימים פנויים ביניהן. לא תלוי באיך buildNpc עובד בפנים (רשתות, מפת פנים בקנבס…).
//   prebuildNpc(look, lods)  — להכין;  npcReady(look, lods) — מוכנה (או שאין למה לחכות);
//   takeNpc(look, lods)      — הדמות המוכנה, ואם אין — דמות עם שלד בלבד, שהגוף שלה מגיע מה-Worker (b.bare עד אז);  await npcSoon(look, lods) — בפריים משלה, ואז היא
// דמות שנלקחה שייכת למי שלקח (dispose שלו). מה שלא נלקח — עד KEEP דמויות, והישנה משתחררת. בבדיקות דטרמיניסטיות — הכול מיד.
import { buildNpc } from './build.js';
import { nextFrame } from '../../../core/interior_loader.js';
import { offload } from '../../../core/interior_offload.js';

const KEEP = 6, GAP = 3; // GAP — פריימים בין דמות לדמות
const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const SYNC = Q.has('test') && !Q.has('budget') && !Q.has('realidle');
const list = []; // { key, look, lods, b, res, held } — held: מישהו כבר מחכה לה (npcSoon)
let pumping = false;
export const poolStats = { built: 0, sync: 0, late: 0, worst: 0 };

const keyOf = (look, lods) => lods.join() + JSON.stringify(look);
const free = (key) => list.find((e) => e.key === key && !e.held);

async function pump() {
  if (pumping) return;
  pumping = true;
  try {
    for (;;) {
      const e = list.find((x) => !x.b && !x.bad);
      if (!e) break;
      for (let i = 0; i < GAP; i++) await nextFrame();
      if (!list.includes(e) || e.b) continue; // בינתיים נלקחה / ויתרו עליה
      // הרשתות ופיקסלי הפנים — ב-Worker; כאן נשארים השלד והחומר (1–2 מ"ש)
      let all = null; try { all = await offload('npc.all', { look: e.look, lods: e.lods }); } catch { /* נבנה כאן */ }
      if (!list.includes(e) || e.b) continue;
      const t0 = performance.now();
      try { e.b = buildNpc(e.look, { lods: e.lods, ...all }); poolStats.built++; } catch (err) { e.bad = err || true; console.warn('[דמויות] בנייה מראש', err && err.message); list.splice(list.indexOf(e), 1); }
      poolStats.worst = Math.max(poolStats.worst, Math.round(performance.now() - t0));
      for (const r of e.res.splice(0)) r();
      const idle = list.filter((x) => x.b && !x.held);
      for (let i = 0; i < idle.length - KEEP; i++) { list.splice(list.indexOf(idle[i]), 1); idle[i].b.dispose(); }
    }
  } finally { pumping = false; }
}
function add(look, lods, held) {
  const e = { key: keyOf(look, lods), look, lods, b: null, bad: null, res: [], held };
  list.push(e); pump();
  return e;
}
export function prebuildNpc(look, lods = [0, 1]) { if (!SYNC && look && !free(keyOf(look, lods))) add(look, lods, false); }
export const npcSync = SYNC;
export function npcReady(look, lods = [0, 1]) { if (SYNC || !look) return true; const e = free(keyOf(look, lods)); return !e || !!e.b; }
export function takeNpc(look, lods = [0, 1]) {
  const e = SYNC ? null : free(keyOf(look, lods));
  if (e) { list.splice(list.indexOf(e), 1); if (e.b) return e.b; }
  if (SYNC) { poolStats.sync++; return buildNpc(look, { lods }); }
  // r8-smooth: אף אחד לא הכין אותה (150–260 מ"ש בתחילת משימה, במעבד איטי פי 4). השלד מיד, והגוף מה-Worker — כמה פריימים אחר כך
  const b = buildNpc(look, { lods, late: true }); poolStats.late++;
  offload('npc.all', { look, lods }).then((all) => b.fill(all)).catch((err) => console.warn('[דמויות] הגוף לא הגיע', err && err.message));
  return b;
}
export async function npcSoon(look, lods = [0, 1]) {
  if (SYNC) return buildNpc(look, { lods });
  const e = free(keyOf(look, lods)) || add(look, lods, true);
  e.held = true;
  if (!e.b) await new Promise((r) => e.res.push(r));
  const i = list.indexOf(e); if (i >= 0) list.splice(i, 1);
  if (!e.b) throw e.bad;
  return e.b;
}
