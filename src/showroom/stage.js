// אולם התצוגה — הבמה: אותם שמיים, שמש, אור סביבה, מפת סביבה (PMREM מהשמיים), טון ו-bloom כמו במשחק (render),
// לפי השעה (lightingAt של render/sun.js). מגרש אספלט עם צל אמיתי מהשמש/הירח, ופנס רחוב אופציונלי בלילה.
import * as THREE from 'three';
import { createSky } from '../systems/render/sky.js';
import { lightingAt } from '../systems/render/sun.js';
import { createPost } from '../systems/render/post.js';

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const setLin = (c, rgb) => c.setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);

// טקסטורת אספלט: רעש עדין + גרעינים (Canvas בזמן ריצה)
function asphaltTex() {
  const N = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d');
  const img = g.createImageData(N, N);
  let s = 7;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < N * N; i++) {
    const v = 0.88 + rnd() * 0.16 + (rnd() < 0.04 ? 0.18 : 0) - (rnd() < 0.03 ? 0.2 : 0);
    const c = Math.max(0, Math.min(255, v * 200));
    img.data[i * 4] = c; img.data[i * 4 + 1] = c; img.data[i * 4 + 2] = c * 1.01; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(40, 40);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// q — רמת האיכות של המשחק (low/medium/high): אותו postfx ואותם חומרים, כדי לראות מה שהשחקן רואה
export function createStage(host, q = 'high') {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 4000);
  const hemi = new THREE.HemisphereLight(0xc3dcf2, 0x8a7a62, 1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -9; sc.right = 9; sc.top = 9; sc.bottom = -9; sc.near = 1; sc.far = 80;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  // פנס רחוב (לילה, אופציונלי): נקודת אור חמה מעל המגרש
  const lamp = new THREE.SpotLight(0xffb35c, 0, 30, Math.PI / 3.2, 0.6, 1.6);
  lamp.position.set(-4.5, 7.5, -2);
  lamp.target.position.set(0, 0, 0);
  scene.add(lamp, lamp.target);

  const sky = createSky();
  scene.add(sky.mesh);
  const envScene = new THREE.Scene();
  envScene.add(sky.envMesh);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const cubeRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: false });
  const cubeCam = new THREE.CubeCamera(1, 1000, cubeRT);
  envScene.add(cubeCam);
  let envTarget = null;

  // המגרש
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x34373b, roughness: 0.9, metalness: 0, map: asphaltTex() });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(400, 96), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  // סימון חניה (קנה מידה): שני קווים לבנים
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xedede6, roughness: 0.7 });
  for (const x of [-1.45, 1.45]) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 6.2), lineMat);
    l.rotation.x = -Math.PI / 2;
    l.position.set(x, 0.004, 0);
    l.receiveShadow = true;
    scene.add(l);
  }

  let post = null;
  try {
    post = createPost({ renderer, scene, camera, level: q, rgb11: q === 'low' });
    renderer.toneMapping = THREE.NoToneMapping;
  } catch {
    post = null;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
  }

  const lightC = new THREE.Color(), tmp = new THREE.Color(), tmp2 = new THREE.Color();
  const state = { tod: 12, L: null, night: false, day: 1, lampOn: false };

  function setTime(tod) {
    state.tod = tod;
    const L = lightingAt(tod);
    state.L = L;
    const s = L.sun, m = L.moon;
    const useSun = L.sunInt > 0.001;
    const dir = useSun ? s : m;
    if (useSun) setLin(lightC, L.sunColor); else lightC.set(0xcfe3ff);
    sun.color.copy(lightC);
    sun.intensity = useSun ? L.sunInt : L.moonInt;
    sun.position.set(dir.x * 30, Math.max(0.05, dir.y) * 30, dir.z * 30);
    setLin(hemi.color, L.hemiSky);
    setLin(hemi.groundColor, L.hemiGround);
    hemi.intensity = L.hemiInt;
    scene.environmentIntensity = L.envInt;
    renderer.toneMappingExposure = L.exposure;
    if (post) post.setBloom(L.bloom);
    // השמיים (כמו render.applyLighting, בלי עננים/גשם)
    const U = sky.uniforms;
    U.sunPosition.value.set(s.x, s.y, s.z);
    U.turbidity.value = lerp(2.2, 3.4, L.warm);
    U.rayleigh.value = lerp(0.9, 2.4, L.warm);
    U.mieCoefficient.value = lerp(0.0035, 0.0038, L.warm);
    U.mieDirectionalG.value = lerp(0.8, 0.93, L.warm);
    U.cloudCoverage.value = 0.18;
    U.cloudDensity.value = 0.3;
    U.cloudScale.value = 0.00018;
    U.cloudElevation.value = 0.55;
    U.showSunDisc.value = 1;
    const el = s.elevDeg;
    U.uNightMix.value = 1 - smooth(-7, 2, el);
    U.uTwilight.value = smooth(-14, -2.5, el) * (1 - smooth(-0.5, 6, el)) * 1.6;
    U.uStars.value = L.night;
    U.uOvercast.value = 0;
    U.uHaze.value = 0.1;
    setLin(tmp, L.fog);
    const nm = 1 - smooth(-7, 2, el);
    if (nm > 0) { tmp2.copy(U.uNightHorizon.value).add(new THREE.Color(0x4a3420).multiplyScalar(L.night)); tmp.lerp(tmp2, nm * 0.85); }
    U.uFogColor.value.copy(tmp);
    U.uMoonDir.value.set(m.x, m.y, m.z);
    U.uCityGlow.value.set(0x4a3420).multiplyScalar(L.night);
    U.uGroundColor.value.set(0x9a8670).convertSRGBToLinear()
      .multiply(tmp2.copy(lightC).multiplyScalar(sun.intensity * Math.max(0, s.y) * 0.32 + 0.02).add(tmp.copy(hemi.color).multiplyScalar(hemi.intensity * 0.18)));
    state.night = el < 0.5;
    state.day = Math.max(0, Math.min(1, s.y * 2.2 + 0.1));
    lamp.intensity = state.night && state.lampOn ? 55 : 0;
    // מפת הסביבה
    cubeCam.update(renderer, envScene);
    envTarget = pmrem.fromCubemap(cubeRT.texture, envTarget);
    scene.environment = envTarget.texture;
  }

  function setLamp(on) { state.lampOn = on; lamp.intensity = state.night && on ? 55 : 0; }

  function resize(w, h) {
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = w + 'px';
    renderer.domElement.style.height = h + 'px';
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    if (post) post.setSize(w, h);
  }

  function render(dt) {
    sky.mesh.position.copy(camera.position);
    if (post) post.render(dt); else renderer.render(scene, camera);
  }

  return { renderer, scene, camera, sun, state, setTime, setLamp, resize, render, env: () => (envTarget ? envTarget.texture : null) };
}
