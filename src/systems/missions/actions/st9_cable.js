// m43 "ארגז על חוט" (פרק 9, מכונה 135): אליקים ליד הרכבל, הירידה, והתיקון על גג הקרון.
//   m43_meet — ליד התחנה העליונה: אליקים, יוני והדף של המייסד
import { tools, seen, crew, pic, dist, DAY } from './st9_kit.js';
const MEET = { x: 3420, z: 575 };

function meetStage(k) {
  const { E, s } = k, T = tools(k); let mode = 'go', C = null; void T;
  return {
    reopen: true,
    enter() { DAY(E); C = crew(k); C.park('elyakim', { x: MEET.x + 1.2, z: MEET.z - 2.4, h: Math.PI }); C.park('yoni', { x: MEET.x - 0.6, z: MEET.z - 2.8, h: Math.PI - 0.4 }); },
    tick() {
      const p = E.pos();
      if (mode === 'go' && dist(p, MEET) < 7 && !p.vid) { mode = 'talk'; pic(k, 'm43'); if (s.lines && s.lines.length) k.dialogue(s.lines, { then: () => { mode = 'end'; } }); else mode = 'end'; }
      if (mode === 'end') { C.free(); return 'done'; }
      return 'hold';
    },
    target: () => ({ x: MEET.x, z: MEET.z, label: 'אליקים', radius: 6 }),
    crew: () => C,
  };
}
export const STAGES = { m43_meet: seen(meetStage) };
