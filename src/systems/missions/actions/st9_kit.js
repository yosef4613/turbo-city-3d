// כלים משותפים לבמות של פרק 9 (docs/v2/r9-ch9_kit.md). מעל ch56_kit.js ו-st7_kit.js: מה שנוצר כאן נמחק ב-k.dispose().
import { dist, clamp } from './ch56_kit.js';
import { showMeter } from './ch34_kit.js';
import { sketch } from '../../../shared/map9.js';
export * from './st7_kit.js'; // tools, seen, glow, pool, shaft, smooth, lerp, NIGHT
export { groundY, headingOf, clamp, ease, dist, wrap, fx, fz, rand, LOOKS } from './ch56_kit.js';

export const DAY = (E, from = 7.5, to = 16.5, at = 9) => { const h = E.tod(); if (h < from || h > to) { try { E.api('core').setTime(at); } catch { /* */ } } };
const SEAT = ['front', 'rear', 'rear']; // הראשון ברשימה ליד יוסף

/** המלווים: נכנסים לכל רכב או סירה שיוסף נוהג בהם, יורדים איתו, והולכים אחריו. נקראת פעם אחת, בכניסה לבמה.
 *  on — ['elyakim','yoni'], או גם 'shimon'. in: 'now' — כבר יושבים (אחרי החשכה) · gap — המרחק מאחור, במטרים
 *  → { park(id, {x,z,h,y?}), free(id), hide(id), show(id, at?), ready() → כולם ברכב, where(id) → 'car'|'foot'|'park'|'off', stop() } */
