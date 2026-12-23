// מגדל הרקיע מבפנים — החיבור (r4-gfx-inside2): מהנתונים הטהורים של interior_props.js לרשתות, טקסטורות וחומרים, אטלס השלטים,
// האור לפי השעה, ותא המעלית שעולה באמת. הבקר (interior.js) קורא לכאן בשורות בודדות (מסומנות interior_surf).
import * as THREE from 'three';
import { SKY } from './layout.js';
import { SURF, createSurfMaterial, createSurfUniforms, applyBake, createActionMarks } from '../../../shared/interior_surf.js';
import { CAB_H, RING } from './interior_props.js';
import { DRAW } from './interior_signs.js';

// ---------- נתונים → three ----------
function geoOf(d) {
  const g = new THREE.BufferGeometry();
  for (const k of Object.keys(d)) g.setAttribute(k, new THREE.BufferAttribute(d[k][0], d[k][1], d[k][2]));
  return g;
}
function bakeOf(b) {
  const tex = new THREE.DataTexture(b.data, b.w, b.h, THREE.RGBAFormat);
  tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  return { ...b, tex };
}

// ---------- אטלס השלטים (קנבס אחד לכל המגדל) ----------
export function makeAtlas(world) {
  const N = 2048, c = document.createElement('canvas'); c.width = N; c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true });
  let x = 0, y = 0, rowH = 0; const jobs = [];
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return {
    tex,
    // cells: [רוחב, גובה, שם הציור, …ערכים] → המלבנים, לפי הסדר (אורזים מהגבוה לנמוך)
    add(cells) {
      const rects = [];
      for (const i of cells.map((_, k) => k).sort((a, b) => cells[b][1] - cells[a][1])) {
        const [w, h, name, ...args] = cells[i];
        if (x + w > N) { x = 0; y += rowH + 4; rowH = 0; }
        jobs.push([x, y, w, h, name, args]);
        rects[i] = { u0: (x + 0.5) / N, v0: 1 - (y + h - 0.5) / N, u1: (x + w - 0.5) / N, v1: 1 - (y + 0.5) / N };
        x += w + 4; rowH = Math.max(rowH, h);
      }
      return rects;
    },
    // הציור — שלט בכל צעד
    *paintSteps() { for (const [ax, ay, w, h, name, args] of jobs) { g.save(); g.translate(ax, ay); DRAW[name](g, w, h, ...args, world); g.restore(); yield; } jobs.length = 0; tex.needsUpdate = true; },
  };
}
export function signsGeometry(list) {
  const P = [], N = [], U = [];
  for (const s of list) {
    // הפנים של השלט פונים לכיוון yaw (קדימה = (sin, ‎-cos)); tilt — הראש נוטה אחורה (לוח משופע)
    const fx = Math.sin(s.yaw), fz = -Math.cos(s.yaw), rx = Math.cos(s.yaw), rz = Math.sin(s.yaw);
    const hw = s.w / 2, x = s.x + fx * 0.02, z = s.z + fz * 0.02, st = Math.sin(s.tilt || 0), ct = Math.cos(s.tilt || 0), y1 = s.y + ct * s.h, bx = -fx * st * s.h, bz = -fz * st * s.h;
    // שמאל־ימין במבט מול השלט: ימין המתבונן = ‎-r
    const A = [x + rx * hw, s.y, z + rz * hw], B = [x - rx * hw, s.y, z - rz * hw], C = [x - rx * hw + bx, y1, z - rz * hw + bz], D = [x + rx * hw + bx, y1, z + rz * hw + bz];
    const r = s.r;
    for (const [p, uv] of [[A, [r.u0, r.v0]], [B, [r.u1, r.v0]], [C, [r.u1, r.v1]], [A, [r.u0, r.v0]], [C, [r.u1, r.v1]], [D, [r.u0, r.v1]]]) { P.push(...p); N.push(fx, 0, fz); U.push(...uv); }
  }
  const gm = new THREE.BufferGeometry();
  gm.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  gm.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  gm.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  return gm;
}
const resolve = (signs, rects) => signs.map((s) => ({ ...s, r: rects[s.r] }));

