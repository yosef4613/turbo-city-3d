// "שומר האור" — הים: ספינת הדואר האמיתית (הדגם של אוניות המשחק, traffic.makeShip) שמתקרבת לסלעים כל הלילה, והסלעים עצמם. חי מההתחלה ועד הסוף, גם כשיוסף במרפסת.
// at(k): 0 — רחוקה, 1 — כמעט על הסלעים. turn(k): 0..1 — הפנייה שמצילה אותה. dispose — בלי שאריות.
import { Out, halos, plate } from './outbuild.js';
import { SHIP_NO } from './levels/l1_island.js';

const FAR = [-150, 1945], NEAR = [45, 2010], ROCKS = [[112, 2032, 5.5, 5], [121, 2041, 4, 3.4], [104, 2045, 4.6, 4.2], [116, 2021, 3.4, 2.8], [98, 2030, 3, 2.2], [127, 2028, 2.6, 2]];
const h2 = (a, b) => Math.atan2(b[0] - a[0], -(b[1] - a[1])), lerp = (a, b, k) => a + (b - a) * k, sm = (k) => k * k * (3 - 2 * k);
export function createSea({ THREE, call, env, own }) {
  const root = new THREE.Group(); root.name = 'keeper-sea'; const sea = (() => { try { return env.seaY ?? 0; } catch { return 0; } })(), o = new Out(() => sea - 1.4); o.k = 0.1;
  ROCKS.forEach(([x, z, r, h], i) => { o.at(x, z, i, sea - 1.2); o.rock(0, 0, 0, r, h + 1.2, r * 0.8, i % 2 ? '#4a4f55' : '#565c62', i + 3).rock(r * 0.7, 0, 1, r * 0.5, h * 0.6 + 1, r * 0.4, '#4a4f55', i + 9); o.cyl(0, 1.24, 0, r * 1.25, r * 1.1, 0.06, ['#dfeaf0', 0.16], 14); }); const rm = o.mesh(env.mats.facade, 'keeper-rocks'); root.add(rm);
  const ship = call('traffic', 'makeShip', 'feeder', 'הדוור', 0) || null, info = (ship && ship.userData.info) || { L: 88, B: 15.5 }; let lamps = null, p0 = 0.1, turn = 0, blink = 0;
  if (ship) {
    ship.name = 'keeper-ship'; ship.traverse((q) => { q.castShadow = false; q.userData.shadow = false; }); root.add(ship);
    for (const s of [-1, 1]) { const m = plate(own, 7, 2.6, 256, (g, w, h) => { g.fillStyle = '#f2ead0'; g.fillRect(0, 0, w, h); g.fillStyle = '#14202a'; g.font = `900 ${h * 0.86}px Rubik,Arial,sans-serif`; g.direction = 'ltr'; g.fillText(SHIP_NO, w / 2, h * 0.55); }, { tint: '#cfd3cf' }); m.position.set(s * (info.B / 2 + 0.12), 3.3, -info.L * 0.27); m.rotation.y = (s * -Math.PI) / 2; ship.add(m); }
    lamps = halos(own, [[0, 17, info.L * 0.32, 9], [0, 12, -info.L * 0.4, 6], [info.B * 0.42, 9, info.L * 0.26, 4], [-info.B * 0.42, 9, info.L * 0.26, 4]]); ship.add(lamps);
  }
  const P = { x: 0, z: 0, h: 0 }, wy = (x, z) => { const y = call('world', 'waterLevel', x, z); return Number.isFinite(y) ? y : sea; };
  return {
    root, ship: () => ship, pos: () => P, len: info.L,
    /** כמה הספינה קרובה לסלעים (0..1) */
    at(k) { p0 = k; }, turn(k) { turn = k; }, flash(v) { blink = v; },
    step(dt, t) {
      if (!ship) return; const k = Math.min(1, p0), a = [lerp(FAR[0], NEAR[0], k), lerp(FAR[1], NEAR[1], k)], h0 = h2(FAR, [112, 2034]);
      // הפנייה: שמאלה, צפונה, לאורך האי
      const q = sm(Math.min(1, turn)), run = turn * 88, h = h0 - q * 1.35; P.x = a[0] + Math.sin(h0 - q * 0.7) * run * 0.75; P.z = a[1] - Math.cos(h0 - q * 0.7) * run * 0.75; P.h = h;
      ship.position.set(P.x, wy(P.x, P.z) + Math.sin(t * 0.7) * 0.7, P.z); ship.rotation.set(Math.sin(t * 0.62) * 0.022, -h, Math.sin(t * 0.8 + 1) * 0.05 + q * (1 - q) * 0.22); if (lamps) lamps.visible = blink ? Math.sin(t * 9) > 0 : true;
    },
    // הצורה של האונייה (הגאומטריה) שייכת לנו; החומר — האטלס של כל האוניות
    dispose() { rm.geometry.dispose(); if (ship) ship.traverse((q) => { if (q.isMesh && q.geometry) q.geometry.dispose(); }); },
  };
}
