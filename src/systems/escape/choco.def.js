// "המתכון האבוד" — חדר הבריחה הקל, במפעל השוקולד קוביה (הרישום: rooms.js). המקום: city/rooms/recipe.js, והמשחק: escape/choco/.
import { gate, enterPlace, roomsApi } from './rooms.js';

const PLACE = 'recipe', N = 10, WHERE = { shop: 'חנות המפעל', hall: 'אולם השוקולד', pack: 'חדר האריזה', pipes: 'חדר הצינורות', boiler: 'חדר הדוד' };
function poster(g, w, h) { // קובייה עם פרצוף ומפל שוקולד, עד שהצילום מוכן
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#f2c070'); s.addColorStop(1, '#a35a24'); g.fillStyle = s; g.fillRect(0, 0, w, h);
  g.fillStyle = '#4e2611'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * 0.12); for (let i = 12; i >= 0; i--) g.quadraticCurveTo(w * (i + 0.5) / 13, h * (0.2 + (i % 3) * 0.09), w * i / 13, h * 0.12); g.fill();
  const x = w * 0.5, y = h * 0.6, k = h * 0.21; g.fillStyle = '#6d3a1c'; g.beginPath(); g.roundRect(x - k, y - k, k * 2, k * 2, k * 0.3); g.fill(); g.fillStyle = '#8a4c27'; g.beginPath(); g.roundRect(x - k * 0.86, y - k * 0.86, k * 1.72, k * 0.5, k * 0.18); g.fill();
  g.fillStyle = '#fff'; for (const q of [-0.4, 0.4]) { g.beginPath(); g.arc(x + k * q, y + k * 0.1, k * 0.23, 0, 7); g.fill(); } g.fillStyle = '#22120a'; for (const q of [-0.36, 0.44]) { g.beginPath(); g.arc(x + k * q, y + k * 0.13, k * 0.11, 0, 7); g.fill(); }
  g.strokeStyle = '#22120a'; g.lineWidth = k * 0.08; g.lineCap = 'round'; g.beginPath(); g.arc(x, y + k * 0.36, k * 0.3, 0.3, 2.84); g.stroke();
}
export default {
  id: 'choco', order: 1, name: 'המתכון האבוד', kick: 'מפעל השוקולד קוביה',
  text: 'המכונה של סבא נרדמה לפני ארבעים שנה, והמתכון התפזר בכל המפעל. מוצאים אותו, ומעירים אותה.',
  stats: ['10 חידות קצרות', '7 קוביות מחייכות', 'כ-20 דקות'], diff: 1, color: ['#4b2412', '#ffb648'],
  place: { id: 'choco', near: 'מפעל השוקולד' },
  photo: { place: PLACE, cam: { x: 0.9, y: 1.75, z: -0.55, fov: 58 }, look: { x: 3.5, y: 0.95, z: -3.4 }, day: 1, prep(W) { for (const Q of W.ST) for (const q of Q.props) { q.me.visible = !/^(choc_|puff|jet|water|bub|flood|ck|bridge|gcube|bits|lamp|pick|hintArrow)/.test(q.id); if (q.id === 'cube') q.me.rotation.y = Math.PI + 0.55; } } }, // הקובייה מסתכלת למצלמה; בכניסה הכול חוזר למקום
  poster,
  state(ctx, saved) {
    const RM = roomsApi(ctx), m = saved || (RM && RM.mem(PLACE)) || {}, r = m.run, n = r ? Object.keys(r.solved || {}).length : 0;
    return { run: r && !r.done ? { label: `${WHERE[r.room] || WHERE.shop} · ${n} מתוך ${N} נפתרו`, k: n / N, n, of: N } : null, best: m.best || null, wins: m.wins || 0, paid: m.paid || 0 };
  },
  shut: gate,
  side: { // משימת צד: לוי השוקולטייר מחכה ליד הדלת של המפעל
    off: [3.9, -1.9],
    who: { name: 'לוי השוקולטייר', look: { height: 1.76, age: 52, build: { width: 1.04, belly: 0.42 }, skin: '#e0b48f', hair: { style: 'short', color: '#4a3a2c' }, beard: { style: 'full', color: '#5a4633' }, outfit: { top: 'shirt', shirt: '#fbfbf8', main: '#fbfbf8', trousers: '#3a404b', trim: '#c8372d' }, accessories: ['kippah'], anim: { posture: 0.08, energy: 0.8, gesture: 'lively' } } },
    lines: ['סבא שלי בנה מכונת שוקולד ענקית. לפני ארבעים שנה היא נרדמה, ומאז היא נוחרת.', 'בלי המתכון של סבא היא לא תתעורר. והמתכון? שמונה חתיכות, בכל המפעל. תעזור לי לחפש?'],
    back: 'חזרת! היא עוד נוחרת. ממשיכים מאיפה שעצרת.', sms: 'כאן לוי ממפעל השוקולד. איבדתי מתכון ומצאתי מכונה שנוחרת. אתה קרוב, נכון?',
  },
  async start(ctx, o = {}) {
    const why = gate(ctx); if (why) return why; const RM = roomsApi(ctx), m = RM.mem(PLACE); if (!m) return 'המפעל עוד נפתח. עוד רגע';
    if (o.fresh || !m.run || m.run.done) m.run = null;
    return enterPlace(ctx, PLACE, { force: true });
  },
};
