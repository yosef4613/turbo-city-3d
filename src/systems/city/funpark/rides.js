// המתקנים (r8-park): איך כל אחד זז, ומה רואים מתוכו. כל מתקן — אובייקט אחד: step(dt), draw(M), ready(), begin(), eye(out), done().
// הזמן של המתקנים מתקדם רק כשהשחקן קרוב (index.js). eye ממלא { x,y,z, fx,fy,fz (לאן מביטים), ux,uy,uz (למעלה), fov }.
import * as THREE from 'three';
import { F, PARK, coasterTrack } from './plan.js';
import { trackAt } from './track.js';
import { coasterCar, COASTER_SEATS, CAB, wheelCabin, wheelBoard, wheelLights, LIGHT_GROUPS } from './parts.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const N = 2 * Math.PI;

// ---------- רכבת ההרים ----------
export function coasterRide({ M, crowd, call }) {
  const T = coasterTrack(), CARS = 5, GAP = 2.72, STOP = 21.5, k0 = M.add('coaster', CARS, coasterCar), p = {}, q = {}, S = { s: STOP, v: 0, dwell: 14, hold: false, gone: 0 };
  const run = () => S.s < STOP - 0.01 || S.gone > 0;
  let mine = false, fin = false, stuck = false, snd = 0;
  const R = {
    id: 'coaster', name: 'סופת הים', what: 'רכבת ההרים', price: 25, near: 450, rush: 2.5, track: T, cars: CARS,
    at: { x: PARK.station.x1 - 6.6, z: PARK.station.z + 2.6, y: F + 1.05, r: 3.2 }, zone: { x0: PARK.station.x0, x1: PARK.station.x1, z0: PARK.station.z + 0.9, z1: PARK.station.z + 8.6 },
    out: { x: PARK.station.x1 - 9, z: PARK.station.z - 2.4, h: Math.PI / 2, y: F + 1.05 }, hint: '37 מטר, לולאה וסליל מעל הים',
    draw() { for (let i = 0; i < CARS; i++) { trackAt(T, S.s - i * GAP, p); M.frame(k0 + i, p, 0.02); } },
    /** תקלה בסיפור: הרכבת עומדת באמצע העלייה עד שמתקנים */
    stall(on) { stuck = on; if (on) { S.s = 92; S.gone = 92 - STOP; S.v = 0; } }, stuck: () => stuck,
    step(dt, hold) {
      if (stuck) return;
      if (!run()) { S.v = 0; if (S.dwell > 0) S.dwell -= dt; if (S.dwell <= 0 && !hold && !mine) R.leave(); return; }
      trackAt(T, S.s - GAP * 2, p); let v = p.v; const left = STOP - S.s;
      if (S.gone > 0 && S.gone < 6) v = Math.min(v, 0.5 + S.gone * 0.8);
      if (S.gone > 40 && left > 0 && left < 9) v = Math.min(v, Math.max(0.25, Math.sqrt(2 * 0.75 * left)));
      S.v += clamp(v - S.v, -14 * dt, 12 * dt); if (Math.abs(v - S.v) > 3) S.v = v; const ds = S.v * dt; S.gone += ds; S.s += ds;
      if (mine && (snd -= dt) <= 0) { const up = p.tag === 'lift'; if (up || S.v > 15) call('audio', 'play', up ? 'clockTick' : 'whoosh', { volume: up ? 0.5 : clamp(S.v / 40, 0.2, 0.6) }); snd = up ? 0.42 : 1.5; } // נקישות השרשרת, ואחר כך הרוח
      if (S.s >= T.L) S.s -= T.L;
      if (S.gone > T.L - 12 && S.s >= STOP - 0.03 && S.s < STOP + 6) { S.s = STOP; S.gone = 0; S.v = 0; S.dwell = 22; if (mine) fin = true; }
    },
    leave() { S.gone = 0.01; S.dwell = 0; },
    ready: () => !run(), wait: () => { if (!run()) return 0; const c = T.T[Math.floor(S.s / T.ds) % T.N], e = T.T[Math.floor(STOP / T.ds)]; return ((e - c + T.T[T.N]) % T.T[T.N]) + 1; },
    begin() { mine = true; fin = false; }, go() { R.leave(); }, done: () => fin, end() { mine = false; fin = false; S.dwell = 14; },
    eye(o) { // המושב הקדמי: העין 1.32 מ' מעל המסילה, מביטים קצת קדימה לתוך הפנייה
      trackAt(T, S.s + 0.05, p); trackAt(T, S.s + 4.5, q); const e = 1.56, b = 0.5; o.x = p.x + p.ux * e - p.tx * -b - p.tx * 0.1; o.y = p.y + p.uy * e + p.ty * b; o.z = p.z + p.uz * e + p.tz * b;
      o.fx = p.tx * 0.45 + q.tx * 0.55 - p.ux * 0.07; o.fy = p.ty * 0.45 + q.ty * 0.55 - p.uy * 0.07; o.fz = p.tz * 0.45 + q.tz * 0.55 - p.uz * 0.07; o.ux = p.ux; o.uy = p.uy; o.uz = p.uz; o.fov = 72 + clamp(S.v - 10, 0, 14) * 0.7; o.shake = clamp(S.v - 9, 0, 16) * 0.0011; return o;
    },
    side(o) { trackAt(T, S.s - 5, p); o.x = p.x; o.y = p.y; o.z = p.z; return o; },
    info: () => ({ s: S.s, v: S.v, gone: S.gone, dwell: S.dwell, run: run(), h: p.y }), speed: () => S.v,
    jump(s) { S.s = s % T.L; S.gone = Math.max(1, s - STOP); trackAt(T, S.s, p); S.v = p.v; },
  };
  for (let i = 0; i < CARS; i++) crowd.addRiders(k0 + i, COASTER_SEATS, (n) => !(mine && i === 0 && n < 2), { full: i ? 0.9 : 1 });
  return R;
}

