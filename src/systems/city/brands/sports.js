// הספורט (סבב 4, בקשת הבעלים): כל 16 סמלי הקבוצות.
//   האצטדיון — שלטי לד סביב המגרש (סמל + שם, מתחלפים), באנרים על החזית החיצונית (מתחלפים), דגלים על שפת הגג (16, קבועים),
//              ולוח התוצאות (מחליף את שני המסכים של landmarks: משחק אחר כל 25 שנ', סמלים + שמות + תוצאה).
//   אולם הכדורסל — האולם הגדול ברובע הספורט: שלט "היכל הכדורסל" עם שני סמלים מתחלפים ו-8 דגלי הליגה על הגג.
// הכול רשת אחת (קריאת ציור אחת) על האטלס המשותף. הסיבוב — החלפת uv בלבד (בלי העלאה לכרטיס).
// הסמלים: עד הטעינה — הסמל הקטן (קוד, MICRO); כשהמצלמה בטווח ~650 מ' — הסמל הגדול מפוענח ב-Worker ומועלה לתא שלו.
import * as THREE from 'three';
import { TEAMS } from '../../../../quarry/teams/meta.js';
import { MICRO } from '../../../../quarry/teams/micro.js';
import { builder, setQuadUV } from './geom.js';
import { decode } from './decode.js';
import { TEAM_IDS, FOOTBALL, BASKETBALL, crestCell, teamNameCell, SCORE, ARENA, flatPt } from './cells.js';
import { say, rrect, FONT } from './text.js';

const CRESTS = {
  TRB: () => import('../../../../quarry/teams/data/crest_TRB.js'),
  NML: () => import('../../../../quarry/teams/data/crest_NML.js'),
  HOF: () => import('../../../../quarry/teams/data/crest_HOF.js'),
  MSL: () => import('../../../../quarry/teams/data/crest_MSL.js'),
  SDE: () => import('../../../../quarry/teams/data/crest_SDE.js'),
  GVA: () => import('../../../../quarry/teams/data/crest_GVA.js'),
  MRK: () => import('../../../../quarry/teams/data/crest_MRK.js'),
  HVA: () => import('../../../../quarry/teams/data/crest_HVA.js'),
  'TRB-BK': () => import('../../../../quarry/teams/data/crest_TRB-BK.js'),
  MGD: () => import('../../../../quarry/teams/data/crest_MGD.js'),
  RKB: () => import('../../../../quarry/teams/data/crest_RKB.js'),
  MRN: () => import('../../../../quarry/teams/data/crest_MRN.js'),
  GSR: () => import('../../../../quarry/teams/data/crest_GSR.js'),
  KFR: () => import('../../../../quarry/teams/data/crest_KFR.js'),
  MNH: () => import('../../../../quarry/teams/data/crest_MNH.js'),
  SNT: () => import('../../../../quarry/teams/data/crest_SNT.js'),
};
const NEAR = 650;       // טווח הטעינה של הסמלים הגדולים
const HIDE = 1800;      // מעבר לזה הרשת מוסתרת
const tidx = (id) => TEAM_IDS.indexOf(id);
const fullName = (id) => (TEAMS[id] && (TEAMS[id].full || TEAMS[id].name)) || id;

function ringInfo(poly) {
  let cx = 0, cz = 0; for (const p of poly) { cx += p[0]; cz += p[1]; } cx /= poly.length; cz /= poly.length;
  return { cx, cz };
}

