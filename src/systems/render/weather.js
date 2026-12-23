// ציור ואווירה — מזג האוויר: המצב (בהיר/עננים/גשם/ערפל/סערה), המעבר ההדרגתי, הכביש הרטוב (wetness),
// טיפות הגשם (קווים קרובים למצלמה — קריאת ציור אחת) והברקים.
// המצב והרטיבות מתקדמים בצעדי הסימולציה (update — דטרמיניסטי: מערכות אחרות קוראות wetness לאחיזה).
// לוח אוטומטי (כשלא במצב בדיקה): משבצות של 3 שעות משחק לפי הזרע — מעובד מ-quarry/world/weather.js.
import * as THREE from 'three';

export const KINDS = ['clear', 'cloudy', 'rain', 'fog', 'storm'];

// הערכים של כל מצב: overcast (השמיים מאפירים), cloud (כיסוי העננים בשמיים), fog (צפיפות FogExp2 — PLAN 15.2),
// rain (טיפות), wave (גלים), swell (גל־על ארוך — water.js), wind (רוח, לכיוון הגלים והגשם), light (כמה אור שמש עובר)
export const PRESETS = {
  clear: { overcast: 0, cloud: 0.22, fog: 0.00035, rain: 0, wave: 1, swell: 0, wind: 0.35, light: 1 },
  cloudy: { overcast: 0.42, cloud: 0.78, fog: 0.0006, rain: 0, wave: 1.25, swell: 0.1, wind: 0.6, light: 0.55 },
  rain: { overcast: 0.78, cloud: 0.96, fog: 0.0012, rain: 1, wave: 1.55, swell: 0.35, wind: 0.8, light: 0.25 },
  fog: { overcast: 0.5, cloud: 0.6, fog: 0.003, rain: 0, wave: 0.6, swell: 0, wind: 0.15, light: 0.45 },
  storm: { overcast: 0.92, cloud: 1, fog: 0.0014, rain: 1.35, wave: 2.4, swell: 1, wind: 1, light: 0.12 },
};
const KEYS = Object.keys(PRESETS.clear);

// משקלי הקיץ מהמחצבה (clear .62, cloudy .22, rain .04, wind .12 → סערה), וערפל בבוקר
const WEIGHTS = { clear: 0.62, cloudy: 0.22, rain: 0.05, storm: 0.03, fogMorning: 0.2, fogDay: 0.01 };