// ---------- הגלגל הענק: החישוק והתאים הרחוקים — skytower/extras.js; כאן הקצב, הקפסולות מקרוב, הדלתות, התאורה והנסיעה ----------
// מה רואים מהתא (שם, x, z) — הלוח בתא וההנחיה אומרים על מה מסתכלים
export const SIGHTS = [['מגדל הרקיע', 1961, 1900], ['אגם המזרקות', 1905, 1960], ['מלון המפרש', 700, 1704], ['אי הדקל', 300, 1300], ['הגשר האדום', 560, 900], ['המרינה', 975, 1180], ['הנמל', 1150, 2750], ['האי', 390, 2030], ['סופת הים', 810, 1350], ['הטיילת', 930, 1650]];
export function wheelRide({ M, wheel, crowd, world, ctx, call }) {
  const W = PARK.wheel, NC = 24, kB = M.add('wheelcab', 1, wheelBoard), kC = M.add('capsule', NC, wheelCabin), kL = M.add('wheellight', LIGHT_GROUPS, wheelLights), SP = CAB.special;
  const at = (id, n) => { const p = world && (world.poi || []).find((q) => q.id === id); const e = SIGHTS.find((q) => q[0] === n); if (p && e) { e[1] = p.x; e[2] = p.z; } }; at('sky_tower', 'מגדל הרקיע'); at('sail_hotel', 'מלון המפרש'); at('palm_island', 'אי הדקל'); at('red_bridge', 'הגשר האדום'); at('marina', 'המרינה'); at('port_gate', 'הנמל'); at('island_harbor', 'האי');
  // phase: free (מסתובב לאט) · call (מביא תא אל הרציף) · dock (עומד, הדלת נפתחת) · ride · peak (עצירה למעלה) · land (עומד, הדלת המערבית)
  const S = { phase: 'free', cab: -1, want: -1, th: 0, rate: 0, door: 0, west: 0, seat: 0, from: 0, mv: 1, fast: 1, t: 0, peaked: false, special: false, hold: false, q: false, saw: '', sawT: 0 };
  const pos = new THREE.Vector3(), ca = Math.cos(W.ang), sa = Math.sin(W.ang), mL = new THREE.Matrix4(), mR = new THREE.Matrix4();
  const angle = (k) => (k / NC) * N - wheel.th, left = (k) => { const d = (angle(k) + Math.PI / 2) % N; return d < 0 ? d + N : d; }; // כמה נשאר לתא k עד הרציף
  const cabin = (k, o) => { const a = angle(k), v = Math.cos(a) * W.r; return o.set(W.x - v * sa, wheel.y + Math.sin(a) * W.r, W.z + v * ca); };
  const pick = () => { let b = 0, e = 99; for (let k = 0; k < NC; k++) { if (SP.includes(k) !== S.special) continue; const d = left(k); if (d > 0.012 && d < e) { e = d; b = k; } } return b; };
  // המקומות בתא: שני ספסלים, ועמידה ליד כל חלון. [x, y (עין), z, פונים אל x, z]
  const SEATS = [[0.42, -1.78, 1.05, -1, -0.35], [-0.42, -1.78, -1.05, 1, 0.25], [-0.72, -1.46, 0.1, -1, 0.05], [0.72, -1.46, -0.1, 1, 0]];
  const SLOW = N / 300, turn = (d) => { wheel.th += d; };
  const R = {
    id: 'wheel', name: 'גלגל הטיילת', what: 'הגלגל הענק', price: 20, gold: 45, near: 500, rush: 1, free360: true, hint: '70 מטר מעל החוף · סיבוב של כשתי דקות', keys: 'E — להחליף מקום · C — מבט מבחוץ',
    at: { x: W.x + 3, z: W.z, y: F + 2.75, r: 2.6 }, zone: { x0: W.x + 1.5, x1: W.x + 4.6, z0: W.z - 2.8, z1: W.z + 8 }, out: { x: W.x - 3, z: W.z - 1, h: 0, y: F + 2.75 },
    special(on) { S.special = !!on; if (S.phase === 'call' || S.phase === 'dock') { S.phase = 'free'; } }, isSpecial: () => S.special,
    queued(on) { S.q = on; },
    step(dt) {
      const spd = (r) => { S.rate = r; };
      if (S.phase === 'free' || S.phase === 'call' || S.phase === 'dock') {
        S.west = Math.max(0, S.west - dt * 1.4);
        if (S.q && S.phase === 'free') { S.want = pick(); S.phase = 'call'; } else if (!S.q && S.phase !== 'free' && S.cab < 0) S.phase = 'free';
        if (S.phase === 'free') { S.door = Math.max(0, S.door - dt * 1.4); spd(S.door > 0.05 || S.west > 0.05 ? 0 : S.rate + (SLOW - S.rate) * Math.min(1, dt)); }
        else if (S.phase === 'call') { S.door = Math.max(0, S.door - dt * 1.4); const l = left(S.want); if (l < 0.0025 || l > N - 0.01) { turn(l < 1 ? l : 0); S.phase = 'dock'; spd(0); } else spd(S.door > 0.05 ? 0 : Math.min(l * 0.9 + 0.012, S.special ? N / 20 : N / 70)); }
        else { spd(0); S.door = Math.min(1, S.door + dt * 1.3); }
        const l = S.phase === 'call' ? left(S.want) : 9; turn(Math.min(S.rate * dt, l)); return;
      }
      S.mv = Math.min(1, S.mv + dt * 1.5);
      if (S.phase === 'ride') {
        S.door = Math.max(0, S.door - dt * 1.3); if (S.door > 0.05) return; const l = N - S.th; let v = (N / 118) * S.fast * clamp(0.1 + S.th * 2.2, 0.1, 1);
        if (!S.peaked) { const u = Math.PI - S.th; v = Math.min(v, u * 0.8 + 0.012); if (u < 0.004) { S.peaked = true; S.phase = 'peak'; S.t = S.fast > 1 ? 0.5 : 9; ctx.emit('funpark:peak', { cab: S.cab }); return; } }
        else v = Math.min(v * clamp((S.th - Math.PI) * 4 + 0.12, 0.12, 1), l * 0.9 + 0.012);
        const d = Math.min(v * dt, l); turn(d); S.th += d; if (N - S.th < 0.002) { S.phase = 'land'; S.t = 1.6; }
      } else if (S.phase === 'peak') { if (!S.hold && (S.t -= dt) <= 0) S.phase = 'ride'; }
      else if (S.phase === 'land') { S.west = Math.min(1, S.west + dt * 1.3); S.t -= dt; }
    },
    draw(night, t, near, slow) {
      const cap = near < 130; wheel.near = cap; wheel.lights = true;
      for (let k = 0; k < NC; k++) { if (!cap) { M.hide(kC + k); continue; } cabin(k, pos); M.stand(kC + k, pos.x, pos.y, pos.z, W.ang); const own = k === S.cab || (S.cab < 0 && k === S.want && S.phase !== 'free'); M.door(kC + k, own ? S.door : 0, own ? S.west : 0); }
      if (S.cab >= 0 && cap) { cabin(S.cab, pos); M.stand(kB, pos.x, pos.y, pos.z, W.ang); } else M.hide(kB);
      if (!slow) R.lamps(night, t, wheel.th);
    },
    /** התאורה: ביום רק החישוק; בלילה ארבע תבניות, 9 שניות כל אחת — מרדף, גל מהמרכז, נשימה, והכול יחד */
    lamps(night, t, th) {
      mL.makeRotationY(-W.ang).multiply(mR.makeRotationX(th)).setPosition(W.x, wheel.y, W.z); const p = Math.floor(t / 9) % 4, b = Math.floor(t * 5);
      for (let k = 0; k < LIGHT_GROUPS; k++) { const rim = k < 6; let on = rim; if (night > 0.3) { on = true; if (p === 0) on = rim ? (k - b + 6000) % 6 < 3 : (k - 6 + b) % 5 < 3; else if (p === 1) on = rim ? b % 8 > 5 : b % 8 > k - 6; else if (p === 2) on = rim ? (k + (b >> 1)) % 2 === 0 : (k + (b >> 2)) % 2 === 0; } if (on) M.set(kL + k, mL); else M.hide(kL + k); }
    },
    ready: () => S.phase === 'dock' && S.door > 0.95, wait: () => (S.phase === 'call' ? left(S.want) / (S.special ? N / 24 : N / 75) + 1.5 : 2), waitText: () => (S.special ? 'תא הזכוכית בדרך' : 'הגלגל מאט, והתא הבא נעצר'),
    /** בסיפור: כבר ראינו מה שחיפשנו — יורדים מהר יותר */ hurry() { S.fast = 3; }, /** בסיפור: עולים מהר פי f (לא מאט) */ pace(f) { S.fast = Math.max(S.fast, f); }, hold(on) { S.hold = !!on; }, peak: () => S.phase === 'peak', phase: () => S.phase,
    skip() { if (S.fast >= 7 || S.phase === 'land') return S.phase === 'land'; S.fast = 7; S.hold = false; if (S.phase === 'peak') S.t = 0; return true; },
    begin() { S.cab = S.want; S.th = 0; S.fast = 1; S.seat = 0; S.mv = 1; S.peaked = false; S.hold = false; }, go() { S.phase = 'ride'; }, done: () => S.phase === 'land' && S.t <= 0,
    end() { S.cab = -1; S.want = -1; S.phase = 'free'; S.special = false; S.q = false; S.rate = 0; S.hold = false; },
    use() { S.from = S.seat; S.seat = (S.seat + 1) % SEATS.length; S.mv = 0; return true; },
    eye(o) {
      cabin(S.cab < 0 ? S.want : S.cab, pos); const a = SEATS[S.from], b = SEATS[S.seat], m = S.mv >= 1 ? 1 : S.mv * S.mv * (3 - 2 * S.mv), g = (i) => a[i] + (b[i] - a[i]) * m, lx = g(0), lz = g(2), up = Math.sin(m * Math.PI) * (S.mv < 1 ? 0.22 : 0);
      o.x = pos.x + lx * ca - lz * sa; o.y = pos.y + g(1) + up; o.z = pos.z + lx * sa + lz * ca; let fx = g(3), fz = g(4); if (Math.abs(fx) + Math.abs(fz) < 0.25) fz = 1; o.fx = fx * ca - fz * sa; o.fz = fx * sa + fz * ca; o.fy = -0.1 - 0.1 * Math.max(0, Math.sin(angle(Math.max(0, S.cab)))); o.ux = 0; o.uy = 1; o.uz = 0; o.fov = 68; o.shake = 0; return o;
    },
    /** על מה מסתכלים: המקום הקרוב ביותר לכיוון המבט (עד 13 מעלות) */
    looking(x, z, fx, fz) { let b = '', e = 0.23; const h = Math.atan2(fz, fx); for (const [n, px, pz] of SIGHTS) { let d = Math.atan2(pz - z, px - x) - h; d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); if (d < e) { e = d; const m = Math.hypot(px - x, pz - z); b = `${n} · ${m < 950 ? Math.round(m / 10) * 10 + " מ'" : (m / 1000).toFixed(1) + ' ק"מ'}`; } } return b; },
    side(o) { cabin(Math.max(0, S.cab), pos); o.x = pos.x; o.y = pos.y - 2; o.z = pos.z; return o; }, far: 11,
    info: () => ({ cab: S.cab, want: S.want, phase: S.phase, door: S.door, west: S.west, seat: S.seat, special: S.special, turned: S.th / N, th: wheel.th, y: S.cab >= 0 ? cabin(S.cab, pos).y : null }), speed: () => 1,
    jump(f) { const d = f * N - S.th; wheel.th += d; S.th += d; },
  };
  // אנשים בתאים האחרים: אבא וילד, או שני ילדים. בסיפור — סבא ונכד בתא של השחקן
  for (let k = 0; k < NC; k++) if (k % 5 !== 3) crowd.addRiders(kC + k, [[-0.35, CAB.floor + 0.46, -1.12, 1], [0.35, CAB.floor + 0.46, 1.12, 0]], () => wheel.near && k !== S.cab && !(S.phase !== 'free' && S.cab < 0 && k === S.want), { full: 0.8 });
  R.guests = false; for (let k = 0; k < 1; k++) { crowd.addRiders(() => kC + Math.max(0, S.cab), [[-0.38, CAB.floor + 0.46, -1.12, 1]], () => R.guests && S.cab >= 0, { kind: 'old' }); crowd.addRiders(() => kC + Math.max(0, S.cab), [[0.36, CAB.floor + 0.46, -1.12, 1]], () => R.guests && S.cab >= 0, { kind: 'kid' }); }
  return R;
}
