// כלי רכב — גרסת הגיבוי: קופסה צבעונית שנוסעת (מודל אופניים פשוט), עם התנגשות בקופסאות הבניינים.
// "רכב אחד, שני נהגים": הרכב לא קורא מקלדת. השחקן (player) או המחשב (traffic, police) כותבים לו setControls.
// החוזה המלא: PLAN.md, סעיף 12.5.
import * as THREE from 'three';
import { clamp, lerp, angleLerp, wrapAngle, KMH } from '../../core/util.js';

// מידות במטרים: אורך, רוחב, גובה, בסיס גלגלים; מהירות מרבית (מ"ש), תאוצה (מ"ש²)
export const FALLBACK_TYPES = {
  sedan: { len: 4.6, w: 1.85, h: 1.45, wb: 2.75, vmax: 50, acc: 7, color: 0xc8312b },
  hatch: { len: 4.0, w: 1.75, h: 1.45, wb: 2.5, vmax: 45, acc: 6.5, color: 0x2f7fd1 },
  van: { len: 5.0, w: 2.0, h: 2.0, wb: 3.1, vmax: 38, acc: 5, color: 0xf1f1ee },
  sport: { len: 4.5, w: 1.95, h: 1.2, wb: 2.65, vmax: 70, acc: 10, color: 0xf5b700 },
  taxi: { len: 4.7, w: 1.85, h: 1.5, wb: 2.8, vmax: 48, acc: 6.5, color: 0xf6c400 },
  police: { len: 4.9, w: 1.9, h: 1.5, wb: 2.9, vmax: 60, acc: 8.5, color: 0x1d2b4a },
  ambulance: { len: 6.0, w: 2.2, h: 2.6, wb: 3.6, vmax: 42, acc: 5, color: 0xffffff },
  tow: { len: 6.5, w: 2.2, h: 2.4, wb: 3.8, vmax: 36, acc: 4, color: 0xe06a1a },
  bus: { len: 12, w: 2.55, h: 3.2, wb: 6.2, vmax: 25, acc: 2.5, color: 0x2e8b57 },
  truck: { len: 10, w: 2.5, h: 3.4, wb: 5.5, vmax: 28, acc: 2.5, color: 0x777777 },
  firetruck: { len: 9, w: 2.5, h: 3.2, wb: 4.8, vmax: 32, acc: 3.5, color: 0xc41e1e },
};

const ZERO = { throttle: 0, brake: 0, steer: 0, handbrake: 0, boost: 0 };

