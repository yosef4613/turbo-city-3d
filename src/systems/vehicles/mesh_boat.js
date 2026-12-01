// כלי רכב — 3 הסירות בקוד: גוף V מקו הסיפון של המחצבה (boatOutline), פס מים, פס צבע, סיפון, ומבנה העל מ-BOAT_PARTS
// (תאים עם רצועת חלונות, שמשה, מנוע חיצוני, מעקה, גלגל הצלה, דגל, תורן ומכ"ם, קשת דייגים, תוף רשת).
// ציר הסירה: x לאורך (+ לחרטום), y לרוחב (+ ימין), z למעלה מקו המים → three: (y, z, ‎-x). הראשית — על קו המים במרכז.
import * as THREE from 'three';
import { GeoBuilder, lin } from './geo.js';
import { LG, lightsGeo } from './mesh_car.js';

const B3 = (x, y, z) => [y, z, -x];

export function boatOutline(b) {
  const L = b.L, B = b.B, S = b.shape;
  const bl = L * S.bow, sl = L * S.stern, xs = [];
  const nb = 12, ns = 4;
  for (let i = 0; i <= ns; i++) xs.push(-L / 2 + (sl * i) / ns);
  const mid = Math.max(2, Math.round((L - bl - sl) / (L * 0.12)));
  for (let i = 1; i < mid; i++) xs.push(-L / 2 + sl + ((L - bl - sl) * i) / mid);
  for (let i = 0; i < nb; i++) xs.push(L / 2 - bl + (bl * i) / nb);
  xs.push(L / 2 - bl * 0.02);
  const lerp = (a, c, t) => a + (c - a) * t;
  const w = (x) => {
    if (x > L / 2 - bl) { const u = (x - (L / 2 - bl)) / bl; return (B / 2) * Math.pow(Math.max(0, 1 - Math.pow(u, S.bp || 1.9)), S.bq || 0.6); }
    if (x < -L / 2 + sl) { const u = (-L / 2 + sl - x) / sl; return (B / 2) * lerp(1, S.tr, u * u); }
    return B / 2;
  };
  const sheer = (x) => (x > L / 2 - bl * 1.6 ? S.sheer * Math.pow((x - (L / 2 - bl * 1.6)) / (bl * 1.6), 2) : 0);
  return xs.map((x) => [x, Math.max(0.02, w(x)), sheer(x)]);
}

