// שלבים לסיפורי החווה, האגם וספינת הרשת (r9-trawler, מכונה 182; נטען לבד כמו כל sidestories/act_*.js):
//   farm_work — {kind: 'plow'|'sow'|'water'|'harvest', plots: [מזהים, לפי עדיפות], crop?, seeds?, by?: 'tractor', count?}: מחכה לעבודה אמיתית בחווה
//               (farm:done / farm:harvested). בוחר חלקה שבאמת מחכה לעבודה הזאת, ולא נוגע בגידול של השחקן. אין כזאת — ממשיכים.
//   trawl_trip — הפלגה אחת בספינת הרשת (fishing:trawl) · trawl_sell — מכירה בשוק הדגים של הנמל (fishing:trawl-sold)
// חפצים: scarecrow, foldchair, crabsign, breadcart.
import * as THREE from 'three';
import { registerProps, canvasTex, text, plane } from '../actions/props.js';
import { maker, vmat } from './barn_build.js';
import { TRAWL_BERTH, NETPIER, NETMARKET } from '../../../shared/trawl.js';

const NAME = { plow: 'לחרוש', sow: 'לזרוע', water: 'להשקות', harvest: 'לקצור' }, NEXT = { plow: 'sow', sow: 'water' };
const farm = (E) => E.api('farm');
function pick(s, E) { const F = farm(E); if (!F || !F.plots) return null; const L = F.plots(), ok = (p) => p.need === s.kind && (!s.crop || s.kind !== 'sow' || (F.plot(p.id).choices || []).includes(s.crop)) && !(s.by === 'tractor' && p.gh); return (s.plots || []).map((id) => L.find((p) => p.id === id)).find((p) => p && ok(p)) || L.find((p) => ok(p) && (s.kind === 'harvest' || p.kind === 'beds') && !p.gh) || L.find(ok) || null; }
// הזרעים והשדות הבשלים: פעם אחת, כשהחווה כבר נטענה (גם אחרי טעינת שמירה)
function supply(s, st, E) { const F = farm(E), I = !st.gave && F && F.info && F.info(); if (!I || !(I.crops || []).length) return; st.gave = true; if (s.seeds && s.crop && !((I.seeds || {})[s.crop] > 0)) F.giveSeeds(s.crop, s.seeds); if (s.ripe) F.ripen(s.ripe); }
const farm_work = {
  events: () => ['farm:done', 'farm:harvested'],
  enter(M, s, st, E) { const F = farm(E); st.n = 0; st.done = false; st.gave = false; supply(s, st, E); const p = pick(s, E); st.plot = p ? p.id : null; },
  tick(M, s, st, E) { if (st.done) return 'done'; supply(s, st, E); if (!st.gave) return null; const F = farm(E), p = st.plot && F && F.plot(st.plot); if (!p || (p.need !== s.kind && !p.op)) { const q = pick(s, E); if (q) { st.plot = q.id; E.stepChanged(M); } else if (!p || p.need === NEXT[s.kind] || p.phase === 'growing' || s.kind === 'harvest') return 'done'; } return null; },
  event(M, s, st, E, type, e) { if (!e || (type === 'farm:harvested' ? 'harvest' : e.kind) !== s.kind || e.plot === 'A6-APPLE') return; st.n++; if (st.n >= (s.count || 1)) st.done = true; else st.plot = null; E.stepChanged(M); },
  target(M, s, st, E) { const p = st.plot && farm(E) && farm(E).plot(st.plot); return p ? { x: p.x, z: p.z, radius: 6, label: p.name } : null; },
  objective(M, s, st) { return (s.count || 1) > 1 ? `${s.objective} (${st.n}/${s.count})` : s.objective; },
  help(M, s) { return s.kind === 'sow' ? 'ליד השלט של החלקה: F, ובוחרים מה לזרוע' : s.by === 'tractor' ? 'עולים על הטרקטור שבחצר, מחברים את הכלי המתאים ונוסעים על השדה. אפשר גם ביד: F ליד השלט' : `ליד השלט של החלקה: F — ${NAME[s.kind]}. עומדים במקום עד הסוף`; },
};
const T = (E) => { const F = E.api('fishing'); return F && F.trawl ? F.trawl() : null; };
const PIER = { x: NETPIER.x, z: TRAWL_BERTH.z + 0.5, radius: 5, label: 'הכבש של "אורות הים"' };
const trawl_trip = {
  events: () => ['fishing:trawl'], enter(M, s, st) { st.done = false; },
  tick: (M, s, st) => (st.done ? 'done' : null), event(M, s, st) { st.done = true; },
  target: (M, s, st, E) => { const t = T(E); return t && t.aboard() ? null : PIER; },
  objective(M, s, st, E) { const t = T(E), q = t && t.state(); return !q || !q.ph ? 'עלה בכבש אל "אורות הים"' : q.ph === 'moor' ? 'דבר עם צדוק וצא לים' : ['ask', 'home', 'tie'].includes(q.ph) ? 'חזור לנמל עם הדגים' : s.objective; },
  help: () => 'שחפים ונקודות כתומות במכ״ם — שם הדגים. ההוראות מופיעות על המסך בכל שלב',
};
const trawl_sell = {
  events: () => ['fishing:trawl-sold'], enter(M, s, st) { st.done = false; st.w = 0; },
  tick(M, s, st, E, dt) { if (st.done) return (st.w += dt) > 2.5 ? 'done' : null; const t = T(E); return t && !t.cargo() && !t.aboard() ? 'done' : null; }, event(M, s, st) { st.done = true; },
  target: () => ({ x: NETMARKET.x - 1.7, z: NETMARKET.z, radius: 4, label: 'שוק הדגים של הנמל' }), help: () => 'יורדים בכבש, והולכים לאורך הרציף אל הדוכן. F — למכור',
};
export const HANDLERS = { farm_work, trawl_trip, trawl_sell };

