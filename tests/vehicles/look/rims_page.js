// דף עזר ל-rims.mjs: כל החישוקים של המוסך, מצולמים מקרוב באותו חומר של המשחק
import * as THREE from 'three';
import { buildWheel, SHOP_RIMS } from '../../../src/systems/vehicles/wheels_shop.js';
import { detailMaterial, fallbackEnv, setEnv } from '../../../src/systems/vehicles/materials.js';
export function sheet({ ids = SHOP_RIMS, fin = 'silver', size = '', stock = 'alloy', lod = 0, cols = 6, px = 230, r = 0.34, tw = 0.24, yaw = 0.42 } = {}) {
  const cv = document.createElement('canvas'), rows = Math.ceil(ids.length / cols), R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); R.setSize(cols * px, rows * px, false); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1;
  const env = fallbackEnv(R); setEnv(env); const S = new THREE.Scene(); S.background = new THREE.Color('#8fa0ad'); S.environment = env; const sun = new THREE.DirectionalLight('#fff4e4', 2.6); sun.position.set(4, 5, 3); S.add(sun, new THREE.HemisphereLight('#dfeaf4', '#6d6a60', 1.1));
  const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 20); cam.position.set(2.25, 0.18, 0); cam.lookAt(0, 0, 0); const m = detailMaterial(env, { value: new THREE.Vector4() }), info = []; R.setScissorTest(true);
  ids.forEach((id, i) => { const [a, f, s] = id.split('/'), g = buildWheel(r, tw, a === '-' ? stock : `c:${a}:${f || fin}:${stock}:1:${s || size}`, lod), o = new THREE.Mesh(g, m); o.rotation.y = yaw; S.add(o); const x = (i % cols) * px, y = (rows - 1 - Math.floor(i / cols)) * px; R.setViewport(x, y, px, px); R.setScissor(x, y, px, px); R.render(S, cam); S.remove(o); const n = (g.index ? g.index.count : g.attributes.position.count) / 3; info.push([id, n]); });
  document.body.style.margin = 0; document.body.replaceChildren(cv); cv.style.cssText = `width:${cols * px}px;height:${rows * px}px;display:block`; return info;
}
