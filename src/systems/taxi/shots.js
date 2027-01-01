// התמונות של היעדים: צילום אחד של העיר עצמה לכל מקום (render.bake — אותה סצנה, אותו אור), מהרחוב אל הדלת. עבודה אחת בפריים, ורק כשהמסך פתוח.
// הזווית: מול הדלת ומעט מהצד; בניין או גשר באמצע — זווית אחרת או מלמעלה. מקום גדול — ממרחק שרואים בו את כולו (BIG).
const W = 480, H = 280, KEEP = 60;
const BIG = { mall: [95, 34, 10], terminal: [120, 42, 12], synagogue: [70, 24, 14], skytower: [330, 70, 105, 62], funpark: [150, 60, 8], safari: [70, 26, 6], farm: [75, 34, 5], stadium: [120, 50, 10], fortress: [170, 46, 40], clocktower: [62, 20, 20], hotel: [210, 50, 60], room_twins: [230, 50, 70, 60], room_palmhotel: [150, 50, 24], room_expo: [110, 42, 10], room_lighthouse: [62, 18, 17], baylight: [56, 17, 12], room_cityhall: [60, 20, 12], room_museum: [66, 24, 9], room_aquarium: [66, 24, 8], room_hospital: [80, 30, 14], import_lot: [90, 42, 3], sky_mast: [110, 30, 34], cable_top: [60, 24, 6], cable_bottom: [60, 24, 6], north_lake: [80, 30, 2], north_village: [70, 30, 4], room_casa_palace: [64, 24, 8], garage_old: [34, 11, 4] };
const cache = new Map(); // id + שעה → canvas

export function createShots({ ctx, call }) {
  let gen = 0, busy = false; const Q = [];
  const ground = (x, z) => Math.max(0, call('world', 'heightAt', x, z) || 0), hour = () => { const t = ctx.clock.tod; return t > 6.5 && t < 18 ? 'd' : t > 18 && t < 19.5 ? 'e' : 'n'; }, idOf = (r) => (r.base ? r.base.id : r.id) + (r.free ? Math.round(r.x) + '_' + Math.round(r.z) : '') + hour();
  /** רואים את הדלת מהנקודה הזאת? */
  function open(ax, ay, az, bx, by, bz) { const dx = bx - ax, dy = by - ay, dz = bz - az, D = Math.hypot(dx, dy, dz) || 1, q = call('city', 'raycast', { x: ax, y: ay, z: az }, { x: dx / D, y: dy / D, z: dz / D }, D); return !q || q.distance > D - 4; }
  function pose(r) {
    const b = r.base || r, big = BIG[b.id] || (/^(up_|room_off|room_hq)/.test(b.id) ? [90, 26, 24] : null), [d, up, ly, fov] = big || (b.src === 'shop' ? [19, 6.5, 3] : b.free ? [60, 42, 0] : [36, 13, 5]), y = ground(b.x, b.z);
    let n = Number.isFinite(b.nx) && Math.hypot(b.nx, b.nz) > 0.1 ? Math.atan2(b.nz, b.nx) : null; if (n == null) { const q = call('world', 'nearestRoad', b.x, b.z, 400); n = q && Math.hypot(q.x - b.x, q.z - b.z) > 3 ? Math.atan2(q.z - b.z, q.x - b.x) : 0.7; }
    const at = (a, k, e) => { const x = b.x + Math.cos(a) * d * k, z = b.z + Math.sin(a) * d * k; return { x, y: Math.max(y, ground(x, z)) + up * e, z, lx: b.x, ly: y + ly, lz: b.z, fov: fov || 50, near: 0.5 }; };
    for (const [da, k, e] of [[0.42, 1, 1], [-0.42, 1, 1], [0, 1, 1], [0.8, 0.9, 1.2], [-0.8, 0.9, 1.2], [0.3, 0.6, 0.9], [-0.3, 0.6, 0.9], [0.5, 1, 2.2], [-0.5, 1, 2.2], [2.2, 1, 2], [-2.2, 1, 2]]) { const p = at(n + da, k, e); if (open(b.x + Math.cos(n) * 1.5, y + Math.max(2.2, ly * 0.8), b.z + Math.sin(n) * 1.5, p.x, p.y, p.z)) return p; }
    const p = at(n + 0.5, 0.9, 1); p.y = y + Math.max(up * 2, 48); return p;
  }
  function take(r, cv, done) { Q.push({ r, cv, done, g: gen }); next(); }
  function next() {
    if (busy) return; const j = Q.shift(); if (!j) return; if (j.g !== gen || (j.el && !j.el._on && j.el._on !== undefined)) { if (j.el) j.el._ask = false; next(); return; }
    const R = ctx.api('render'); if (!R || !R.bake || !R.hasWebGL || !R.hasWebGL()) return; busy = true; const me = gen;
    const grab = () => { const gl = R.renderer().domElement, a = j.cv.width / j.cv.height, w = Math.min(gl.width, gl.height * a), hh = w / a, g = j.cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(gl, (gl.width - w) / 2, (gl.height - hh) / 2, w, hh, 0, 0, j.cv.width, j.cv.height); return true; };
    R.bake({ objs: [], layer: 0, world: true, inside: true, pose: pose(j.r), alive: () => me === gen && !stopped, grab }).then((ok) => { busy = false; if (ok) j.done(); next(); }, () => { busy = false; next(); });
  }
  let stopped = false;
  const keep = (id, cv) => { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(cv, 0, 0, W, H); cache.delete(id); cache.set(id, c); if (cache.size > KEEP) cache.delete(cache.keys().next().value); };
  return {
    W, H,
    /** התמונה הקטנה של כרטיס: מהמטמון מיד, או כשיגיע תורה */
    card(r, cv, el) { stopped = false; const id = idOf(r), c = cache.get(id); if (c) { cv.getContext('2d').drawImage(c, 0, 0); el.classList.add('ready'); return; } if (el._ask) return; el._ask = true; Q.push({ r, cv, el, g: gen, done: () => { el.classList.add('ready'); keep(id, cv); } }); next(); },
    /** הגדולה: קודם הקטנה המוכנה, ואז צילום חד משלה — לפני כל השאר */
    peek(r, cv) { const c = cache.get(idOf(r)), g = cv.getContext('2d'); if (c) { g.imageSmoothingQuality = 'high'; const k = Math.max(cv.width / W, cv.height / H); g.drawImage(c, (cv.width - W * k) / 2, (cv.height - H * k) / 2, W * k, H * k); cv.classList.add('ready'); } else cv.classList.remove('ready'); },
    hero(r, cv) { stopped = false; const tmp = document.createElement('canvas'); tmp.width = cv.width; tmp.height = cv.height; cv._r = r; Q.unshift({ r, cv: tmp, g: gen, done: () => { keep(idOf(r), tmp); if (cv._r !== r) return; cv.getContext('2d').drawImage(tmp, 0, 0); cv.classList.add('ready'); } }); next(); },
    clear() { Q.length = 0; gen++; }, stop() { Q.length = 0; gen++; stopped = true; }, pose, take,
  };
}
