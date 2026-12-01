// עולם ושטח — גרסת הגיבוי: קרקע אפורה שטוחה (גובה 0), ים כחול שטוח, ומקומות (POI) מ-world.json אם יש, או משוערים.
// טוענת את world.json (או world_0.json, world_1.json …) ומחזיקה אותו לכל המערכות דרך api.data().
// החוזה המלא: PLAN.md, סעיף 12.3.
import * as THREE from 'three';
import { DEFAULT_POIS, DEFAULT_SPAWN } from './pois.js';

export const SIZE = 4000;

export function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-9) + xi) inside = !inside;
  }
  return inside;
}

export default function createWorldFallback() {
  let ctx = null;
  let world = null;
  let pois = DEFAULT_POIS;
  let seaPolys = null;
  const root = new THREE.Group();
  root.name = 'world-fallback';
  const reAdd = (e) => { if (e.id === 'render') ctx.api('render').add(root); };

  const isWater = (x, z) => {
    if (seaPolys) {
      for (const p of seaPolys) if (pointInPoly(x, z, p)) return true;
      return x < 0 || z < 0 || x > SIZE || z > SIZE;
    }
    return x < 500;
  };

  const api = {
    data: () => world, // world.json המלא (או null) — קריאה בלבד!
    size: () => [SIZE, SIZE],
    heightAt: () => 0,
    normalAt: () => ({ x: 0, y: 1, z: 0 }),
    isWater,
    surfaceAt: (x, z) => (isWater(x, z) ? 'water' : 'ground'),
    waterLevel: () => 0,
    district: (x, z) => {
      if (!world || !world.districts) return null;
      for (const d of world.districts) if (d.poly && pointInPoly(x, z, d.poly)) return { id: d.id, name: d.name, style: d.style };
      return null;
    },
    pois: () => pois,
    poi: (id) => pois.find((p) => p.id === id) || null,
    spawn: () => (world && world.spawns && world.spawns.player) || DEFAULT_SPAWN,
    parkedSpawns: () => (world && world.spawns && world.spawns.parked) || [],
    raycastGround: () => 0,
  };

  return {
    id: 'world',
    needs: ['render'],
    async init(c) {
      ctx = c;
      world = await ctx.data.parts('world/world');
      if (world && Array.isArray(world.poi) && world.poi.length) pois = world.poi;
      if (world && world.water && Array.isArray(world.water.sea) && world.water.sea.length) {
        // sea: מצולע אחד [[x,z]...] או רשימת מצולעים
        seaPolys = Array.isArray(world.water.sea[0][0]) ? world.water.sea : [world.water.sea];
      }
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2),
        new THREE.MeshLambertMaterial({ color: 0x8c8f8a }),
      );
      ground.position.set(SIZE / 2, 0, SIZE / 2);
      root.add(ground);
      const seaMat = new THREE.MeshLambertMaterial({ color: 0x2a9fb0 });
      if (seaPolys) {
        for (const p of seaPolys) {
          const shape = new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z)));
          const m = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), seaMat);
          m.position.y = 0.05;
          root.add(m);
        }
      } else {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(500, SIZE).rotateX(-Math.PI / 2), seaMat);
        m.position.set(250, 0.05, SIZE / 2);
        root.add(m);
      }
      // הים שמחוץ לעיר — עד האופק
      const outer = new THREE.Mesh(new THREE.PlaneGeometry(SIZE * 4, SIZE * 4).rotateX(-Math.PI / 2), seaMat);
      outer.position.set(SIZE / 2, -0.3, SIZE / 2);
      root.add(outer);
      ctx.api('render').add(root);
      ctx.on('core:system-fallback', reAdd);
      ctx.emit('world:loaded', { hasData: !!world, pois: pois.length });
    },
    update() {},
    save: () => ({}),
    load() {},
    snapshot: () => ({ hasData: !!world, pois: pois.length }),
    dispose() {
      ctx && ctx.api('render').remove(root);
      root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    },
    api,
  };
}
