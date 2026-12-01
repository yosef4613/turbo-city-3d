// ציור ואווירה (render) — המערכת המלאה. החוזה: PLAN.md סעיף 12.2; התאורה והפלטה: סעיף 15.
// WebGLRenderer (three r187) · שמיים פיזיקליים (Sky + לילה, ירח, כוכבים — sky.js) · שמש וירח לפי השעון (sun.js) ·
// תאורה לפי השעה (15.2) · צללים מדורגים רכים (CSM — shadows.js) · ערפל עומק עם פיזור לכיוון השמש (atmo.js) ·
// מים: ים, מפרץ ונהר (Gerstner, פרנל, קצף — water.js) · מזג אוויר, גשם, ברקים, כביש רטוב (weather.js) ·
// מפת סביבה (PMREM) מהשמיים · postprocessing: MSAA, bloom, ACES, ויגנט (post.js) · שלוש רמות איכות · אובדן הקשר WebGL.
import * as THREE from 'three';
import { lightingAt, smooth, lerp } from './sun.js';
import { installAtmosphere, uninstallAtmosphere, ATMO } from './atmo.js';
import { createSky } from './sky.js';
import { createWater } from './water.js';
import { createWeatherState, createRain, KINDS } from './weather.js';
import { createShadows } from './shadows.js';
import { createPost } from './post.js';

const QUALITIES = ['high', 'medium', 'low'];
const PIXEL_RATIO = { high: 1.5, medium: 1.25, low: 1 };
const RAIN_COUNT = { high: 9000, medium: 6000, low: 3000 };
const OVERCAST = new THREE.Color(0x8a96a0);
const WET_DARK = 0.6;
const WET_ROUGH = 0.15;

