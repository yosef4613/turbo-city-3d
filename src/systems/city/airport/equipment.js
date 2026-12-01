// שדה התעופה החי — ציוד קרקע חונה (סטטי, בגאומטריית האריחים): רכבות עגלות מטען באזורי הציוד של השערים,
// מדרגות ניידות ליד החניות המרוחקות.
import { col } from '../geo.js';
import { K } from '../materials.js';

const PL = [K.PLAIN, 0, 3, 0];

export function buildEquipment(L, env) {
  const G = L.ground;
  const g = env.geo(L.terminal.x0, L.terminal.zFace, 'walls');
  const yel = col('#E0B22E'), grey = col('#8D9399'), dark = col('#2a2d30'), blue = col('#2F5FA8'), white = col('#E9E9E4');
  const wheelsAt = (x, z, len, wid, ang) => {
    const c = Math.cos(ang), s = Math.sin(ang);
    for (const [a, b] of [[-0.35, -0.5], [-0.35, 0.5], [0.35, -0.5], [0.35, 0.5]]) {
      const lx = a * len, lz = b * wid;
      g.box(x + lx * c - lz * s, G, z + lx * s + lz * c, 0.45, 0.2, 0.45, ang, dark, PL);
    }
  };
  let n = 0;
  for (const s of L.stands) {
    if (s.bridge) {
      // רכבת: גורר צהוב + 2–3 עגלות מטען עם גג כחול, לאורך מזרח־מערב בתוך אזור הציוד
      const z = L.terminal.zFace + 5.5;
      let x = s.x + 8.5;
      g.box(x, G + 0.25, z, 2.4, 1.4, 1.0, 0, yel, PL);
      g.box(x - 0.5, G + 1.25, z, 0.9, 1.2, 0.8, 0, dark, PL);
      wheelsAt(x, z, 2.4, 1.4, 0);
      x += 1.2;
      for (let k = 0; k < (n % 2 ? 2 : 3); k++) {
        x += 0.5;
        g.box(x + 1.1, G + 0.3, z, 2.2, 1.4, 0.15, 0, grey, PL);
        g.box(x + 1.1, G + 0.45, z, 2.0, 1.3, 1.2, 0, col(k % 2 ? '#B9BDC2' : '#A9AEB3'), PL);
        g.box(x + 1.1, G + 1.65, z, 2.2, 1.45, 0.1, 0, blue, PL);
        wheelsAt(x + 1.1, z, 2.2, 1.4, 0);
        x += 2.2;
      }
      n++;
    } else if (s.id[0] === 'R') {
      // מדרגות ניידות חונות בצד החנייה: שלדה, גרם מדרגות משופע עם מעקה, משטח עליון
      const x = s.x - 15.5, z = s.zNose + 6, ang = Math.PI / 2;
      g.box(x, G + 0.35, z, 5.2, 2.0, 0.5, ang, white, PL);
      g.box(x, G + 0.85, z + 2.2, 1.6, 2.0, 1.2, ang, white, PL); // תא הנהג
      g.box(x, G + 1.6, z + 2.4, 1.5, 1.9, 0.5, ang, dark, PL);
      wheelsAt(x, z, 4.2, 1.8, ang);
      const n2 = 11;
      for (let k = 0; k < n2; k++) {
        const t = k / (n2 - 1);
        g.box(x, G + 0.85 + t * 1.9, z + 1.2 - t * 3.6, 0.38, 1.2, 0.12, ang, grey, PL);
      }
      for (const sd of [-0.65, 0.65]) g.beam(x + sd, G + 1.85, z + 1.3, x + sd, G + 3.75, z - 2.4, 0.06, white, PL);
      g.box(x, G + 2.7, z - 2.9, 1.2, 1.4, 0.15, ang, grey, PL);
    }
  }
  return null;
}