export default function createVehiclesFallback() {
  let ctx = null;
  let nextId = 1;
  const list = new Map();
  const root = new THREE.Group();
  root.name = 'vehicles-fallback';
  const reAdd = (e) => { if (e.id === 'render') ctx.api('render').add(root); };

  function makeMesh(spec) {
    const g = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.BoxGeometry(spec.w, spec.h * 0.55, spec.len), new THREE.MeshLambertMaterial({ color: spec.color }));
    shell.position.y = spec.h * 0.275 + 0.3;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(spec.w * 0.86, spec.h * 0.42, spec.len * 0.5), new THREE.MeshLambertMaterial({ color: 0x1a2430 }));
    cabin.position.set(0, spec.h * 0.55 + 0.3 + spec.h * 0.21, -spec.len * 0.05); // קדימה = ‎-Z
    g.add(shell, cabin);
    return g;
  }

  function collide(v) {
    const spec = v.spec;
    const r = spec.w * 0.55;
    const near = ctx.api('city').collidersNear(v.x, v.z, spec.len) || [];
    let hit = 0;
    // שתי נקודות לאורך הרכב (חזית ואחור)
    for (const k of [0.35, -0.35]) {
      const px = v.x + Math.sin(v.heading) * spec.len * k;
      const pz = v.z - Math.cos(v.heading) * spec.len * k;
      for (const b of near) {
        const cx = clamp(px, b.minX, b.maxX), cz = clamp(pz, b.minZ, b.maxZ);
        const dx = px - cx, dz = pz - cz;
        const d = Math.hypot(dx, dz);
        if (d < r) {
          const nx = d > 1e-6 ? dx / d : 0, nz = d > 1e-6 ? dz / d : 1;
          v.x += nx * (r - d);
          v.z += nz * (r - d);
          hit = Math.max(hit, Math.abs(v.speed));
        }
      }
    }
    v.x = clamp(v.x, 2, 3998);
    v.z = clamp(v.z, 2, 3998);
    if (hit > 0) {
      v.speed *= -0.25;
      if (hit > 3) ctx.emit('vehicle:collision', { vid: v.id, other: 'building', impulse: Math.round(hit * 10) / 10, x: v.x, z: v.z });
      v.damage = Math.min(1, v.damage + (hit / 400) * (v.damageMul != null ? v.damageMul : 1));
    }
  }

  function step(v, dt) {
    const c = v.controls;
    const s = v.spec;
    const vmax = s.vmax * (c.boost ? 1.3 : 1);
    if (c.throttle > 0) v.speed += (v.speed < 0 ? s.acc * 2 : s.acc * (c.boost ? 1.6 : 1)) * c.throttle * dt;
    if (c.brake > 0) v.speed -= (v.speed > 0.5 ? s.acc * 2.2 : s.acc * 0.6) * c.brake * dt;
    if (c.handbrake) v.speed = Math.sign(v.speed) * Math.max(0, Math.abs(v.speed) - 18 * dt);
    v.speed -= v.speed * 0.15 * dt + Math.sign(v.speed) * Math.min(Math.abs(v.speed), 0.6 * dt);
    v.speed = clamp(v.speed, -10, vmax);
    const steerMax = lerp(0.55, 0.12, clamp(Math.abs(v.speed) / 45, 0, 1));
    v.steer = lerp(v.steer, c.steer * steerMax, 1 - Math.exp(-10 * dt));
    v.yawRate = (v.speed / s.wb) * Math.tan(v.steer) * (c.handbrake ? 1.5 : 1);
    v.heading = wrapAngle(v.heading + v.yawRate * dt);
    v.x += Math.sin(v.heading) * v.speed * dt;
    v.z -= Math.cos(v.heading) * v.speed * dt;
    v.y = ctx.api('world').heightAt(v.x, v.z) || 0;
    collide(v);
  }

  const pub = (v) => ({ id: v.id, type: v.type, x: v.x, y: v.y, z: v.z, heading: v.heading, speed: v.speed, kmh: Math.round(Math.abs(v.speed) * KMH), driver: v.driver, damage: v.damage });

  const api = {
    types: () => Object.keys(FALLBACK_TYPES),
    photo: () => null,
    spawn(type, pose = {}, opts = {}) {
      const spec = FALLBACK_TYPES[type] || FALLBACK_TYPES.sedan;
      const id = 'v' + nextId++;
      const v = { id, type: FALLBACK_TYPES[type] ? type : 'sedan', spec, x: pose.x ?? 2000, y: 0, z: pose.z ?? 2000, heading: pose.heading ?? 0, speed: 0, steer: 0, yawRate: 0, damage: 0, driver: opts.driver || 'none', controls: { ...ZERO }, mesh: makeMesh(spec), prev: null };
      if (opts.color != null) v.mesh.children[0].material.color.setHex(opts.color);
      v.prev = { x: v.x, z: v.z, heading: v.heading };
      v.mesh.position.set(v.x, v.y, v.z);
      v.mesh.rotation.y = -v.heading;
      root.add(v.mesh);
      list.set(id, v);
      ctx.emit('vehicle:spawned', { vid: id, type: v.type, driver: v.driver });
      return id;
    },
    despawn(id) {
      const v = list.get(id);
      if (!v) return false;
      root.remove(v.mesh);
      v.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      list.delete(id);
      ctx.emit('vehicle:despawned', { vid: id });
      return true;
    },
    get: (id) => (list.has(id) ? pub(list.get(id)) : null),
    // כמו במערכת המלאה (r6-cpu): לתוך אובייקט של הקורא
    getInto(id, o) {
      const v = list.get(id);
      if (!v || !o) return null;
      o.id = v.id; o.type = v.type; o.x = v.x; o.y = v.y; o.z = v.z; o.heading = v.heading; o.speed = v.speed; o.kmh = Math.round(Math.abs(v.speed) * KMH); o.driver = v.driver; o.damage = v.damage;
      return o;
    },
    telemetryInto(id, o) { const t = o ? api.telemetry(id) : null; return t ? Object.assign(o, t) : null; },
    list: () => [...list.values()].map(pub),
    listInto(arr) {
      if (!arr) return null;
      let n = 0;
      for (const v of list.values()) { arr[n] = Object.assign(arr[n] || {}, pub(v)); n++; }
      arr.length = n;
      return arr;
    },
    nearest(x, z, r = 6, filter) {
      let best = null, bd = r * r;
      for (const v of list.values()) {
        if (filter && !filter(pub(v))) continue;
        const d = (v.x - x) ** 2 + (v.z - z) ** 2;
        if (d <= bd) { bd = d; best = v.id; }
      }
      return best;
    },
    setControls(id, c) {
      const v = list.get(id);
      if (v) Object.assign(v.controls, ZERO, c);
    },
    setDriver(id, driver) {
      const v = list.get(id);
      if (!v || v.driver === driver) return;
      const prev = v.driver;
      v.driver = driver;
      if (driver === 'none') Object.assign(v.controls, ZERO, { handbrake: 1 });
      ctx.emit('vehicle:driver', { vid: id, driver, prev });
    },
    teleport(id, pose) {
      const v = list.get(id);
      if (!v) return;
      v.x = pose.x; v.z = pose.z; v.heading = pose.heading ?? v.heading; v.speed = 0;
      v.prev = { x: v.x, z: v.z, heading: v.heading };
    },
    repair(id) { const v = list.get(id); if (v) v.damage = 0; return !!v; },
    wash: (id) => list.has(id), dirt: (id) => (list.has(id) ? 1 : null),
    // כמו במערכת המלאה (סבב 4): מקדם נזק, ו"גרר" — מתוקן על הכביש הקרוב
    setDamageMul(id, k) { const v = list.get(id); if (!v || !Number.isFinite(Number(k))) return false; v.damageMul = Math.max(0, Math.min(5, Number(k))); return true; },
    respawnNear(id, at) {
      const v = list.get(id);
      if (!v) return null;
      const p = at && Number.isFinite(Number(at.x)) ? { x: Number(at.x), z: Number(at.z) } : { x: v.x, z: v.z };
      const C = ctx.api('city');
      const nr = C && C.nearestRoad ? C.nearestRoad(p.x, p.z, 250) : null;
      const pose = nr ? { x: nr.x, z: nr.z, heading: nr.heading ?? v.heading } : { x: p.x, z: p.z, heading: v.heading };
      api.repair(id);
      api.teleport(id, pose);
      ctx.emit('vehicle:respawned', { vid: id, x: pose.x, z: pose.z, heading: pose.heading });
      return pose;
    },
    setUpgrades() {}, // הגיבוי מתעלם משדרוגים
    spec(type) {
      const s = FALLBACK_TYPES[type];
      if (!s) return null;
      const kind = type === 'bus' ? 'bus' : type === 'truck' || type === 'firetruck' || type === 'tow' ? 'truck' : 'car';
      return { len: s.len, w: s.w, h: s.h, wb: s.wb, mass: 1400, vmax: s.vmax, seats: 4, kind, name: type };
    },
    attachTow: () => false,
    detachTow: () => {},
    telemetry(id) {
      const v = list.get(id);
      if (!v) return null;
      const r = Math.abs(v.speed) / v.spec.vmax;
      return { rpm: 800 + r * 5200, gear: 1 + Math.min(4, Math.floor(r * 5)), load: v.controls.throttle, slip: 0, nitro: v.controls.boost ? 1 : 0, onGround: true };
    },
    setSiren: () => {},
    setLights: () => {},
    object3d: (id) => (list.has(id) ? list.get(id).mesh : null),
  };

  return {
    id: 'vehicles',
    needs: ['world', 'city'],
    async init(c) {
      ctx = c;
      ctx.api('render').add(root);
      ctx.on('core:system-fallback', reAdd);
    },
    update(dt) {
      for (const v of list.values()) {
        v.prev.x = v.x; v.prev.z = v.z; v.prev.heading = v.heading;
        step(v, dt);
      }
    },
    frame(alpha) {
      for (const v of list.values()) {
        v.mesh.position.set(lerp(v.prev.x, v.x, alpha), v.y, lerp(v.prev.z, v.z, alpha));
        v.mesh.rotation.y = -angleLerp(v.prev.heading, v.heading, alpha);
      }
    },
    save: () => ({ list: [...list.values()].filter((v) => v.driver === 'player').map((v) => ({ type: v.type, x: v.x, z: v.z, heading: v.heading, damage: v.damage })) }),
    load() {}, // השחקן (player) יוצר מחדש את הרכב שלו מהשמירה שלו
    snapshot: () => ({ count: list.size, list: [...list.values()].map((v) => ({ id: v.id, type: v.type, x: +v.x.toFixed(3), z: +v.z.toFixed(3), heading: +v.heading.toFixed(4), speed: +v.speed.toFixed(3), driver: v.driver })) }),
    dispose() {
      ctx && ctx.api('render').remove(root);
      root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    },
    api,
  };
}