export default function createRender() {
  let ctx = null;
  let renderer = null, scene = null, camera = null;
  let hemi = null, sky = null, envScene = null, water = null, rain = null, shadows = null, post = null;
  let pmrem = null, cubeRT = null, cubeCam = null, envTarget = null;
  let wx = null;
  let quality = 'high';
  let override = null;
  let lost = false;
  let autoWeather = false;
  let still = false;
  let soft = false; // GPU בתוכנה (SwiftShader / llvmpipe)
  let softScale = false;
  let lastEnvFrame = -999;
  let time = 0;
  let frames = 0;
  let flash = 0, nextFlash = 3;
  let lastWet = -1;
  let envTod = -99, envOvercast = -1, envDirty = true;
  let camKey = '';
  let L = null; // ערכי האור של הפריים האחרון
  let curLight = { dir: { x: 0, y: 1, z: 0 }, int: 0, isSun: true };
  let statsCache = { calls: 0, triangles: 0 };
  const wetMats = new Map();
  const listeners = [];
  const tmpC = new THREE.Color(), tmpC2 = new THREE.Color(), tmpC3 = new THREE.Color(), tmpC4 = new THREE.Color(), fogC = new THREE.Color(), lightC = new THREE.Color();
  const sunV = new THREE.Vector3(0, 1, 0);

  const absHours = () => (ctx.clock.day - 1) * 24 + ctx.clock.tod;
  const setLin = (color, rgb) => color.setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);

  // ---------- התאורה לפי השעה ומזג האוויר ----------
  function applyLighting() {
    const tod = ctx.clock.tod;
    L = lightingAt(tod);
    const W = wx.S.cur;
    const oc = W.overcast;
    const day = clamp01(L.sunInt / 3);
    const sun = L.sun, moon = L.moon;
    sunV.set(sun.x, sun.y, sun.z);

    // האור הכיווני (עם צללים): השמש ביום, הירח בלילה
    const sunInt = L.sunInt * W.light;
    const moonInt = L.moonInt * (1 - oc * 0.85);
    if (L.sunInt > 0.001) {
      setLin(lightC, L.sunColor);
      curLight = { dir: sun, int: sunInt, isSun: true };
    } else {
      lightC.set(0xcfe3ff);
      curLight = { dir: moon, int: moonInt, isSun: false };
    }
    // רסיסי אור שקיעה נבלעים בעננים: הצבע מתקרר
    if (oc > 0) lightC.lerp(tmpC.set(0xdde3ea), oc * 0.6);

    // הערפל / האופק
    setLin(fogC, L.fog);
    const ocBright = (0.07 + 0.93 * Math.pow(day, 0.8)) * (1 - 0.3 * Math.min(1, W.rain));
    tmpC.copy(OVERCAST).multiplyScalar(ocBright);
    if (W.fog > 0.002) tmpC.lerp(tmpC2.set(0xc9cfd3).multiplyScalar(ocBright), 0.6);
    {
      // בלילה — צבע האופק של שמי הלילה (אותו צבע כמו בשיידר השמיים: אין פס כהה באופק)
      const nm = 1 - smooth(-7, 2, sun.elevDeg);
      if (nm > 0) {
        tmpC3.copy(sky.uniforms.uNightHorizon.value).add(tmpC4.set(0x4a3420).multiplyScalar(L.night));
        fogC.lerp(tmpC3, nm * 0.85);
      }
    }
    fogC.lerp(tmpC, Math.min(1, oc * 1.05));
    scene.fog.color.copy(fogC);
    scene.fog.density = W.fog;

    // אור הסביבה
    setLin(hemi.color, L.hemiSky);
    setLin(hemi.groundColor, L.hemiGround);
    hemi.color.lerp(tmpC, oc * 0.7);
    hemi.intensity = L.hemiInt * (1 + oc * 0.35) + flash * 2.2;
    scene.environmentIntensity = L.envInt * (1 - oc * 0.25);

    // הערפל לכיוון השמש (aerial perspective)
    const d = curLight.isSun || L.sun.y > -0.2 ? sun : moon;
    ATMO.sunDir.value.x = d.x; ATMO.sunDir.value.y = d.y; ATMO.sunDir.value.z = d.z;
    setLin(tmpC2, L.fogSun);
    tmpC2.lerp(fogC, Math.min(1, oc * 1.2));
    ATMO.sunColor.value.r = tmpC2.r; ATMO.sunColor.value.g = tmpC2.g; ATMO.sunColor.value.b = tmpC2.b;
    ATMO.params.value.w = 0.7 * (1 - oc) * (L.sunInt > 0.001 || L.sun.y > -0.2 ? 1 : 0.2);
    ATMO.params.value.z = lerp(9, 4, L.warm);

    // השמיים
    const U = sky.uniforms;
    U.sunPosition.value.copy(sunV);
    U.turbidity.value = lerp(2.2, 3.4, L.warm) + oc * 6;
    U.rayleigh.value = lerp(0.9, 2.4, L.warm) * (1 - oc * 0.5);
    U.mieCoefficient.value = lerp(0.0035, 0.0038, L.warm);
    U.mieDirectionalG.value = lerp(0.8, 0.93, L.warm);
    U.cloudCoverage.value = lerp(W.cloud * 0.62, 1, oc);
    U.cloudDensity.value = 0.3 + 0.55 * oc;
    U.cloudScale.value = 0.00018;
    U.cloudSpeed.value = 0.00001 + W.wind * 0.00003;
    U.cloudElevation.value = 0.55;
    U.showSunDisc.value = 1 - Math.min(1, oc * 1.3);
    U.time.value = time;
    const el = sun.elevDeg;
    U.uNightMix.value = 1 - smooth(-7, 2, el);
    U.uTwilight.value = smooth(-14, -2.5, el) * (1 - smooth(-0.5, 6, el)) * (1 - oc * 0.8) * 1.6;
    U.uStars.value = L.night * (1 - oc);
    U.uOvercast.value = Math.min(0.96, oc * 1.2);
    U.uOvercastColor.value.copy(tmpC);
    U.uHaze.value = lerp(0.1, 1.1, smooth(0.0006, 0.003, W.fog));
    U.uFogColor.value.copy(fogC);
    U.uMoonDir.value.set(moon.x, moon.y, moon.z);
    U.uCityGlow.value.set(0x4a3420).multiplyScalar(L.night * (1 + oc));
    U.uNightCloud.value.set(0x1a2030).multiplyScalar(1 + oc * 0.8);
    // ההחזר מהקרקע במפת הסביבה: קרקע מוארת בשמש (אלבדו ~0.25) — אור חם על קירות בצל
    U.uGroundColor.value.set(0x9a8670).convertSRGBToLinear()
      .multiply(tmpC3.copy(lightC).multiplyScalar(sunInt * Math.max(0, sun.y) * 0.32 + 0.02).add(tmpC4.copy(hemi.color).multiplyScalar(hemi.intensity * 0.18)));
    U.uFlash.value = flash * 0.5;

    // החשיפה וה-bloom
    renderer.toneMappingExposure = L.exposure;
    if (post) post.setBloom(L.bloom * (0.9 + oc * 0.2));

    // המים
    const WU = water.uniforms;
    WU.uLightDir.value.set(curLight.dir.x, curLight.dir.y, curLight.dir.z);
    WU.uLightCol.value.copy(lightC).multiplyScalar(curLight.int * (curLight.isSun ? 0.42 : 1.6));
    WU.uAmbient.value.copy(hemi.color).multiplyScalar(hemi.intensity * 0.42);
    setLin(WU.uSkyZenith.value, L.zenith);
    WU.uSkyZenith.value.lerp(tmpC, oc);
    WU.uSkyHorizon.value.copy(fogC);
    WU.uWaveGain.value = W.wave;
    WU.uRain.value = Math.min(1, W.rain);
    WU.uSpecPow.value = curLight.isSun ? lerp(900, 300, oc) : 1400;
    WU.uWind.value.set(0.82, 0.38).multiplyScalar(0.6 + W.wind);
  }

  // ?rdbg=nosun,nohemi,nofog,noenv,nopost,nowater — לבדיקות ולכיול בלבד
  let dbg = new Set();
  function applyDebug() {
    if (dbg.has('nosun')) curLight.int = 0;
    if (dbg.has('nohemi')) hemi.intensity = 0;
    if (dbg.has('nofog')) scene.fog.density = 0;
    if (dbg.has('noenv')) scene.environmentIntensity = 0;
    if (dbg.has('nowater')) water.mesh.visible = false;
    if (dbg.has('nosky')) sky.mesh.visible = false;
  }

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  // ---------- מפת הסביבה (PMREM מהשמיים) ----------
  function updateEnv(force) {
    if (!renderer || lost) return;
    const tod = ctx.clock.tod;
    let dt = Math.abs(tod - envTod); dt = Math.min(dt, 24 - dt);
    const oc = wx.S.cur.overcast;
    if (!force && !envDirty && dt < 0.08 && Math.abs(oc - envOvercast) < 0.04) return;
    // לא יותר מפעם ב-45 פריימים (כשהמחשב איטי השעה "קופצת" בין פריימים)
    if (!force && !envDirty && frames - lastEnvFrame < 45) return;
    lastEnvFrame = frames;
    envTod = tod; envOvercast = oc; envDirty = false;
    cubeCam.update(renderer, envScene);
    envTarget = pmrem.fromCubemap(cubeRT.texture, envTarget);
    scene.environment = envTarget.texture;
  }

  // ---------- כביש רטוב ----------
  function applyWet() {
    const w = wx.S.wet;
    if (Math.abs(w - lastWet) < 0.002 && lastWet >= 0) return;
    lastWet = w;
    for (const [m, o] of wetMats) {
      if (m.color && o.color) m.color.copy(o.color).multiplyScalar(lerp(1, WET_DARK, w));
      if ('roughness' in m && o.rough != null) m.roughness = lerp(o.rough, Math.min(o.rough, WET_ROUGH), w);
      if ('envMapIntensity' in m && o.env != null) m.envMapIntensity = lerp(o.env, Math.max(o.env, 1.4), w);
    }
  }

  // ---------- איכות ----------
  function applyQuality(level, emit) {
    if (!QUALITIES.includes(level)) level = 'high';
    quality = level;
    if (!renderer) return;
    // GPU בתוכנה (בלי ?rq) — חצי רזולוציה: אחרת פריים לוקח שניות
    renderer.setPixelRatio(softScale ? 0.5 : Math.min(window.devicePixelRatio || 1, PIXEL_RATIO[level]));
    resize();
    shadows.build(level);
    shadows.scan(scene);
    if (post) { post.dispose(); post = null; }
    try {
      post = createPost({ renderer, scene, camera, level, tone: ctx.params.get('tone') || 'aces' });
      post.setSize(window.innerWidth, window.innerHeight);
      renderer.toneMapping = THREE.NoToneMapping;
    } catch (err) {
      post = null;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      ctx.warn('postprocessing לא זמין — ציור ישיר', err && err.message);
    }
    water.setQuality(level);
    if (rain) { scene.remove(rain.mesh); rain.dispose(); }
    rain = createRain(RAIN_COUNT[level]);
    scene.add(rain.mesh);
    camKey = '';
    if (emit) ctx.emit('render:quality', { level });
  }

  function resize() {
    if (!camera) return;
    const w = window.innerWidth, h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (renderer) renderer.setSize(w, h);
    if (post) post.setSize(w, h);
    camKey = '';
  }

  function onSettings(e) {
    if (e.key === 'quality' || e.key === '*') {
      const q = ctx.settings.get('quality');
      if (q !== quality) applyQuality(q, true);
    }
  }

  function onLost(e) {
    e.preventDefault();
    if (lost) return;
    lost = true;
    ctx.emit('render:context-lost', {});
    ctx.warn('הקשר WebGL אבד — ממתינים לשחזור');
  }
  function onRestored() {
    lost = false;
    try { pmrem.dispose(); } catch { /* */ }
    pmrem = new THREE.PMREMGenerator(renderer);
    envTarget = null;
    envDirty = true;
    water.refreshTextures();
    applyQuality(quality, false);
    ctx.log('הקשר WebGL שוחזר');
  }

  const on = (target, type, fn, opt) => { target.addEventListener(type, fn, opt); listeners.push([target, type, fn, opt]); };

  // ---------- ה-api (PLAN 12.2) ----------
  const api = {
    scene: () => scene,
    camera: () => camera,
    renderer: () => renderer,
    canvas: () => (renderer ? renderer.domElement : null),
    hasWebGL: () => !!renderer,
    add(obj) {
      if (!obj) return obj;
      scene.add(obj);
      if (shadows) shadows.scan(obj);
      return obj;
    },
    remove(obj) { if (obj && obj.parent) obj.parent.remove(obj); },
    weather: () => wx.S.kind,
    setWeather(kind, transitionSec = 20) {
      const prev = wx.S.kind;
      if (!KINDS.includes(kind)) return;
      wx.S.manualUntil = absHours() + 3;
      if (wx.set(kind, Number.isFinite(transitionSec) ? transitionSec : 20)) ctx.emit('weather:changed', { kind, prev });
    },
    wetness: () => Math.round(wx.S.wet * 1000) / 1000,
    sunDirection: () => {
      const s = lightingAt(ctx.clock.tod).sun;
      return { x: s.x, y: s.y, z: s.z };
    },
    isNight: () => lightingAt(ctx.clock.tod).sun.elevDeg < 0.5,
    envMap: () => (envTarget ? envTarget.texture : null),
    quality: () => quality,
    stats: () => ({ ...statsCache }),
    setCameraOverride(pose) { override = pose || null; },
    registerMaterial(mat, opts = {}) {
      if (!mat || opts.wet === false || wetMats.has(mat)) return;
      wetMats.set(mat, {
        color: mat.color ? mat.color.clone() : null,
        rough: typeof mat.roughness === 'number' ? mat.roughness : null,
        env: typeof mat.envMapIntensity === 'number' ? mat.envMapIntensity : null,
      });
      lastWet = -1;
    },
  };

  return {
    id: 'render',
    needs: ['core'],
    late: true,
    alwaysUpdate: true,
    async init(c) {
      ctx = c;
      installAtmosphere();
      dbg = new Set((ctx.params.get('rdbg') || '').split(',').filter(Boolean));
      still = !!ctx.test && ctx.params.has('rstill');
      wx = createWeatherState(ctx.seed);
      const wp = ctx.params.get('weather');
      autoWeather = !ctx.test || wp === 'auto';
      // ?weather=rain — מזג אוויר קבוע (בדיקות וצילומים); בגשם הכביש כבר רטוב
      if (KINDS.includes(wp)) { wx.set(wp, 0); autoWeather = false; if (wp === 'rain' || wp === 'storm') wx.S.wet = 1; }
      // משחק חדש מתחיל בבהיר: הלוח האוטומטי נכנס לפעולה אחרי שעתיים של משחק
      if (autoWeather) wx.S.manualUntil = absHours() + 2;
      quality = QUALITIES.includes(ctx.settings.get('quality')) ? ctx.settings.get('quality') : 'high';

      scene = new THREE.Scene();
      scene.name = 'tc-scene';
      scene.fog = new THREE.FogExp2(0xbfe3f5, 0.00035);
      camera = new THREE.PerspectiveCamera(60, window.innerWidth / Math.max(1, window.innerHeight), 0.4, 12000);
      camera.position.set(2000, 30, 2050);
      hemi = new THREE.HemisphereLight(0xc3dcf2, 0x8a7a62, 1);
      hemi.name = 'tc-hemi';
      scene.add(hemi);
      sky = createSky();
      scene.add(sky.mesh);
      envScene = new THREE.Scene();
      envScene.add(sky.envMesh);

      // בלי WebGL — זורקים: הליבה עוברת לגיבוי, שמציג הודעה ומריץ את המשחק בלי ציור
      // עומק לוגריתמי: העיר עד האופק (12 ק"מ) בלי הבהוב בקו החוף ובכבישים מרחוק (בקשת world); ?ldb=0 — עומק רגיל
      renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false, logarithmicDepthBuffer: ctx.params.get('ldb') !== '0' });
      if (!renderer.capabilities.isWebGL2) throw new Error('נדרש WebGL2');
      {
        // GPU בתוכנה → מתחילים באיכות low (אפשר לשנות בהגדרות; ?rq=high כופה רמה התחלתית — לצילומים)
        const gl = renderer.getContext();
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
        soft = /swiftshader|llvmpipe|softpipe|software/i.test(name);
        const rq = ctx.params.get('rq');
        if (QUALITIES.includes(rq)) quality = rq;
        else if (soft) { quality = 'low'; softScale = true; ctx.log('GPU בתוכנה (' + name + ') — איכות low, חצי רזולוציה'); }
      }
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.info.autoReset = false;
      renderer.domElement.classList.add('tc-canvas');
      ctx.el.game.appendChild(renderer.domElement);

      pmrem = new THREE.PMREMGenerator(renderer);
      cubeRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: false });
      cubeCam = new THREE.CubeCamera(1, 1000, cubeRT);
      envScene.add(cubeCam);

      water = createWater({ quality });
      scene.add(water.mesh);
      shadows = createShadows({ scene, camera, renderer });

      applyQuality(quality, false);

      on(window, 'resize', resize);
      on(renderer.domElement, 'webglcontextlost', onLost, false);
      on(renderer.domElement, 'webglcontextrestored', onRestored, false);
      ctx.on('settings:changed', onSettings);
      ctx.on('clock:phase', () => { envDirty = true; });
      ctx.on('world:loaded', () => {
        const wd = ctx.api('world').data && ctx.api('world').data();
        const lakes = wd && wd.water && wd.water.lakes;
        if (Array.isArray(lakes) && lakes.length) {
          scene.remove(water.mesh); water.dispose();
          water = createWater({ quality, lakes });
          scene.add(water.mesh);
        }
      });

      applyLighting();
      updateEnv(true);
    },
    update(dt) {
      wx.step(dt);
      if (autoWeather) {
        const H = absHours();
        if (H >= wx.S.manualUntil) {
          const k = wx.slot(H);
          const prev = wx.S.kind;
          if (k !== prev && wx.set(k, 90)) ctx.emit('weather:changed', { kind: k, prev });
        }
      }
    },
    frame(alpha, real) {
      if (!renderer || lost) return;
      // ?test&rstill — מציירים רק בצעדים של __TC3D (step/render), לא בכל פריים של הדפדפן: צילומים מהירים ב-SwiftShader
      if (still && real !== ctx.STEP) return;
      const dt = Math.min(0.1, Math.max(0, real || 0));
      time += dt;
      frames++;

      if (override) {
        camera.position.set(override.x, override.y, override.z);
        camera.lookAt(override.lx, override.ly, override.lz);
        if (override.fov && camera.fov !== override.fov) { camera.fov = override.fov; camera.updateProjectionMatrix(); }
      }
      const key = camera.fov + ':' + camera.aspect + ':' + camera.near + ':' + camera.far;
      if (key !== camKey) { camKey = key; camera.updateProjectionMatrix(); shadows.updateFrustums(); }

      // ברקים (קישוט — מותר Math.random ב-frame)
      if (wx.S.kind === 'storm' && wx.S.cur.rain > 0.8) {
        nextFlash -= dt;
        if (nextFlash <= 0) { flash = 1; nextFlash = 2.5 + Math.random() * 9; if (Math.random() < 0.4) nextFlash = 0.18; }
      }
      flash *= Math.exp(-dt * 7);
      if (flash < 0.01) flash = 0;

      applyLighting();
      if (dbg.size) applyDebug();
      if (frames % 20 === 1) shadows.scan(scene);
      applyWet();

      water.follow(camera);
      water.uniforms.uTime.value = time;

      const W = wx.S.cur;
      rain.mesh.visible = W.rain > 0.02;
      if (rain.mesh.visible) {
        const RU = rain.uniforms;
        RU.uTime.value = time;
        RU.uCam.value.copy(camera.position);
        RU.uOpacity.value = Math.min(1, W.rain) * 0.32;
        RU.uColor.value.copy(hemi.color).multiplyScalar(0.25 + hemi.intensity * 0.35 + flash);
        RU.uWind.value.set(2.2, 1.0).multiplyScalar(W.wind * 1.6);
      }

      updateEnv(false);
      sky.mesh.position.copy(camera.position);
      shadows.update({ x: -curLight.dir.x, y: -curLight.dir.y, z: -curLight.dir.z }, lightC, curLight.int);

      renderer.info.reset();
      if (post && !dbg.has('nopost')) post.render(dt);
      else renderer.render(scene, camera);
      statsCache = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    },
    save: () => wx.save(),
    load(s) { if (s) { const prev = wx.S.kind; wx.load(s); if (wx.S.kind !== prev) ctx.emit('weather:changed', { kind: wx.S.kind, prev }); } },
    snapshot: () => ({
      webgl: !!renderer,
      quality,
      weather: wx ? wx.S.kind : 'clear',
      wetness: wx ? Math.round(wx.S.wet * 1000) / 1000 : 0,
      sunElev: L ? Math.round(L.sun.elevDeg * 10) / 10 : 0,
      night: L ? Math.round(L.night * 100) / 100 : 0,
      env: !!envTarget,
      post: !!post,
      soft,
      shadowMats: shadows ? shadows.count() : 0,
      calls: statsCache.calls,
      triangles: statsCache.triangles,
      lost,
    }),
    dispose() {
      for (const [t, type, fn, opt] of listeners) t.removeEventListener(type, fn, opt);
      listeners.length = 0;
      for (const [m, o] of wetMats) {
        if (m.color && o.color) m.color.copy(o.color);
        if (o.rough != null) m.roughness = o.rough;
        if (o.env != null) m.envMapIntensity = o.env;
      }
      wetMats.clear();
      try { shadows && shadows.dispose(); } catch { /* */ }
      try { post && post.dispose(); } catch { /* */ }
      try { water && water.dispose(); } catch { /* */ }
      try { rain && rain.dispose(); } catch { /* */ }
      try { sky && sky.dispose(); } catch { /* */ }
      try { envTarget && envTarget.dispose(); cubeRT && cubeRT.dispose(); pmrem && pmrem.dispose(); } catch { /* */ }
      if (scene) scene.environment = null;
      uninstallAtmosphere();
      if (renderer) {
        renderer.domElement.remove();
        renderer.dispose();
        renderer = null;
      }
    },
    api,
  };
}
