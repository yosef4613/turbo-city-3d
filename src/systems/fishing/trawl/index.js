// דיג ברשת בספינה "אורות הים" (r9-trawler, מכונה 182) — ההפלגה כולה. הדגם: ship.js · הרשת והדגים: net.js · יוסף, הצוות והמצלמה: crew.js · המסך: ui.js.
// S.ph (יוסף על הסיפון): moor עוגנים ברציף · cast יוצאים · sail מחפשים להקה · shoot הרשת יורדת מהתוף · doors הלוחות · wire כבל · tow גוררים ·
//   haul מושכים · net הרשת חוזרת לתוף · bag השק עולה · open לפתוח · pour נשפך · sort ממיינים · ask עוד הטלה? · home חוזרים · tie נקשרים.
// הספינה היא לא רכב: מקום ומהירות משלה (B.pose), והנתיב של הקברניט. אין כישלון: טעות = פחות ק"ג. סערה — חוזרים עם מה שיש.
import * as THREE from 'three';
import * as F from '../models/index.js';
import { shipSteps, buildFar, buildCrane, STAND, DECK, JIB } from './ship.js';
import { createNet, CREATURE_NAME } from './net.js';
import { createCrew } from './crew.js';
import { createUi } from './ui.js';
import { NIGHT, shipMat, netMat, mesh, freeMats } from './geo.js';
import { gangGeo } from './ship.js';
import { buildStand } from '../life/stand.js';
import { NETPIER, NETMARKET, TRAWL_BERTH as BERTH, TRAWL } from '../../../shared/trawl.js';

const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), sm = (k) => { k = cl(k); return k * k * (3 - 2 * k); };
const fx = (h) => Math.sin(h), fz = (h) => -Math.cos(h), KN = 1.15, SEA = 0.2;
const ALIVE = new Set(['tow', 'wire', 'doors', 'shoot', 'haul', 'net']);

