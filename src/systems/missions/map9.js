// פרק 9, "המפה של אליקים ויוני": מה כבר התגלה, הדף של המייסד שבו בוחרים ציור, והציורים הקטנים של יוני. הציור עצמו — shared/map9.js.
// המצב נגזר מהמשימות שהושלמו, ולכן אין מה לשמור חוץ משני דגלים: map9_pick (הציור שנבחר) ו-map9_small ({museum: 1, …}).
//   api: missions.map9 — done() → Set · small() → Set · open() → מזהים · page(canvas) · map(canvas) · choose() — פותח את הדף · draw('museum')
import { PICS, SMALL, MAP_ASPECT, picOf, onlyPics, drawPage, drawMap } from '../../shared/map9.js';
const FIRST = 'm43', LAST = 'm56', ASK = 'map9:pick', NEAR = 150;

export function createMap9(ctx, eng) {
  { const l = new Set(eng.api.list().map((m) => m.id)); onlyPics((id) => l.has(id)); }
  const S = eng.api, done = () => new Set(PICS.filter((p) => S.isDone(p.id)).map((p) => p.id)), small = () => new Set(Object.keys(S.flag('map9_small') || {}));
  const open = () => (S.isDone(FIRST) ? S.groupOpen('map9') : []), on = () => S.isDone(FIRST);
  let el = null, want = 0, acc = 0, quiet = 0, shown = [];
  function sheet() { // הדף הגדול מעל חלון הבחירה
    if (typeof document === 'undefined' || el) return; const root = document.querySelector('.tcui') || document.body, W = 1240, H = 780;
    el = document.createElement('canvas'); el.width = W; el.height = H; el.className = 'map9-page';
    el.style.cssText = 'position:fixed;left:50%;top:2vh;transform:translateX(-50%) rotate(-.7deg);z-index:60;height:min(47vh,60vw);aspect-ratio:1240/780;border-radius:4px;box-shadow:0 18px 50px #000a;pointer-events:none';
    drawPage(el.getContext('2d'), W, H, { done: done(), open: shown, pick: S.flag('map9_pick') }); root.appendChild(el);
    if (!document.getElementById('map9-css')) { const q = document.createElement('style'); q.id = 'map9-css'; q.textContent = '.tcui:has(> .map9-page) .choice:not(.big){bottom:10px;padding:10px 20px 8px}.tcui:has(> .map9-page) .choice .q{margin-bottom:8px}.tcui:has(> .map9-page) .choice .opts{gap:6px}.tcui:has(> .map9-page) .choice .opts .btn{min-height:46px;padding:6px 18px}'; document.head.appendChild(q); }
  }
  const hide = () => { if (el) { el.remove(); el = null; } };
  /** פותח את הדף ובוחרים ציור. בלי בחירה (חזרה) — נשאר מה שהיה */
  function choose() {
    if (!on() || eng.api.active()) return false; shown = open(); if (!shown.length) return false;
    ctx.api('ui').choice(ASK, 'איזה ציור בודקים עכשיו?', shown.map((id) => ({ id, label: picOf(id).hint })).concat([{ id: 'later', label: 'אחר כך' }]), { cancel: 'later' }); sheet(); return true;
  }
  ctx.on('ui:choice', (e) => { if (!e || e.id !== ASK) return; hide(); const id = e.choice; if (id && id !== 'later' && S.pickStory(id)) { const n = S.available().find((a) => a.id === id); if (n && Number.isFinite(n.x)) ctx.api('ui').setGps({ x: n.x, z: n.z, kind: 'user', label: picOf(id).hint }); } });
  ctx.on('mission:completed', (e) => { if (e && picOf(e.id) && e.id !== LAST) { want = 1; quiet = 0; } });
  ctx.on('mission:started', () => { want = 0; hide(); });
  const api = { PICS, SMALL, on, done, small, open, choose, pick: () => S.flag('map9_pick') || null,
    page: (c) => drawPage(c.getContext('2d'), c.width, c.height, { done: done(), open: open(), pick: S.flag('map9_pick') }),
    map: (c, o) => drawMap(c.getContext('2d'), c.width, c.height, { done: done(), small: small(), ...o }),
    /** ציור קטן (SMALL) נכנס למפה. משימה מצטיירת לבד כשהיא מושלמת */
    draw(id) { if (!SMALL.some((q) => q.id === id) || small().has(id)) return false; S.setFlag('map9_small', { ...(S.flag('map9_small') || {}), [id]: 1 }); ctx.emit('map9:drawn', { id }); return true; } };
  eng.api.map9 = api;
  // לטלפון (ui/apps/map9.js)
  eng.api.map9Info = () => (on() ? { on: true, aspect: MAP_ASPECT, map: api.map, done: done().size, total: PICS.length, small: small().size, smallTotal: SMALL.length, open: open(), left: SMALL.filter((q) => !small().has(q.id)) } : { on: false });
  eng.api.map9Choose = () => choose();
  return { api, tick(dt) {
    if ((acc += dt) < 0.5) return; const d = acc; acc = 0;
    if (el && !(ctx.api('ui').choiceOpen && ctx.api('ui').choiceOpen())) hide(); // החלון נסגר בדרך אחרת
    if (!on() || S.active()) return;
    // אחרי שציור התגלה: הדף נפתח פעם אחת, כשפנויים ועומדים
    if (want) { if (!eng.free() || Math.abs((ctx.api('player').position() || {}).kmh || 0) > 3) { quiet = 0; } else if ((quiet += d) > 2.5) { want = 0; if (open().length > 1) choose(); } }
    // מי שנסע אל ציור פתוח אחר — הוא הנבחר, והדמות מחכה לו שם
    const p = ctx.api('player').position(), cur = S.flag('map9_pick'); if (!p) return;
    for (const a of S.available()) if (a.id !== cur && picOf(a.id) && Number.isFinite(a.x) && (a.x - p.x) ** 2 + (a.z - p.z) ** 2 < NEAR * NEAR) { S.pickStory(a.id); break; }
  } };
}
