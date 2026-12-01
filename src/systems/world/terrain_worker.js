// Worker לבניית אריחי שטח (heightAt כבד — מחוץ לחוט הראשי).
import { buildTile } from './terrain_gen.js';

let road = null, NA = 0;
self.onmessage = (e) => {
  const m = e.data;
  if (m.type === 'init') { road = m.road; NA = m.NA; return; }
  if (m.type === 'tile') {
    const t = buildTile(m, road, NA);
    self.postMessage({ type: 'tile', key: m.key, pos: t.pos, nor: t.nor, minY: t.minY, maxY: t.maxY }, [t.pos.buffer, t.nor.buffer]);
  }
};
