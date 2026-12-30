// ציור ואווירה — גרסת הגיבוי: WebGL בסיסי, אור שמש ושמיים לפי שעה, ערפל פשוט. בלי צללים ובלי postfx.
// אם אין WebGL — "מצייר" ריק (המשחק ממשיך, עם הודעה), כדי שהסימולציה והבדיקות ירוצו.
// החוזה המלא: PLAN.md, סעיף 12.2.
import * as THREE from 'three';

const SKY = {
  night: new THREE.Color(0x0b1424),
  dawn: new THREE.Color(0xe9a979),
  day: new THREE.Color(0x9fd3f0),
  dusk: new THREE.Color(0xf0a868),
};
const WEATHERS = ['clear', 'cloudy', 'rain', 'fog', 'storm'];

// גובה השמש (0..1) לפי שעה: זריחה 6:00, שקיעה 19:00
export function sunElevation(tod) {
  const k = (tod - 6) / 13;
  return k <= 0 || k >= 1 ? 0 : Math.sin(k * Math.PI);
}

export default function createRenderFallback() {
  let ctx = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let sun = null;
  let hemi = null;
  let weather = 'clear';
  let override = null;
  let onResize = null;
  const tmpColor = new THREE.Color();

  function skyColor(tod) {
    const e = sunElevation(tod);
    if (tod >= 5 && tod < 7.5) return tmpColor.copy(SKY.dawn).lerp(SKY.day, Math.max(0, (tod - 6) / 1.5));
    if (tod >= 17.5 && tod < 20) return tmpColor.copy(SKY.day).lerp(SKY.dusk, Math.min(1, (tod - 17.5) / 1.5)).lerp(SKY.night, Math.max(0, (tod - 19) / 1));
    return tmpColor.copy(SKY.night).lerp(SKY.day, Math.min(1, e * 3));
  }

  function applyTime() {
    const tod = ctx.clock.tod;
    const e = sunElevation(tod);
    const ang = ((tod - 6) / 13) * Math.PI; // מזרח → מערב
    sun.position.set(Math.cos(ang) * 1000, 80 + e * 1200, 400);
    sun.intensity = 0.15 + e * 2.2;
    hemi.intensity = 0.35 + e * 0.9;
    const c = skyColor(tod);
    if (weather === 'cloudy' || weather === 'rain' || weather === 'storm') c.lerp(new THREE.Color(0x8a96a0), 0.5);
    scene.background.copy(c);
    scene.fog.color.copy(c);
    scene.fog.density = weather === 'fog' ? 0.004 : weather === 'rain' || weather === 'storm' ? 0.0016 : 0.0006;
  }

  const api = {
    scene: () => scene,
    camera: () => camera,
    renderer: () => renderer,
    canvas: () => (renderer ? renderer.domElement : null),
    sceneTarget: () => null,
    hasWebGL: () => !!renderer,
    add(obj) { scene.add(obj); return obj; },
    remove(obj) { if (obj && obj.parent) obj.parent.remove(obj); },
    weather: () => weather,
    setWeather(kind) {
      if (!WEATHERS.includes(kind) || kind === weather) return;
      const prev = weather;
      weather = kind;
      ctx.emit('weather:changed', { kind, prev });
    },
    sunDirection: () => {
      const v = sun.position.clone().normalize();
      return { x: v.x, y: v.y, z: v.z };
    },
    isNight: () => sunElevation(ctx.clock.tod) < 0.08,
    quality: () => ctx.settings.get('quality'),
    // עקיפת מצלמה (נקודות צילום, בדיקות): {x,y,z, lx,ly,lz, fov} או null. גוברת על המצלמה של השחקן.
    setCameraOverride(pose) { override = pose || null; },
    season: () => null, holdSnow() {}, snowAt: () => 0, forecast: () => [],
    wetness: () => (weather === 'rain' || weather === 'storm' ? 1 : 0),
    envMap: () => null,
    registerMaterial: () => {},
    stats: () => (renderer ? { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles } : { calls: 0, triangles: 0 }),
  };

  return {
    id: 'render',
    needs: ['core'],
    late: true, // frame אחרי כל המערכות (המצלמה כבר זזה)
    alwaysUpdate: true,
    async init(c) {
      ctx = c;
      scene = new THREE.Scene();
      scene.background = new THREE.Color(SKY.day);
      scene.fog = new THREE.FogExp2(SKY.day.getHex(), 0.0006);
      camera = new THREE.PerspectiveCamera(60, window.innerWidth / Math.max(1, window.innerHeight), 0.3, 6000);
      camera.position.set(2000, 30, 2050);
      hemi = new THREE.HemisphereLight(0xdfefff, 0x6b6356, 1);
      sun = new THREE.DirectionalLight(0xfff1dc, 2);
      scene.add(hemi, sun);
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25)); // סבב 3: בלי פי 2 פיקסלים במסכי 4K
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        ctx.el.game.appendChild(renderer.domElement);
      } catch (err) {
        renderer = null;
        ctx.warn('אין WebGL — המשחק רץ בלי ציור', err && err.message);
        const note = document.createElement('div');
        note.textContent = 'הדפדפן לא תומך ב-WebGL — אי אפשר לצייר את העיר.';
        note.style.cssText = 'position:absolute;top:40%;width:100%;text-align:center;color:var(--tc-red);font-size:20px';
        ctx.el.game.appendChild(note);
      }
      onResize = () => {
        camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
        camera.updateProjectionMatrix();
        if (renderer) renderer.setSize(window.innerWidth, window.innerHeight);
      };
      window.addEventListener('resize', onResize);
      applyTime();
    },
    update() {},
    frame() {
      applyTime();
      if (override) {
        camera.position.set(override.x, override.y, override.z);
        camera.lookAt(override.lx, override.ly, override.lz);
        if (override.fov && camera.fov !== override.fov) { camera.fov = override.fov; camera.updateProjectionMatrix(); }
      }
      if (renderer) renderer.render(scene, camera);
    },
    save: () => ({ weather }),
    load(s) { if (s && s.weather) weather = s.weather; },
    snapshot: () => ({ webgl: !!renderer, weather, calls: renderer ? renderer.info.render.calls : 0 }),
    dispose() {
      window.removeEventListener('resize', onResize);
      if (renderer) {
        renderer.domElement.remove();
        renderer.dispose();
      }
    },
    api,
  };
}
