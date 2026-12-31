// השחקן והמצלמה — גרסת הגיבוי: יוסף מתחיל ברכב בנקודת ההתחלה. מקשים → setControls של הרכב.
// F: יציאה / כניסה לרכב קרוב. ברגל: קופסה כהה שהולכת (Shift — ריצה). מצלמה שעוקבת מאחור.
// מזהה מקומות (POI) קרובים: 'player:poi-enter' / 'player:poi-leave'.
// החוזה המלא: PLAN.md, סעיף 12.6.
import * as THREE from 'three';
import { clamp, damp, lerp, wrapAngle, angleLerp } from '../../core/util.js';

const POI_RADIUS = 30;
const ENTER_RADIUS = 5;

export default function createPlayerFallback() {
  let ctx = null;
  let mode = 'drive'; // drive | foot
  let vid = null;
  let controlEnabled = true;
  const foot = { x: 0, z: 0, heading: 0, speed: 0, prev: { x: 0, z: 0 } };
  const cam = { pos: new THREE.Vector3(), look: new THREE.Vector3(), yaw: 0, init: false };
  const near = new Set();
  let poiTick = 0;
  let body = null;
  const root = new THREE.Group();
  root.name = 'player-fallback';
  const reAdd = (e) => { if (e.id === 'render') ctx.api('render').add(root); };

  const V = () => ctx.api('vehicles');

  function position() {
    if (mode === 'drive' && vid) {
      const v = V().get(vid);
      if (v) return { x: v.x, y: v.y, z: v.z, heading: v.heading, speed: v.speed, kmh: v.kmh };
    }
    return { x: foot.x, y: ctx.api('world').heightAt(foot.x, foot.z) || 0, z: foot.z, heading: foot.heading, speed: foot.speed, kmh: Math.round(Math.abs(foot.speed) * 3.6) };
  }

  function enter(id) {
    const v = id && V().get(id);
    if (!v) return false;
    vid = id;
    mode = 'drive';
    body.visible = false;
    V().setDriver(id, 'player');
    ctx.emit('player:enter-vehicle', { vid: id, type: v.type });
    return true;
  }

  function exit() {
    if (mode !== 'drive' || !vid) return false;
    const v = V().get(vid);
    const old = vid;
    V().setDriver(vid, 'none');
    mode = 'foot';
    if (v) {
      // יוצאים מצד הנהג (שמאל)
      foot.x = v.x - Math.cos(v.heading) * 2.2;
      foot.z = v.z - Math.sin(v.heading) * 2.2;
      foot.heading = v.heading;
    }
    foot.prev.x = foot.x; foot.prev.z = foot.z;
    foot.speed = 0;
    body.visible = true;
    ctx.emit('player:exit-vehicle', { vid: old });
    vid = null;
    return true;
  }

  function teleport(x, z, heading = 0) {
    if (mode === 'drive' && vid) V().teleport(vid, { x, z, heading });
    else {
      foot.x = foot.prev.x = x;
      foot.z = foot.prev.z = z;
      foot.heading = heading;
    }
    cam.init = false;
  }

  function checkPois() {
    const p = position();
    const pois = ctx.api('world').pois() || [];
    for (const poi of pois) {
      const r = poi.radius || POI_RADIUS;
      const inside = (poi.x - p.x) ** 2 + (poi.z - p.z) ** 2 <= r * r;
      if (inside && !near.has(poi.id)) {
        near.add(poi.id);
        ctx.emit('player:poi-enter', { poi: poi.id, mode });
      } else if (!inside && near.has(poi.id)) {
        near.delete(poi.id);
        ctx.emit('player:poi-leave', { poi: poi.id });
      }
    }
  }

  const api = {
    mode: () => mode,
    position,
    positionInto: (o) => (o ? Object.assign(o, position()) : null), // כמו במערכת המלאה (r6-cpu)
    vehicle: () => (mode === 'drive' ? vid : null),
    enter,
    exit,
    teleport,
    setControlEnabled(v) { controlEnabled = !!v; },
    controlEnabled: () => controlEnabled,
    nearPois: () => [...near],
    // מצלמה: חיתוך קולנועי (משימות). הגיבוי: מתעלם ומחזיר false.
    cameraCut: () => false,
    cameraMode: () => (mode === 'drive' ? 'chase' : 'foot'),
    // מעוף קולנועי (מסך הפתיחה) — הגיבוי לא יודע: false
    flyover: () => false,
    gesture: () => false,
  };

  return {
    id: 'player',
    needs: ['vehicles'],
    async init(c) {
      ctx = c;
      body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.8, 0.3).translate(0, 0.9, 0), new THREE.MeshLambertMaterial({ color: 0x223355 }));
      body.visible = false;
      root.add(body);
      ctx.api('render').add(root);
      ctx.on('core:system-fallback', reAdd);
      const sp = ctx.api('world').spawn() || { x: 2000, z: 2000, heading: 0 };
      foot.x = foot.prev.x = sp.x;
      foot.z = foot.prev.z = sp.z;
      // אם המערכת עברה לגיבוי באמצע המשחק — ממשיכים עם הרכב של השחקן שכבר קיים
      const existing = (V().list() || []).find((v) => v.driver === 'player');
      const id = existing ? existing.id : V().spawn('van', sp, { driver: 'player' });
      if (id) enter(id);
      else mode = 'foot';
    },
    update(dt) {
      const inp = ctx.input;
      if (mode === 'drive' && vid) {
        if (!V().get(vid)) { vid = null; mode = 'foot'; body.visible = true; return; }
        if (controlEnabled) {
          V().setControls(vid, {
            throttle: inp.down('up') ? 1 : 0,
            brake: inp.down('down') ? 1 : 0,
            steer: inp.axis('x'),
            foot: inp.down('handbrake') ? 1 : 0, // רווח — בלם
            boost: inp.down('boost') ? 1 : 0,
            keys: 1, // מקשים: S בעמידה = רוורס, מודל ההגה של המקלדת (vehicles/physics)
          });
          if (inp.pressed('use')) exit();
        } else {
          // בעמידה — בלם יד בלבד (בלם מוחזק בעמידה = אחורה אצל נהג 'player')
          const v = V().get(vid);
          V().setControls(vid, v && Math.abs(v.speed) > 0.9 ? { brake: 1, handbrake: 1, throttle: 0 } : { brake: 0, handbrake: 1, throttle: 0 });
        }
      } else {
        foot.prev.x = foot.x; foot.prev.z = foot.z;
        if (controlEnabled) {
          const fwd = inp.axis('y'), side = inp.axis('x');
          const run = inp.down('boost');
          // הגיבוי: שליטת "טנק" — ימינה/שמאלה מסובבים, קדימה/אחורה הולכים
          const target = fwd * (run ? 7 : 3.2);
          foot.speed = damp(foot.speed, target, 12, dt);
          foot.heading = wrapAngle(foot.heading + side * 2.6 * dt);
          foot.x = clamp(foot.x + Math.sin(foot.heading) * foot.speed * dt, 1, 3999);
          foot.z = clamp(foot.z - Math.cos(foot.heading) * foot.speed * dt, 1, 3999);
          if (inp.pressed('use')) {
            const id = V().nearest(foot.x, foot.z, ENTER_RADIUS, (v) => v.driver === 'none' || v.driver === 'ai');
            if (id) enter(id);
          }
        }
      }
      if (++poiTick >= 12) { poiTick = 0; checkPois(); }
    },
    frame(alpha, real) {
      const cam3 = ctx.api('render').camera();
      if (!cam3) return;
      let tx, ty, tz, th, dist, height;
      if (mode === 'drive' && vid) {
        const o = V().object3d(vid);
        const v = V().get(vid);
        if (!o || !v) return;
        tx = o.position.x; ty = o.position.y; tz = o.position.z; th = -o.rotation.y;
        dist = 8 + clamp(Math.abs(v.speed) / 50, 0, 1) * 3;
        height = 3.2;
        if (ctx.input.down('lookBack')) th += Math.PI;
      } else {
        tx = lerp(foot.prev.x, foot.x, alpha); tz = lerp(foot.prev.z, foot.z, alpha); ty = 0; th = foot.heading;
        body.position.set(tx, ty, tz);
        body.rotation.y = -foot.heading;
        dist = 4.5; height = 2.2;
      }
      const dt = Math.min(real || 1 / 60, 0.1);
      cam.yaw = cam.init ? angleLerp(cam.yaw, th, 1 - Math.exp(-4 * dt)) : th;
      const want = new THREE.Vector3(tx - Math.sin(cam.yaw) * dist, ty + height, tz + Math.cos(cam.yaw) * dist);
      if (!cam.init) { cam.pos.copy(want); cam.init = true; } else cam.pos.lerp(want, 1 - Math.exp(-8 * dt));
      cam.look.set(tx, ty + 1.3, tz);
      cam3.position.copy(cam.pos);
      cam3.lookAt(cam.look);
    },
    save() {
      const p = position();
      return { mode, x: p.x, z: p.z, heading: p.heading };
    },
    load(s) {
      controlEnabled = true;
      if (s && Number.isFinite(s.x)) teleport(s.x, s.z, s.heading || 0);
    },
    snapshot() {
      const p = position();
      return { mode, vehicle: vid, x: +p.x.toFixed(3), z: +p.z.toFixed(3), heading: +p.heading.toFixed(4), speed: +p.speed.toFixed(3), near: [...near] };
    },
    dispose() {
      ctx && ctx.api('render').remove(root);
      if (body) body.geometry.dispose();
    },
    api,
  };
}
