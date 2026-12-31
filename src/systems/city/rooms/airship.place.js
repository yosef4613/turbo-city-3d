// "רוח טורבו" — ספינת האוויר, מבפנים (r9-sky). עולים ברגל מהגשרון שבראש מגדל העגינה על חוף הטיילת. הניווט: sky/ship/plan.js, המגדל: airmast.deck.js
import { NAME, MAST, DOCK, CAB, S, pose, docked } from '../../sky/ship/plan.js';
const WX = DOCK.x - CAB.door.x, WZ = DOCK.z - CAB.door.z;
export default () => ({
  id: 'airship', name: NAME, x: DOCK.x, z: DOCK.z, y: DOCK.y, icon: '◆', row: ['הטרקלין', 'רצפת הזכוכית', 'חדר ההגה'], sub: 'עולים לספינת האוויר…', roam: true,
  bg: 'radial-gradient(ellipse at 50% 35%,#5aa9dc 0%,#1d4f86 55%,#0a1f3a 100%)', hello: 'ברוך הבא ל"רוח טורבו"! קדימה: רצפת הזכוכית וחדר ההגה. מאחור: דלת הקפיצה.',
  open: () => (S.ticket ? (docked() ? true : S.mode === 'dock' ? 'רגע, הדלת נסגרת להמראה' : 'הספינה באוויר') : 'כרטיס קונים למטה, ליד המעלית'), live: { pose, leave: () => (docked() ? true : 'אנחנו באוויר. יורדים כשעוגנים, או במצנח') },
  near: (p) => p.foot && Math.hypot(p.x - MAST.x, p.z - MAST.z) < 26, at: { x: MAST.x + 7, z: MAST.z + 4, nx: 1, nz: 0 },
  doors: [{ id: 'main', wx: WX, wz: WZ, nx: 1, nz: 0, x: WX + 2, z: WZ, y: MAST.top, heading: -Math.PI / 2, sill: 0.8, land: [WX + 3.4, WZ], w: 1.6, pass: 1.4, draw: false, to: { room: 'lounge', at: [CAB.door.x + 1.8, CAB.door.z], yaw: Math.PI / 2 } }],
});
