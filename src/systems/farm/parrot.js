// התוכי של חנות החווה (r8-herd): עומד על המוט ליד הדלפק, מסתכל על מי שנכנס, ו-F לידו — הוא מדבר. חלק מהדברים מועילים: הוא מספר מי בחווה
// מחכה לטיפול. הדגם — animals/park_more.js; קריאת ציור אחת, ורק כשעומדים קרוב.
import { parrot } from '../animals/park_more.js';
import { sharedMaterial } from '../animals/farm.js';
import { animalMesh, put4, putCol, ATTRS } from '../animals/material.js';
import { farmW, FARM as F } from '../../shared/farm.js';
import { Matrix4 } from 'three';

export const PARROT = { u: 25.35, v: 22.7, name: 'קוקי' };
const HINT = { sheep: 'הכבשים והעיזים', cows: 'הפרות', horses: 'הסוסים והחמורים', hens: 'התרנגולות', ducks: 'הברווזים' };
const TALK = ['שלום, שלום! ברוך הבא לחווה!', 'עגבניות! עגבניות טריות!', 'מי לקח לי את הגרעינים?', 'יוסף נהג טוב! יוסף נהג טוב!', 'ביצים? לא שלי! לא שלי!', 'קוקוריקו! רגע... אני תוכי.', 'חגורה! קודם חגורה!', 'סוס יפה! סוס יפה!'];

/** o: { call, P, ground(x, z), todo(), sound(id, o) } */
export function createParrot({ call, P, ground, todo, sound }) {
  const geo = parrot(), mesh = animalMesh(geo, sharedMaterial(), 1, 'farm-parrot'), at = ATTRS.map((n) => geo.attributes[n]), [x, z] = farmW(PARROT.u, PARROT.v), M = new Matrix4(); mesh.count = 1; mesh.visible = false;
  let t = 0, hy = 0, hp = 0, wing = 0, flap = 0, talk = 0, i = 0, greeted = false, d = 99, ready = false;
  putCol(at[2], 0, 1, 1, 1, 0); at[2].needsUpdate = true;
  function say(text) { talk = 1.6; flap = 1.1; sound('squawk', { x, y: mesh.userData.y + 1.4, z, volume: 0.45 }); call('ui', 'subtitle', PARROT.name, text, 3200); }
  function speak() {
    const T = todo(), q = i % 2 === 1 && T.length ? T[Math.floor(i / 2) % T.length] : null, w = q && HINT[q.pen]; i++;
    say(w && q.what === 'food' ? `${w} רוצים לאכול! לאכול!` : w && q.what === 'water' ? `מים ל${w}! מים!` : q && q.what === 'eggs' ? 'יש ביצים בקנים! יש ביצים!' : TALK[(i - 1) % TALK.length]);
  }
  return {
    mesh, speak,
    near: () => P.foot && d < 1.75,
    describe: () => ({ keys: ['F'], text: `לדבר עם ${PARROT.name} התוכי`, sub: 'הוא יודע מי בחווה מחכה לטיפול', act: speak }),
    frame(dt, on) {
      d = Math.hypot(P.u - PARROT.u, P.v - PARROT.v); mesh.visible = on && d < 22; if (!mesh.visible) return; t += dt;
      if (!ready) { ready = true; const y = ground(x, z) + 0.1; mesh.userData.y = y; M.makeRotationY(F.a - 0.35); M.setPosition(x, y, z); mesh.setMatrixAt(0, M); mesh.instanceMatrix.needsUpdate = true; }
      if (d < 4 && !greeted && P.foot) { greeted = true; say(TALK[0]); i = 1; } if (d > 15) greeted = false;
      if (talk > 0) talk -= dt; if (flap > 0) flap -= dt;
      let a = Math.atan2(P.u - PARROT.u, P.v - PARROT.v) + 0.35; a = Math.max(-1.3, Math.min(1.3, a)); const look = d < 7 ? a : 0.9 * Math.sin(t * 0.5) * Math.sin(t * 0.17);
      hy += (look - hy) * Math.min(1, dt * 7); hp += ((talk > 0 ? 0.22 * Math.sin(t * 17) : 0.12 * Math.max(0, Math.sin(t * 0.9)) ** 6) - hp) * Math.min(1, dt * 16); wing += ((flap > 0 ? 0.9 : 0) - wing) * Math.min(1, dt * 9);
      put4(at[0], 0, (t * 17) % 628.3185, wing * 0.5, wing, 0.5); put4(at[1], 0, hp, hy, 0.02 + 0.03 * wing, wing * 0.2); at[0].needsUpdate = true; at[1].needsUpdate = true;
    },
    dispose() { mesh.removeFromParent(); geo.dispose(); mesh.dispose(); },
  };
}