export function crew(k, { on = ['elyakim', 'yoni'], now = false, gap = 1.7 } = {}) {
  const { E } = k, N = k.N, C = on.map((id, i) => ({ id, i, mode: 'free', t: 0, vid: null })), by = (id) => C.find((c) => c.id === id); let live = true, still = 0;
  const behind = (p, i) => { const h = p.heading || 0, s = i % 2 ? 1 : -1, b = gap + (i >> 1) * 1.1; return { x: p.x - Math.sin(h) * b + Math.cos(h) * s * 0.75, z: p.z + Math.cos(h) * b + Math.sin(h) * s * 0.75, h }; };
  const spawn = (c, at) => k.npc(c.id, at, { keep: true });
  const out = (c) => { if (c.vid && c.deck) { c.vid = null; c.deck = false; if (N.get(c.id)) N.follow(c.id, null); return; } if (c.vid) { c.vid = null; try { N.alight(c.id, { stay: true, despawn: false }); } catch { /* */ } } };
  function seat(c, vid) {
    if (c.vid === vid || c.t > k.t) return; c.t = k.t + 1.2; if (!N.board) return;
    const p = E.pos(), g = N.get(c.id); if (!g) spawn(c, behind(p, c.i)); const far = g && dist(g, p) > 14;
    const r = N.board(c.id, { vid, seat: SEAT[c.i] || 'rear', priority: 1, instant: now || far, speed: 2.4, onAbort: () => { if (c.vid === vid) c.vid = null; } }) || N.board(c.id, { vid, seat: 'any', priority: 1, instant: true });
    if (r) { c.vid = vid; return; }
    // אין מושב פנוי: בסירה — יושב מאחור; ברכב של שניים — מחכה, ומופיע שוב כשיורדים
    const V = k.V, d = V.seat && V.seat(vid, 'driver'); c.vid = vid; c.deck = true;
    if (E.isBoat ? E.isBoat(vid) : E.api('world').isWater(p.x, p.z)) N.follow(c.id, () => ({ vid, lx: 0.1 + c.i * 0.35, ly: d ? d.y : 0.6, lz: (d ? d.z : 0) + 1.35, lh: 0 })); else k.gone(c.id);
  }
  function tick(dt) {
    if (!live || !N) return; const p = E.pos(); still += dt;
    for (const c of C) {
      if (c.mode === 'off') continue;
      if (c.mode === 'park') { const g = N.get(c.id); if (!g) spawn(c, c.at); continue; }
      if (p.vid) { seat(c, p.vid); continue; }
      out(c); const q = behind(p, c.i), g = N.get(c.id);
      if (!g) { spawn(c, q); continue; } const d = dist(g, p);
      if (d > 26) { spawn(c, q); continue; } // נשארו מאחור (מעלית, קפיצה, טעינה)
      if (d > gap + 1.6 && c.t < k.t) { c.t = k.t + 0.45; N.walkTo(c.id, q.x, q.z, d > 7 ? 3.4 : d > 4 ? 2.2 : 1.4); }
    }
  }
  k.onTick(tick); if (N) tick(0);
  const api = {
    /** עומד במקום קבוע, עד free */
    park(id, at) { const c = by(id); if (!c) return; out(c); c.mode = 'park'; c.at = at; const g = N && N.get(id); if (g && dist(g, at) < 20 && dist(g, at) > 0.5 && at.walk) k.walk(id, [at], { h: at.h }); else spawn(c, at); },
    free(id) { for (const c of id ? [by(id)] : C) if (c) c.mode = 'free'; },
    hide(id) { for (const c of id ? [by(id)] : C) if (c) { out(c); c.mode = 'off'; k.gone(c.id); } },
    show(id, at) { for (const c of id ? [by(id)] : C) if (c) { c.mode = 'free'; if (at) spawn(c, at); } },
    where(id) { const c = by(id); return !c || c.mode === 'off' ? 'off' : c.mode === 'park' ? 'park' : c.vid ? 'car' : 'foot'; },
    ready() { const p = E.pos(); if (!p.vid || !N) return true; return C.every((c) => c.mode !== 'free' || (c.vid === p.vid && (c.deck || !N.riding || (N.riding(c.id) || { phase: 'in' }).phase === 'in'))); },
    stop() { live = false; for (const c of C) out(c); },
  };
  k.onDispose(() => { live = false; });
  return api;
}
/** הדף של הציור שבודקים, קטן בפינה (כמו הדף של יוני ב-m37). → { color() — יוני צובע אותו, gone() } */
export function pic(k, id) {
  if (typeof document === 'undefined') return { color() {}, show() {}, gone() {} };
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 300; let col = 0;
  c.style.cssText = 'position:fixed;right:18px;bottom:74px;width:132px;height:132px;z-index:0;transform:rotate(-2.4deg);border-radius:3px;box-shadow:0 8px 24px #0008;pointer-events:none';
  const draw = () => { g.fillStyle = '#f3e7c8'; g.fillRect(0, 0, 300, 300); sketch(g, id, 34, 30, 232, { color: !!col }); };
  draw(); (document.querySelector('.tcui') || document.body).prepend(c);
  const gone = () => c.remove(); k.onDispose(gone); return { color() { col = 1; draw(); }, show(on) { c.style.display = on ? '' : 'none'; }, gone };
}
/** קצר, ארוך, קצר — ב-F. o: { label, color, press(ארוך), release(), done() } → f(dt) בכל צעד; f.state(). אחרי שתי טעויות הקצב סלחן */
const BEAT = [0, 1, 0];
export function rhythm(k, T, o) {
  let i = 0, down = false, t = 0, bad = 0, wait = 0.5, end = false; const meter = (q) => showMeter('beat', q);
  const f = (dt) => {
    if (end) return; const F = !!k.E.actionDown() && !k.busy(), want = BEAT[i]; wait -= dt;
    if (F && !down && wait <= 0) { down = true; t = 0; if (o.press) o.press(!!want); }
    if (down) { t += dt; if (!F) { down = false; wait = 0.25; if (o.release) o.release(); if ((t > 0.62) === !!want || bad >= 2) { i++; k.sound('ding'); } else { bad++; i = 0; wait = 0.9; k.sound('click'); } } }
    if (i >= 3) { end = true; meter(null); T.hint([], null); T.topLine(null); o.done(); return; }
    T.hint(['F'], BEAT[i] ? 'להחזיק — ארוך' : 'ללחוץ — קצר', 'קצר · ארוך · קצר'); T.topLine(BEAT[i] ? 'F, להחזיק — ארוך' : 'F — קצר');
    meter({ label: BEAT.map((q, n) => (n < i ? '●' : n === i && down ? '◍' : '○') + (q ? ' ארוך' : ' קצר')).join('   '), k: down ? clamp(t / (want ? 1.1 : 0.62)) : i / 3, color: down && !want && t > 0.62 ? '#d9534a' : o.color || '#5fbf7a', hint: bad ? 'עוד פעם, מההתחלה' : o.label || '' });
  };
  f.state = () => ({ i, bad, end }); k.onDispose(() => { meter(null); T.topLine(null); }); return f;
}