export function buildBoat(info) {
  const b = info.b, lv = b.lv;
  const Bd = { shell: new GeoBuilder(), glass: new GeoBuilder(), detail: new GeoBuilder(), lights: new GeoBuilder() };
  const glows = [];
  const st = boatOutline(b);
  const L = b.L;
  // ---- הגוף ----
  const keel = (x) => {
    const u = (x + L / 2) / L; // 0 ירכתיים → 1 חרטום
    return -b.draft * (u > 0.75 ? Math.max(0.15, 1 - Math.pow((u - 0.75) / 0.25, 1.4) * 0.85) : 1);
  };
  const sec = (x, w, sh) => {
    const zd = b.fb + sh;
    const kd = keel(x);
    // מהשדרית לסיפון (צד ימין): שדרית, סנטר, קו מים, שפת הסיפון
    return [[0, kd], [w * 0.42, kd * 0.62], [w * 0.8, kd * 0.2], [w * 0.95, 0.02], [w * 0.99, zd * 0.55], [w, zd]];
  };
  const NSx = 6;
  const rows = st.map(([x, w, sh]) => ({ x, pts: sec(x, w, sh), zd: b.fb + sh, w }));
  const paint = { c: [1, 1, 1], m: 1 };
  const boot = { c: lin(lv.boot), m: 0 }, stripe = { c: lin(lv.stripe), m: 0 };
  const deckA = { c: lin(lv.deck), mr: [0, 0.75] };
  // רשת אינדקסית לנורמלים חלקים
  const R = NSx * 2 - 1;
  const pos = [];
  for (const r of rows) {
    const ring = [];
    for (let k = NSx - 1; k >= 1; k--) ring.push([-r.pts[k][0], r.pts[k][1]]);
    for (let k = 0; k < NSx; k++) ring.push([r.pts[k][0], r.pts[k][1]]);
    for (const [y, z] of ring) pos.push(...B3(r.x, y, z));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const idx = [];
  for (let s = 0; s < rows.length - 1; s++) for (let j = 0; j < R - 1; j++) {
    const a = s * R + j, bb = s * R + j + 1, c = (s + 1) * R + j, d = (s + 1) * R + j + 1;
    idx.push(a, c, bb, bb, c, d);
  }
  g.setIndex(idx);
  g.computeVertexNormals();
  const P = g.attributes.position.array, N = g.attributes.normal.array;
  for (let s = 0; s < rows.length - 1; s++) for (let j = 0; j < R - 1; j++) {
    const ks = [s * R + j, (s + 1) * R + j, s * R + j + 1, (s + 1) * R + j + 1];
    const zm = (P[ks[0] * 3 + 1] + P[ks[3] * 3 + 1]) / 2;
    const zd = (rows[s].zd + rows[s + 1].zd) / 2;
    const a = zm < 0.06 ? boot : zm > zd - 0.3 && zm < zd - 0.14 ? stripe : paint;
    for (const k of [ks[0], ks[1], ks[2], ks[2], ks[1], ks[3]]) Bd.shell.vert(P[k * 3], P[k * 3 + 1], P[k * 3 + 2], N[k * 3], N[k * 3 + 1], N[k * 3 + 2], a, P[k * 3 + 2] * 5, P[k * 3 + 1] * 5);
  }
  g.dispose();
  // הסיפון והמראה האחורית
  for (let s = 0; s < rows.length - 1; s++) {
    const r0 = rows[s], r1 = rows[s + 1];
    const q = (r, sgn) => B3(r.x, sgn * r.w * 0.97, r.zd - 0.03);
    Bd.detail.quad(q(r0, -1), q(r0, 1), q(r1, 1), q(r1, -1), deckA);
    Bd.detail.quad(B3(r0.x, -r0.w, r0.zd), B3(r1.x, -r1.w, r1.zd), B3(r1.x, -r1.w * 0.97, r1.zd + 0.05), B3(r0.x, -r0.w * 0.97, r0.zd + 0.05), { c: lin('#f4f4f0'), mr: [0, 0.4] });
    Bd.detail.quad(B3(r0.x, r0.w * 0.97, r0.zd + 0.05), B3(r1.x, r1.w * 0.97, r1.zd + 0.05), B3(r1.x, r1.w, r1.zd), B3(r0.x, r0.w, r0.zd), { c: lin('#f4f4f0'), mr: [0, 0.4] });
  }
  {
    const r = rows[0];
    for (let k = 0; k < NSx - 1; k++) {
      const [y0, z0] = r.pts[k], [y1, z1] = r.pts[k + 1];
      Bd.shell.quad(B3(r.x, -y0, z0), B3(r.x, y0, z0), B3(r.x, y1, z1), B3(r.x, -y1, z1), k < 2 ? boot : paint);
    }
  }
  // ---- מבנה העל ----
  const deckZ = (x) => { let best = rows[0]; for (const r of rows) if (Math.abs(r.x - x) < Math.abs(best.x - x)) best = r; return best.zd; };
  const halfW = (x) => { let best = rows[0]; for (const r of rows) if (Math.abs(r.x - x) < Math.abs(best.x - x)) best = r; return best.w; };
  const boxB = (tgt, x0, x1, y0, y1, z0, z1, a, rr = 0.06) => {
    const c = B3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    tgt.rbox(c[0], c[1], c[2], Math.abs(y1 - y0), Math.abs(z1 - z0), Math.abs(x1 - x0), rr, a, 2);
  };
  for (const p of info.parts) {
    if (p.k === 'box') {
      const col = { c: lin(p.col), m: 0 };
      if (p.band) {
        boxB(Bd.shell, p.x0, p.x1, p.y0, p.y1, p.z0, p.band[0], col, 0.05);
        boxB(Bd.glass, p.x0 + 0.03, p.x1 - 0.03, p.y0 + 0.02, p.y1 - 0.02, p.band[0], p.band[1], {}, 0.03);
        boxB(Bd.shell, p.x0, p.x1, p.y0, p.y1, p.band[1], p.z1, col, 0.05);
      } else boxB(Bd.shell, p.x0, p.x1, p.y0, p.y1, p.z0, p.z1, col, 0.05);
      if (p.top) boxB(Bd.detail, p.x0 + 0.04, p.x1 - 0.04, p.y0 + 0.04, p.y1 - 0.04, p.z1, p.z1 + 0.02, { c: lin(p.top), mr: [0, 0.6] }, 0.01);
    } else if (p.k === 'glass') {
      // שמשה משופעת: מלמטה-קדימה למעלה-אחורה
      const ang = Math.atan2(p.z1 - p.z0, p.x1 - p.x0);
      const len = Math.hypot(p.z1 - p.z0, p.x1 - p.x0);
      const c = B3((p.x0 + p.x1) / 2, 0, (p.z0 + p.z1) / 2);
      Bd.glass.box(c[0], c[1], c[2], Math.abs(p.y1 - p.y0), 0.03, len, {}, 0, -ang, 0);
      Bd.detail.box(c[0], c[1] + (p.z1 - p.z0) / 2, c[2], Math.abs(p.y1 - p.y0) + 0.04, 0.04, 0.05, { c: lin('#d9dee3'), mr: [1, 0.15] });
    } else if (p.k === 'motor') {
      const z = deckZ(p.x) - 0.1;
      const c = B3(p.x - 0.25, 0, z + 0.35);
      Bd.detail.rbox(c[0], c[1], c[2], 0.42, 0.62, 0.5, 0.12, { c: lin('#f1f1ee'), mr: [0.2, 0.3] }, 2);
      Bd.detail.rbox(c[0], c[1] - 0.45, c[2] + 0.05, 0.22, 0.6, 0.25, 0.06, { c: lin('#1a1c1f'), mr: [0.2, 0.5] }, 1);
      Bd.detail.box(c[0], c[1] + 0.12, c[2] - 0.26, 0.38, 0.06, 0.02, { c: lin('#1d6fa5'), mr: [0, 0.4] });
    } else if (p.k === 'rail') {
      const xs = rows.filter((r) => (r.x + L / 2) / L >= p.f0 && (r.x + L / 2) / L <= p.f1);
      const chrome = { c: lin('#d9dee3'), mr: [1, 0.15] };
      for (const sgn of [-1, 1]) for (let i = 0; i < xs.length; i++) {
        const r = xs[i];
        const a = B3(r.x, sgn * r.w * 0.94, r.zd);
        if (i % 2 === 0) Bd.detail.cyl(a[0], a[1] + p.h / 2, a[2], 0.015, 0.015, p.h, 'y', chrome, 6);
        if (i + 1 < xs.length) {
          const r2 = xs[i + 1];
          const b2 = B3(r2.x, sgn * r2.w * 0.94, r2.zd);
          const dx = b2[0] - a[0], dz = b2[2] - a[2], dy = b2[1] - a[1];
          const len = Math.hypot(dx, dy, dz);
          const m = new THREE.Matrix4().lookAt(new THREE.Vector3(0, 0, 0), new THREE.Vector3(dx, dy, dz), new THREE.Vector3(0, 1, 0));
          m.multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
          m.setPosition((a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2 + p.h, (a[2] + b2[2]) / 2);
          Bd.detail.addGeom(new THREE.CylinderGeometry(0.02, 0.02, len, 6), m, chrome);
        }
      }
    } else if (p.k === 'ring') {
      const c = B3(p.x, p.y, p.z);
      const m = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(c[0] + Math.sign(c[0]) * 0.03, c[1], c[2]);
      Bd.detail.addGeom(new THREE.TorusGeometry(0.28, 0.07, 8, 18), m, { c: lin('#f05a1a'), mr: [0, 0.5] });
    } else if (p.k === 'flag') {
      const c = B3(p.x, p.y, p.z);
      Bd.detail.cyl(c[0], c[1] + 0.5, c[2], 0.015, 0.015, 1, 'y', { c: lin('#d9dee3'), mr: [1, 0.2] }, 6);
      Bd.detail.box(c[0], c[1] + 0.82, c[2] + 0.28, 0.01, 0.34, 0.5, { c: lin('#f4f6f8'), mr: [0, 0.8] });
      Bd.detail.box(c[0] + 0.007, c[1] + 0.94, c[2] + 0.28, 0.01, 0.05, 0.5, { c: lin('#1f4fa8'), mr: [0, 0.8] });
      Bd.detail.box(c[0] + 0.007, c[1] + 0.7, c[2] + 0.28, 0.01, 0.05, 0.5, { c: lin('#1f4fa8'), mr: [0, 0.8] });
    } else if (p.k === 'mast') {
      const c = B3(p.x, p.y, p.z0);
      const h = p.z1 - p.z0;
      const col = { c: lin(p.col), mr: [0.3, 0.4] };
      Bd.detail.cyl(c[0], c[1] + h / 2, c[2], 0.06, 0.09, h, 'y', col, 8);
      if (p.radar) Bd.detail.rbox(c[0], c[1] + h * 0.55, c[2], p.radar * 1.6, 0.08, 0.18, 0.04, { c: lin('#f4f6f8'), mr: [0, 0.4] }, 1);
      if (p.yard) Bd.detail.box(c[0], c[1] + h * 0.7, c[2], p.yard * 1.6, 0.06, 0.06, col);
      Bd.detail.cyl(c[0], c[1] + h + 0.08, c[2], 0.12, 0.12, 0.16, 'y', { c: lin('#f4f6f8'), mr: [0, 0.4] }, 10);
    } else if (p.k === 'gantry') {
      const c = B3(p.x, 0, deckZ(p.x));
      const col = { c: lin('#d8dcde'), mr: [0.5, 0.4] };
      for (const sg of [-1, 1]) Bd.detail.box(c[0] + sg * p.w, c[1] + p.h / 2, c[2], 0.1, p.h, 0.1, col);
      Bd.detail.box(c[0], c[1] + p.h, c[2], p.w * 2 + 0.1, 0.1, 0.1, col);
    } else if (p.k === 'hcyl') {
      const c = B3(p.x, 0, p.z);
      Bd.detail.cyl(c[0], c[1], c[2], p.r, p.r, p.w * 2 * 0.98, 'x', { c: lin(p.col), mr: [0, 0.85] }, 16);
      for (const sg of [-1, 1]) Bd.detail.cyl(c[0] + sg * p.w, c[1], c[2], p.r * 1.08, p.r * 1.08, 0.05, 'x', { c: lin(p.end), mr: [0.2, 0.5] }, 16);
    } else if (p.k === 'flat') {
      boxB(Bd.detail, p.x0, p.x1, -p.w, p.w, p.z - 0.06, p.z, { c: lin(p.col), mr: [0, 0.75] }, 0.02);
    } else if (p.k === 'tender') {
      const c = B3(p.x, 0, deckZ(p.x) + 0.35);
      const m = new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(c[0], c[1], c[2]);
      Bd.detail.addGeom(new THREE.CapsuleGeometry(0.32, p.len - 0.64, 4, 10), m, { c: lin('#7d858e'), mr: [0, 0.7] });
    }
  }
  // פנסי ניווט: ירוק ימין, אדום שמאל, לבן בתורן ובירכתיים
  const nav = info.nav;
  const navL = (x, y, z, col, n) => {
    const c = B3(x, y, z);
    Bd.lights.rbox(c[0], c[1], c[2], 0.09, 0.07, 0.12, 0.02, { c: lin(col), mr: [0, 0.2], g: LG.aux }, 1);
    glows.push({ p: c, n, size: 0.55, g: LG.aux, col, omni: true });
  };
  navL(nav.side[0], nav.side[1], nav.side[2], '#20d050', [1, 0, 0]);
  navL(nav.side[0], -nav.side[1], nav.side[2], '#ff2020', [-1, 0, 0]);
  navL(nav.mast[0], nav.mast[1], nav.mast[2] + 0.25, '#fff4d8', [0, 1, 0]);
  navL(nav.stern[0], nav.stern[1], nav.stern[2], '#fff4d8', [0, 0, 1]);
  // פנס עבודה / זרקור קדמי (head)
  {
    const x = L * 0.3, c = B3(x, 0, deckZ(x) + 0.3);
    Bd.lights.rbox(c[0], c[1], c[2], 0.16, 0.12, 0.08, 0.03, { c: lin('#cfd7de'), mr: [0.2, 0.1], g: LG.head }, 1);
    glows.push({ p: [c[0], c[1], c[2] - 0.06], n: [0, 0, -1], size: 0.9, g: LG.head, col: '#fff4e0' });
  }
  void halfW;
  return {
    shell: Bd.shell.build('paint'), glass: Bd.glass.build('plain'), detail: Bd.detail.build('detail'), lights: lightsGeo(Bd.lights),
    glows, wheels: [],
  };
}
