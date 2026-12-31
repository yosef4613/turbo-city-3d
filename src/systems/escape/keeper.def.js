// "שומר האור" — הכרטיס במסך חדרי הבריחה (הרישום: rooms.js). הלילה עצמו: city/keeper/, והקומות: city/rooms/keepernight.js.
import { gate } from './rooms.js';
import { NAMES, TOTAL } from '../city/keeper/plan.js';

const keeper = (ctx) => { try { return ctx.api('city').keeper(); } catch { return null; } };
function poster(g, w, h) { // מגדלור בסערה, עד שהצילום מוכן
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#0b1a26'); s.addColorStop(0.65, '#27485a'); s.addColorStop(1, '#0c1d28'); g.fillStyle = s; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(190,220,235,.25)'; g.lineWidth = 2; for (let i = 0; i < 90; i++) { const x = (i * 131) % w, y = (i * 77) % h; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 8, y + 26); g.stroke(); }
  g.fillStyle = '#10212b'; for (let r = 0; r < 4; r++) { g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 24) g.lineTo(x, h * (0.72 + r * 0.06) + Math.sin(x * 0.03 + r * 2) * 9); g.lineTo(w, h); g.globalAlpha = 0.5; g.fill(); } g.globalAlpha = 1;
  const x = w * 0.7, k = h / 100; g.fillStyle = '#e9e3d4'; g.beginPath(); g.moveTo(x - 9 * k, 80 * k); g.lineTo(x + 9 * k, 80 * k); g.lineTo(x + 6 * k, 30 * k); g.lineTo(x - 6 * k, 30 * k); g.fill(); g.fillStyle = '#b8342c'; g.fillRect(x - 6.4 * k, 30 * k, 12.8 * k, 7 * k); g.fillRect(x - 8 * k, 28 * k, 16 * k, 2 * k); g.fillStyle = '#6e94a3'; g.fillRect(x - 5 * k, 20 * k, 10 * k, 8 * k); g.fillStyle = '#b8342c'; g.beginPath(); g.moveTo(x - 6 * k, 20 * k); g.lineTo(x, 13 * k); g.lineTo(x + 6 * k, 20 * k); g.fill();
  g.strokeStyle = '#fff3c4'; g.lineWidth = 5; g.beginPath(); g.moveTo(w * 0.3, 0); g.lineTo(w * 0.27, h * 0.16); g.lineTo(w * 0.32, h * 0.2); g.lineTo(w * 0.28, h * 0.4); g.stroke();
}
const FULL = 'זלמן השומר יצא לים לעזור לדייגים, וספינת הדואר מתקרבת לסלעים. מהחוף ועד ראש המגדלור, קומה אחרי קומה, כדי שיהיה אור.',
  HINT = 'ליל סערה, מגדלור אחד, והרבה מה לפתוח בו.', open = (ctx) => { try { return !!ctx.api('missions').isDone('m30'); } catch { return false; } }; // לפני סוף הסיפור לא מגלים כלום
export default {
  id: 'keeper', order: 2, name: 'שומר האור', kick: 'ליל סערה באי',
  text: HINT,
  stats: ['חמש קומות', '15 חידות', '10 צדפי זהב', 'כ-60 דקות'], diff: 2, color: ['#0c2b3c', '#f0b43c'],
  place: { id: 'lighthouse', near: 'המגדלור' },
  photo: { place: 'keepernight', storey: 1, cam: { x: 1.9, y: 1.95, z: -1.5, fov: 68 }, look: { x: -1.4, y: 1.05, z: -7.4 },
    prep(W) { W.U.uLamp.value.setRGB(1.35, 1.0, 0.6); for (const Q of W.ST) for (const q of Q.props) if (/^(shell|jug|clockKey)/.test(q.p.id)) q.me.visible = false; } }, poster, // אור פנסים, ובלי לגלות את הצדפים
  modes: [{ id: 'easy', name: 'קל', text: 'כל הרמזים בחינם, והחידות קצרות יותר' }, { id: 'medium', name: 'בינוני', text: 'מומלץ. הרמז הראשון בכל שלב חינם' }, { id: 'hard', name: 'קשה', text: 'חידות ארוכות ופחות רמזים' }],
  state(ctx, saved) { this.text = open(ctx) ? FULL : HINT; const k = keeper(ctx), m = saved || (k && k.mem()) || {}, s = m.S, n = s ? Object.keys(s.solved || {}).length : 0; return { run: s && !s.done ? { label: `${NAMES[s.lv] || ''} · ${n} מתוך ${TOTAL} נפתרו`, k: n / TOTAL, n, of: TOTAL } : null, best: m.best || null, wins: m.wins || 0 }; },
  side: { // משימת צד, רק אחרי סוף הסיפור: זלמן בתוך המגדלור (rooms/lighthouse.js · keeper)
    after: ['m30'], pay: 2500, who: { name: 'זלמן השומר', inside: 'lighthouse', person: 'keeper' },
    lines: ['יש לילה אחד שאני לא שוכח. סערה, ברק, והאור כבה. ואני בכלל הייתי בים.', 'רוצה לראות איך זה היה? תדליק אותו במקומי. אני כבר יודע איך זה נגמר, אתה עוד לא.'],
    back: 'הסערה עוד לא נגמרה. האור מחכה לך.', sms: 'אני במגדלור. יש לי סיפור על לילה אחד בלי אור. בוא כשיהיה לך זמן.',
  },
  shut(ctx) {
    if (!open(ctx)) return 'ייפתח אחרי סוף הסיפור.';
    return gate(ctx);
  },
  async start(ctx, o = {}) { const why = this.shut(ctx); if (why) return why; const k = keeper(ctx); if (!k) return 'המגדלור עוד נטען. עוד רגע'; return (await k.start({ fresh: !!o.fresh, mode: o.mode })) || 'הלילה לא התחיל. אפשר לנסות שוב'; },
};