// ---------- קומה ----------
// הפרמטרים של העבודה 'skytower.geo' (core/interior_jobs.js) — נתונים בלבד
export const floorArgs = (world, quality, ticket) => ({ pois: (world.poi || []).map((p) => ({ id: p.id, x: p.x, z: p.z })), ticket, quality });
export function buildFloor(D, atlas) { // D — תוצאת buildFloorData
  return { mainGeo: geoOf(D.main), glassGeo: geoOf(D.glass), bake: bakeOf(D.bake), tris: D.tris, signs: resolve(D.signs, atlas.add(D.cells)), colliders: D.colliders, spots: D.spots, actions: D.actions };
}

// ---------- החומרים ----------
let MATS = null;
export function materials() {
  if (MATS) return MATS;
  // תוכנית שיידר אחת (של הפנים), ולכל קומה ולתא — מפה אפויה וערכים משלהם. נשמרים בין כניסות, כדי שלא יתקמפלו שוב
  const surf = () => { const u = createSurfUniforms(); return { u, mat: createSurfMaterial(u) }; };
  const glass = new THREE.MeshBasicMaterial({ color: 0xcfe6f2, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  const sign = new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide });
  glass.fog = false; sign.fog = false;
  MATS = { lobby: surf(), deck: surf(), cab: surf(), glass, sign };
  MATS.lobby.k = MATS.deck.k = MATS.cab.k = 1;
  return MATS;
}
// האור האפוי לא תלוי בשעה, אבל המגדל מצויר בשכבה של העיר — והחשיפה שלה משתנה (יום 0.46, לילה 0.69). מחזירים אותו לחשיפה
// הקבועה של כל שאר הפנים (render/index.js, INTERIOR_EXPOSURE)
const EXPOSURE = 0.38;
const steady = (mesh, m) => { mesh.onBeforeRender = (r) => { m.u.uGain.value = (m.k * EXPOSURE) / (r.toneMappingExposure || EXPOSURE); }; };
// עולם → צירי המפה האפויה (מקבילים לגוש)
const _t = new THREE.Matrix4();
function setInv(u, x, y, z) { u.uInv.value.makeRotationY(-SKY.ang).multiply(_t.makeTranslation(-x, -y, -z)); }
// האור לפי השעה: ביום — אור יום מהזכוכית; בלילה — הלובי חם ומואר, והתצפית עמומה כדי לראות את העיר
export function setLight(M, n) {
  const mix = (a, b) => a + (b - a) * n, set = (c, d, e) => c.value.setRGB(mix(d[0], e[0]), mix(d[1], e[1]), mix(d[2], e[2]));
  const L = M.lobby.u, D = M.deck.u, C = M.cab.u;
  set(L.uAmb, [0.6, 0.6, 0.6], [0.46, 0.42, 0.38]); set(L.uAmbG, [0.42, 0.39, 0.35], [0.34, 0.3, 0.25]); M.lobby.k = mix(0.96, 0.98);
  set(D.uAmb, [0.56, 0.57, 0.6], [0.25, 0.235, 0.24]); set(D.uAmbG, [0.36, 0.34, 0.32], [0.14, 0.12, 0.11]); M.deck.k = mix(1.08, 1.05);
  set(C.uAmb, [0.55, 0.55, 0.56], [0.3, 0.28, 0.27]); set(C.uAmbG, [0.36, 0.34, 0.31], [0.22, 0.2, 0.18]);
  L.uDay.value = D.uDay.value = C.uDay.value = 1 - n;
  M.glass.opacity = mix(0.1, 0.05);
}
// חיבור המפה האפויה לחומר של הקומה, וסימוני הפעולות (F)
export function attach(M, F, group) {
  applyBake(M[F.kind].u, F.B.bake, { ceil: F.H }); setInv(M[F.kind].u, F.cx, F.y, F.cz);
  for (const o of group.children) if (o.material === M[F.kind].mat) steady(o, M[F.kind]);
  F.marks = createActionMarks(F.B.actions, { y: 0.045 }); if (F.marks) group.add(F.marks.mesh);
}
// כנפי הדלת: פליז מוברש (שתי תיבות w×h ברשת אחת, nvp קודקודים לכנף)
export function doorSurf(g, pv, pn, nvp, w, h) {
  const cA = new Float32Array(nvp * 6), par = new Float32Array(nvp * 8), fac = new Float32Array(nvp * 4), brass = new THREE.Color('#A98A55');
  for (let i = 0; i < nvp * 2; i++) {
    const j = i % nvp, side = Math.abs(pn[j * 3 + 2]) > 0.5;
    cA[i * 3] = brass.r; cA[i * 3 + 1] = brass.g; cA[i * 3 + 2] = brass.b;
    par[i * 4] = SURF.metal; par[i * 4 + 1] = side ? w : 0; par[i * 4 + 2] = side ? h : 0; par[i * 4 + 3] = 1; fac[i * 2] = pv[j * 3] + w / 2; fac[i * 2 + 1] = pv[j * 3 + 1] + h / 2;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cA, 3)); g.setAttribute('aPar', new THREE.BufferAttribute(par, 4)); g.setAttribute('aFac', new THREE.BufferAttribute(fac, 2));
}

