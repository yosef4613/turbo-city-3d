// הבית של יוסף — גרסת הגיבוי: קופסת אבן פשוטה במקום הבית, ה-POI, שינה ושמירה. בלי פנים (enter → false).
import * as THREE from 'three';

export default function create() {
  let ctx = null, cfg = null, mesh = null, poi = null;
  const call = (id, fn, ...a) => { const s = ctx && ctx.api(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch (e) { return undefined; } };
  return {
    id: 'home', needs: ['player'],
    async init(c) {
      ctx = c;
      cfg = await ctx.data.json('home/home.json');
      if (!cfg) return;
      const [ox, oz] = cfg.origin;
      const c0 = Math.cos(cfg.rotY), s0 = Math.sin(cfg.rotY);
      const w = ctx.api('world');
      const at = (x, z) => ({ x: ox + x * c0 + z * s0, z: oz - x * s0 + z * c0 });
      const ctr = at(-4, 0);
      const y = (w && w.heightAt ? w.heightAt(ctr.x, ctr.z) : 0) || 0;
      mesh = new THREE.Mesh(new THREE.BoxGeometry(8.2, 5.9, 20), new THREE.MeshStandardMaterial({ color: 0xe3d6bd, roughness: 0.9 }));
      mesh.position.set(ctr.x, y + 2.95, ctr.z);
      mesh.rotation.y = cfg.rotY;
      mesh.name = 'home-fallback';
      const r = ctx.api('render');
      if (r && r.add) r.add(mesh);
      const d = at(cfg.door.x - 2.5, cfg.door.z);
      let h = -Math.PI / 2 - cfg.rotY; h %= Math.PI * 2; if (h < 0) h += Math.PI * 2;
      poi = { id: cfg.poi.id, kind: cfg.poi.kind, name: cfg.poi.name, x: Math.round(d.x * 100) / 100, z: Math.round(d.z * 100) / 100, heading: Math.round(h * 100) / 100, radius: cfg.poi.radius, building: null };
    },
    update() {},
    frame() {},
    save() { return {}; },
    load() {},
    snapshot() { return { ready: !!mesh, inside: false, lod: 'fallback', poi }; },
    dispose() { if (mesh) { const r = ctx && ctx.api('render'); if (r && r.remove) r.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); mesh = null; } },
    api: {
      poi: () => poi,
      pois: () => (poi ? [poi] : []),
      info: () => (poi ? { x: poi.x, z: poi.z, door: { x: poi.x, z: poi.z, heading: poi.heading }, inside: false, lod: 'fallback' } : null),
      inside: () => false,
      enter: () => false,
      exit: () => false,
      sleep(hour = 7) { call('core', 'setTime', hour); return !!call('core', 'save', 'auto'); },
      saveHere: () => !!call('core', 'save', 'auto'),
      nearDoor: () => false,
      stats: () => ({ far: 12, near: 0, interior: 0, calls: 1 }),
      walkTo: () => false,
    },
  };
}
