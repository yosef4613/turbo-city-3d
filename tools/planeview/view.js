// צופה הדגמים (פיתוח בלבד): מטוס, מסוק או סירה לבד על רחבה, בתאורה קרובה לזו של המשחק. מופעל מ-shot.mjs.
// window.show({ kind: 'craft'|'field'|'ship', id, look, livery, gear, spin, air }) · window.cam([x,y,z],[tx,ty,tz],fov) · window.snap()
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, logarithmicDepthBuffer: false });
R.setSize(innerWidth, innerHeight); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; document.body.appendChild(R.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#a9c6dc');
const sunD = new THREE.Vector3(-0.55, 0.62, -0.56).normalize();
{ const s = new Sky(); s.scale.setScalar(5000); const u = s.material.uniforms; u.turbidity.value = 4; u.rayleigh.value = 1.4; u.sunPosition.value.copy(sunD); const e = new THREE.Scene(); e.add(s); const g = new THREE.Mesh(new THREE.CircleGeometry(4000, 32), new THREE.MeshBasicMaterial({ color: '#8b8d8a' })); g.rotation.x = -Math.PI / 2; g.position.y = -2; e.add(g); scene.environment = new THREE.PMREMGenerator(R).fromScene(e, 0.02, 0.1, 9000).texture; scene.environmentIntensity = 0.42; }
const sun = new THREE.DirectionalLight('#fff1dc', 3.1); sun.position.copy(sunD).multiplyScalar(160); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 400 }); sun.shadow.normalBias = 0.05; scene.add(sun, new THREE.HemisphereLight('#bcd4ea', '#8a857a', 0.55));
const floor = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: '#8f9190', roughness: 0.95 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const cam = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 3000);
let cur = null, fleet = null;
const count = (o) => { let t = 0, c = 0; o.traverseVisible((m) => { if (!m.geometry || m.isPoints) return; const n = m.isInstancedMesh ? m.count : 1; if (!n) return; c++; t += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 * n; }); return { tris: Math.round(t), calls: c }; };
window.show = async (o) => {
  if (cur) { scene.remove(cur); cur = null; } if (fleet) { fleet.dispose(); fleet = null; }
  floor.material.color.set(o.sea ? '#2b5a72' : '#8f9190'); floor.position.y = o.sea ? 0 : 0;
  if (o.kind === 'craft') {
    const { AIR } = await import('../../src/systems/vehicles/air/types.js'), { buildAircraft } = await import('../../src/systems/vehicles/air/models.js'), { mkInfo } = await import('../../src/systems/vehicles/specs.js');
    void AIR; const a = buildAircraft(mkInfo(o.id), { color: (o.look || {}).color, ...o.look }); a.setLook && a.setLook({ ...o.look }); cur = a.group; scene.add(cur); cur.position.y = o.air || 0;
    for (let i = 0; i < 3; i++) a.anim({ spool: o.spin ? 1 : 0, dt: 0.02, t: i * 0.1, pitch: 0, roll: 0, yawR: 0, thr: 0.6, ground: !o.air, vs: 0, vf: 0, alt: o.air || 0, yaw: 0, far: false, ...(o.anim || {}) }); a.lights({ on: !!o.spin, night: 0, landing: false, t: 0 }); window.model = a;
  } else if (o.kind === 'army') {
    const m = await import('../../src/systems/vehicles/army/view.js'); const a = m.showArmy(o); window.model = a; cur = a.group; scene.add(cur);
  } else if (o.kind === 'field') {
    const { createFleet } = await import('../../src/systems/traffic/airport/fleet.js');
    cur = new THREE.Group(); scene.add(cur); fleet = createFleet({ ctx: { test: true, sync: true }, root: cur, layout: null });
    const h = fleet.add(o.id, o.livery ?? 'aurelia:0'); fleet.set(h, { x: 0, y: o.air || 0, z: 0, heading: o.heading || 0, pitch: o.pitch || 0, roll: o.roll || 0, gear: o.gear ?? 1, open: o.open, lights: o.lights || (o.air ? { nav: 1, beacon: 1 } : {}), visible: true }); window.fleet = fleet; window.fh = h;
    fleet.frame(cam.position, 0, 1); if (o.logos !== false) { const t0 = performance.now(); while (performance.now() - t0 < 15000 && fleet.debug().rows.some((r) => !r.logos)) { fleet.frame(cam.position, 0, 1); await new Promise((r) => setTimeout(r, 100)); } }
  } else if (o.kind === 'ship') {
    const m = await import(/* @vite-ignore */ o.module); cur = await m[o.fn](THREE, o); scene.add(cur);
  }
  return cur ? count(cur) : null;
};
window.cam = (p, t, f = 40) => { cam.position.set(...p); cam.fov = f; cam.updateProjectionMatrix(); cam.lookAt(...t); };
window.sil = (on) => { scene.overrideMaterial = on ? new THREE.MeshBasicMaterial({ color: '#000' }) : null; scene.background.set(on ? '#fff' : '#a9c6dc'); floor.visible = !on; };
window.snap = () => { if (fleet) { fleet.frame(cam.position, 0, 1.02); } R.render(scene, cam); return { url: R.domElement.toDataURL('image/jpeg', 0.88), ...count(cur) }; };
window.viewReady = true;
