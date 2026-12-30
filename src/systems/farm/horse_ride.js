// רכיבה על סוס (r8-herd): הסוס של החווה הופך לכלי רכב מסוג 'horse' (vehicles/specs.js — הפיזיקה, השמירה, המצלמה והתנועה שמאטה לידו כבר שם),
// וכאן: מי יצא מהאורווה ואיפה השאירו אותו, הציור של הסוס עצמו (הדגם של animals/farm.js), וההחזרה לאורווה.
// E ליד סוס בחצר — עולים; E שוב — יורדים, והוא מחכה שם, גם אחרי שמירה וטעינה. F לידו, מחוץ לחווה — הולך לבד לאורווה.
import * as THREE from 'three';
import { sharedMaterial, setLook, LOOKS } from '../animals/farm.js';
import { animalMesh, put4, ATTRS } from '../animals/material.js';
import { PENS, FARM as F, farmH, farmL } from '../../shared/farm.js';

const NEAR = 150, FAR = 210, MAX = 4, TAU = Math.PI * 2;

/** o: { ctx, call, herd: { sim, rules, nameOf, back(rec) }, P, toast, sound } */
export function createSteeds({ ctx, call, herd, P, toast, sound }) {
  const { sim, rules } = herd, outs = new Map(); // vid → { rec, amp, idle }
  const g0 = sim.geo('horse'), geo = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(g0.attributes)) if (!ATTRS.includes(n)) geo.setAttribute(n, a); geo.setIndex(g0.index); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const mesh = animalMesh(geo, sharedMaterial(), MAX, 'steeds'); mesh.userData.tcShadowSet = true; mesh.visible = false; mesh.matrixAutoUpdate = false; const at = geo.attributes, spots = { n: 0, a: new Float32Array(MAX * 4) }; mesh.userData.contacts = spots;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), HALF = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI), V3 = new THREE.Vector3(), S3 = new THREE.Vector3(), pd = {}, dirty = { v: true };
  let t = 0, tick = 0, relink = false;
  const recs = () => rules.of('horse'), byVid = (vid) => outs.get(vid) || null, vidOf = (rec) => { for (const [vid, o] of outs) if (o.rec === rec) return vid; return null; };
  const spawn = (rec, x, z, h) => { const vid = call('vehicles', 'spawn', 'horse', { x, z, heading: h }, { driver: 'none', color: ['#7d1d17', '#2f5d34', '#1f4fa8', '#3a3230'][rec.i % 4] }); if (!vid) return null; outs.set(vid, { rec, amp: 0, idle: 0 }); rec.out = { x, z, h }; dirty.v = true; return vid; };
  const drop = (vid) => { outs.delete(vid); call('vehicles', 'despawn', vid); dirty.v = true; };

  // הציור: כל סוס שיצא, במקום ובהטיה של הרכב שלו (גם באוויר, בפנייה ובמדרון)
  const base = mesh.updateMatrixWorld.bind(mesh);
  mesh.updateMatrixWorld = (force) => {
    let n = 0; spots.n = 0;
    for (const [vid, o] of outs) {
      const obj = call('vehicles', 'object3d', vid); if (!obj || !obj.visible || n >= MAX) continue; obj.updateMatrixWorld(); obj.matrixWorld.decompose(V3, Q, S3);
      const p = call('vehicles', 'pedals', vid, pd) || pd, v = (p.kmh || 0) / 3.6, tr = Math.min(1, v / 3), ga = Math.max(0, Math.min(1, (v - 6) / 3)), a = p.a || 0;
      if (dirty.v) setLook(at, n, LOOKS.horse[herd.lookOf(o.rec) % LOOKS.horse.length], 0.5);
      const amp = v < 0.1 ? 0 : p.air ? 0.42 : 0.14 + 0.16 * tr + 0.2 * ga; o.amp += (amp - o.amp) * 0.18; o.tuck = (o.tuck || 0) + ((p.air ? Math.max(0.15, Math.min(1, 0.75 + p.vy * 0.16)) : 0) - (o.tuck || 0)) * 0.2;
      put4(at.iA, n, ((a % 628.3185) + 628.3185) % 628.3185, o.amp, o.tuck, 0.3 + o.rec.i * 0.1); put4(at.iB, n, p.air ? 0.1 : -0.02 + 0.05 * Math.sin(a) * tr + 0.02 * Math.sin(t * 0.8), v < 0.2 ? 0.05 * Math.sin(t * 0.5 + o.rec.i) : 0, 0.05 + 0.05 * ga, 0);
      M.compose(V3, Q.multiply(HALF), S3); M.toArray(mesh.instanceMatrix.array, n * 16); // הנדנוד וההטיה — כבר ברכב (vehicles/index.js)
      n++;
    }
    dirty.v = false; mesh.count = n; mesh.visible = n > 0; if (n) { mesh.instanceMatrix.needsUpdate = true; at.iA.needsUpdate = true; at.iB.needsUpdate = true; at.iC.needsUpdate = true; } base(force);
  };

  /** עולים על סוס שעומד בחצר (סוכן של herd_sim) */
  function mount(rec) {
    const a = sim.byId.get(rec.id); if (!a || vidOf(rec)) return false; const x = F.x + a.u * F.ca + a.v * F.sa, z = F.z - a.u * F.sa + a.v * F.ca, h = Math.PI - (a.h + F.a);
    const vid = spawn(rec, x, z, ((h % TAU) + TAU) % TAU); if (!vid) { toast('אי אפשר לעלות עכשיו', 'warn'); return false; } sim.remove(rec.id); call('player', 'enter', vid, true); sound('neigh', { volume: 0.3 }); ctx.emit('farm:ride', { id: rec.id }); return true;
  }
  /** חוזר לאורווה (גם מרחוק) */
  function home(rec, msg) { const vid = vidOf(rec); if (vid) { if (P.vid === vid) return false; drop(vid); } rec.out = null; herd.back(rec); if (msg) toast(msg, 'info'); return true; }
  const inPen = (x, z) => { const [u, v] = farmL(x, z), Q2 = PENS.horses; return u > Q2.u0 && u < Q2.u1 && v > Q2.v0 - 1.5 && v < Q2.v1; };
  function step(dt) {
    t += dt; if (relink) link(); if (++tick % 12) return;
    for (const rec of recs()) {
      const vid = vidOf(rec); if (!rec.out && !vid) continue;
      if (vid) {
        const v = call('vehicles', 'get', vid); if (!v) { outs.delete(vid); dirty.v = true; continue; }
        rec.out.x = v.x; rec.out.z = v.z; rec.out.h = v.heading; const mine = P.vid === vid, d = Math.hypot(v.x - P.x, v.z - P.z), o = outs.get(vid);
        if (mine) { o.idle = 0; continue; }
        o.idle += 0.2; if (o.idle > 1.2 && inPen(v.x, v.z)) { home(rec); continue; } // ירדו בתוך החצר: הוא שוב רגיל במכלאה
        if (d > FAR) drop(vid);
      } else if (Math.hypot(rec.out.x - P.x, rec.out.z - P.z) < NEAR) spawn(rec, rec.out.x, rec.out.z, rec.out.h);
    }
  }
  // אחרי טעינה: השחקן כבר יושב על סוס (הרכב נשמר אצל player/vehicles) — מחברים אותו לסוס שלו
  function link() {
    relink = false; const vid = P.vid, v = vid && call('vehicles', 'get', vid); if (!v || v.type !== 'horse' || outs.has(vid)) return;
    const L = recs(), rec = L.find((a) => a.riding) || L.filter((a) => a.out).sort((a, b) => Math.hypot(a.out.x - v.x, a.out.z - v.z) - Math.hypot(b.out.x - v.x, b.out.z - v.z))[0] || L[0]; if (!rec) return; const old = vidOf(rec); if (old) drop(old); outs.set(vid, { rec, amp: 0, idle: 0 }); rec.out = { x: v.x, z: v.z, h: v.heading }; sim.remove(rec.id); dirty.v = true;
  }
  return {
    mesh, mount, home, step, spots, outs, link,
    /** הסוס שלידו השחקן עומד, מחוץ לחצר → { rec, name } */
    near() { if (!P.foot) return null; for (const [, o] of outs) if (Math.hypot(o.rec.out.x - P.x, o.rec.out.z - P.z) < 2.4) return { rec: o.rec, name: herd.nameOf(o.rec) }; return null; },
    riding: () => { const o = P.vid && byVid(P.vid); return o ? o.rec : null; },
    mark() { const r = P.vid && byVid(P.vid); for (const a of recs()) a.riding = !!r && r.rec === a; }, // לפני שמירה
    reset() { for (const vid of [...outs.keys()]) { if (P.vid !== vid) call('vehicles', 'despawn', vid); outs.delete(vid); } dirty.v = true; relink = true; },
    touch() { dirty.v = true; }, farmH,
    dispose() { for (const vid of [...outs.keys()]) call('vehicles', 'despawn', vid); outs.clear(); mesh.removeFromParent(); for (const n of Object.keys(geo.attributes)) if (!ATTRS.includes(n)) geo.deleteAttribute(n); geo.setIndex(null); geo.dispose(); mesh.dispose(); },
  };
}