export function buildSports({ world, env, atlas, lm, ctx }) {
  const B = builder();
  const blds = world.buildings || [];
  const st = blds.find((b) => b.poi === 'stadium');
  const rot = [];      // { at, list (מזהי קבוצות), k (היסט), period, kind: 'crest'|'name' }
  const uvCrest = (id) => atlas.uv(crestCell(tidx(id)), 1);
  const uvName = (id) => atlas.uv(teamNameCell(tidx(id)), 1);
  const dark = flatPt(atlas, 'dark'), metal = flatPt(atlas, 'metal'), white = flatPt(atlas, 'white');
  const centers = [];
  let board = null, hidOld = 0;

  // ---------- האצטדיון ----------
  if (st && st.poly && st.poly.length > 3) {
    const ring = st.poly, n = ring.length;
    const { cx, cz } = ringInfo(ring);
    const y0 = env.H(cx, cz) + 0.05, H = st.h || 32;
    centers.push([cx, cz]);
    let far = 0, ang = 0;
    for (const p of ring) { const d = Math.hypot(p[0] - cx, p[1] - cz); if (d > far) { far = d; ang = Math.atan2(p[1] - cz, p[0] - cx); } }
    const ux = Math.cos(ang), uz = Math.sin(ang), vx = -uz, vz = ux;
    const P = (u, v) => [cx + ux * u + vx * v, cz + uz * u + vz * v];
    // 1) שלטי לד סביב המגרש (110×72): לאורך הצדדים הארוכים ומאחורי השערים
    let li = 0;
    const led = (u, v, nx, nz, w) => {
      const [x, z] = P(u, v), y = y0 + 0.62;
      const tx = nz, tz = -nx; // לאורך השלט (ימין של מי שמביט מהמגרש)
      B.box(x - nx * 0.12, y, z - nz * 0.12, w, 1.05, 0.2, Math.atan2(tz, tx), dark);
      const team = TEAM_IDS[li % 16];
      // RTL: הסמל מימין, השם משמאלו
      const cw = 0.92, nw = 0.92 * (256 / 48);
      const gap = (w - cw - nw) / 3;
      const xr = w / 2 - gap - cw / 2, xl = xr - cw / 2 - gap - nw / 2;
      const at1 = B.panel(x + tx * xr + nx * 0.05, y, z + tz * xr + nz * 0.05, cw, cw, nx, nz, uvCrest(team));
      const at2 = B.panel(x + tx * xl + nx * 0.05, y, z + tz * xl + nz * 0.05, nw, 0.92, nx, nz, uvName(team));
      rot.push({ at: at1, list: TEAM_IDS, k: li, period: 6, kind: 'crest' }, { at: at2, list: TEAM_IDS, k: li, period: 6, kind: 'name' });
      li++;
    };
    for (const sd of [-1, 1]) {
      for (let u = -48; u <= 48.1; u += 8) { const v = sd * 39.5; const nn = [-vx * sd, -vz * sd]; led(u, v, nn[0], nn[1], 7.6); }
      for (let v = -24; v <= 24.1; v += 8) { const u = sd * 59; led(u, v, -ux * sd, -uz * sd, 7.6); }
    }
    // 2) באנרים על החזית החיצונית: 16 נקודות לאורך ההיקף, לא מול שלט השם (בציר הקצר)
    const per = []; let tot = 0;
    for (let k = 0; k < n; k++) { const a = ring[k], b = ring[(k + 1) % n]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); per.push(L); tot += L; }
    const along = (t) => { let s = t * tot; for (let k = 0; k < n; k++) { if (s <= per[k]) { const a = ring[k], b = ring[(k + 1) % n], f = s / per[k]; return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, ex: (b[0] - a[0]) / per[k], ez: (b[1] - a[1]) / per[k] }; } s -= per[k]; } return null; };
    let bi = 0;
    for (let i = 0; i < 24 && bi < 16; i++) {
      const p = along((i + 0.5) / 24); if (!p) continue;
      let nx = p.ez, nz = -p.ex;
      if (nx * (p.x - cx) + nz * (p.z - cz) < 0) { nx = -nx; nz = -nz; }
      const side = Math.abs(nx * vx + nz * vz); // מול הציר הקצר — שם השלט של האצטדיון
      if (side > 0.93) continue;
      const x = p.x + nx * 0.45, z = p.z + nz * 0.45;
      const yc = y0 + H - 12.5;
      B.box(x - nx * 0.12, yc - 0.5, z - nz * 0.12, 5.6, 8.6, 0.14, Math.atan2(nx, -nz) , dark);
      const a1 = B.panel(x + nx * 0.05, yc + 1.2, z + nz * 0.05, 5.2, 5.2, nx, nz, uvCrest(TEAM_IDS[bi]));
      const a2 = B.panel(x + nx * 0.05, yc - 2.9, z + nz * 0.05, 5.2, 5.2 * 48 / 256, nx, nz, uvName(TEAM_IDS[bi]));
      rot.push({ at: a1, list: TEAM_IDS, k: bi, period: 9, kind: 'crest' }, { at: a2, list: TEAM_IDS, k: bi, period: 9, kind: 'name' });
      bi++;
    }
    // 3) דגלים על שפת הגג: 16, אחד לכל קבוצה (קבועים)
    for (let i = 0; i < 16; i++) {
      const p = along((i + 0.25) / 16); if (!p) continue;
      let nx = p.ez, nz = -p.ex;
      if (nx * (p.x - cx) + nz * (p.z - cz) < 0) { nx = -nx; nz = -nz; }
      const x = p.x - nx * 0.6, z = p.z - nz * 0.6, yb = y0 + H;
      B.box(x, yb + 3.2, z, 0.14, 6.4, 0.14, 0, metal);
      // הדגל: ניצב לרדיוס, נפרש הצידה מהתורן; שני צדדים
      const tx = -nz, tz = nx, fx = x + tx * 1.62, fz = z + tz * 1.62, fy = yb + 5.2;
      const uv = uvCrest(TEAM_IDS[i]), du = (uv[3] - uv[1]) / 6;
      const cut = [uv[0], uv[1] + du, uv[2], uv[3] - du];
      B.panel(fx + nx * 0.02, fy, fz + nz * 0.02, 3, 2, nx, nz, cut);
      B.panel(fx - nx * 0.02, fy, fz - nz * 0.02, 3, 2, -nx, -nz, [cut[2], cut[1], cut[0], cut[3]]);
    }
    // 4) לוח התוצאות: במקום שני המסכים של landmarks (26×13 מול המרכז)
    board = { list: [] };
    for (const sd of [-1, 1]) {
      const x = cx + ux * far * 0.66 * sd, z = cz + uz * far * 0.66 * sd, y = y0 + H - 6;
      const nx = -ux * sd, nz = -uz * sd, tx = nz, tz = -nx;
      B.panel(x + nx * 0.85, y, z + nz * 0.85, 26, 13, nx, nz, [dark[0], dark[1], dark[0], dark[1]]);
      const home = B.panel(x + tx * 7 + nx * 1.0, y + 2.4, z + tz * 7 + nz * 1.0, 7, 7, nx, nz, uvCrest(FOOTBALL[0]));
      const away = B.panel(x - tx * 7 + nx * 1.0, y + 2.4, z - tz * 7 + nz * 1.0, 7, 7, nx, nz, uvCrest(FOOTBALL[1]));
      B.panel(x + nx * 1.0, y - 3.6, z + nz * 1.0, 24.5, 24.5 / 4, nx, nz, atlas.uv(SCORE, 1));
      board.list.push({ home, away, x, y, z, nx, nz });
    }
    // הסתרת המסכים הישנים (PlaneGeometry 26×13 של landmarks) — הלוח החדש באותו מקום
    // (סבב 4: השלטים של landmarks ברשת אחת — lm.hideBoards מכווץ את שני המסכים; ה-traverse — גיבוי לרשתות נפרדות)
    if (lm && lm.hideBoards) hidOld += lm.hideBoards();
    if (lm && lm.group) lm.group.traverse((o) => { const p = o.geometry && o.geometry.parameters; if (o.isMesh && p && p.width === 26 && p.height === 13) { o.visible = false; hidOld++; } });
  }

  // ---------- אולם הכדורסל: האולם הגדול ברובע הספורט ----------
  const area = (poly) => { let s = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
  const halls = blds.filter((b) => b.district === 'sports' && b.style === 'hall' && b.poly && b.poly.length >= 4).sort((a, b) => area(b.poly) - area(a.poly));
  let arena = null;
  if (halls.length) {
    const b = halls[0], poly = b.poly, n = poly.length;
    const { cx, cz } = ringInfo(poly);
    const yb = env.H(cx, cz) + (b.h || 10.8);
    centers.push([cx, cz]);
    // הצלע הקרובה לכביש
    let best = null;
    for (let k = 0; k < n; k++) {
      const a = poly[k], c = poly[(k + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (L < 12) continue;
      const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
      const r = env.roadDist ? env.roadDist(mx, mz) : null; const d = r ? r.dist : 0;
      if (!best || d < best.d) best = { a, c, L, mx, mz, d };
    }
    if (best) {
      const ex = (best.c[0] - best.a[0]) / best.L, ez = (best.c[1] - best.a[1]) / best.L;
      let nx = ez, nz = -ex; if (nx * (best.mx - cx) + nz * (best.mz - cz) < 0) { nx = -nx; nz = -nz; }
      const tx = nz, tz = -nx;
      const W = Math.min(best.L * 0.92, 28), Hs = W / 8 * 1.15;
      const x = best.mx - nx * 0.4, z = best.mz - nz * 0.4, y = yb + Hs / 2 + 0.5;
      for (const s of [-0.42, 0.42]) B.box(x + tx * W * s, yb + 0.25, z + tz * W * s, 0.2, 0.5, 0.2, 0, metal);
      B.box(x - nx * 0.15, y, z - nz * 0.15, W + 0.3, Hs + 0.3, 0.25, Math.atan2(tz, tx), dark);
      const cs = Hs * 0.92, tw = W - 2 * cs - 1.4;
      B.panel(x + nx * 0.05, y, z + nz * 0.05, tw, Math.min(Hs * 0.9, tw / 8), nx, nz, atlas.uv(ARENA, 1));
      const r1 = B.panel(x + tx * (W / 2 - cs / 2 - 0.1) + nx * 0.05, y, z + tz * (W / 2 - cs / 2 - 0.1) + nz * 0.05, cs, cs, nx, nz, uvCrest(BASKETBALL[0]));
      const r2 = B.panel(x - tx * (W / 2 - cs / 2 - 0.1) + nx * 0.05, y, z - tz * (W / 2 - cs / 2 - 0.1) + nz * 0.05, cs, cs, nx, nz, uvCrest(BASKETBALL[1]));
      rot.push({ at: r1, list: BASKETBALL, k: 0, period: 7, step: 2, kind: 'crest' }, { at: r2, list: BASKETBALL, k: 1, period: 7, step: 2, kind: 'crest' });
      // 8 דגלי הליגה לאורך הגג (באמצע, מקבילים לחזית)
      const dx = -nx, dz = -nz; // פנימה
      for (let i = 0; i < 8; i++) {
        const s = (i - 3.5) / 3.5 * (W / 2 - 1.5);
        const px = best.mx + dx * 4 + tx * s, pz = best.mz + dz * 4 + tz * s;
        B.box(px, yb + 2.5, pz, 0.1, 5, 0.1, 0, metal);
        const uv = uvCrest(BASKETBALL[i]), du = (uv[3] - uv[1]) / 6, cut = [uv[0], uv[1] + du, uv[2], uv[3] - du];
        const fx = px - tx * 0.95, fz = pz - tz * 0.95;
        B.panel(fx + nx * 0.02, yb + 4.2, fz + nz * 0.02, 1.8, 1.2, nx, nz, cut);
        B.panel(fx - nx * 0.02, yb + 4.2, fz - nz * 0.02, 1.8, 1.2, -nx, -nz, [cut[2], cut[1], cut[0], cut[3]]);
      }
      arena = { id: b.id, x: cx, z: cz, sx: x, sy: y, sz: z, nx, nz };
    }
  }
  if (!B.count()) return null;
  const geo = B.finish('brands-sports');
  const uvA = geo.attributes.uv;
  const mat = new THREE.MeshStandardMaterial({ map: atlas.texture, emissiveMap: atlas.texture, emissive: 0xffffff, emissiveIntensity: 0.12, roughness: 0.6, metalness: 0.05 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'brands-sports';
  mesh.receiveShadow = true;

  // ---------- הציור באטלס ----------
  const painted = new Set(), loaded = new Set();
  function paintTeam(id, prio) {
    const i = tidx(id), t = TEAMS[id];
    atlas.paint(crestCell(i), (g, w, h) => {
      g.fillStyle = t.shirt; g.fillRect(0, 0, w, h);
      if (MICRO[id]) { try { MICRO[id](g, w * 0.1, h * 0.1, w * 0.8, {}); } catch { /* */ } }
    }, prio);
    atlas.paint(teamNameCell(i), (g, w, h) => {
      g.fillStyle = t.shirt; g.fillRect(0, 0, w, h);
      g.fillStyle = t.c2 || '#ffffff'; g.fillRect(0, h - 5, w, 5);
      say(g, fullName(id), w / 2, h / 2 - 2, w - 16, 32, t.num || '#ffffff', 'center', 800);
    }, prio);
  }
  let match = 0, score = [2, 1], minute = 63;
  function paintScore() {
    const h = FOOTBALL[match % 8], a = FOOTBALL[(match + 1 + (Math.floor(match / 8) % 7)) % 8];
    board.home = h; board.away = a;
    atlas.paint(SCORE, (g, w, H) => {
      const grd = g.createLinearGradient(0, 0, w, 0); grd.addColorStop(0, TEAMS[a].shirt); grd.addColorStop(0.5, '#0a141d'); grd.addColorStop(1, TEAMS[h].shirt);
      g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, H); g.globalAlpha = 0.7; g.fillStyle = grd; g.fillRect(0, 0, w, H); g.globalAlpha = 1;
      rrect(g, 380, 34, 264, 150, 18); g.fillStyle = '#05090d'; g.fill();
      say(g, `${score[0]} : ${score[1]}`, 512, 112, 240, 118, '#FFE08A', 'center', 900);
      say(g, fullName(h), 868, 100, 300, 64, '#ffffff', 'center', 800);
      say(g, fullName(a), 156, 100, 300, 64, '#ffffff', 'center', 800);
      say(g, `ליגת טורבו · דקה ${minute}'`, 512, 220, 700, 34, '#cfe3f5', 'center', 600);
    }, 1);
    for (const bl of board.list) { setQuadUV(uvA, bl.home, uvCrest(h)); setQuadUV(uvA, bl.away, uvCrest(a)); }
    uvA.needsUpdate = true;
  }
  function paintArena() {
    atlas.paint(ARENA, (g, w, h) => {
      const grd = g.createLinearGradient(0, 0, w, 0); grd.addColorStop(0, '#e67e22'); grd.addColorStop(1, '#b4561a');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1b1e21'; g.fillRect(0, h - 14, w, 14);
      say(g, 'היכל הכדורסל טורבו סיטי', w / 2, h / 2 - 6, w - 60, 78, '#ffffff', 'center', 900);
    }, 1);
  }
  function loadCrests() {
    for (const id of TEAM_IDS) {
      if (loaded.has(id) || !CRESTS[id]) continue;
      loaded.add(id);
      CRESTS[id]().then((m) => decode({ kind: 'rects', part: m.default, w: 256, h: 256, bg: TEAMS[id].shirt, pad: 0.07, fit: 'contain' }, 2))
        .then((bmp) => atlas.put(crestCell(tidx(id)), bmp, 3)).catch(() => {});
    }
  }

  // ---------- הפריים ----------
  let t = 0, nextMatch = 25, inRange = false;
  return {
    object: mesh,
    stats: () => ({ tris: geo.attributes.position.count / 3, rot: rot.length / 2, hidOld, arena, boards: board ? board.list.map(({ x, y, z, nx, nz }) => ({ x, y, z, nx, nz })) : [], crests: loaded.size }),
    frame(dt, cam, night) {
      let d = 1e9; for (const [x, z] of centers) d = Math.min(d, Math.hypot(cam.x - x, cam.z - z));
      mesh.visible = d < HIDE;
      if (!mesh.visible) return;
      mat.emissiveIntensity = 0.12 + 0.7 * night;
      if (!painted.size) { for (const id of TEAM_IDS) { paintTeam(id, 0); painted.add(id); } if (board) paintScore(); paintArena(); }
      if (d < NEAR && !inRange) { inRange = true; loadCrests(); }
      t += dt;
      // סיבוב: כל מלבן מחליף קבוצה במחזור שלו
      let dirty = false;
      for (const r of rot) {
        const step = Math.floor(t / r.period);
        if (r.last === step) continue;
        r.last = step;
        const id = r.list[(r.k + step * (r.step || 1)) % r.list.length];
        setQuadUV(uvA, r.at, r.kind === 'crest' ? uvCrest(id) : uvName(id));
        dirty = true;
      }
      if (dirty) uvA.needsUpdate = true;
      if (board && t > nextMatch) {
        nextMatch = t + 25; match++;
        score = [Math.floor(((match * 7) % 5) * 0.8), Math.floor(((match * 3) % 4) * 0.7)]; minute = 10 + ((match * 37) % 80);
        paintScore();
      }
    },
    forceLoad() { if (!painted.size) { for (const id of TEAM_IDS) { paintTeam(id, 0); painted.add(id); } if (board) paintScore(); paintArena(); } inRange = true; loadCrests(); },
  };
}