const own = (g) => () => g.traverse((x) => { for (const d of x.userData.own || []) d.dispose(); });
const mesh = (M) => { const m = new THREE.Mesh(M.build(), vmat()); m.castShadow = true; m.userData.own = [m.geometry]; return m; };
registerProps({
  scarecrow: () => { const g = new THREE.Group(), M = maker(() => 1), S = '#d9b765'; M.add(['c', 0.035, 1.9, 7], '#7a5433', [0, 0.95, 0]).add(['c', 0.03, 1.35, 6], '#7a5433', [0, 1.32, 0], [0, 0, Math.PI / 2 - 0.12]); M.add(['b', 0.46, 0.6, 0.24], '#3f6fa8', [0, 1.12, 0]).add(['b', 0.47, 0.08, 0.25], '#c9a24a', [0, 0.84, 0]); for (const s of [-1, 1]) { M.add(['b', 0.42, 0.15, 0.17], '#3f6fa8', [s * 0.4, 1.32 - s * 0.05, 0], [0, 0, -0.12]); for (let i = 0; i < 5; i++) M.add(['b', 0.12, 0.012, 0.012], S, [s * 0.66, 1.29 - s * 0.08 + i * 0.018, (i - 2) * 0.03], [0, i * 0.2, s * 0.2 * (i - 2)]); M.add(['s', 0.022, 0.022, 0.012], '#23282c', [s * 0.06, 1.66, -0.135]); } M.add(['s', 0.15, 0.17, 0.14], '#e8cf94', [0, 1.62, 0]).add(['b', 0.1, 0.014, 0.01], '#a5402c', [0, 1.57, -0.138]).add(['c', 0.27, 0.02, 12], '#c79a4a', [0, 1.75, 0]).add(['c', 0.15, 0.16, 12], '#c79a4a', [0, 1.83, 0]).add(['c', 0.155, 0.04, 12], '#a5402c', [0, 1.78, 0]); for (let i = 0; i < 9; i++) M.add(['b', 0.016, 0.18, 0.016], S, [(i - 4) * 0.045, 0.74, (i % 3 - 1) * 0.05], [0.1 * (i % 3 - 1), 0, 0.06 * (i - 4)]); g.add(mesh(M)); return { group: g, size: [1.5, 1.95, 0.4], height: 1.95, dispose: own(g) }; },
  foldchair: (o) => { const g = new THREE.Group(), M = maker(() => 1), c = (o && o.color) || '#2f7a9c', a = '#c9ced0'; for (const s of [-1, 1]) { M.add(['c', 0.014, 0.74, 6], a, [s * 0.25, 0.3, 0], [0.75, 0, 0]).add(['c', 0.014, 0.74, 6], a, [s * 0.25, 0.3, 0], [-0.75, 0, 0]).add(['c', 0.014, 0.56, 6], a, [s * 0.25, 0.76, 0.27], [-0.22, 0, 0]).add(['b', 0.05, 0.025, 0.42], '#7a5433', [s * 0.27, 0.66, 0.02]); } M.add(['b', 0.5, 0.025, 0.44], c, [0, 0.45, 0]).add(['b', 0.5, 0.36, 0.02], c, [0, 0.82, 0.29], [-0.22, 0, 0]); g.add(mesh(M)); return { group: g, size: [0.6, 1, 0.6], height: 1, dispose: own(g) }; },
  // עגלת הלחם של עזריאל: דלפק עץ, כיכרות וסלים, וגגון פסים
  breadcart: () => { const g = new THREE.Group(), M = maker(() => 1); M.add(['b', 1.9, 0.78, 0.7], '#9a6b3f', [0, 0.45, 0]).add(['b', 2.04, 0.06, 0.84], '#7a5433', [0, 0.87, 0]); for (let i = -3; i <= 3; i++) M.add(['b', 0.03, 0.74, 0.02], '#7a5433', [i * 0.27, 0.45, -0.355]); for (const x of [-0.95, 0.95]) for (const z of [-0.36, 0.36]) M.add(['c', 0.025, 2.1, 6], '#7a5433', [x, 1.05, z]);
    for (let i = 0; i < 8; i++) M.add(['b', 0.28, 0.035, 1.25], i % 2 ? '#f3e6c2' : '#c9722f', [-0.98 + i * 0.28, 2.16, -0.05], [-0.2, 0, 0]).add(['b', 0.28, 0.15, 0.03], i % 2 ? '#f3e6c2' : '#c9722f', [-0.98 + i * 0.28, 1.96, -0.66]);
    for (const [x, c] of [[-0.62, '#b98a4a'], [0.02, '#b98a4a'], [0.64, '#b98a4a']]) M.add(['b', 0.54, 0.1, 0.52], c, [x, 0.95, -0.05]); for (let i = 0; i < 12; i++) M.add(['c', 0.062, 0.3 + (i % 3) * 0.04, 9], ['#c98a42', '#b8752f', '#d59b52'][i % 3], [-0.79 + (i % 4) * 0.165 + Math.floor(i / 4) * 0.64 - 0.08, 1.05, -0.05], [Math.PI / 2, 0, 0]); g.add(mesh(M)); return { group: g, size: [2, 2.2, 1.2], height: 1.1, dispose: own(g) }; },
  crabsign: () => { const g = new THREE.Group(), M = maker(() => 1); for (const s of [-0.62, 0.62]) M.add(['b', 0.07, 1.55, 0.07], '#7a5433', [s, 0.77, 0]); M.add(['b', 1.5, 0.72, 0.05], '#12406e', [0, 1.22, 0]); g.add(mesh(M)); const t = canvasTex(512, 240, (x, w, h) => { x.fillStyle = '#12406e'; x.fillRect(0, 0, w, h); x.strokeStyle = '#f3e6c2'; x.lineWidth = 6; x.strokeRect(9, 9, w - 18, h - 18); text(x, 'זהירות, סרטן!', w / 2, 82, 66, '#ffe08a'); text(x, 'הוא מפחד מכם יותר. כמעט.', w / 2, 166, 38, '#ffffff'); }), p = plane(1.44, 0.67, t); p.position.set(0, 1.22, 0.03); g.add(p); return { group: g, size: [1.5, 1.6, 0.2], height: 1.6, dispose() { own(g)(); t.dispose(); } }; },
});
