// הבית — גרסת הגיבוי: קופסת אבן פשוטה במקום בית השכן, וקופסה במגרש של בית השחקן (r3-home8) עם ה-POI ‏player_home, שינה ושמירה.
// בלי פנים (enter → false).
import * as THREE from 'three';

export default function create() {
  let ctx = null, cfg = null, mesh = null, poi = null, mesh8 = null, poiN = null;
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
      poiN = { id: 'neighbor_home', kind: 'place', name: 'בית השכן', x: Math.round(d.x * 100) / 100, z: Math.round(d.z * 100) / 100, heading: Math.round(h * 100) / 100, radius: 25, building: null };
      poi = poiN;
      // בית השחקן: קופסה במגרש, ה-POI בתחילת השביל
      const c8 = await ctx.data.json('home/house8.json');
      if (c8) {
        const [hx, hz] = c8.origin;
        const y8 = (w && w.heightAt ? w.heightAt(hx - 6, hz - 3) : 0) || 0;
        mesh8 = new THREE.Mesh(new THREE.BoxGeometry(8, 3.2, 8), new THREE.MeshStandardMaterial({ color: 0xefe4cf, roughness: 0.9 }));
        mesh8.position.set(hx - 6, y8 + 1.6, hz - 3.4);
        mesh8.name = 'home-fallback-8';
        if (r && r.add) r.add(mesh8);
        poi = { id: c8.poi.id, kind: c8.poi.kind, name: c8.poi.name, x: Math.round((hx + c8.drive.x0 - 1.2) * 100) / 100, z: Math.round((hz + (c8.drive.z0 + c8.drive.z1) / 2) * 100) / 100, heading: 4.71, radius: c8.poi.radius, building: null };
      }
    },
    update() {},
    frame() {},
    save() { return {}; },
    load() {},
    snapshot() { return { ready: !!mesh, inside: false, lod: 'fallback', poi }; },
    dispose() { if (mesh8) { const r = ctx && ctx.api('render'); if (r && r.remove) r.remove(mesh8); mesh8.geometry.dispose(); mesh8.material.dispose(); mesh8 = null; } if (mesh) { const r = ctx && ctx.api('render'); if (r && r.remove) r.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); mesh = null; } },
    api: {
      poi: () => poi,
      pois: () => [poi, poiN].filter((p, i, a) => p && a.indexOf(p) === i),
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
