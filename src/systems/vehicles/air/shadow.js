// הצל על הקרקע: כתם בצורת כלי הטיס, ישר מתחתיו, על המשטח שמתחת (קרקע, גג, מנחת) — כך יודעים איפה נוחתים ובאיזה גובה.
// בלילה — עיגול האור של פנס הנחיתה. רשת אחת לכל אחד, רק כשהשחקן טס.
import * as THREE from 'three';

function texture(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.translate(64, 64);
  if (kind === 'light') { const r = g.createRadialGradient(0, 0, 4, 0, 0, 62); r.addColorStop(0, 'rgba(255,244,214,.95)'); r.addColorStop(0.45, 'rgba(255,236,190,.4)'); r.addColorStop(1, 'rgba(255,230,180,0)'); g.fillStyle = r; g.fillRect(-64, -64, 128, 128); } else {
    g.filter = 'blur(2.2px)'; g.fillStyle = 'rgba(0,0,0,.95)';
    if (kind === 'heli') { // 12 מ' = 128 פיקסלים
      g.beginPath(); g.ellipse(0, -5, 9, 19, 0, 0, 7); g.fill(); g.fillRect(-2, 8, 4, 48); g.fillRect(-9, 50, 18, 5);
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(0, 0, 53, 0, 7); g.fill();
    } else { g.fillRect(-59, -14, 118, 16); g.beginPath(); g.ellipse(0, -8, 7, 36, 0, 0, 7); g.fill(); g.fillRect(-3, 10, 6, 40); g.fillRect(-18, 41, 36, 10); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function createShadow(root) {
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const make = (kind, add) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: texture(kind), transparent: true, depthWrite: false, fog: true, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, toneMapped: false }));
    m.visible = false; m.renderOrder = -4; m.castShadow = m.receiveShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true; m.name = 'air-shadow-' + kind; root.add(m); return m;
  };
  const M = { heli: make('heli'), plane: make('plane'), light: make('light', true) };
  /** a: { air, x, z, floor, agl, yaw, lift, night, on } או null */
  function frame(a) {
    for (const k of ['heli', 'plane']) {
      const m = M[k], on = !!a && a.air === k && a.agl > 0.25;
      m.visible = on; if (!on) continue;
      m.position.set(a.x, a.floor + a.lift + 0.04 + Math.min(0.5, a.agl * 0.004), a.z); m.rotation.y = -a.yaw;
      const s = 12 * (1 + Math.min(1.2, a.agl * 0.006)); m.scale.set(s, 1, s);
      m.material.opacity = (a.night ? 0.42 : 0.62) * Math.max(0.28, 1 - a.agl / 160);
    }
    const L = M.light, on = !!a && a.night && a.agl > 0.3 && a.agl < 70;
    L.visible = on;
    if (on) { const f = Math.min(9, a.agl * 0.35); L.position.set(a.x + Math.sin(a.yaw) * f, a.floor + a.lift + 0.06, a.z - Math.cos(a.yaw) * f); const s = 9 + a.agl * 0.7; L.scale.set(s, 1, s); L.material.opacity = 0.55 * (1 - a.agl / 70); }
  }
  return { frame, dispose() { geo.dispose(); for (const m of Object.values(M)) { root.remove(m); m.material.map.dispose(); m.material.dispose(); } } };
}
