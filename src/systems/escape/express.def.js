// "אקספרס חצות" — הכרטיס במסך חדרי הבריחה (הרישום: rooms.js). החדר עצמו: city/rooms/express.js, והמשחק: escape/express/.
import { gate, enterPlace, roomsApi } from './rooms.js';

export const CAR_NAMES = { 0: 'קרון התצפית', 1: 'קרון המטען', 2: 'קרון הדואר', 3: 'קרון המסעדה', 4: 'קרון השינה', 5: 'הקטר' };
const PLACE = 'express';
function poster(g, w, h) { // הרכבת בלילה, עד שהצילום מהקרון מוכן
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#0a1024'); s.addColorStop(0.7, '#26345c'); s.addColorStop(1, '#101626'); g.fillStyle = s; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { g.globalAlpha = 0.25 + ((i * 37) % 60) / 90; g.fillRect((i * 197) % w, (i * 83) % (h * 0.5), 2, 2); } g.globalAlpha = 1;
  g.fillStyle = '#f4ead0'; g.beginPath(); g.arc(w * 0.8, h * 0.22, h * 0.075, 0, 7); g.fill();
  g.fillStyle = '#0c1222'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += w / 46) g.lineTo(x, h * (0.6 + 0.05 * Math.sin(x * 0.02) - ((x / (w / 46)) % 2 ? 0.09 : 0))); g.lineTo(w, h); g.fill();
  const y = h * 0.7, k = w / 6; for (let i = 0; i < 5; i++) { const x = w * 0.06 + i * k * 1.04; g.fillStyle = i === 0 ? '#2b3037' : '#5a1424'; g.fillRect(x, y - k * 0.38, k, k * 0.38); g.fillStyle = '#d9ab4c'; g.fillRect(x, y - k * 0.4, k, k * 0.03); g.fillStyle = '#ffd98a'; for (let j = 0; j < 4; j++) if (i || j > 1) g.fillRect(x + k * (0.1 + j * 0.22), y - k * 0.28, k * 0.13, k * 0.12); g.fillStyle = '#14171c'; for (const q of [0.22, 0.78]) { g.beginPath(); g.arc(x + k * q, y + k * 0.03, k * 0.07, 0, 7); g.fill(); } }
  g.fillStyle = '#8a8f98'; g.fillRect(0, y + k * 0.1, w, 3);
}
export default {
  id: 'express', order: 1, name: 'אקספרס חצות', kick: 'רכבת לילה מתחנת המרכז',
  text: 'הרכבת האחרונה יצאה בלי נהג. מתעוררים בקרון המטען, עוברים קרון אחרי קרון, ועוצרים אותה לפני הזריחה.',
  stats: ['חמישה קרונות', '15 חידות', '10 אתגרי בונוס', 'כ-45 דקות'], diff: 2, color: ['#3a0d18', '#e2b65a'],
  place: { id: 'station_center', near: 'תחנת הרכבת במרכז' },
  photo: { place: PLACE, cam: { x: 29.6, y: 2.05, z: -0.75, fov: 66 }, look: { x: 38, y: 1.15, z: -2.2 } },
  poster,
  modes: [{ id: 'family', name: 'משפחתי', text: 'כל הרמזים חינם, והחידות קלות יותר' }, { id: 'normal', name: 'רגיל', text: 'הרמז הראשון בכל חידה חינם, השאר במטבעות' }],
  state(ctx, saved) {
    const RM = roomsApi(ctx), m = saved || (RM && RM.mem(PLACE)) || {}, r = m.run, n = r ? Object.keys(r.solved || {}).length : 0;
    return { run: r && !r.done ? { label: `${r.car ? 'קרון ' + r.car + ' · ' : ''}${CAR_NAMES[r.car] || ''} · ${n} מתוך 25 נפתרו`, k: n / 25, n, of: 25 } : null, best: m.best || null, wins: m.wins || 0, paid: m.paid || 0 };
  },
  shut: gate,
  side: { // משימת צד: הסדרן על הרציף הסגור (rooms/station.js · oldcond)
    who: { name: 'הכרטיסן הזקן', inside: 'station_center', person: 'oldcond' },
    lines: [{ id: 'room.station.oldcond.0', text: 'אקספרס חצות, הרכבת האחרונה. אתמול היא יצאה בלי נהג, ואני נשארתי על הרציף עם הכובע ביד.' }, { id: 'room.station.oldcond.2', text: 'אני כבר לא רץ בין קרונות. אתה נראה לי בחור שמסתדר עם חידות. ניגש לשער?' }],
    back: 'הרכבת שלך עוד מחכה. בדיוק באותו קרון.', sms: 'בתחנת המרכז יש רציף סגור, ורכבת אחת שיצאה בלי נהג. בוא תראה.',
  },
  async start(ctx, o = {}) {
    const why = gate(ctx); if (why) return why; const RM = roomsApi(ctx), m = RM.mem(PLACE); if (!m) return 'הרכבת עוד לא ברציף';
    if (o.fresh || !m.run || m.run.done) { m.run = null; m.newMode = o.mode || 'normal'; }
    return enterPlace(ctx, PLACE, { force: true });
  },
};