export function createWeatherState(seed = 1) {
  const S = { kind: 'clear', from: { ...PRESETS.clear }, cur: { ...PRESETS.clear }, t: 1, dur: 20, wet: 0, manualUntil: -1 };
  const hash = (i) => {
    let h = Math.imul((seed >>> 0) ^ Math.imul(i + 1, 2654435761), 1597334677);
    h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  // המצב המתוכנן במשבצת i (3 שעות)
  function planned(i) {
    const h0 = ((i * 3) % 24 + 24) % 24;
    const w = { clear: WEIGHTS.clear, cloudy: WEIGHTS.cloudy, rain: WEIGHTS.rain, storm: WEIGHTS.storm, fog: h0 >= 3 && h0 < 9 ? WEIGHTS.fogMorning : WEIGHTS.fogDay };
    const sum = Object.values(w).reduce((a, b) => a + b, 0);
    let r = hash(i) * sum;
    for (const k of KINDS) { r -= w[k]; if (r < 0) return k; }
    return 'clear';
  }
  function set(kind, dur = 20) {
    if (!KINDS.includes(kind)) return false;
    if (kind === S.kind) return false;
    S.from = { ...S.cur };
    S.kind = kind;
    S.t = dur > 0 ? 0 : 1;
    S.dur = Math.max(0.001, dur);
    if (dur <= 0) S.cur = { ...PRESETS[kind] };
    return true;
  }
  // dt — שניות סימולציה; rate — דקות משחק לשנייה (הרטיבות לפי זמן המשחק, כמו במקור)
  function step(dt) {
    if (S.t < 1) {
      S.t = Math.min(1, S.t + dt / S.dur);
      const e = S.t * S.t * (3 - 2 * S.t);
      const to = PRESETS[S.kind];
      for (const k of KEYS) S.cur[k] = S.from[k] + (to[k] - S.from[k]) * e;
    }
    // הכביש מתמלא במים בכ-20 שניות של גשם, מתייבש בכ-70
    if (S.cur.rain > 0.3) S.wet = Math.min(1, S.wet + (dt * S.cur.rain) / 20);
    else S.wet = Math.max(0, S.wet - dt / 70);
  }
  return {
    S, set, step, planned,
    slot: (absHours) => planned(Math.floor(absHours / 3)),
    save: () => ({ kind: S.kind, wet: Math.round(S.wet * 1000) / 1000, manualUntil: S.manualUntil }),
    load(o) {
      if (!o || !KINDS.includes(o.kind)) return;
      S.kind = o.kind; S.cur = { ...PRESETS[o.kind] }; S.from = { ...S.cur }; S.t = 1;
      S.wet = Math.min(1, Math.max(0, +o.wet || 0));
      S.manualUntil = Number.isFinite(o.manualUntil) ? o.manualUntil : -1;
    },
  };
}

// ---------- טיפות הגשם ----------
const RAIN_VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 seed;
uniform float uTime;
uniform vec3 uCam;
uniform vec3 uBox;
uniform vec2 uWind;
uniform float uLen;
varying float vA;
void main() {
	// כל טיפה = קו: position.y = 0 (ראש) או 1 (זנב)
	float speed = 9.0 + seed.w * 3.0;
	vec3 p;
	p.x = mod( seed.x * uBox.x - uCam.x + uWind.x * uTime * 0.0, uBox.x );
	p.z = mod( seed.z * uBox.z - uCam.z, uBox.z );
	p.y = mod( seed.y * uBox.y - uTime * speed - uCam.y, uBox.y );
	p -= uBox * 0.5;
	p += uCam;
	vec3 vel = vec3( uWind.x, -speed, uWind.y );
	p -= vel * position.y * uLen;
	vA = 1.0 - position.y * 0.85;
	vec4 mv = modelViewMatrix * vec4( p, 1.0 );
	vA *= smoothstep( 1.0, 4.0, -mv.z ) * ( 1.0 - smoothstep( uBox.x * 0.35, uBox.x * 0.5, length( p.xz - uCam.xz ) ) );
	gl_Position = projectionMatrix * mv;
	#include <logdepthbuf_vertex>
}
`;
const RAIN_FRAG = /* glsl */`
#include <logdepthbuf_pars_fragment>
uniform vec3 uColor;
uniform float uOpacity;
varying float vA;
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( uColor, uOpacity * vA );
	// ציור ישיר לקנבס (low — r6-gpu): טון ו-sRGB כמו בשאר החומרים; לתוך מאגר ה-postfx — בלי שינוי (three מבטל אותם שם)
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}
`;

export function createRain(count = 7000) {
  const pos = new Float32Array(count * 2 * 3);
  const seed = new Float32Array(count * 2 * 4);
  let s = 4242;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < count; i++) {
    const a = rnd(), b = rnd(), c = rnd(), d = rnd();
    for (let k = 0; k < 2; k++) {
      const v = i * 2 + k;
      pos[v * 3 + 1] = k;
      seed.set([a, b, c, d], v * 4);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  const uniforms = {
    uTime: { value: 0 },
    uCam: { value: new THREE.Vector3() },
    uBox: { value: new THREE.Vector3(56, 28, 56) },
    uWind: { value: new THREE.Vector2(1.2, 0.5) },
    uLen: { value: 0.045 },
    uColor: { value: new THREE.Color(0.55, 0.6, 0.66) },
    uOpacity: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    name: 'TcRain', uniforms, vertexShader: RAIN_VERT, fragmentShader: RAIN_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const lines = new THREE.LineSegments(g, mat);
  lines.name = 'tc-rain';
  lines.frustumCulled = false;
  lines.userData.shadow = false;
  lines.renderOrder = 50;
  lines.visible = false;
  return { mesh: lines, uniforms, dispose() { g.dispose(); mat.dispose(); } };
}