// ---------- תא המעלית: קבוצה משלו, עולה ויורדת בתוך המגדל; סביבו — טבעות הקומות שחולפות ----------
export function createCab(D, M, atlas, floors) { // D — תוצאת buildCabData
  const { lobby, deck } = floors, group = new THREE.Group(), bake = bakeOf(D.bake);
  applyBake(M.cab.u, bake, { ceil: CAB_H });
  group.name = 'skytower-in-cab'; group.visible = false;
  const main = new THREE.Mesh(geoOf(D.main), M.cab.mat), glass = new THREE.Mesh(geoOf(D.glass), M.glass), sg = new THREE.Mesh(signsGeometry(resolve(D.signs, atlas.add(D.cells))), M.sign), shaft = new THREE.Mesh(geoOf(D.shaft), M.cab.mat);
  glass.renderOrder = 4; sg.renderOrder = 3; shaft.visible = false;
  group.add(main, glass, sg, shaft);
  steady(main, M.cab); steady(shaft, M.cab);
  for (const o of group.children) { o.castShadow = false; o.receiveShadow = false; o.userData.tcShadowSet = true; o.userData.shadow = false; o.frustumCulled = false; }
  const cab = {
    group, y: lobby.y,
    at(y) { cab.y = y; group.position.set(lobby.cx, y, lobby.cz); setInv(M.cab.u, lobby.cx, y, lobby.cz); },
    // לכל פריים: איזו קומה מוצגת. בנסיעה — הקומה רק כשהתא בגובה שלה; בדרך — העיר והטבעות
    frame(floor, S, night, now, near) {
      setLight(M, night);
      const ride = !!S.lift && S.lift.phase === 'ride', walk = S.mode === 'walk';
      for (const F of [lobby, deck]) F.group.visible = ride ? cab.y - F.y > -3.2 && cab.y - F.y < F.H : F === floor;
      group.visible = S.mode === 'lift';
      shaft.visible = ride && !lobby.group.visible && !deck.group.visible;
      if (shaft.visible) shaft.position.y = -((cab.y - lobby.y) % RING);
      if (floor.marks) { floor.marks.mesh.visible = walk; if (walk) floor.marks.update(now / 1000, near()); }
    },
    dispose() {
      for (const o of group.children) o.geometry.dispose();
      bake.tex.dispose();
      for (const F of [lobby, deck]) { F.B.bake.tex.dispose(); if (F.marks) { F.group.remove(F.marks.mesh); F.marks.dispose(); } }
    },
  };
  cab.at(lobby.y);
  return cab;
}
