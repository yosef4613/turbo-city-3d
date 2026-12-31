// ראש מגדל העגינה של ספינת האוויר (r9-sky): משטח עגול, גשרון אל הדלת כשהיא עוגנת, ומעלית למטה. הציור: sky/ship/mesh.js
import { MAST, DOCK, CAB, S, docked, left } from '../../sky/ship/plan.js';
export default () => {
  const { x: X, z: Z, top: Y, r: R } = MAST, wx = DOCK.x - CAB.door.x;
  return {
    id: 'airmast', name: 'מגדל העגינה', ground: (x, z) => (Math.hypot(x - X, z - Z) < R - 0.35 && !(z < Z - 1.55 && Math.abs(x - X - 0.4) < 1.45) ? Y : S.mode === 'dock' && x > wx + 0.1 && x < X && Math.abs(z - Z) < 0.95 ? Y : null),
    spots: { main: { x: X + 0.4, z: Z, heading: -Math.PI / 2 } },
    actions: [
      { id: 'down', x: X + 0.4, z: Z - 1.1, r: 1.0, text: 'מעלית לרחוב', run: (D) => { S.ticket = false; D.leave(X + 6.5, Z + 2.5, Math.PI / 2); } },
      { id: 'wait', x: X - 2, z: Z, r: 2.1, text: () => (S.mode === 'dock' ? (docked() ? 'הדלת פתוחה: ללכת ישר פנימה' : 'ממריאים') : `הספינה חוזרת בעוד ${Math.max(1, Math.round(left() / 60))} דק'`), sub: '', when: () => S.mode !== 'dock', run: (D) => { D.ctx.emit('sky:recall', {}); } },
    ],
  };
};
