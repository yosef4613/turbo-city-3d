// דף תצוגה של חיות הספארי, בלי המשחק. ‏?k=lion,zebra & yaw= & b=0..1 (תנוחה B) & far=1 & walk=1 & pitch= & d= (מרחק) & y= (גובה המבט) & mane=0
import * as THREE from 'three';
import { farShape } from '../../src/systems/animals/kit.js';
import { animalMesh, put4 } from '../../src/systems/animals/material.js';
import { sharedMaterial, setLook } from '../../src/systems/animals/farm.js';
import { WILD } from '../../src/systems/animals/wild_table.js';
const q = new URLSearchParams(location.search), n = (k, d) => +(q.get(k) ?? d), W = innerWidth, H = innerHeight;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; document.body.append(r.domElement);
const S = new THREE.Scene(); S.background = new THREE.Color('#a9c6dc');
const sun = new THREE.DirectionalLight('#fff0d8', 3); sun.position.set(-0.6, 0.9, 0.7); S.add(sun, new THREE.HemisphereLight('#cfe2ee', '#8d7a55', 1.5));
const G = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color: '#b39a62' })); G.rotation.x = -Math.PI / 2; S.add(G);
const K = q.get('k').split(','), cam = new THREE.PerspectiveCamera(n('fov', 28), W / H, 0.05, 500); let x = 0; const info = [];
for (const [i, k] of K.entries()) {
  const T = WILD[k], geo = n('far', 0) ? farShape(T.make) : T.make(), m = animalMesh(geo, sharedMaterial(), 1, k); m.count = 1; x += (i ? T.len * 0.62 : 0);
  const o = new THREE.Object3D(); o.position.set(x, 0, 0); o.rotation.y = n('yaw', 0.9); o.updateMatrix(); m.setMatrixAt(0, o.matrix); x += T.len * 0.62;
  const L = T.looks[n('look', 0) % T.looks.length]; setLook(geo.attributes, 0, L, 0.5);
  put4(geo.attributes.iA, 0, n('ph', 1), n('walk', 0) * T.step, n('b', 0), 0.37); put4(geo.attributes.iB, 0, n('pitch', 0), n('turn', 0), 0.04, n('mane', 1)); S.add(m); info.push(`${k} ${geo.userData.tris}`);
}
sharedMaterial().userData.time.value = n('t', 1);
const c = x / 2 - (K.length ? WILD[K[0]].len * 0.31 : 0), d = n('d', 8), y = n('y', 1); cam.position.set(c + n('cx', 0), y + n('cy', 0.6), d); cam.lookAt(c + n('cx', 0), y, 0); r.render(S, cam); document.title = info.join(' · '); window.__done = true;
