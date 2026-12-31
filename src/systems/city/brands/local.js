// מותגי המעצב בעיר (סבב 4): מלון השדה, תחנת המוניות, המרינה הקטנה באי, סדנת הכפר, אסם הכפר.
// השלטים המקוריים (החלק 'sign' של hq_*, מלבני Q89) מפוענחים ב-Worker כשהמצלמה בטווח ~600 מ' מהשלט, ומועלים לתא שלהם באטלס.
// עד אז — שלט פשוט בצבעי המותג עם השם. רשת אחת לכל השלטים.
import { onRoad, offRoad } from '../geo.js';
import * as THREE from 'three';
import { BRANDS } from '../../../../quarry/brands/meta.js';
import { builder } from './geom.js';
import { decode } from './decode.js';
import { LOCAL_IDS, localCell, flatPt } from './cells.js';
import { say } from './text.js';

const HQ = {
  'apt-hotel': () => import('../../../../quarry/brands/data/hq_apt-hotel.js?sign'),
  'airport-taxi': () => import('../../../../quarry/brands/data/hq_airport-taxi.js?sign'),
  'island-marina': () => import('../../../../quarry/brands/data/hq_island-marina.js?sign'),
  'village-workshop': () => import('../../../../quarry/brands/data/hq_village-workshop.js?sign'),
  'village-barn': () => import('../../../../quarry/brands/data/hq_village-barn.js?sign'),
};
export const loadHQ = (id) => (HQ[id] ? HQ[id]() : Promise.reject(new Error(id)));
const NEAR = 600;
const area = (poly) => { let s = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
const cen = (poly) => { let x = 0, z = 0; for (const p of poly) { x += p[0]; z += p[1]; } return [x / poly.length, z / poly.length]; };

export function buildLocal({ world, env, atlas }) {
  const B = builder();
  const blds = world.buildings || [];
  const metal = flatPt(atlas, 'metal'), dark = flatPt(atlas, 'dark');
  const spots = []; // { id, x, z }
  const uvOf = (id) => atlas.uv(localCell(LOCAL_IDS.indexOf(id)), 1);
  const aspect = (id) => { const s = BRANDS[id] && BRANDS[id].parts && BRANDS[id].parts.sign; return s ? s[0] / s[1] : 6; };
  const near = (p) => { let best = null; for (const s of spots) { const d = Math.hypot(s.x - p[0], s.z - p[1]); if (!best || d < best) best = d; } return best == null ? 1e9 : best; };

  // שלט על הגג, על הצלע הקרובה לכביש
  function rooftop(b, id, maxW) {
    const poly = b.poly, n = poly.length, [cx, cz] = cen(poly);
    let y0 = Infinity; for (const p of poly) y0 = Math.min(y0, env.H(p[0], p[1]));
    let best = null;
    for (let k = 0; k < n; k++) {
      const a = poly[k], c = poly[(k + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (L < 7) continue;
      const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2, r = env.roadDist ? env.roadDist(mx, mz) : null;
      const d = (r ? r.dist : 50) - L * 0.15;
      if (!best || d < best.d) best = { a, c, L, mx, mz, d };
    }
    if (!best) return;
    const ex = (best.c[0] - best.a[0]) / best.L, ez = (best.c[1] - best.a[1]) / best.L;
    let nx = ez, nz = -ex; if (nx * (best.mx - cx) + nz * (best.mz - cz) < 0) { nx = -nx; nz = -nz; }
    const w = Math.min(best.L * 0.8, maxW), h = w / aspect(id), y = y0 + (b.h || 10) + 0.6 + h / 2;
    const x = best.mx - nx * 0.8, z = best.mz - nz * 0.8;
    const tx = nz, tz = -nx;
    for (const s of [-0.38, 0, 0.38]) B.box(x + tx * w * s - nx * 0.2, y0 + (b.h || 10) + 0.3, z + tz * w * s - nz * 0.2, 0.15, 0.6 + 0.02, 0.15, 0, metal);
    B.box(x - nx * 0.12, y, z - nz * 0.12, w + 0.2, h + 0.2, 0.2, Math.atan2(tz, tx), dark);
    B.panel(x + nx * 0.05, y, z + nz * 0.05, w, h, nx, nz, uvOf(id));
    spots.push({ id, x, z });
  }
  // עמוד שלט ליד הכביש הקרוב לנקודה, פונה לכביש
  function pylon(px, pz, id, w, hTop) {
    const r = env.roadDist ? env.roadDist(px, pz) : null;
    let x = px, z = pz, nx = 0, nz = 1;
    if (r) {
      const dx = px - r.x, dz = pz - r.z, L = Math.hypot(dx, dz) || 1;
      // על המדרכה: חצי רוחב הכביש (L - dist) + 1.6 מ' מהציר
      // (r7-roads) roadDist מחזיר את המרחק משפת הכביש; נקודה שכבר על הכביש — חצי הרוחב אינו L - dist
      const hw = r.dist > 0 ? L - r.dist : L + 4;
      x = r.x + (dx / L) * (hw + 1.6); z = r.z + (dz / L) * (hw + 1.6);
      nx = -dx / L; nz = -dz / L;
    }
    // שתי הרגליים על המדרכה — גם כשכביש אחר עובר שם
    const legs = (X, Z) => [-0.4, 0.4].every((s) => !onRoad(env, X + nz * w * s, Z - nx * w * s, 0.6));
    if (!legs(x, z)) [x, z] = offRoad(env, x, z, 0.6, 20, legs);
    const y0 = env.H(x, z) + 0.25, h = w / aspect(id);
    const tx = nz, tz = -nx;
    for (const s of [-0.4, 0.4]) B.box(x + tx * w * s, y0 + (hTop - h) / 2, z + tz * w * s, 0.16, hTop - h, 0.16, 0, metal);
    const y = y0 + hTop - h / 2;
    B.box(x, y, z, w + 0.2, h + 0.2, 0.22, Math.atan2(tz, tx), dark);
    B.panel(x + nx * 0.12, y, z + nz * 0.12, w, h, nx, nz, uvOf(id));
    B.panel(x - nx * 0.12, y, z - nz * 0.12, w, h, -nx, -nz, uvOf(id));
    spots.push({ id, x, z });
  }

  // מלון השדה — שני המלונות הקרובים לטרמינל
  const term = (world.poi || []).find((p) => p.id === 'airport_terminal') || { x: 1900, z: 3350 };
  const hotels = blds.filter((b) => b.use === 'hotel' && b.poly).sort((a, b) => { const [ax, az] = cen(a.poly), [bx, bz] = cen(b.poly); return Math.hypot(ax - term.x, az - term.z) - Math.hypot(bx - term.x, bz - term.z); });
  for (const b of hotels.slice(0, 2)) rooftop(b, 'apt-hotel', 16);
  // סדנת הכפר ואסם הכפר — חוות ברובע הכפרי (הגדולות, מתחלפות)
  const farms = blds.filter((b) => b.district === 'rural' && !b.north && b.poly && (b.style === 'farm' || b.use === 'mixed')).sort((a, b) => area(b.poly) - area(a.poly));
  farms.slice(0, 6).forEach((b, i) => { const [x, z] = cen(b.poly); if (near([x, z]) > 120) rooftop(b, i % 2 ? 'village-workshop' : 'village-barn', 9); });
  // המרינה הקטנה באי — ליד נמל האי
  const ih = (world.poi || []).find((p) => p.id === 'island_harbor');
  if (ih) pylon(ih.x, ih.z, 'island-marina', 7.5, 5.2);
  const mar = (world.poi || []).find((p) => p.id === 'marina');
  if (mar) pylon(mar.x + 30, mar.z + 10, 'island-marina', 6, 4.8);
  // תחנות מוניות — ליד הכיכר, הקניון, בית החולים ותחנת הרכבת/הטרמינל
  for (const pid of ['city_square', 'mall', 'old_town_market']) { // בית החולים — השלט שלו ב-city/hospital/grounds.js
    const p = (world.poi || []).find((q) => q.id === pid);
    if (p) pylon(p.x + 18, p.z + 12, 'airport-taxi', 3.4, 3.6);
  }
  if (!B.count()) return null;
  const geo = B.finish('brands-local');
  const mat = new THREE.MeshStandardMaterial({ map: atlas.texture, emissiveMap: atlas.texture, emissive: 0xffffff, emissiveIntensity: 0.1, roughness: 0.55, metalness: 0.05 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'brands-local';

  const state = new Map(); // id → 0 (כלום) | 1 (שלט פשוט) | 2 (נטען)
  function placeholder(id) {
    const m = BRANDS[id] || {}, c = m.colors || {};
    atlas.paint(localCell(LOCAL_IDS.indexOf(id)), (g, w, h) => {
      g.fillStyle = c.deep || '#1f3b4d'; g.fillRect(0, 0, w, h);
      g.fillStyle = c.accent || '#FFE08A'; g.fillRect(0, h - 8, w, 8);
      say(g, m.name || id, w / 2, h / 2 - 3, w - 30, 52, '#ffffff', 'center', 800);
    }, 1);
  }
  function load(id) {
    loadHQ(id).then((m) => { const d = m.default || {}; const part = d.sign || d.logo; return decode({ kind: 'rects', part, w: 512, h: 102, bg: part.background || '#ffffff', pad: 0, fit: 'contain' }, 4); })
      .then((bmp) => { atlas.put(localCell(LOCAL_IDS.indexOf(id)), bmp, 4); state.set(id, 2); }).catch(() => {});
  }
  return {
    object: mesh,
    spots,
    stats: () => ({ signs: spots.length, loaded: [...state.values()].filter((v) => v === 2).length }),
    frame(dt, cam, night) {
      mat.emissiveIntensity = 0.1 + 0.75 * night;
      for (const s of spots) {
        const st = state.get(s.id) || 0;
        if (st === 2) continue;
        if (!st) { placeholder(s.id); state.set(s.id, 1); }
        if (st === 1 && Math.hypot(cam.x - s.x, cam.z - s.z) < NEAR) { state.set(s.id, 1.5); load(s.id); }
      }
    },
    forceLoad() { for (const id of LOCAL_IDS) if ((state.get(id) || 0) < 1.5) { if (!state.get(id)) placeholder(id); state.set(id, 1.5); load(id); } },
  };
}
