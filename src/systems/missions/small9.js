// פרק 9: עשרת הציורים הקטנים (shared/map9.js · SMALL). אחרי m43 הם מסומנים במפה; מי שמגיע אל אחד מהם ברגל ונעצר — יוני מצייר אותו,
// והוא נכנס למפה הגדולה (וגם לזו שעל קיר המוסך). בלי מקש, בלי תשלום ובלי משימה. השורות: data/story/map9_small.json
import { SMALL, sketch } from '../../shared/map9.js';
const R = 9, TAG = 'map9:';
export function createSmall9(ctx, map9, eng) {
  let data = null, asked = false, acc = 0, wait = 0, marked = '', card = null, cardT = 0; const ui = () => ctx.api('ui');
  const pop = (id) => { // הציור הגמור, לכמה שניות
    if (typeof document === 'undefined') return; if (card) card.remove(); const c = (card = document.createElement('canvas')), g = c.getContext('2d'); c.width = c.height = 300; g.fillStyle = '#f3e7c8'; g.fillRect(0, 0, 300, 300); sketch(g, id, 34, 30, 232, { color: true });
    c.style.cssText = 'position:fixed;right:18px;bottom:74px;width:150px;height:150px;z-index:3;transform:rotate(-2.4deg);border-radius:3px;box-shadow:0 8px 24px #0008;pointer-events:none'; (document.querySelector('.tcui') || document.body).appendChild(c); cardT = 6;
  };
  const marks = () => { const on = map9.on(), done = map9.small(), key = on ? SMALL.map((q) => (done.has(q.id) ? 1 : 0)).join('') : ''; if (key === marked) return; marked = key; for (const q of SMALL) { if (on && !done.has(q.id)) ui().setMarker(TAG + q.id, { x: q.x, z: q.z, kind: 'item', icon: 'eye', label: q.name + ' — למפה של יוני', color: '#7fae52' }); else ui().removeMarker(TAG + q.id); } };
  return { tick(dt) {
    if (cardT > 0 && (cardT -= dt) <= 0 && card) { card.remove(); card = null; }
    if ((acc += dt) < 0.4) return; const d = acc; acc = 0; marks(); if (!map9.on()) return;
    const P = ctx.api('player'), p = P && P.position(); if (!p || p.vid || P.mode() !== 'foot') { wait = 0; return; }
    const done = map9.small(), q = SMALL.find((o) => !done.has(o.id) && (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < R * R); if (!q || !eng.free()) { wait = 0; return; }
    if (!data) { if (!asked) { asked = true; ctx.data.json('story/map9_small.json').then((j) => { data = j; }).catch(() => { data = { small: {} }; }); } return; }
    if ((wait += d) < 1) return; wait = 0; if (!map9.draw(q.id)) return; pop(q.id); const n = map9.small().size;
    try { ctx.api('audio').play('paper', { volume: 0.5 }); } catch { /* */ } ui().toast(`${q.name} נכנס למפה · ${n} מתוך ${SMALL.length}`, { icon: 'eye', ms: 4200 });
    const g = data.small && data.small[q.id]; if (g) eng._debug.comms.play(g, { owner: 'map9:small' }); if (n === SMALL.length && data.all) eng._debug.comms.play(data.all, { owner: 'map9:small' });
  } };
}
