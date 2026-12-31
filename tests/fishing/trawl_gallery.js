// תצוגה מהירה של ספינת הדיג בלי המשחק (vite dev). window.shot([x,y,z,lx,ly,lz,fov], night)
import * as THREE from 'three';
import { buildShip, buildFar } from '../../src/systems/fishing/trawl/ship.js';
import { NIGHT } from '../../src/systems/fishing/trawl/geo.js';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(1366, 768); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; document.body.appendChild(r.domElement);
const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1366 / 768, 0.1, 500), hemi = new THREE.HemisphereLight(0xcfe6ff, 0x4a5a5c, 1.6), sun = new THREE.DirectionalLight(0xfff0d8, 3); sun.position.set(14, 20, 12); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16 }); sun.shadow.bias = -0.0006; s.add(hemi, sun);
const w = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x2f7f96, roughness: 0.2 })); w.rotation.x = -Math.PI / 2; s.add(w);
const ship = buildShip(); s.add(ship.group); const far = buildFar(); far.group.position.x = 60; s.add(far.group); window.ship = ship;
window.shot = (c, night = 0) => { NIGHT.value = night; hemi.intensity = night ? 0.25 : 1.6; sun.intensity = night ? 0.05 : 3; s.background = new THREE.Color(night ? 0x0a1424 : 0x9fcfe6); cam.fov = c[6] || 60; cam.position.set(c[0], c[1], c[2]); cam.lookAt(c[3], c[4], c[5]); cam.updateProjectionMatrix(); r.render(s, cam); return [r.info.render.calls, r.info.render.triangles, ship.tris]; };
window.ready = 1;
