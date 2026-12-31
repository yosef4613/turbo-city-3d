// מה שעומד על הקרקע: דוכן בית הספר לצניחה עם המדריך, עיגול הנחיתה, ומשטחי הקפיצה המסומנים. נוסף לסצנה רק כשקרובים.
import * as THREE from 'three';
import { Geo, C, mesh, cl } from './kit.js';
const LOOK = { name: 'נחשון', height: 1.8, age: 34, build: { width: 1.04, belly: 0.02, shoulders: 1.08 }, skin: '#d8a583', hair: { style: 'short', color: '#3a2a1c' }, beard: { style: 'short', color: '#3a2a1c' }, kippah: '#1b2733', outfit: { top: 'overalls', shirt: '#f4efe2', main: '#e2701c', trousers: '#e2701c', trim: '#12293a', shoes: '#22282e', sole: '#14181c' }, accessories: [] };
const W = [0.96, 0.95, 0.91], OR = C('#F07A1A'), NV = C('#12293A'), GD = C('#F5B700'), WD = C('#9a6b3e'), GR = C('#8b949b');
function sign(text, w, h, bg = '#12293A') {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#F5B700'; g.lineWidth = 10; g.strokeRect(9, 9, c.width - 18, c.height - 18); g.fillStyle = '#FFF4D6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; let z = c.height * 0.5; do { g.font = `800 ${z}px Rubik, Arial`; z -= 3; } while (g.measureText(text).width > 440 && z > 12); g.fillText(text, 256, c.height / 2 + 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t }));
}
function stand() { // דוכן: סככה כתומה־לבנה, דלפק, תרמילים תלויים, ומצנח פתוח כדגל
  const G = new Geo(); for (const x of [-2.2, 2.2]) for (const z of [-1, 1.1]) G.rod([x, 0, z], [x, z < 0 ? 3 : 2.5, z], 0.05, GR, 6);
  for (let i = 0; i < 8; i++) { const x = -2.45 + i * 0.7; G.add(new THREE.BoxGeometry(0.7, 0.05, 2.75), { p: [x, 2.78, 0.05], r: [0.2, 0, 0] }, i % 2 ? W : OR); G.box(x, 2.44, 1.42, 0.7, 0.26, 0.03, i % 2 ? W : OR); }
  G.box(0, 0.5, 0.6, 3.6, 1, 0.6, WD); G.box(0, 1.03, 0.6, 3.8, 0.07, 0.75, C('#c99a5e')); G.box(0, 1.5, -1.02, 4.4, 2.9, 0.06, C('#dfe5e6'));
  for (let i = 0; i < 4; i++) { const x = -1.6 + i * 1.05, c = [GD, OR, C('#2E9BD6'), C('#2F9E5B')][i]; G.add(new THREE.CapsuleGeometry(0.17, 0.3, 4, 10), { p: [x, 1.75, -0.82], s: [1, 1, 0.7] }, c); G.rod([x - 0.1, 2.05, -0.8], [x, 2.35, -0.95], 0.02, NV); G.rod([x + 0.1, 2.05, -0.8], [x, 2.35, -0.95], 0.02, NV); }
  return G.build();
}
function hut() { // ביתן השדה: עץ בהיר, גג פסים, דגלונים, ושני סלים מקופלים לידו
  const G = new Geo(), wk = C('#a9763f'); G.box(0, 1.35, 0, 4.6, 2.7, 2.4, C('#d9b27c')); G.box(0, 1.05, 1.22, 2.6, 0.1, 0.4, C('#8a5a2c')); G.box(0, 1.7, 1.205, 2.5, 1.1, 0.03, C('#2b3640')); for (let i = 0; i < 8; i++) G.add(new THREE.BoxGeometry(0.64, 0.08, 3.5), { p: [-2.24 + i * 0.64, 2.98, 0.2], r: [0.14, 0, 0] }, i % 2 ? W : C('#D9362B'));
  for (const x of [-4, 4.2]) { for (let i = 0; i < 6; i++) G.box(x, 0.1 + i * 0.18, 0.4, 1.7, 0.17, 1.4, i % 2 ? wk : C('#8a5a2c')); G.add(new THREE.CapsuleGeometry(0.62, 1.5, 4, 14), { p: [x, 0.55, 2.2], r: [0, 0, Math.PI / 2], s: [1, 1, 0.9] }, x < 0 ? C('#2E9BD6') : GD); }
  const pole = [[-7, 5], [7, 5]]; for (const [x, z] of pole) G.rod([x, 0, z], [x, 4, z], 0.05, GR, 6); for (let i = 0; i < 22; i++) { const k = (i + 0.5) / 22, x = -7 + 14 * k, y = 3.9 - Math.sin(k * Math.PI) * 0.7; G.add(new THREE.ConeGeometry(0.16, 0.42, 3), { p: [x, y - 0.2, 5], r: [Math.PI, 0, 0], s: [1, 1, 0.15] }, [GD, OR, C('#2E9BD6'), C('#2F9E5B')][i % 4]); } return G.build();
}
function board() { // משטח קפיצה: קרש בולט עם פסים, שני עמודים ושרוול רוח
  const G = new Geo(); for (let i = 0; i < 6; i++) G.box(0, 0.09, 1.2 - i * 0.62, 1.7, 0.1, 0.62, i % 2 ? W : OR); G.box(0, 0.15, -1.86, 1.7, 0.04, 0.16, GD); for (const s of [-1, 1]) { G.rod([s * 0.95, 0, 1.3], [s * 0.95, 1.15, 1.3], 0.045, OR, 6); G.rod([s * 0.95, 1.1, 1.3], [s * 0.95, 1.1, -0.4], 0.03, W, 5); G.rod([s * 0.95, 0, -0.4], [s * 0.95, 1.12, -0.4], 0.04, OR, 6); } G.rod([1.15, 0, 1.4], [1.15, 3.2, 1.4], 0.035, GR, 6); return G.build();
}
function sock() { const G = new Geo(); for (let i = 0; i < 5; i++) G.add(new THREE.CylinderGeometry(0.2 - i * 0.026, 0.2 - (i + 1) * 0.026, 0.3, 10, 1, true), { p: [0, 0, 0.15 + i * 0.3], r: [-Math.PI / 2, 0, 0] }, i % 2 ? W : OR); return G.build(); }
export function target(r) { const G = new Geo(), ring = (a, b, c) => { const g = new THREE.RingGeometry(a, b, 48); g.rotateX(-Math.PI / 2); G.add(g, {}, c); }; ring(0, 1.1, GD); ring(1.9, 3, W); ring(4.2, 5.4, OR); ring(r - 1.1, r, W); return G.build(); }

