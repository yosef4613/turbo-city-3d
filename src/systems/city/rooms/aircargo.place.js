// בוקסליין, מטען אווירי — מחסן 780, דרך הטרמינל, ליד תחנת הרכבת של שדה התעופה. הפנים: aircargo.js
import { front } from './entrance_make.js';
const F = '"Rubik","Assistant","Arial Hebrew",Arial,sans-serif';
/** הסמל: קופסה עם כנפיים, בצבעי בוקסליין */
export const boxline = (g, x, y, w, h) => { g.save(); g.translate(x + w / 2, y + h / 2); const u = Math.min(w, h) / 2; g.scale(u, u); g.fillStyle = '#164f89'; g.beginPath(); g.moveTo(-0.95, -0.3); g.lineTo(-0.3, -0.1); g.lineTo(-0.3, 0.25); g.fill(); g.beginPath(); g.moveTo(0.95, -0.3); g.lineTo(0.3, -0.1); g.lineTo(0.3, 0.25); g.fill(); g.fillStyle = '#f07a24'; g.fillRect(-0.42, -0.42, 0.84, 0.84); g.fillStyle = '#fff'; g.fillRect(-0.09, -0.42, 0.18, 0.84); g.fillStyle = '#164f89'; g.font = `900 0.4px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('B', 0, 0.02); g.restore(); return true; };
export default (h) => front(h, {
  bid: 780, i: 2, logo: boxline, sign: { text: 'בוקסליין · מטען אווירי', sub: 'שוקלים · מאזנים · ממריאים', bg: '#164f89', fg: '#ffffff', fg2: '#ffc79a', ac: '#f07a24', w: 12.5, h: 2.8, y: 6, out: 0.3 },
  id: 'aircargo', name: 'בוקסליין — מטען אווירי', row: ['משקל', 'איזון', 'נעילה', 'המראה'], icon: '📦', bg: 'radial-gradient(ellipse at 50% 40%,#3b86c8 0%,#164f89 50%,#071c33 100%)',
  hello: 'בוקסליין. המטוס באולם עומד על ציר: מה ששמים מקדימה — מוריד לו את האף.', door: { w: 5.6, view: 'depot', color: '#164f89', accent: '#f07a24', label: 'כניסה · מטענים', labelBg: '#f07a24' },
});
