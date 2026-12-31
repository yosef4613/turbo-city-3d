// "סוד המבצר" — הכרטיס במסך חדרי הבריחה (הרישום: rooms.js). החדר עצמו: city/fortsecret/, נטען רק בכניסה.
import { gate } from './rooms.js';

const fort = (ctx) => { try { return ctx.api('city').fortSecret(); } catch { return null; } }, ZONES = ['המבצר', 'בור המים', 'המפעל', 'הארמון'], TOTAL = 13;
function poster(g, w, h) { // המבצר על הצוק בלילה, והמפל שעוד לא זורם
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#0b1230'); s.addColorStop(0.6, '#3a2f4e'); s.addColorStop(1, '#6a4a3a'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let i = 0; i < 80; i++) { g.globalAlpha = 0.2 + ((i * 37) % 60) / 90; g.fillRect((i * 197) % w, (i * 83) % (h * 0.45), 2, 2); } g.globalAlpha = 1;
  const k = w / 100, y = h * 0.42; g.fillStyle = '#f4ead0'; g.beginPath(); g.arc(w * 0.17, h * 0.2, h * 0.07, 0, 7); g.fill();
  g.fillStyle = '#2b1d1a'; g.beginPath(); g.moveTo(16 * k, h); g.lineTo(24 * k, y + 14 * k); g.lineTo(26 * k, y); g.lineTo(70 * k, y); g.lineTo(71 * k, y + 7 * k); g.lineTo(77 * k, y + 7.2 * k); g.lineTo(78 * k, y + 14 * k); g.lineTo(86 * k, y + 14.3 * k); g.lineTo(88 * k, h); g.fill();
  g.fillStyle = '#c89358'; for (const [x, a, b] of [[28, 5, 6], [37, 6, 9], [54, 5, 6]]) { g.fillRect(x * k, y - b * k, a * k, b * k); for (let i = 0; i < 3; i++) g.fillRect((x + (i * a) / 2.6) * k, y - (b + 0.9) * k, 0.9 * k, 1 * k); } g.fillRect(28 * k, y - 2.6 * k, 32 * k, 2.6 * k); for (let i = 0; i < 5; i++) { g.fillRect((61 + i * 2) * k, y - 4 * k, 0.6 * k, 4 * k); g.fillRect((72.4 + i * 1.1) * k, y + 4.2 * k, 0.4 * k, 3 * k); } g.fillRect(60.4 * k, y - 4.8 * k, 9.4 * k, 0.9 * k); g.fillRect(72 * k, y + 3.6 * k, 5.4 * k, 0.7 * k);
  const f = (x, yy, r) => { const q = g.createRadialGradient(x, yy, 0, x, yy, r); q.addColorStop(0, 'rgba(255,214,130,.95)'); q.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = q; g.fillRect(x - r, yy - r, 2 * r, 2 * r); }; for (const [x, b] of [[30.5, 8], [40, 11], [56.5, 8]]) f(x * k, y - b * k, 5 * k);
  const wt = g.createLinearGradient(0, y + 6 * k, 0, h); wt.addColorStop(0, 'rgba(120,230,225,.95)'); wt.addColorStop(1, 'rgba(80,190,200,.15)'); g.fillStyle = wt; g.fillRect(74 * k, y + 7.4 * k, 1.6 * k, 6.8 * k); g.fillRect(83.5 * k, y + 14.4 * k, 2.4 * k, h);
}
export default {
  id: 'fort', order: 4, name: 'סוד המבצר', kick: 'לילה במבצר הצוק',
  text: 'מתחת למבצר יש מפעל מים שאף אחד לא הצליח לפתוח. מהשער, דרך הבור, אל חדרים שלא מופיעים במפה.',
  stats: ['13 חידות', '4 אזורים', '7 סימנים נסתרים', 'כ-70 דקות'], diff: 3, color: ['#3a2413', '#5fd0c8'], place: { id: 'fortress', near: 'מבצר הצוק' }, poster,
  side: { // משימת צד (missions/sidestories/escape.js). העוזר מחכה למטה, בתחילת שביל הנחש, ליד הכביש: ד"ר אלקנה עצמו נשאר ליד החפירה, עם "הכד מהארמון" ומשימות פרק 9
    at: { x: 3531.6, z: 481, h: 0.9 }, off: [2.4, 1.2], pay: 4000,
    who: { name: 'נפתלי, העוזר של ד"ר אלקנה', look: { id: 'fort-helper', height: 1.76, age: 24, build: { width: 0.96, belly: 0.05, shoulders: 1 }, skin: '#d2a07c', hair: { style: 'short', color: '#3a2a1c' }, beard: { style: 'short', color: '#4a3524' }, glasses: { style: 'round', color: '#3a3226' }, outfit: { top: 'vest', shirt: '#efe6cf', main: '#8a6f45', trousers: '#5b5140', trim: '#c9a64a', shoes: '#4a3320' }, accessories: ['kippah'], anim: { posture: 0, energy: 0.8, gesture: 'lively' } } },
    lines: ['יש משהו מתחת למבצר, ואף אחד לא הצליח לפתוח אותו.', 'מנחם המהנדס נעל ואמר: מי שיבין את המבצר יפתח אותו. תרצה לנסות?'], back: 'חזרת! המבצר מחכה בדיוק כמו שהשארת אותו.', sms: 'שלום, כאן נפתלי מהמבצר. ד"ר אלקנה מחפש מישהו שאוהב חידות קשות. אני ליד שביל הנחש.',
  },
  modes: [{ id: 'hard', name: 'קשה', text: 'שלושה רמזים לכל חידה. השלישי מוריד כוכב' }, { id: 'vhard', name: 'קשה מאוד', text: 'בלי רמזים. למי שכבר סיים את האחרים' }],
  state(ctx, saved) { const k = fort(ctx), m = saved || (k && k.mem()) || {}, s = m.S, n = s ? Object.keys(s.solved || {}).length : 0; return { run: s && !s.done ? { label: `${ZONES[s.zone || 0]} · ${n} מתוך ${TOTAL} נפתרו`, k: n / TOTAL, n, of: TOTAL } : null, best: m.best || null, wins: m.wins || 0 }; },
  shut: gate,
  async start(ctx, o = {}) { const why = gate(ctx); if (why) return why; const k = fort(ctx); if (!k) return 'המבצר עוד נטען. עוד רגע'; return (await k.start({ fresh: !!o.fresh, mode: o.mode })) || 'הכניסה לא הצליחה. אפשר לנסות שוב'; },
};
