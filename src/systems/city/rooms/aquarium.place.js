// האקווריום הגדול (r8-reef) — הכניסה מהטיילת. החזית: aquarium_exterior.js; הפנים: aquarium.js; המקום והצירים: shared/aquarium.js.
import { AQUA, doorAt, floorY } from '../../../shared/aquarium.js';
export default ({ building, H, ctx }) => {
  if (!building(AQUA.id)) return null;
  const d = doorAt(), y = floorY(H);
  return {
    id: AQUA.id, name: AQUA.name, x: d.wx, z: d.wz, y, sub: 'יורדים אל הים…', row: ['24 מיני דגים', 'מנהרת זכוכית', 'פינגווינים'], icon: '◆', bg: 'radial-gradient(ellipse at 50% 40%,#1c93b5 0%,#0b4a6b 55%,#052232 100%)',
    hello: 'ברוכים הבאים לאקווריום הגדול! מימין דגי הים והמנהרה, משמאל דגי האגם, ומאחור הפינגווינים',
    doors: [{ id: 'main', ...d, y, kind: 'glass', view: 'lobby', w: 5.2, pass: 3, depth: 1.2, color: '#0f7f9c', accent: '#bff6ff', label: AQUA.name, labelBg: '#063a57', labelFg: '#e6fbff', to: { room: 'lobby', at: [0, -1.9], yaw: 0 } }],
  };
};
