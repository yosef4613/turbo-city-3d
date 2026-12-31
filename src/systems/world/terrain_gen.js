// בניית אריח שטח — פונקציה טהורה (בלי three), רצה גם ב-Worker וגם בחוט הראשי.
// האריח: רשת (segs+1)² נקודות מ-heightAt המשותף + "חצאית" (skirt) שמסתירה סדקים בין רמות פירוט.
// הנורמלים — מהפרשי גבהים בטבעת נקודות סביב האריח, כך שאריחים שכנים באותה רמה משתלבים בלי תפר.
// מתחת לכבישים (מסכת road) השטח שוקע מעט, כדי שהכביש של city לא "יינקב" בגבעות.
import { seabedAt as heightAt } from '../../shared/terrain.js'; // בלי אי הדקל — יש לו רשת קרקע משלו (r4-island)

import { northRoad } from '../../shared/north.js';
import { inDirt } from '../../shared/airbase.js';
import { tileSink, SITE } from '../../shared/homesite.js';

const MAP = 4000;

export function buildTile({ x0, z0, size, segs, sink = 0, skirt = 3 }, road, NA) {
  const S = segs, d = size / S, R = S + 3;
  const ring = new Float32Array(R * R);
  for (let j = 0; j < R; j++) {
    const z = z0 + (j - 1) * d;
    for (let i = 0; i < R; i++) ring[j * R + i] = heightAt(x0 + (i - 1) * d, z);
  }
  const NV = (S + 1) * (S + 1), NP = 4 * S;
  const pos = new Float32Array((NV + NP) * 3), nor = new Float32Array((NV + NP) * 3);
  let minY = Infinity, maxY = -Infinity;
  const cs = road ? MAP / NA : 1;
  const site = x0 < SITE.ox + 40 && x0 + size > SITE.ox - 50 && z0 < SITE.oz + 40 && z0 + size > SITE.oz - 40; // בית השכן: מתחת לטבעת הקרקע שלו (site_ground.js)
  for (let j = 0; j <= S; j++) {
    for (let i = 0; i <= S; i++) {
      const k = j * (S + 1) + i, r = (j + 1) * R + (i + 1);
      const x = x0 + i * d, z = z0 + j * d;
      let y = ring[r];
      const nx = -(ring[r + 1] - ring[r - 1]) / (2 * d), nz = -(ring[r + R] - ring[r - R]) / (2 * d);
      const l = Math.hypot(nx, 1, nz);
      if (sink && road && x >= 0 && z >= 0 && x < MAP && z < MAP && road[Math.floor(z / cs) * NA + Math.floor(x / cs)]) y -= sink;
      else if (sink && z < 0 && northRoad(x, z)) y -= sink; // הצפון (r8-north)
      else if (sink && z > 250 && z < 424 && inDirt(x, z, -0.5)) y -= sink * 2 + 0.25; // בסיס הגבעה: לשטח העפר יש רשת משלו (r9-base)
      if (site) y -= tileSink(x, z, d);
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      nor[k * 3] = nx / l; nor[k * 3 + 1] = 1 / l; nor[k * 3 + 2] = nz / l;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  // החצאית: אותן נקודות ההיקף, נמוכות יותר
  const perim = perimeter(S);
  for (let p = 0; p < NP; p++) {
    const g = perim[p], k = NV + p;
    pos[k * 3] = pos[g * 3]; pos[k * 3 + 1] = pos[g * 3 + 1] - skirt; pos[k * 3 + 2] = pos[g * 3 + 2];
    nor[k * 3] = nor[g * 3]; nor[k * 3 + 1] = nor[g * 3 + 1]; nor[k * 3 + 2] = nor[g * 3 + 2];
  }
  return { pos, nor, minY: minY - skirt, maxY };
}

// סדר נקודות ההיקף
export function perimeter(S) {
  const g = (i, j) => j * (S + 1) + i, out = [];
  for (let i = 0; i < S; i++) out.push(g(i, 0));
  for (let j = 0; j < S; j++) out.push(g(S, j));
  for (let i = S; i > 0; i--) out.push(g(i, S));
  for (let j = S; j > 0; j--) out.push(g(0, j));
  return out;
}

// האינדקסים — משותפים לכל האריחים באותה רמה
export function tileIndex(S) {
  const g = (i, j) => j * (S + 1) + i, NV = (S + 1) * (S + 1);
  const idx = [];
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    // אלכסון מתחלף — פחות "פסים" בהטלה
    if ((i + j) & 1) idx.push(g(i, j), g(i, j + 1), g(i + 1, j + 1), g(i, j), g(i + 1, j + 1), g(i + 1, j));
    else idx.push(g(i, j), g(i, j + 1), g(i + 1, j), g(i + 1, j), g(i, j + 1), g(i + 1, j + 1));
  }
  const perim = perimeter(S), NP = perim.length;
  for (let p = 0; p < NP; p++) {
    const a = perim[p], b = perim[(p + 1) % NP], sa = NV + p, sb = NV + ((p + 1) % NP);
    idx.push(a, b, sa, b, sb, sa, a, sa, b, b, sa, sb); // שני הצדדים
  }
  return NV + NP > 65535 ? new Uint32Array(idx) : new Uint16Array(idx);
}