export async function createTrawl(ctx, core) {
  const [D, book, voiced] = await Promise.all(['fishing/trawl.json', 'story/fishing_trawl.json', 'voices/index.json'].map((f) => ctx.data.json(f).catch(() => null))); if (!D) throw new Error('חסר data/fishing/trawl.json');
  const call = (id, fn, ...a) => { const A = ctx.api(id); return A && typeof A[fn] === 'function' ? A[fn](...a) : undefined; };
  const rng = ctx.rng('fishing-trawl'), R = () => rng.next(), I = ctx.input, sfx = (id, volume = 0.6) => { try { call('audio', 'play', id, { volume }); } catch { /* */ } }, toast = (t, kind = 'info', ms = 3600) => call('ui', 'toast', t, { kind, icon: 'anchor', ms });
  const G = { trips: 0, best: 0, total: 0, cargo: null, met: false };
  const B = { pose: { x: BERTH.x, z: BERTH.z, h: BERTH.heading, v: 0, y: SEA, pitch: 0, roll: 0 }, prev: {}, drawn: null, gateOpen: true, mode: 'moored', path: null, i: 0, vmax: 0, then: null, seq: null, thr: 0, rud: 0, trail: [] };
  const S = { ph: null, t: 0, cap: false, wp: null, schools: [], sc: null, rocks: [], out: 0, sink: 0, door: 0, wire: 0, want: 0, wq: 1, fill: 0, T: 0, head: 0, lat: 0, latV: 0, tw: 0, kg: 0, by: {}, hauls: 0, sort: null, slip: 0, bagK: null, pourT: -1, turn: 0, asking: null, said: {}, prompt: '', skip: 0, jokes: 0, crane: null, storm: false, hold: 0, trimmed: 0 };
  const deck = createCrew(ctx, B, book, voiced), ui = createUi(ctx), root = new THREE.Group(); root.name = 'trawl'; root.visible = false;
  Object.assign(B.prev, B.pose); let ship = null, far = null, net = null, crane = null, gang = null, stand = null, gulls = [], wake = null, glow = null, fxs = null, ready = null, near = false, built = false, alpha0 = 0, slow = 0, solids = null, nightK = 0, sold = 0;
  call('render', 'add', root);
  const say = (k, min) => deck.say(k, min), once = (k, key = k) => { if (S.said[k]) return 0; S.said[k] = 1; return say(key); };
  const owned = () => !!call('economy', 'own', 'trawler'), storm = () => call('render', 'weather') === 'storm', night = () => !!call('render', 'isNight');
  const surf = (x, z) => call('render', 'surfaceAt', x, z, 12) || 0, wy = (x, z) => SEA + 0.05 + surf(x, z);
  const emit = (ph) => ctx.emit('fishing:trawl-phase', { ph, kg: Math.round(S.kg) });

  // ---------- הבנייה ----------
  function build() {
    if (ready) return ready;
    ready = (async () => {
      const it = shipSteps(); let r = null;
      const steps = [() => { while (!(r = it.next()).done) return true; return false; }];
      if (ctx.sync ?? ctx.test) { while (!(r = it.next()).done); } else await new Promise((ok) => { const go = (dl) => { do { if (!steps[0]()) { ok(); return false; } } while (performance.now() < dl); return true; }; if (ctx.defer) ctx.defer(go, { key: 'trawl-build', maxWaitMs: 200 }); else { while (steps[0]()); ok(); } });
      ship = r.value; await F.setup(ctx); net = createNet(F, ship, root); crane = buildCrane(); crane.group.position.set(NETPIER.crane.x, NETPIER.y, NETPIER.crane.z); crane.set(-2.5, NETPIER.y + 3);
      gang = mesh(gangGeo(1.95, 0.35), 'trawl-gang'); wake = makeWake(); glow = makeGlow(ship.lamps); fxs = F.createFx(); ship.group.add(glow); root.add(ship.group, crane.group, gang, wake, fxs.group);
      const wasV = root.visible; root.visible = true; net.stock([['FS-SE-02', 34]]); net.hang.visible = true; net.pour(1, 1, 1, 0); net.floats.visible = net.strip.visible = true; net.water(1, 0, 0); for (const c of net.crates) c.c.visible = c.k.visible = true; try { await call('render', 'prepare', root); } catch (e) { ctx.warn('ספינת הדיג — הכנת השיידרים: ' + (e && e.message)); } net.drop(); net.floats.visible = net.strip.visible = false; root.visible = wasV; ship.group.visible = false; built = true; // עד כאן אף אחד לא נוגע: ship קיים לפני הרשת והמנוף
      return true;
    })().catch((e) => { ready = null; ctx.warn('ספינת הדיג לא נבנתה: ' + (e && (e.stack || e.message))); return false; });
    return ready;
  }
  function makeGlow(L) { // הילות של הפנסים: נקודות, תוספתיות
    const g = new THREE.BufferGeometry(), c = new THREE.Color(); g.setAttribute('position', new THREE.Float32BufferAttribute(L.flatMap((l) => [l[0], l[1], l[2]]), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(L.flatMap((l) => { c.set(l[4]); return [c.r * l[3] * 0.6, c.g * l[3] * 0.6, c.b * l[3] * 0.6]; }), 3));
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const q = cv.getContext('2d'), k = q.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(0.18, 'rgba(255,255,255,.55)'); k.addColorStop(0.5, 'rgba(255,255,255,.12)'); k.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = k; q.fillRect(0, 0, 64, 64);
    const m = new THREE.PointsMaterial({ size: 1.9, map: new THREE.CanvasTexture(cv), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }); const p = new THREE.Points(g, m); p.name = 'trawl-glow'; p.renderOrder = 6; p.frustumCulled = false; return p;
  }
  const WN = 34;
  function makeWake() { // השובל: רצועת קצף לאורך המסלול
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const q = cv.getContext('2d'); for (let i = 0; i < 900; i++) { const x = Math.abs(((i * 0.618) % 1) * 2 - 1), e = ((i * 7919) % 1000) / 1000, X = 64 + (i % 2 ? 1 : -1) * (26 + 34 * Math.sqrt(x)) * (0.6 + 0.4 * e), Y = ((i * 104729) % 2560) / 10, r = 2 + e * 7; q.fillStyle = `rgba(255,255,255,${0.05 + 0.18 * e})`; for (const d of [0, 256, -256]) { q.beginPath(); q.ellipse(X, Y + d, r, r * 1.7, 0, 0, 7); q.fill(); } }
    const t = new THREE.CanvasTexture(cv); t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; const g = new THREE.BufferGeometry(), n = WN * 3, ix = []; for (const [k, s] of [['position', 3], ['color', 4], ['uv', 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage)); for (let i = 0; i + 1 < WN; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k; ix.push(a, a + 1, a + 4, a, a + 4, a + 3); } g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.name = 'trawl-wake'; m.frustumCulled = false; m.renderOrder = 2; m.visible = false; return m;
  }
  function drawWake() {
    const v = Math.abs(B.pose.v), T = B.trail; wake.visible = v > 0.4 && T.length > 4; if (!wake.visible) return; const g = wake.geometry, P = g.attributes.position.array, C = g.attributes.color.array, U = g.attributes.uv.array, L = lerp(0.95, 0.16, nightK), a0 = cl(v / 6);
    for (let i = 0; i < WN; i++) { const d = -5 + i * 2.1, c = trail(d - 12 + 12), w = 1.9 + Math.max(0, d + 5) * 0.085, al = a0 * cl((i + 0.6) / 3) * Math.pow(1 - i / (WN - 1), 1.3); for (let k = 0; k < 3; k++) { const j = i * 3 + k, X = c.x + Math.cos(c.h) * (k - 1) * w, Z = c.z + Math.sin(c.h) * (k - 1) * w; P[j * 3] = X; P[j * 3 + 1] = wy(X, Z) + 0.02; P[j * 3 + 2] = Z; C[j * 4] = C[j * 4 + 1] = C[j * 4 + 2] = L; C[j * 4 + 3] = al; U[j * 2] = k / 2; U[j * 2 + 1] = (d - ctx.clock.t * 0 + c.s) * 0.09; } }
    for (const k of ['position', 'color', 'uv']) g.attributes[k].needsUpdate = true;
  }
  // נקודה d מ' מאחורי הירכתיים, לאורך הדרך שעברנו
  const _t = { x: 0, z: 0, h: 0, s: 0 };
  function trail(d) { const T = B.trail, p = B.drawn || B.pose, D = d + 12; if (d < 0 || !T.length) { _t.x = p.x - fx(p.h) * D; _t.z = p.z - fz(p.h) * D; _t.h = p.h; _t.s = B.dist || 0; return _t; } let left = D - Math.hypot(T[T.length - 1].x - p.x, T[T.length - 1].z - p.z), i = T.length - 1; while (i > 0 && left > 1.5) { left -= 1.5; i--; } const a = T[i], b = T[Math.max(0, i - 1)], k = cl(left / 1.5); _t.h = a.h; if (i === 0) { const m = Math.max(0, left); _t.x = a.x - fx(a.h) * m; _t.z = a.z - fz(a.h) * m; } else { _t.x = lerp(a.x, b.x, k); _t.z = lerp(a.z, b.z, k); } _t.s = 0; return _t; }

  // ---------- הספינה זזה ----------
  function depthAt(x, z) { const h = call('world', 'heightAt', x, z); return Number.isFinite(h) ? -h : 20; }
  const go = (pts, vmax, then) => { B.mode = 'route'; B.path = pts; B.i = 0; B.vmax = vmax; B.then = then || null; };
  const glide = (segs, then) => { B.mode = 'glide'; B.seq = { segs, k: 0, t: 0, a: null }; B.then = then || null; };
  function sail(dt) {
    const p = B.pose; Object.assign(B.prev, p); let want = 0, rud = 0;
    if (B.mode === 'glide') {
      const q = B.seq, s = q.segs[q.k]; if (!q.a) q.a = { x: p.x, z: p.z, h: p.h, dh: wrap(s.h - p.h) }; q.t += dt; const e = sm(q.t / s.T), x0 = p.x, z0 = p.z; p.x = lerp(q.a.x, s.x, e); p.z = lerp(q.a.z, s.z, e); p.h = wrap(q.a.h + q.a.dh * e); p.v = ((p.x - x0) * fx(p.h) + (p.z - z0) * fz(p.h)) / dt; if (q.t >= s.T) { q.k++; q.t = 0; q.a = null; if (q.k >= q.segs.length) { B.mode = 'idle'; p.v = 0; const f = B.then; B.then = null; if (f) f(); } }
    } else if (B.mode !== 'moored') {
      if (B.mode === 'route') { const g = B.path[B.i], dx = g[0] - p.x, dz = g[1] - p.z, d = Math.hypot(dx, dz), last = B.i >= B.path.length - 1, dh = wrap(Math.atan2(dx, -dz) - p.h); rud = cl(dh * 1.6, -1, 1); want = B.vmax * (1 - 0.6 * Math.min(1, Math.abs(dh))); if (last) want = Math.min(want, Math.max(0.9, d * 0.22)); if (busyAhead()) want = Math.min(want, 0.6); if (d < (last ? 5 : 15)) { if (last) { B.mode = 'idle'; const f = B.then; B.then = null; if (f) f(); } else B.i++; } }
      else if (B.mode === 'helm') { B.thr = cl(B.thr + I.axis('y') * dt * 0.55, -0.15, 1); rud = I.axis('x'); want = B.thr * (S.ph === 'tow' ? 6 : D.speed.max); } else if (B.mode === 'tow') { want = S.want; rud = S.rud; } else if (B.mode === 'slow') { want = 0.7; }
      B.rud = damp(B.rud, rud, 3, dt); p.v += cl(want - p.v, -1.0 * dt, 0.75 * dt); p.h = wrap(p.h + B.rud * 0.3 * cl(Math.abs(p.v) / 3.4, 0.12, 1) * dt);
      const x = p.x + fx(p.h) * p.v * dt, z = p.z + fz(p.h) * p.v * dt; if (B.mode !== 'route' && depthAt(x + fx(p.h) * 14, z + fz(p.h) * 14) < 3.4) { p.v = Math.min(p.v, 0.5); if (depthAt(x + fx(p.h) * 10, z + fz(p.h) * 10) < 2.6) { p.v = Math.min(p.v, -0.4); B.thr = Math.min(B.thr, 0); } if (S.ph) once('shoalT' + Math.floor(ctx.clock.t / 20), null) || toast('מים רדודים. להפנות לעומק', 'warn', 2400); } p.x += fx(p.h) * p.v * dt; p.z += fz(p.h) * p.v * dt;
    }
    const T = B.trail, l = T[T.length - 1]; if (!l || Math.hypot(p.x - l.x, p.z - l.z) > 1.5) { T.push({ x: p.x, z: p.z, h: p.h }); if (T.length > 90) T.shift(); B.dist = (B.dist || 0) + 1.5; }
    // הגלים: נדנוד רך
    const s = (d, w) => surf(p.x + fx(p.h) * d + Math.cos(p.h) * w, p.z + fz(p.h) * d + Math.sin(p.h) * w), a = s(9, 0), b = s(-9, 0), c = s(0, 3), e = s(0, -3), m = B.mode === 'moored' ? 0.35 : 1, t = ctx.clock.t; p.y = damp(p.y, SEA + (a + b + c + e) * 0.2 + 0.05 * m * Math.sin(t * 0.9), 1.6, dt); p.pitch = damp(p.pitch, cl((a - b) * 0.05, -0.07, 0.07) + m * (0.009 * Math.sin(t * 0.8) + p.v * 0.0016), 1.5, dt); p.roll = damp(p.roll, cl((e - c) * 0.09, -0.1, 0.1) + m * 0.014 * Math.sin(t * 0.63 + 1) + B.rud * p.v * 0.006, 1.5, dt);
  }
  let shipT = 0, others = []; function busyAhead() { if ((shipT -= 1 / 60) < 0) { shipT = 0.7; others = call('traffic', 'fleet') || []; } const p = B.pose; for (const o of others) { const ph = o.phases && o.phases[o.ph]; if (ph && (ph.kind === 'away' || ph.kind === 'dock')) continue; const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz); if (d < 26 + (o.L || 20) / 2 && dx * fx(p.h) + dz * fz(p.h) > 4) return true; } return false; }

  // ---------- שלבים ----------
  const phase = (ph) => { S.ph = ph; S.t = 0; S.skipped = 0; S.hold = 0; emit(ph); };
  const HANDS = { sail: 'helm', shoot: 'lever', doors: 'lever', wire: 'lever', haul: 'lever', net: 'lever', bag: 'rope', open: 'rope', sort: 'sort' };
  function hands() { const h = S.ph === 'tow' ? (S.cap ? null : 'helm') : S.ph === 'sail' && S.cap ? null : HANDS[S.ph] || null; deck.job(h); }
  function board() {
    solid(false); core.hold('trawl'); B.gateOpen = true; ui.show(true); ui.map(false); ui.gauge(null); ui.sort(false); deck.crewOn(); deck.setPost('moor'); S.kg = 0; S.by = {}; S.hauls = 0; S.said = {}; S.storm = false; sfx('bump', 0.4); phase('board');
    deck.board(() => { phase('moor'); if (!G.met) { G.met = true; talk(['welcome1', 'welcome2', 'welcome3']); } else say(owned() ? 'hello_own' : 'hello'); });
  }
  let queue = [], qT = 0; const talk = (L) => { queue = L.slice(); qT = 0; }; function talkStep(dt) { if (!queue.length) return; if ((qT -= dt) <= 0) { const k = queue.shift(); qT = say(k) + 0.25; } }
  function ask(q, opts) { S.asking = { id: 'trawl:' + ctx.clock.t.toFixed(2), opts }; call('ui', 'choice', S.asking.id, q, opts.map((o, i) => ({ id: i, label: o[0], item: o[2] }))); }
  ctx.on('ui:choice', (e) => { const a = S.asking; if (!a || !e || e.id !== a.id) return; S.asking = null; const o = a.opts[e.choice]; if (o) o[1](); });
  function captain() {
    if (storm()) { say('storm_no'); return; }
    ask('לאן? אל הלהקות שממערב לאי. מי בהגה?', [['אני אוחז בהגה', () => cast(false), { note: 'W A S D מפעילים את הספינה', verb: 'לקחת את ההגה', art: { kind: 'helm' } }], ['הקברניט ינהג', () => cast(true), { note: 'אפשר להסתובב על הסיפון', verb: 'להפליג', art: { kind: 'boat' } }], ['עוד לא', () => {}, { verb: 'להישאר ברציף', art: { kind: 'walk' } }]]);
  }
  function schools() { const g = D.grounds, L = []; let n = 0; while (L.length < g.n && n++ < 60) { const x = lerp(g.x[0], g.x[1], R()), z = lerp(g.z[0], g.z[1], R()); if (L.some((q) => Math.hypot(q.x - x, q.z - z) < g.gap)) continue; const k = D.schools[Math.floor(R() * D.schools.length)]; L.push({ x, z, r: 17, k: 0.62 + 0.38 * R(), depth: Math.round(lerp(k.depth[0], k.depth[1], R())), kind: k, h: R() * 6.28 }); } if (L.length) L[0].k = Math.max(L[0].k, 0.86); return L; }
  function cast(cap) {
    if (S.ph !== 'moor') return; S.cap = cap; S.schools = schools(); S.sc = null; S.rocks = []; phase('cast'); B.gateOpen = false; queue = []; say(cap ? 'cast_me' : 'cast_you'); sfx('shipHorn', 0.5); deck.setPost(cap ? 'capt' : 'sail'); if (!cap) deck.S.fixed = STAND.helm; stock();
    glide([{ x: BERTH.x - 4.5, z: BERTH.z - 2, h: 0, T: 5 }], () => { phase('sail'); ui.map(true); B.pose.v = 0.6; if (S.cap) toSchool(); else { B.mode = 'helm'; B.thr = 0.35; } if (night()) S.jokes = 9; });
  }
  function stock() { const k = (S.schools[0] || {}).kind || D.schools[0], e = core.engine(); net.stock(k.mix.map(([id]) => [id, e.species(id).base])); }
  function best() { let b = null, bd = 1e9; for (const s of S.schools) { const d = Math.hypot(s.x - B.pose.x, s.z - B.pose.z) * (1.5 - 0.6 * s.k); if (d < bd) { bd = d; b = s; } } return b; }
  function toSchool() { const s = best(), p = B.pose; S.sc = s; const pts = p.x > 330 ? D.route.filter((q) => q[0] < p.x - 4) : []; go([...pts, [s.x, s.z]], D.speed.captain, () => { B.mode = 'slow'; }); }
  const over = () => { let b = null; for (const s of S.schools) if (Math.hypot(s.x - B.pose.x, s.z - B.pose.z) < s.r + 7) b = s; return b; };
  function release(s) { S.sc = s; queue = []; phase('shoot'); say('shoot'); S.out = S.sink = S.door = S.wire = 0; S.bagK = null; S.fill = 0; B.mode = 'tow'; S.want = 2.3; S.rud = 0; S.head = B.pose.h; deck.setPost('shoot'); deck.S.fixed = STAND.winch; stock2(s); }
  function stock2(s) { const e = core.engine(); net.stock(s.kind.mix.map(([id]) => [id, e.species(id).base])); }
  function startTow() {
    phase('tow'); say('tow'); S.lat = 0; S.latV = 0; S.tw = R() * 9; S.head = B.pose.h; S.fill = 0; S.snag = 0; S.stress = 0; const s = S.sc; s.x = B.pose.x + fx(S.head) * 6; s.z = B.pose.z + fz(S.head) * 6;
    // מכוונים את הגרירה אל המים הפתוחים, והסלעים פזורים בדרך
    let bh = S.head, bd = -1; for (let i = -6; i <= 6; i++) { const h = S.head + i * 0.26; let m = 99; for (let d = 20; d < 260; d += 20) m = Math.min(m, depthAt(B.pose.x + fx(h) * d, B.pose.z + fz(h) * d)); const q = Math.min(m, 16) - Math.abs(i) * 0.7; if (q > bd) { bd = q; bh = h; } } S.head = wrap(bh);
    S.rocks = []; for (let i = 0; i < 4; i++) { const d = 58 + i * 42 + R() * 12, w = (R() - 0.5) * 26; S.rocks.push({ x: B.pose.x + fx(S.head) * d + Math.cos(S.head) * w, z: B.pose.z + fz(S.head) * d + Math.sin(S.head) * w, hit: false }); }
    if (!S.cap) { B.mode = 'helm'; B.thr = D.speed.tow / 6; deck.setPost('sail'); deck.S.fixed = STAND.helm; } else { B.mode = 'tow'; deck.setPost('capt'); deck.S.fixed = null; }
  }
  function towStep(dt) {
    const p = B.pose, s = S.sc; S.tw += dt; S.lat = 15 * Math.sin(S.tw * 0.16) + 7 * Math.sin(S.tw * 0.37 + 2); // הלהקה מתפתלת, לאורך קו הגרירה, תמיד קצת לפני הספינה
    const ox = S.ox ?? (S.ox = p.x), oz = S.oz ?? (S.oz = p.z), al = (p.x - ox) * fx(S.head) + (p.z - oz) * fz(S.head) + 7; s.x = damp(s.x, ox + fx(S.head) * al + Math.cos(S.head) * S.lat, 2, dt); s.z = damp(s.z, oz + fz(S.head) * al + Math.sin(S.head) * S.lat, 2, dt);
    const off = Math.hypot(s.x - p.x, s.z - p.z) - 7, lap = 1 - sm((off - 5) / 17);
    if (S.cap) { // הקברניט: אחרי הלהקה, ועוקף סלעים
      let tx = s.x + fx(S.head) * 16, tz = s.z + fz(S.head) * 16; for (const r of S.rocks) { const dx = r.x - p.x, dz = r.z - p.z, f = dx * fx(p.h) + dz * fz(p.h), q = dx * Math.cos(p.h) + dz * Math.sin(p.h); if (f > 0 && f < 34 && Math.abs(q) < 9) { const m = q > 0 ? -13 : 13; tx = p.x + fx(p.h) * 20 + Math.cos(p.h) * m; tz = p.z + fz(p.h) * 20 + Math.sin(p.h) * m; } } S.rud = cl(wrap(Math.atan2(tx - p.x, -(tz - p.z)) - p.h) * 1.4, -1, 1); S.capV = cl((S.capV ?? D.speed.tow) + I.axis('y') * dt * 1.6, 0.6, 5.6); S.want = S.capV;
    }
    const wave = 0.05 * Math.sin(ctx.clock.t * 1.1) + 0.03 * Math.sin(ctx.clock.t * 2.3); S.snag = Math.max(0, S.snag - dt * 0.7); const Tt = 0.13 + 0.15 * Math.abs(p.v) + 0.1 * S.fill + wave + S.snag; S.T = damp(S.T, Tt, 2.4, dt);
    const g = S.T > 0.47 && S.T < 0.76; S.fill = cl(S.fill + (dt / D.haul.fillSec) * S.sc.k * S.wq * (0.2 + 0.8 * lap) * (g ? 1 : 0.38));
    if (!g && S.t > 6) { S.stress += dt; if (S.stress > 2.6) { S.stress = -9; say(S.T > 0.7 ? 'tow_fast' : 'tow_slow'); } } else S.stress = Math.min(0, S.stress + dt * 0.5) || 0;
    for (const r of S.rocks) { if (r.hit) continue; const d = Math.hypot(r.x - p.x, r.z - p.z); if (d < 34 && !r.told && Math.abs((r.x - p.x) * Math.cos(p.h) + (r.z - p.z) * Math.sin(p.h)) < 10) { r.told = 1; if (!S.cap) once('rk' + Math.floor(ctx.clock.t / 14), 'rock_near'); } if (d < 6.5) { r.hit = true; S.snag = 0.5; S.fill = Math.max(0, S.fill - 0.1); p.v *= 0.3; say('rock_hit'); sfx('bump', 0.8); } }
    S.off = off;
    if (S.fill >= 1 || S.t > 150 || depthAt(p.x + fx(p.h) * 30, p.z + fz(p.h) * 30) < 5) { say('tow_full'); startHaul(); }
  }
  function startHaul() { phase('haul'); S.ox = S.oz = null; S.capV = null; S.wire0 = S.wire; S.slips = 0; B.mode = 'tow'; S.want = 0.9; S.rud = 0; deck.setPost('haul'); deck.S.fixed = STAND.winch; }
  function bagUp() { phase('bag'); S.bagK = 0.2; deck.S.fixed = STAND.bag; S.want = 0; const f = S.fill * S.sc.k; talk([f > 0.62 ? 'bag_big' : f > 0.34 ? 'bag_mid' : 'bag_small']); }
  const addKg = (kg, s) => { S.kg += kg; for (const [id, w] of s.kind.mix) S.by[id] = (S.by[id] || 0) + kg * w; };
  function startSort() {
    phase('sort'); deck.setPost('sort'); deck.S.fixed = STAND.sort; say('sort'); const e = core.engine(), L = [], c = D.sort, pick = (k) => { let q = R(); for (const [id, w] of S.sc.kind.mix) if ((q -= w) <= 0) return id; return S.sc.kind.mix[0][0]; };
    const nSea = 2 + (R() < 0.5 ? 1 : 0), pos = new Set(); while (pos.size < nSea) pos.add(1 + Math.floor(R() * (c.n - 1))); const zoo = c.sea.slice().sort(() => R() - 0.5); let z = 0;
    for (let i = 0; i < c.n; i++) { if (pos.has(i)) { if (R() < 0.3) { const id = c.back[Math.floor(R() * c.back.length)], s = e.species(id); L.push({ fish: id, len: Math.min(150, s.base), name: s.name, back: true }); } else { const id = zoo[z++ % zoo.length]; L.push({ sea: id, name: CREATURE_NAME[id], back: true }); } } else { const id = pick(), s = e.species(id); L.push({ fish: id, len: Math.max(22, Math.round(s.base * (0.85 + 0.4 * R()))), name: s.name }); } }
    S.sort = { L, i: -1, u: 0, to: 0, good: 0, quick: 0, wait: 0, slot: 0, res: 0 }; net.crates3(4); next();
  }
  function next() { const q = S.sort; q.i++; q.u = 0; q.to = 0; q.wait = 0; q.res = 0; if (q.i >= q.L.length) { net.show(null); endSort(); return; } net.show(q.L[q.i]); }
  function sortStep(dt) {
    const q = S.sort, it = q.L[q.i]; if (!it) return; if (q.u < 1) q.u = Math.min(1, q.u + dt / 0.42); else if (!q.to) { q.wait += dt; const l = I.pressed('left') || (I.axis('x') < -0.5 && !q.lock), r = I.pressed('right') || (I.axis('x') > 0.5 && !q.lock); if (l || r) { q.lock = true; const to = l ? -1 : 1, ok = (to > 0) === !!it.back; if (ok) { q.good++; if (q.wait < D.sort.fast) q.quick++; q.to = to; q.res = to; sfx(to > 0 ? 'splash' : 'tick', 0.5); if (it.sea) once('c_' + it.sea, { turtle: 'turtle', crab: 'crab', octo: 'octo', star: 'star' }[it.sea]); else if (it.back) once('back_big'); } else { q.to = it.back ? 1 : -1; q.res = to > 0 ? 2 : -2; if (it.back) say('wrong'); else toast(`${it.name} — שלנו. לארגז`, 'info', 1600); } q.slot++; } }
    else { const was = q.u; q.u = Math.min(2, q.u + dt / 0.62); if (q.to > 0 && was < 1.92 && q.u >= 1.92) { const w = net.move(q.u, q.to, q.slot, ctx.clock.t), p = deck.world(w.x, 0, w.z); fxs.splash(p.x, p.z, it.sea ? 0.7 : 0.5); } if (q.u >= 2) next(); }
    if (Math.abs(I.axis('x')) < 0.3) q.lock = false; deck.work.turn = damp(deck.work.turn, q.to || 0, 7, dt);
  }
  function endSort() {
    const q = S.sort, h = D.haul, acc = q.good / q.L.length, kg = Math.round((h.base + h.kg * S.fill * S.sc.k) * (0.82 + 0.13 * acc + 0.08 * (q.quick / q.L.length)) * (1 - S.slip)); addKg(kg, S.sc); S.hauls++; S.sort = null; ui.sort(false); S.schools = S.schools.filter((s) => s !== S.sc); ui.card({ title: kg > 420 ? 'משיכה ענקית!' : kg > 260 ? 'משיכה יפה' : 'יש דגים', rows: [['במשיכה הזאת', kg + ' ק״ג'], ['מיון נכון', `${q.good} מתוך ${q.L.length}`], ['במחסן', Math.round(S.kg) + ' ק״ג']] }, 6); net.clearKept(); sfx('cash', 0.4); S.slip = 0; S.pourT = -1; net.pour(-1);
    deck.S.fixed = null; deck.setPost(S.cap ? 'capt' : 'sail'); if (S.storm || S.hauls >= h.max || !S.schools.length) { home(); return; } phase('ask'); B.mode = 'slow'; say('again');
  }
  function home() {
    queue = []; phase('home'); say(S.storm ? 'home_storm' : 'home'); S.said.hj = 0; net.crates3(0); S.schools = []; S.rocks = []; ui.map(true); S.out = S.sink = S.door = 0; S.bagK = null; if (S.cap || S.storm) { S.cap = true; deck.setPost('capt'); deck.S.fixed = null; auto(); } else { B.mode = 'helm'; B.thr = 0.5; deck.setPost('sail'); deck.S.fixed = STAND.helm; }
  }
  const AP = [438, 1700]; function auto() { const p = B.pose, r = D.route.slice().reverse().filter((q) => q[0] > p.x + 12); go([...r, AP], D.speed.captain, dockNow); }
  function dockNow() { phase('tie'); deck.S.fixed = null; deck.setPost('moor'); glide([{ x: 438.5, z: 1713, h: 0, T: 8 }, { x: BERTH.x, z: BERTH.z, h: 0, T: 7 }], tied); }
  function tied() {
    B.mode = 'moored'; Object.assign(B.pose, { x: BERTH.x, z: BERTH.z, h: 0, v: 0 }); B.gateOpen = true; ui.map(false); sfx('bump', 0.6); if (S.kg > 0) { G.trips++; G.best = Math.max(G.best, S.kg); G.total += S.kg; const c = G.cargo || { kg: 0, by: {} }; c.kg += S.kg; for (const k in S.by) c.by[k] = (c.by[k] || 0) + S.by[k]; G.cargo = c; S.crane = { t: 0 }; say('docked'); ctx.emit('fishing:trawl', { kg: Math.round(S.kg), hauls: S.hauls, trips: G.trips, xp: D.pay.xp[0] + D.pay.xp[1] * S.hauls }); if (G.trips === D.ownAfter && !owned()) toast('צדוק מוכר את "אורות הים". אפשר לקנות אותה בטלפון, בנכסים', 'ok', 6500); } phase('moor'); S.kg = 0; S.by = {}; S.hauls = 0; S.said = {};
  }
  function off() { deck.ashore(() => { end(); }); S.ph = 'off'; ui.show(false); }
  function end() { S.ph = null; core.hold(null); ui.show(false); ui.say('', ''); ui.gauge(null); ui.sort(false); ui.map(false); solid(true); queue = []; net.drop(); S.out = S.door = 0; S.bagK = null; S.pourT = -1; }
  // מישהו לקח את יוסף מהסיפון (משימה, קפיצה במפה, טעינה): הספינה חוזרת לרציף, והשלל לא הולך לאיבוד
  function abandon(quiet) { if (!S.ph) return; const kg = S.kg, by = S.by; deck.S.on = false; deck.leave(null); const A = ctx.api('player'); deck.job(null); A.puppet(null); A.cameraCut(null); A.setControlEnabled(true); if (S.asking) { const id = S.asking.id; S.asking = null; call('ui', 'closeChoice', id); } call('ui', 'fade', false, 200); S.fade = null; end(); berth(); if (kg > 0) { G.trips++; const c = G.cargo || { kg: 0, by: {} }; c.kg += kg; for (const k in by) c.by[k] = (c.by[k] || 0) + by[k]; G.cargo = c; if (!quiet) toast('"אורות הים" חוזרת לרציף, והדגים שלך במחסן', 'ok', 4200); } S.kg = 0; S.by = {}; S.hauls = 0; }
  function berth() { B.mode = 'moored'; B.seq = null; B.path = null; B.then = null; B.thr = 0; B.rud = 0; Object.assign(B.pose, { x: BERTH.x, z: BERTH.z, h: 0, v: 0 }); Object.assign(B.prev, B.pose); B.trail.length = 0; B.gateOpen = true; }
  ctx.on('sky:cut', () => { if (S.ph && S.ph !== 'off') abandon(); });

  // ---------- כל צעד על הסיפון ----------
  const HOLD = () => I.down('action'), F_ = () => { if (!I.pressed('action')) return false; I.consume('action'); return true; };
  function shipShot(D0 = 29, lift = 0.27) { return (t, w, yaw, v) => { const p = B.pose, d = D0; t.lx = p.x + fx(p.h) * 9; t.lz = p.z + fz(p.h) * 9; t.ly = 0.6; const e = cl(lift - v.pitch * 0.55, 0.07, 1); t.x = p.x - fx(yaw) * d * Math.cos(e); t.z = p.z - fz(yaw) * d * Math.cos(e); t.y = 2.5 + Math.sin(e) * d; t.fov = 58; }; }
  const local = (a, l, fov = 62) => (t, w) => { const p = w(a[0], a[1], a[2]), q = w(l[0], l[1], l[2]); t.x = p.x; t.y = p.y; t.z = p.z; t.lx = q.x; t.ly = q.y; t.lz = q.z; t.fov = fov; return 'cut'; };
  const SHOT = { helm: shipShot(), aft: local([-1.35, 7.3, -1.2], [0.45, 0.9, 13.5], 64), wire: local([-2.3, 6.6, 0.4], [0.75, 1.0, 13.5], 64), bag: local([-0.7, 4.3, 0.9], [0.35, 3.6, 9.6], 70), pour: (t, w) => local([-0.95, 3.5 + 0.35 * sm(S.pourT / 6), 2.5 + 0.7 * sm(S.pourT / 5)], [0.3, 2.75, 8], 62)(t, w), sort: local([-1.42, 3.95, 3.6], [-2.5, 2.52, 4.45], 38) };
  function shot() { const ph = S.ph; let s = null; if (ph === 'sail' || ph === 'home') s = S.cap ? null : SHOT.helm; else if (ph === 'tow') s = S.cap && deck.S.view.idle < 0 ? null : S.cap ? null : SHOT.helm; else if (ph === 'shoot' || ph === 'doors' || ph === 'net') s = SHOT.aft; else if (ph === 'wire' || ph === 'haul') s = SHOT.wire; else if (ph === 'bag' || ph === 'open') s = SHOT.bag; else if (ph === 'pour') s = SHOT.pour; else if (ph === 'sort') s = SHOT.sort; else if (ph === 'cast' && !S.cap) s = SHOT.helm; if (deck.S.shot !== s) { deck.S.shot = s; if (s === SHOT.helm) { deck.S.off = wrap(B.pose.h - deck.S.view.yaw); } } if (s === SHOT.helm && deck.S.view.idle > 2.2) deck.S.off += wrap(B.pose.h - deck.S.yaw) * 0.02; }
  function aboard(dt) {
    S.t += dt; const p = B.pose, open = call('ui', 'isOpen') || S.asking, cam = S.cap; talkStep(dt); hands(); shot(); if (S.ph === 'off') { deck.step(dt, false); return; }
    if (!S.storm && storm() && ['sail', 'ask'].includes(S.ph)) { S.storm = true; home(); }
    const kn = Math.abs(p.v) * KN; let dn = false; ui.show(!open);
    switch (S.ph) {
      case 'moor': ui.gauge(null); ui.say('F', 'לדבר עם צדוק ולצאת לים', G.cargo ? 'השלל מחכה בשוק הדגים, בתחילת הרציף · לרדת — בכבש' : 'אפשר להסתובב על הספינה · לרדת — בכבש'); if (deck.atGate()) { off(); break; } if (!open && F_()) captain(); break;
      case 'board': ui.show(false); break;
      case 'cast': ui.say('', S.cap ? 'יוצאים מהרציף' : 'יוצאים. עוד רגע ההגה שלך'); break;
      case 'sail': {
        const s = over(); if (S.t > 3 && S.jokes !== 1 && !queue.length && S.t < 4) talk(S.jokes === 9 ? ['night'] : (G.trips % 2 === 0 ? ['joke1', 'joke2', 'joke3'] : ctx.clock.tod < 8 ? ['dawn'] : [])); if (S.t > 24) once('birds');
        if (s) { once('over'); ui.say('F', 'להקה מתחתינו! להוריד את הרשת', s.k > 0.84 ? 'להקה צפופה במיוחד' : s.kind.name); if (!open && F_()) release(s); }
        else if (S.cap) { const k = S.t > 3 && !S.skipped; ui.say(k ? 'F' : '', k ? 'לדלג עד הלהקה' : 'מפליגים אל הדגים', 'אפשר להסתובב על הסיפון ולהסתכל על הים'); if (k && !open && F_()) skipTo('school'); }
        else { const k = G.trips > 0 && S.t > 3 && !S.skipped; ui.say(k ? 'F' : 'W S', k ? 'לדלג עד הלהקה, או לשוט: W S' : 'גז', 'A D — הגה · לנסוע אל הכתום שבמכ״ם, מתחת לשחפים'); if (k && !open && F_()) { S.sc = best(); skipTo('school'); } } break; }
      case 'shoot': dn = HOLD(); if (dn) { S.out = Math.min(1, S.out + dt / 8); S.turn -= dt * 2.6; S.snd = (S.snd || 0) - dt; if (S.snd <= 0) { S.snd = 0.45; sfx('ratchet', 0.3); } } if (S.out > 0.45) once('float1'); ui.say('F', dn ? 'הרשת יורדת למים' : 'להחזיק: לשחרר את הרשת מהתוף', '', { down: dn }); ui.gauge(null, 0, 0, S.out); if (S.out >= 1) { phase('doors'); say('doors'); } break;
      case 'doors': S.door = Math.min(1, S.door + dt / 3.4); S.sink = Math.min(1, S.sink + dt / 5); ui.gauge(null); ui.say('', 'לוחות הפתיחה יורדים למים', 'הם פותחים את הפה של הרשת'); if (S.door >= 1) { phase('wire'); S.wire = 6; S.go = false; } break;
      case 'wire': { const w = S.sc.depth * 3, mx = w * 1.55; dn = HOLD(); S.sink = Math.min(1, S.sink + dt / 5); if (dn) { S.go = true; S.wire = Math.min(mx, S.wire + dt * 10.5); S.turnW = (S.turnW || 0) - dt * 7; } const e = Math.abs(S.wire - w) / w; ui.gauge(S.wire / mx, (w * 0.87) / mx, (w * 1.13) / mx, null, `כבל: ${Math.round(S.wire)} מ׳`, `הדגים בעומק ${S.sc.depth} מ׳`); ui.say('F', dn ? 'לעזוב באזור הירוק' : 'להחזיק: לתת כבל לכננת', 'הרשת צריכה להגיע לעומק של הדגים', { down: dn }); if (S.go && !dn && (S.wire > w * 0.8 || S.wire >= mx)) { S.wq = cl(1.06 - Math.max(0, e - 0.1) * 1.4, 0.6, 1); say(e < 0.135 ? 'wire_good' : 'wire_off'); startTow(); } break; }
      case 'tow': { towStep(dt); if (S.ph !== 'tow') break; const lo = S.T < 0.47, hi = S.T > 0.76; ui.gauge(S.T, 0.47, 0.76, S.fill, 'מתח הרשת', `הרשת מתמלאת · ${Math.round(S.fill * 100)}%`); const can = S.fill > 0.3; ui.say(can ? 'F' : 'W S', can ? 'למשוך עכשיו, או להמשיך עד שתתמלא' : 'לשמור על המתח בירוק', hi ? 'מהר מדי — S' : lo ? 'לאט מדי — W' : !cam && S.off > 14 ? 'הלהקה זזה: A / D אחרי הכתום שבמכ״ם' : 'המהירות מצוינת', { red: hi }); if (can && !open && F_()) startHaul(); break; }
      case 'haul': { dn = HOLD(); const c = (S.t + 1.2) % 4.2, wv = c > 2.9 ? Math.sin(((c - 2.9) / 1.3) * Math.PI) : 0; S.T = damp(S.T, 0.24 + (dn ? 0.24 : 0) + wv * (dn ? 0.62 : 0.3), 7, dt); const red = S.T > 0.8; if (S.t > 0.5) once('haul'); if (dn) { S.wire = Math.max(0, S.wire - dt * (red ? 1.5 : 6.6)); S.turnW = (S.turnW || 0) + dt * 6; if (red) { S.slipT = (S.slipT || 0) + dt; if (S.slipT > 0.45) { S.slipT = 0; S.slip = Math.min(0.12, S.slip + 0.025); if (S.t > 9) once('haul_wave'); } } } ui.gauge(S.T, 0, 0.8, 1 - S.wire / (S.wire0 || 1), 'מתח הכבל', `עוד ${Math.round(S.wire)} מ׳ כבל`); ui.say('F', red ? 'גל! לעזוב' : 'להחזיק: הכננת מושכת', 'כשהגל מותח את הכבל — לעזוב לרגע', { red, down: dn }); if (S.wire <= 0) { phase('net'); say('doors_up'); } break; }
      case 'net': dn = HOLD(); S.door = Math.max(0, S.door - dt / 3); S.sink = Math.max(0, S.sink - dt / 3.4); if (dn && S.sink < 0.4) { S.out = Math.max(0.06, S.out - dt / 6.5); S.turn += dt * 2.8; } ui.gauge(null, 0, 0, 1 - S.out); ui.say('F', dn ? 'הרשת עולה לתוף' : 'להחזיק: לגלגל את הרשת לתוף', '', { down: dn }); if (S.out <= 0.0601) bagUp(); break;
      case 'bag': S.bagK = Math.min(1, S.bagK + dt / 8.5); deck.work.turn = 0.5 + 0.5 * Math.sin(S.t * 3); ui.gauge(null); ui.say('', 'השק עולה!', ''); if (S.bagK >= 1) { phase('open'); say('open'); } break;
      case 'open': ui.say('F', 'למשוך בחבל ולפתוח את השק'); if (S.t > 0.4 && F_()) { phase('pour'); S.pourT = 0; sfx('splash', 0.8); setLater(0.8, () => say('pour')); } break;
      case 'pour': S.pourT += dt; if (S.pourT > 2.6) deck.setPost('sort'); ui.say('', 'הדגים על הסיפון', ''); if (S.pourT > 6.2) { S.bagK = null; startSort(); } break;
      case 'sort': { sortStep(dt); const q = S.sort; if (q) { const it = q.L[Math.min(q.i, q.L.length - 1)]; ui.sort(true, q.res); ui.say('', it ? it.name : '', it && q.i === 0 ? 'דגים שלנו לארגז. מורנה, דג חרב וכל יצור אחר — בחזרה לים' : `${q.i + 1} מתוך ${q.L.length}`); } break; }
      case 'ask': ui.sort(false); ui.gauge(null); ui.say('F', 'לבחור: עוד הטלה, או חזרה לנמל', `במחסן ${Math.round(S.kg)} ק״ג`); if (S.t > 0.8 && !open && (F_() || !S.asked)) { S.asked = 1; ask('מה עושים?', [['עוד הטלה', () => again(), { note: 'יש עוד להקה בקרבת מקום', verb: 'להטיל שוב', art: { kind: 'boat' } }], ['חזרה לנמל', () => home(), { note: `למכור ${Math.round(S.kg)} ק״ג בשוק`, verb: 'הביתה', art: { kind: 'walk' } }]]); } break;
      case 'home': { const d = Math.hypot(p.x - AP[0], p.z - AP[1]); if (S.t > 9 && !S.storm && !S.said.hj) { S.said.hj = 1; talk(['home_joke1', 'home_joke2']); } if (S.cap) { const k = S.t > 3 && !S.skipped; ui.say(k ? 'F' : '', k ? 'לדלג עד הנמל' : 'חוזרים הביתה', ''); if (k && !open && F_()) skipTo('home'); } else if (d < 42) { ui.say('F', 'להיקשר לרציף', 'צדוק מכניס אותה'); if (!open && F_()) { S.cap = true; go([AP], 3, dockNow); } } else { const k = G.trips > 0 && S.t > 3 && !S.skipped; ui.say(k ? 'F' : 'W S', k ? 'לדלג עד הנמל, או לשוט: W S' : 'גז', 'A D — הגה · הנקודה הירוקה במכ״ם היא הנמל · C — הקברניט ינהג'); if (k && !open && F_()) { skipTo('home'); break; } if (I.pressed('camera')) { I.consume('camera'); S.cap = true; deck.S.fixed = null; deck.setPost('capt'); auto(); } } break; }
      case 'tie': ui.say('', 'נקשרים לרציף', ''); break;
      default:
    }
    if (S.ph !== 'ask') S.asked = 0; if (!['sort'].includes(S.ph)) ui.sort(false); if (!['shoot', 'wire', 'tow', 'haul', 'net'].includes(S.ph)) ui.gauge(null);
    deck.work.turn = deck.work.kind === 'helm' ? damp(deck.work.turn, B.rud, 6, dt) : deck.work.kind === 'lever' ? damp(deck.work.turn, dn ? 1 : 0, 8, dt) : deck.work.turn;
    if (S.ph === 'cast' || S.ph === 'sail' || S.ph === 'home' || ALIVE.has(S.ph)) { if ((S.radT = (S.radT || 0) - dt) <= 0) { S.radT = 0.12; ui.radar({ x: p.x, z: p.z, h: p.h, t: ctx.clock.t, range: S.ph === 'tow' ? 62 : 170, schools: S.ph === 'tow' ? [S.sc] : S.schools, rocks: S.rocks, home: { x: AP[0], z: AP[1] }, net: S.out > 0.2 ? Array.from({ length: 6 }, (_, i) => { const c = trail(i * 5); return [c.x, c.z]; }) : null }); ui.nums(kn, depthAt(p.x, p.z), S.kg); } }
    ui.map(['sail', 'home', 'tow', 'wire'].includes(S.ph) && !open); deck.step(dt, !open && !S.fade);
  }
  function again() { phase('sail'); S.said = {}; S.jokes = 1; if (S.cap) { deck.setPost('capt'); toSchool(); } else { deck.setPost('sail'); deck.S.fixed = STAND.helm; B.mode = 'helm'; B.thr = 0.4; } net.crates3(0); }
  const later = []; const setLater = (t, fn) => later.push({ t, fn }); function laterStep(dt) { for (let i = later.length - 1; i >= 0; i--) if ((later[i].t -= dt) <= 0) { const f = later[i].fn; later.splice(i, 1); if (S.ph) f(); } }
  function skipTo(where) { if (S.fade || S.skipped) return; S.skipped = 1; call('ui', 'fade', true, 300); S.fade = { t: 0.45, fn: () => { const p = B.pose; if (where === 'home') { S.cap = true; deck.S.fixed = null; deck.setPost('capt'); Object.assign(p, { x: 418, z: 1694, h: 1.4, v: 2 }); go([AP], 3, dockNow); } else { const s = S.sc, a = Math.PI * 1.5; Object.assign(p, { x: s.x + 34, z: s.z, h: a, v: 3 }); if (S.cap) go([[s.x, s.z]], 4, () => { B.mode = 'slow'; }); else { p.v = 2; B.mode = 'helm'; B.thr = 0.25; } } Object.assign(B.prev, p); B.trail.length = 0; deck.S.first = true; deck.S.last = null; deck.S.view.yaw = p.h; deck.S.off = 0; S.fade = { t: 0.3, fn: () => { call('ui', 'fade', false, 400); S.fade = null; } }; } }; }

  // ---------- המנוף ----------
  function craneStep(dt) {
    if (!crane) return; const c = S.crane, HY = BERTH.x, a = Math.atan2(-(HY - NETPIER.crane.x), -(BERTH.z + 2.15 - NETPIER.crane.z)), pierA = Math.PI * 0.62; // הזווית: הזרוע אל ‎−Z מסתובבת ב-yaw
    if (!c) return; c.t += dt; const T = c.t; let yaw, y, on = false; const DY = B.pose.y + DECK + 0.6, UP = NETPIER.y + 3.1, LOW = NETPIER.y + 0.05; const seg = (t0, t1) => sm((T - t0) / (t1 - t0));
    if (T < 2) { yaw = lerp(-2.5, a, seg(0, 2)); y = UP; } else if (T < 3.4) { yaw = a; y = lerp(UP, DY, seg(2, 3.4)); } else if (T < 5.2) { on = true; yaw = a; y = lerp(DY, UP, seg(3.6, 5.2)); } else if (T < 8) { on = true; yaw = a + wrap(pierA - a) * seg(5.2, 8); y = UP; } else if (T < 9.6) { on = true; yaw = pierA; y = lerp(UP, LOW, seg(8, 9.5)); } else { on = true; yaw = pierA; y = LOW; if (T > 10 && !c.done) { c.done = 1; sfx('bump', 0.5); } }
    crane.load.visible = on; crane.set(yaw, y); if (T > 10 && !G.cargo) { S.crane = null; crane.load.visible = false; crane.set(-2.5, UP); }
  }
  // ---------- שוק הדגים ----------
  const front = { x: NETMARKET.x + Math.sin(NETMARKET.heading) * 1.7, z: NETMARKET.z + Math.cos(NETMARKET.heading) * 1.7 };
  call('ui', 'addPlace', { id: 'trawl_market', name: 'למכור את שלל הרשת', sub: 'שוק הדגים של הנמל', x: front.x, z: front.z, r: NETMARKET.r, when: () => !!G.cargo && !S.ph, open: () => { sell(); return false; } });
  call('ui', 'addPlace', { id: 'trawl_board', name: 'ספינת הדיג "אורות הים"', sub: 'עולים בכבש שבצד המזח, ומפליגים לדוג ברשת', x: NETPIER.x, z: BERTH.z + 0.5, r: 3.4, when: () => !S.ph && !G.cargo, open: () => { if (!deck.S.on && built) board(); return false; } });
  const pay = (kg) => { const P = D.pay, a = Math.min(kg, P.over), b = Math.max(0, kg - P.over); return Math.round((a * P.kg + b * P.kg * 0.5) * (owned() ? P.owner : 1)); };
  function sell() {
    const c = G.cargo; if (!c) return; G.cargo = null; const sum = pay(c.kg), e = core.engine(); call('economy', 'add', sum, 'fishing:שלל הרשת'); ui.card({ title: 'שלל הרשת', rows: Object.entries(c.by).sort((a, b) => b[1] - a[1]).map(([id, kg]) => [e.species(id).name, Math.round(kg) + ' ק״ג']), sum: [owned() ? 'כל השלל שלך' : 'החלק שלך', '₪' + ui.num(sum)], note: owned() ? '' : `הפלגה ${G.trips}. ${G.trips < D.ownAfter ? `אחרי ${D.ownAfter} אפשר לקנות את הספינה` : 'הספינה למכירה, בנכסים שבטלפון'}` }, 10);
    deck.say(c.kg > 700 ? 'sell_big' : c.kg > 300 ? 'sell_ok' : 'sell_small'); sfx('cash', 0.8); sold = ctx.clock.t; ctx.emit('fishing:trawl-sold', { kg: Math.round(c.kg), sum, trips: G.trips });
  }
  function solid(on) { const C = ctx.api('city'); if (!C || !C.addSolid) return; if (!on) { if (solids) for (const s of solids) C.removeSolid(s); solids = null; return; } if (solids) return; const p = NETPIER, w = p.x - p.hw, add = (id, x0, x1, z0, z1, y0, y1) => { const s = C.addSolid({ id: 'trawl-' + id, minX: x0, maxX: x1, minZ: z0, maxZ: z1, y0, y1, h: y1 - y0 }); if (s) solids.push(s); }; solids = []; add('stand', NETMARKET.x - 0.55, NETMARKET.x + 0.55, NETMARKET.z - 1.1, NETMARKET.z + 1.1, 1.5, 4); add('crane', p.crane.x - 0.5, p.crane.x + 0.5, p.crane.z - 0.5, p.crane.z + 0.5, 1.8, 6); add('edge', w - 0.12, w - 0.02, BERTH.z - 0.3, BERTH.z + 1.3, 1.8, 3.2); }

  // ---------- נוכחות ----------
  function presence() {
    const p = ctx.api('player').position(), d = Math.hypot(p.x - BERTH.x, p.z - BERTH.z - 20); if (d < TRAWL.load) build(); const show = built && (d < TRAWL.load + 60 || !!S.ph); root.visible = show; if (!show) { if (near) { near = false; deck.crewOff(); solid(false); dropStand(); } return; }
    const n = !!S.ph || d < TRAWL.near; if (n !== near) { near = n; if (n) { deck.crewOn(); if (!S.ph) solid(true); makeStand(); } else { deck.crewOff(); solid(false); dropStand(); } } if (!far) { far = buildFar(); root.add(far.group); } far.group.visible = !n; ship.group.visible = n; crane.group.visible = d < 260; gang.visible = d < 140 && B.mode === 'moored';
  }
  function makeStand() { if (stand) return; const y = call('world', 'heightAt', NETMARKET.x, NETMARKET.z) || 1.8, h = NETMARKET.heading; try { stand = buildStand({ x: NETMARKET.x, y, z: NETMARKET.z, h }, { id: 'net_market', kind: 'market', name: 'שוק הדגים של הנמל', sub: 'קונים ישר מהספינות', look: { coat: '#2c7a9c', shirt: '#f3efe2' } }); call('render', 'add', stand.group); if (stand.men) call('render', 'add', stand.men.group); } catch (e) { ctx.warn('שוק הנמל: ' + (e && e.message)); } }
  function dropStand() { if (stand) { stand.group.removeFromParent(); stand.dispose(); stand = null; } }

  // ---------- הפנסים: הזרקור האמיתי היחיד של המשחק (פנסי הרכב) פנוי כשיוסף ברגל ----------
  const loan = { k: 0, x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, angle: 0.95 };
  function lights(dt) { const on = night() || ctx.clock.tod < 6.4 || ctx.clock.tod > 18.4; nightK = damp(nightK, on ? 1 : 0, 1.5, dt); NIGHT.value = nightK; if (glow) { glow.material.opacity = nightK; glow.visible = nightK > 0.03; } const k = S.ph && near ? nightK : 0; loan.k = k * 210; if (k > 0.01) { const m = B.drawn || B.pose, s = Math.sin(m.h), c = Math.cos(m.h), at = (x, z) => [m.x + x * c - z * s, m.z + x * s + z * c]; [loan.x, loan.z] = at(0, -3.2); loan.y = m.y + 8.6; [loan.tx, loan.tz] = at(0, 6.4); loan.ty = m.y + DECK; } call('vehicles', 'lendSpot', k > 0.01 ? loan : null); }

  // ---------- הציור ----------
  const _v = new THREE.Vector3(), draw = { x: 0, z: 0, h: 0, y: 0, pitch: 0, roll: 0, v: 0 };
  function frame(alpha, real) {
    if (!built || !root.visible) return; const a = cl(alpha ?? 1), p = B.pose, q = B.prev, t = ctx.clock.t; for (const k of ['x', 'z', 'y', 'pitch', 'roll', 'v']) draw[k] = lerp(q[k], p[k], a); draw.h = q.h + wrap(p.h - q.h) * a; B.drawn = draw;
    for (const o of [ship.group, far && far.group]) if (o) { o.position.set(draw.x, draw.y, draw.z); o.rotation.set(draw.pitch, -draw.h, -draw.roll, 'YXZ'); } ship.group.updateMatrixWorld(true); if (gang.visible) { gang.position.set(draw.x + 3.38, draw.y + DECK + 0.06, BERTH.z + 0.5); const dx = NETPIER.x - NETPIER.hw - 0.02 - gang.position.x + 0.2, dy = NETPIER.y + 0.05 - gang.position.y; gang.rotation.set(0, 0, Math.atan2(dy - 0.35, dx) * 1); gang.scale.x = dx / 1.95; }
    if (near) {
      const P = ship.parts; P.radar.rotation.y = -t * 1.5; P.winch.rotation.x = S.turnW || 0; P.wheel.rotation.z = -B.rud * 2.2; P.gate.visible = !B.gateOpen;
      net.trail(S.ph && (S.out > 0 || S.door > 0) ? S : { out: 0, sink: 0, door: 0, turn: S.turn }, trail, wy, t); if (S.enter && Math.abs(p.v) > 0.5 && (S.spl = (S.spl || 0) - real) <= 0) { S.spl = 0.28; for (const e of S.enter) { fxs.wake(e.x, e.z, p.h, 0.7); fxs.ripple(e.x, wy(e.x, e.z), e.z, 0.35); } }
      if (S.bagK != null && S.ph) { const b = net.bag(S.bagK, S.fill * (S.sc ? S.sc.k : 1), t, S.bagK > 0.5 ? 1 : 0, S.ph === 'pour'); if (b && S.ph !== 'pour' && (S.dr = (S.dr || 0) - real) <= 0) { S.dr = S.bagK < 0.55 ? 0.1 : 0.17; for (let i = 0; i < 2; i++) { const w = deck.world(b.x + (Math.random() - 0.5) * 1.5, 0, b.z + (Math.random() - 0.5) * 1.5), on = b.z < 11.6; fxs.splash(w.x, w.z, S.bagK < 0.35 ? 0.9 : 0.2, on ? draw.y + DECK + 0.03 : wy(w.x, w.z)); } } } else if (net.hang.visible && S.ph !== 'pour') net.bag(null);
      net.water(S.ph === 'pour' ? S.pourT : S.ph === 'bag' || S.ph === 'open' ? (S.bagK > 0.42 ? -1 : null) : null, t, night() ? 0.36 : nightK > 0.5 ? 0.85 : 1);
      if (S.ph === 'pour' && S.pourT < 3 && (S.dr = (S.dr || 0) - real) <= 0) { S.dr = 0.07; const a = Math.random() * 6.283, r = Math.random(), w = deck.world(Math.cos(a) * r * 1.5, 0, 7 + Math.sin(a) * r), y = draw.y + DECK + 0.1; fxs.splash(w.x, w.z, 0.55 - 0.12 * S.pourT, y); }
      if (S.pourT >= 0) net.pour(S.pourT + (S.ph === 'sort' ? S.t : 0), 0.3 + 0.7 * S.fill, S.sort ? 1 - 0.8 * Math.max(0, S.sort.i) / S.sort.L.length : 1, t); const it = S.sort && S.sort.L[S.sort.i], mv = it && net.move(S.sort.u, S.sort.to, S.sort.slot, t); if (mv && !S.sort.to && S.sort.u > 0.7 && !call('ui', 'isOpen')) { const w = deck.world(mv.x, mv.y + 0.3, mv.z), v = _v.set(w.x, w.y, w.z).project(call('render', 'camera')); ui.tag(it.name, it.fish ? it.len + ' ס״מ' : '', v.x * 50 + 50, 50 - v.y * 50); } else ui.tag(null);
      F.frame(real, t); fxs.update(real); drawWake();
    } else wake.visible = false;
    gullsFrame(t); const cam = call('render', 'camera'); if (stand && stand.frame) stand.frame(night(), t, cam);
  }
  function gullsFrame(t) { // שחפים מעל כל להקה, ומאחורי הספינה בזמן המשיכה
    const want = !S.ph ? [] : S.schools.filter((s) => ['cast', 'sail', 'shoot', 'doors', 'wire', 'tow'].includes(S.ph) && Math.hypot(s.x - B.pose.x, s.z - B.pose.z) < 420); if (S.ph && ['haul', 'net', 'bag', 'open', 'pour', 'sort'].includes(S.ph)) want.push(S.aft || (S.aft = { aft: 1, x: 0, z: 0 }));
    for (const s of want) if (!gulls.some((q) => q.s === s)) { const b = F.birds(0, 0, { n: s.aft ? 8 : 6, y: SEA, r: s.aft ? 9 : 13, h: s.aft ? 8 : 12 }); b.mesh.userData.tcShadowSet = true; root.add(b.group); gulls.push({ s, b }); }
    gulls = gulls.filter((q) => { if (!want.includes(q.s)) { q.b.dispose(); return false; } const c = q.s.aft ? trail(['bag', 'open', 'pour'].includes(S.ph) ? 1 : 4) : q.s; q.b.group.position.set(c.x, SEA - (q.s.aft && ['bag', 'open', 'pour'].includes(S.ph) ? 2.6 : 0), c.z); q.b.frame(t, (x, z) => fxs.splash(x - 0, z - 0, 0.35)); return true; });
  }

  const api = {
    S, G, B, D, deck, ui,
    debug: ctx.test ? { cast, release: (q) => release(q), startTow: () => startTow(), startHaul: () => startHaul(), bagUp: () => bagUp(), info: () => ({ gulls: gulls.length, floats: net.floats.visible }) } : null,
    ready: () => built, build, trips: () => G.trips, cargo: () => (G.cargo ? { ...G.cargo } : null), aboard: () => !!S.ph, state: () => ({ ph: S.ph, mode: B.mode, kg: Math.round(S.kg), fill: S.fill, T: S.T, out: S.out, wire: S.wire, trips: G.trips, cargo: G.cargo ? Math.round(G.cargo.kg) : 0, cap: S.cap, x: B.pose.x, z: B.pose.z, h: B.pose.h, v: B.pose.v, lx: deck.S.x, lz: deck.S.z, sort: S.sort ? { i: S.sort.i, back: !!(S.sort.L[S.sort.i] || {}).back, u: S.sort.u, to: S.sort.to } : null, asking: S.asking ? S.asking.opts.map((q) => q[0]) : null, off: S.off, sc: S.sc ? { x: S.sc.x, z: S.sc.z, depth: S.sc.depth } : null, text: ui.text() }),
    // שורת המקשים הקבועה (ui/help)
    keys: () => { if (!S.ph || S.ph === 'off') return null; const w = [['W A S D', 'ללכת על הסיפון'], ['Shift', 'לרוץ']]; if (deck.S.helm || deck.S.fixed === STAND.helm) return [['W S', S.ph === 'tow' ? 'מהירות הגרירה' : 'גז'], ['A D', 'הגה'], ['עכבר', 'להסתכל מסביב']]; if (S.ph === 'sort') return [['←', 'לארגז'], ['→', 'לים']]; if (S.ph === 'tow') return [['W S', 'מהירות הגרירה']]; return deck.S.fixed ? [['F', 'כננת ורשת']] : w; },
    boardNow: () => { if (!S.ph && built) board(); return !!S.ph; }, sellNow: sell, pay,
    update(dt) {
      if ((slow -= dt) <= 0) { slow = 0.4; presence(); } if (!built) return; lights(dt); ui.tick(dt); if (!S.ph) { if (!ui.cardOn()) ui.show(false); if (near) { sail(dt); deck.crewStep(dt); if (B.mode === 'moored' && deck.wants(dt) && !call('ui', 'isOpen')) board(); } craneStep(dt); return; }
      if (S.fade && (S.fade.t -= dt) <= 0) S.fade.fn(); sail(dt); deck.crewStep(dt); aboard(dt); laterStep(dt); craneStep(dt);
    },
    frame, save: () => { const c = G.cargo || (S.kg > 0 ? { kg: 0, by: {} } : null); return { v: 1, trips: G.trips + (S.kg > 0 ? 1 : 0), best: Math.round(G.best), total: Math.round(G.total), met: G.met, cargo: c ? { kg: Math.round(c.kg + S.kg), by: Object.fromEntries([...new Set([...Object.keys(c.by), ...Object.keys(S.by)])].map((k) => [k, Math.round((c.by[k] || 0) + (S.by[k] || 0))])) } : null }; },
    load(s) { if (S.ph) { S.kg = 0; abandon(true); } const o = s && typeof s === 'object' ? s : {}; G.trips = o.trips | 0; G.best = +o.best || 0; G.total = +o.total || 0; G.met = !!o.met; const c = o.cargo; G.cargo = c && c.kg > 0 && c.by ? { kg: +c.kg, by: { ...c.by } } : null; S.crane = G.cargo ? { t: 20 } : null; if (!G.cargo && crane) { crane.load.visible = false; } },
    dispose() { if (S.ph) abandon(true); solid(false); dropStand(); deck.dispose(); for (const q of gulls) q.b.dispose(); if (net) net.dispose(); if (ship) ship.dispose(); if (far) far.dispose(); if (crane) crane.dispose(); root.removeFromParent(); ui.dispose(); freeMats(); call('vehicles', 'lendSpot', null); call('ui', 'removePlace', 'trawl_market'); call('ui', 'removePlace', 'trawl_board'); },
  };
  void JIB; void shipMat; void netMat; void sold; void alpha0;
  return api;
}