export function buildPlaces({ ctx, call, cfg, jumps }) {
  const root = new THREE.Group(), items = []; root.name = 'sky-places'; let man = false, man2 = false; call('render', 'add', root);
  const add = (id, x, z, y, make, far = 260) => items.push({ id, x, z, y, make, far, o: null }), H = (x, z) => { const a = call('world', 'raycastGround', x, z); return (Number.isFinite(a) ? a : call('world', 'heightAt', x, z) || 0) + (call('city', 'standLift', x, z) || 0); };
  const S = cfg.school, F = cfg.field; add('field', F.x, F.z + 36, null, (g) => { g.add(mesh(hut(), 'sky-hut')); const q = sign('שדה הכדורים', 4.4, 0.8, '#B4481A'); q.position.set(0, 3.55, 1.32); g.add(q); }, 700);
  add('stand', S.x, S.z, null, (g) => { g.add(mesh(stand(), 'sky-stand')); const q = sign('בית הספר לצניחה', 4.2, 0.78); q.position.set(0, 3.45, 0.9); g.add(q); g.rotation.y = Math.PI - (S.h ?? Math.PI); }, 420);
  if (S.target) add('target', S.target.x, S.target.z, null, (g) => { const m = mesh(target(9), 'sky-target'); m.position.y = 0.07; g.add(m); }, 900);
  for (const j of jumps) add('jump-' + j.id, j.x - Math.sin(j.h) * 0.3, j.z + Math.cos(j.h) * 0.3, j.y, (g) => { g.add(mesh(board(), 'sky-board')); const s = mesh(sock(), 'sky-sock'); s.position.set(1.15, 3.15, 1.4); g.add(s); g.userData.sock = s; const q = sign('קפיצה במצנח', 1.5, 0.42, '#B4481A'); q.position.set(0, 1.35, 1.32); q.material.side = THREE.DoubleSide; g.add(q); g.rotation.y = -j.h; }, 170);
  return {
    near(p) {
      for (const q of items) { const d = Math.hypot(p.x - q.x, p.z - q.z), on = d < q.far + (q.o ? 40 : 0); if (on && !q.o) { q.o = new THREE.Group(); q.make(q.o); q.o.position.set(q.x, q.y ?? H(q.x, q.z), q.z); root.add(q.o); q.o.traverse((m) => { m.userData.shadow = false; m.userData.tcShadowSet = true; }); call('render', 'prepare', q.o); } else if (!on && q.o) { root.remove(q.o); q.o.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material && m.material.map) { m.material.map.dispose(); m.material.dispose(); } }); q.o = null; } }
      const d = Math.hypot(p.x - S.x, p.z - S.z); if (!man && d < 120) man = !!call('npc', 'spawn', 'sky_nachshon', { x: S.x + 0.6, z: S.z + 1.9, heading: S.h ?? Math.PI, look: LOOK }); else if (man && d > 170) { call('npc', 'despawn', 'sky_nachshon'); man = false; } { const e = Math.hypot(p.x - F.x, p.z - F.z - 36); if (!man2 && e < 130) man2 = !!call('npc', 'spawn', 'sky_barak', { x: F.x + 1.2, z: F.z + 39, heading: Math.PI, look: { ...cfg.pilot.look, name: cfg.pilot.name } }); else if (man2 && e > 180) { call('npc', 'despawn', 'sky_barak'); man2 = false; } } if (man && d < 9) call('npc', 'lookAt', 'sky_nachshon', p.x, p.y + 1.6, p.z);
    },
    frame(t) { for (const q of items) if (q.o && q.o.userData.sock) { const s = q.o.userData.sock; s.rotation.set(0.25 + 0.08 * Math.sin(t * 2.7), 0.6 + 0.18 * Math.sin(t * 0.9), 0); } void cl; },
    list: () => items.map((q) => ({ id: q.id, x: q.x, z: q.z, on: !!q.o })), dispose() { root.removeFromParent(); if (man) call('npc', 'despawn', 'sky_nachshon'); },
  };
}
