// סיבה לחזור הביתה (r9-myhome): לילה בבית נותן יום טוב, בתיבת הדואר מחכים מכתבים וחבילות, וכל יום-יומיים קורה משהו קטן —
// צינור מטפטף, נתיך קופץ, ציפור שבונה קן על התיבה, והשכן מבקש עזרה. אף פעם לא באמצע משימה, ושום דבר לא מתקלקל אם מחכים.
import * as THREE from 'three';
import { createBuilder, K } from '../geom.js';
import { S } from '../inside.js';
import * as D from '../life/dishes.js';
import { piece } from '../../../shared/furnish.js';
import { LETTERS, letter, letterArt } from './letters.js';

const EVERY = 38, FIRST = 14, SEE = 55, BIRDS = 30, MAN = 'home-neighbor', WORK = /^(job|fishing|farm|rental|road|safari|dive|sky|air|fire|business:(?!sell))/; // שעות משחק בין אירוע לאירוע
const LOOK = { name: 'פנחס השכן', outfit: { top: 'vest', shirt: '#e9efe6', main: '#4a6b4a', trousers: '#3a3630', trim: '#d8c89a', shoes: '#2a2420' }, accessories: ['kippah', 'glasses'], beard: { style: 'full', color: '#b8b2a8' }, hair: { style: 'short', color: '#b8b2a8' }, height: 1.7 };
const ORDER = ['bird', 'neighbor', 'pipe', 'bird', 'fuse', 'neighbor'], ASK = [
  { k: 'egg', n: 2, what: 'שתי ביצים', L: 'שלום, שכן! אני באמצע עוגה, ובמקרר יש רק אור. יש לך שתי ביצים?', ok: 'מציל! העוגה תגיע גם אליך.' },
  { k: 'hat', L: 'הרוח לקחה לי את הכובע, והוא על העץ שלך. אני כבר לא מטפס. תוכל?', got: 'הכובע אצלך. להחזיר לפנחס', ok: 'הוא איתי שלושים שנה, הכובע הזה. תודה!' },
  { k: 'bread', n: 1, what: 'לחם', L: 'הנכדים הגיעו בהפתעה, ואין פרוסה בבית. יש לך לחם?', ok: 'תראה איזה שקט יהיה עכשיו. תודה!' },
  { k: 'milk', n: 1, what: 'חלב', L: 'קפה בלי חלב זה עונש. נשאר לך קצת?', ok: 'עכשיו זה קפה. אני חייב לך אחד.' },
], FINDS = [180, 90, 140, 60, 220];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), head = (dx, dz) => Math.atan2(dx, -dz), hash = (a) => { const s = Math.sin(a * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

export function createDays({ ctx, call, say, hint, sfx, nowH, mine, levels, open }) {
  let S0 = null, L = null, I = null, W = null, env = null, pantry = null, box = null, bird = [], key = '', T = 0, chk = 0, man = null, hat = null, act = false, prop = null, busy = null, told = '', near = false, boxAt = null, chirp = 4, told1 = false;
  const fresh = () => ({ rest: null, ev: null, at: null, turn: 0, mail: [], had: [], day: 0, nest: 0, helped: 0, piped: 0, ask: 0, freed: 0 }); S0 = fresh();
  const day = () => Math.floor(nowH() / 24) + 1, tod = () => ((nowH() % 24) + 24) % 24, light = () => tod() > 6.2 && tod() < 19.5;

  // ---------- לילה טוב ← יום טוב ----------
  const gain = () => 5 + levels().int; // אחוזים: בית יפה יותר — יום טוב יותר
  const rest = () => (S0.rest && nowH() < S0.rest.until ? S0.rest : null);
  ctx.on('home:slept', (e) => {
    if (!e || e.house !== 'player' || e.mission || e.to == null || !Number.isFinite(e.from)) return; if (((e.to - e.from + 24) % 24 || 24) < 3.9) return;
    const k = gain(); S0.rest = { k, until: Math.floor(nowH() / 24) * 24 + 24, sum: 0 }; ctx.emit('home:rested', { k }); setTimeout(() => say(`ישנת בבית, ויש לך יום טוב: עד חצות +${k}% על כל עבודה, ורצים מהר יותר`, 'home', 6200), ctx.sync ? 0 : 1800);
  });
  ctx.on('money:changed', (e) => { const r = rest(); if (!r || !e || !(e.delta > 0) || !WORK.test(e.reason || '')) return; const n = Math.min(Math.round((e.delta * r.k) / 100), 600 + levels().int * 150 - r.sum); if (n < 1) return; r.sum += n; call('economy', 'add', n, 'home:יום טוב'); });
  ctx.on('fishing:released', () => { S0.freed++; });

  // ---------- הדואר ----------
  function facts() { const F = call('fishing', 'log') || {}, f = call('farm', 'info'); return { days: day(), int: levels().int, races: call('missions', 'racesWon') ? [].concat(call('missions', 'racesWon')).length : 0, fish: F.total || 0, freed: Math.max(S0.freed, F.released || 0), biz: (call('economy', 'businesses') || []).filter((b) => b.owned).length, photos: ((call('goals', 'album') && call('goals', 'album').hung()) || []).filter(Boolean).length, pieces: mine.orders().length, aqua: mine.orders().filter((q) => (piece(q.p) || {}).tank && !q.s).length, farm: !!(f && f.n && f.n.harvested > 0), helped: S0.helped, nest: S0.nest, piped: S0.piped }; }
  function postman() { // פעם ביום, בבוקר
    if (S0.day === day() || tod() < 7) return; S0.day = day(); const c = facts(), q = LETTERS.find((e) => !S0.had.includes(e.id) && !S0.mail.includes(e.id) && e.need(c)); if (q) { S0.mail.push(q.id); redraw(); }
  }
  function read() {
    const M = S0.mail.map(letter).filter(Boolean); if (!M.length) { say('אין דואר היום', 'home', 1800); return; }
    const G = (q) => (!q.gift ? '' : q.gift.money ? `מצורף ₪${q.gift.money}` : q.gift.piece ? `חבילה: ${piece(q.gift.piece).name}` : q.gift.ready ? q.gift.ready : 'חבילה למטבח');
    open(M.length === 1 ? 'מכתב הגיע' : `${M.length} מכתבים הגיעו`, M.map((q) => ({ item: { name: 'מאת ' + q.from, note: G(q), say: '', verb: q.gift ? 'לקחת' : 'לשמור במגירה', art: letterArt(q) }, out: 1, run: () => { take(q); if (S0.mail.length) read(); } })), 'full'); sfx('paper', 0.5);
  }
  function take(q) {
    S0.mail = S0.mail.filter((e) => e !== q.id); S0.had.push(q.id); const g = q.gift; redraw(); ctx.emit('home:letter', { id: q.id }); if (!g) { say('המכתב במגירה', 'home', 1800); return; }
    if (g.money) { call('economy', 'add', g.money, 'home:מכתב'); sfx('coin', 0.5); } else if (g.food) { pantry && pantry.add(g.food[0], g.food[1]); say('החבילה מחכה במטבח', 'home', 2400); } else if (g.ready) { pantry && pantry.bought(g.ready, 'home'); say(`${g.ready} מחכה במטבח`, 'home', 2400); } else if (g.piece) { mine.gift(g.piece); say(`${piece(g.piece).name} בארגז ליד הדלת`, 'home', 3200); }
  }

  // ---------- תיבת הדואר, והציפור שגרה עליה ----------
  const V = (x, z) => { const q = L.toW(x, z); return [q.x, q.z]; }, gy = (X, Z) => { const o = L.toW(0, 0); return L.ground(X - o.x, Z - o.z); };
  function mesh(fn, name) { const B = createBuilder(); fn(B); const m = new THREE.Mesh(B.build(), L.mat); m.name = name; m.castShadow = false; m.receiveShadow = true; m.userData.shadow = false; m.userData.tcShadowSet = true; return m; }
  const kill = (m) => { if (m) { m.removeFromParent(); m.geometry.dispose(); } };
  function spot() { const d = L.door, s = L.right ? -1 : 1, C = [[2.3, 0.5], [2.8, 1.2], [2.1, 1.7], [3.4, 0.8], [2.6, 2.6], [1.9, 3], [3.4, 2.4]].flatMap(([x, z]) => [[d.x + s * x, d.z + z], [d.x - s * (x + 1.2), d.z + z + 0.6]]); return C.find(([x, z]) => L.free(x, z)) || [d.x + s * 2.3, d.z + 1.4]; }
  function redraw() {
    kill(box); box = null; for (const b of bird) kill(b.m); bird = []; if (!L || !near) return; boxAt = boxAt || spot(); const o = L.toW(0, 0), mail = S0.mail.length;
    box = mesh((B) => { // עמוד עץ, תיבה מעוגלת, דגל, ומעליה הקן
      B.box(0.1, 1.02, 0.1, 0, 0.51, 0, 0x8a5f38, K.wood); B.box(0.22, 0.05, 0.36, 0, 1.03, 0, 0x7a5230, K.wood); const c = 0x2f6f9a, d = 0x24587c, A = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; A.push([Math.cos(a) * 0.125, 1.2 + Math.sin(a) * 0.115]); } A.unshift([0.125, 1.055]); A.push([-0.125, 1.055]);
      for (let i = 0; i + 1 < A.length; i++) { const [xa, ya] = A[i], [xb, yb] = A[i + 1], l = Math.hypot(xb - xa, yb - ya) || 1; B.quad([xa, ya, 0.21], [xa, ya, -0.21], [xb, yb, -0.21], [xb, yb, 0.21], [(yb - ya) / l, -(xb - xa) / l, 0], c, K.lacquer); for (const [r, z] of [[1.05, 0.205], [1.05, -0.215]]) B.quad([xa * r, 1.17 + (ya - 1.17) * r, z + 0.018], [xa * r, 1.17 + (ya - 1.17) * r, z - 0.008], [xb * r, 1.17 + (yb - 1.17) * r, z - 0.008], [xb * r, 1.17 + (yb - 1.17) * r, z + 0.018], [(yb - ya) / l, -(xb - xa) / l, 0], d, K.lacquer); for (const [z, n] of [[0.221, 1], [-0.222, -1]]) { const P = [[0, 1.17, z], [xa * 1.04, 1.17 + (ya - 1.17) * 1.04, z], [xb * 1.04, 1.17 + (yb - 1.17) * 1.04, z]]; if (n < 0) P.reverse(); B.quad(P[0], P[1], P[2], P[2], [0, 0, n], n > 0 ? 0x3a82b0 : d, K.lacquer); } }
      for (const [z, n] of [[0.221, 1], [-0.222, -1]]) { const P = [[-0.13, 1.05, z], [0.13, 1.05, z], [0, 1.17, z]]; if (n < 0) P.reverse(); B.quad(P[0], P[1], P[2], P[2], [0, 0, n], n > 0 ? 0x3a82b0 : d, K.lacquer); }
      B.box(0.09, 0.016, 0.018, 0, 1.225, 0.232, 0xd9a441, K.metal); B.box(0.13, 0.055, 0.006, 0, 1.13, 0.224, 0xf4ecd8, K.plain); B.box(0.09, 0.008, 0.007, 0, 1.14, 0.225, 0x3a3f44, K.plain); B.box(0.07, 0.008, 0.007, 0, 1.122, 0.225, 0x3a3f44, K.plain);
      if (mail) { B.box(0.01, 0.2, 0.016, 0.134, 1.26, 0.05, 0xc8342a, K.lacquer); B.box(0.01, 0.055, 0.085, 0.134, 1.335, 0.085, 0xe04832, K.lacquer); B.box(0.16, 0.1, 0.008, 0.01, 1.27, 0.226, 0xfbf6e6, K.plain, 0.08); B.box(0.022, 0.026, 0.009, -0.05, 1.3, 0.228, 0xc8502e, K.plain, 0.08); if (mail > 1) B.box(0.15, 0.09, 0.008, -0.025, 1.255, 0.236, 0xf0d9a8, K.plain, -0.1); } else B.box(0.01, 0.016, 0.2, 0.134, 1.17, -0.03, 0xc8342a, K.lacquer);
      if (S0.nest >= 3) { for (let i = 0; i < 26; i++) { const a = i * 0.9, r = 0.075 + 0.022 * hash(i), y = 1.325 + 0.03 * hash(i + 5); B.rod([Math.cos(a) * r, y, -0.06 + Math.sin(a) * r], [Math.cos(a + 0.9) * r, y + 0.015 * (hash(i + 9) - 0.3), -0.06 + Math.sin(a + 0.9) * r], 0.006, i % 3 ? 0x9a7040 : 0xc09858, K.wood, 4); } if (S0.nest === 3) for (const [x, z] of [[-0.02, -0.07], [0.022, -0.05], [0, -0.03]]) B.cyl(0.016, 0.03, x, 1.35, z, 0xbfe0e4, K.lacquer, 7, true, 0.008); }
    }, 'home-mailbox'); const y = L.ground(boxAt[0] - o.x, boxAt[1] - o.z); box.position.set(boxAt[0] - o.x, y, boxAt[1] - o.z); L.group.add(box);
    const n = !light() ? 0 : S0.nest >= 4 ? 4 : S0.nest >= 2 ? 2 : S0.nest === 1 || (S0.ev && S0.ev.k === 'bird') ? 1 : 0; for (let i = 0; i < n; i++) { const small = i > 1, m = birdMesh(small ? 0.55 : 1, i); L.group.add(m); bird.push({ m, i, y0: y + (small ? 1.335 : 1.314), x: small ? (i - 2.5) * 0.05 : 0, z: small ? -0.06 : i ? -0.17 : 0.12, a: i ? 2.4 : 0.5, t: i * 1.3, fly: 0 }); }
  }
  // אליפסואיד קטן: col(y) — הצבע לפי הגובה (‎-1 עד 1)
  function egg(B, x, y, z, rx, ry, rz, col, tilt = 0, n = 10, m = 7) { const c = Math.cos(tilt), q = Math.sin(tilt), P = (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI, X = Math.sin(b) * Math.cos(a), Y = Math.cos(b), Z = Math.sin(b) * Math.sin(a), yy = Y * ry, zz = Z * rz; return [[x + X * rx, y + yy * c - zz * q, z + yy * q + zz * c], [X / rx, (Y / ry) * c - (Z / rz) * q, (Y / ry) * q + (Z / rz) * c], Y]; }; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = P(i / n, j / m), b = P((i + 1) / n, j / m), d = P((i + 1) / n, (j + 1) / m), e = P(i / n, (j + 1) / m), k = [0, 1, 2].map((t) => a[1][t] + b[1][t] + d[1][t] + e[1][t]); B.quad(a[0], b[0], d[0], e[0], k, col((a[2] + e[2]) / 2), K.leaf); } }
  function birdMesh(s, i) { // כחולי קטן: גוף, חזה בהיר, ראש, מקור, זנב וכנפיים
    return mesh((B) => { const c = i % 2 ? 0x8a7658 : 0x3f86cc, d = i % 2 ? 0x64543f : 0x2a5f9e, w = i % 2 ? 0xefe0c4 : 0xf2a262; egg(B, 0, 0.05 * s, 0, 0.03 * s, 0.031 * s, 0.048 * s, (y) => (y > 0.05 ? c : w), 0.35); egg(B, 0, 0.09 * s, -0.036 * s, 0.0235 * s, 0.0225 * s, 0.0245 * s, (y) => (y > -0.35 ? c : w));
      for (const q of [-1, 1]) { egg(B, q * 0.0275 * s, 0.056 * s, 0.012 * s, 0.007 * s, 0.018 * s, 0.043 * s, () => d, 0.42, 8, 5); egg(B, q * 0.0195 * s, 0.095 * s, -0.049 * s, 0.0035 * s, 0.0042 * s, 0.0042 * s, () => 0x101010, 0, 6, 4); B.rod([q * 0.012 * s, 0, -0.004 * s], [q * 0.011 * s, 0.024 * s, 0.004 * s], 0.0016 * s, 0xb8722c, K.plain, 4); }
      egg(B, 0, 0.0865 * s, -0.064 * s, 0.005 * s, 0.0045 * s, 0.012 * s, () => 0xe8a030, 0, 6, 4); egg(B, 0, 0.036 * s, 0.07 * s, 0.013 * s, 0.004 * s, 0.04 * s, () => d, -0.25, 8, 4); }, 'home-bird');
  }
  function birds(dt) { if (!box) return; const o = L.toW(0, 0); for (const b of bird) { b.t += dt; const h = Math.max(0, Math.sin(b.t * 2.1 + b.i * 2) - 0.86) * 0.22, f = b.fly > 0 ? (b.fly = Math.max(0, b.fly - dt)) : 0, u = f / 4, out = Math.sin(Math.PI * u); b.m.position.set(boxAt[0] - o.x + b.x + Math.sin(b.t * 2) * out * 1.6, b.y0 + h + out * 1.5, boxAt[1] - o.z + b.z + Math.cos(b.t * 2) * out * 1.6); b.m.rotation.set(Math.sin(b.t * 5) > 0.93 ? 0.5 : 0, b.a + 0.5 * Math.sin(Math.floor(b.t * 0.9) * 2.3) + out * b.t * 4, 0); } if (bird.length && (chirp -= dt) <= 0) { chirp = 5 + 9 * hash(T); const P = call('player', 'position'); if (P && Math.hypot(P.x - boxAt[0], P.z - boxAt[1]) < 16) sfx('chirp', 0.22); } }
  function closeUp(sec) { // הציפור מקרוב: מהצד של יוסף, מעל הכתף
    const P = call('player', 'position'); if (!P || !boxAt) return; const dx = P.x - boxAt[0], dz = P.z - boxAt[1], l = Math.hypot(dx, dz) || 1, a = dx / l, b = dz / l, Y = gy(boxAt[0], boxAt[1]) + (L.Y0 || 0), c = [1, -1].map((s) => [boxAt[0] + a * 0.75 - b * s * 0.95, boxAt[1] + b * 0.75 + a * s * 0.95]).find(([x, z]) => L.free(x, z)) || [boxAt[0] + a, boxAt[1] + b];
    call('player', 'cameraCut', { x: c[0], y: Y + 1.62, z: c[1], lx: boxAt[0], ly: Y + 1.36, lz: boxAt[1], fov: 40, duration: sec, then: 'back' });
  }
  function crumbs() {
    closeUp(ctx.sync ? 0.5 : 4.4);
    call('player', 'setAction', 'give'); setTimeout(() => call('player', 'setAction', null), 1300); for (const b of bird) b.fly = 4; S0.nest = Math.min(4, S0.nest + 1); done(); setTimeout(redraw, ctx.sync ? 0 : 4100); if (pantry) pantry.cheer(1); sfx('chirp', 0.4);
    say(['', 'היא אכלה מהיד. נראה שהיא תחזור', 'הפעם היא הביאה חבר', 'הם בונים קן על תיבת הדואר שלך!', 'שני גוזלים בקעו. הבית מלא'][S0.nest], 'home', 3800); ctx.emit('home:bird', { n: S0.nest });
  }

  // ---------- השכן ----------
  const ask = () => ASK[S0.ask % ASK.length];
  function comeOver() { if (man || !L) return; const m = boxAt || (boxAt = spot()), a = [[1.1, 1.3], [-1.1, 1.3], [0.2, 1.9], [1.8, 0.6]].map(([x, z]) => [m[0] + x, m[1] + z]).find(([x, z]) => L.free(x, z)) || [m[0], m[1] + 1.7]; man = { x: a[0], z: a[1], h: 0, walk: 0, go: 0 }; call('npc', 'spawn', MAN, { x: a[0], z: a[1], heading: 0, look: LOOK }); call('npc', 'follow', MAN, () => (man ? { x: man.x, z: man.z, heading: man.h, state: man.walk ? 'walk' : 'stand', speed: 1.3 } : null)); if (ask().k === 'hat') putHat(); }
  function bye() { if (man) call('npc', 'despawn', MAN); man = null; kill(hat && hat.m); hat = null; }
  function putHat() { if (hat || !L.trees.length || (S0.ev && S0.ev.got)) return; const o = L.toW(0, 0), d = [L.door.x - o.x, L.door.z - o.z], t = L.trees.slice().sort((a, b) => Math.hypot(a.x - d[0], a.z - d[1]) - Math.hypot(b.x - d[0], b.z - d[1]))[0]; const m = mesh((B) => { B.cyl(0.19, 0.014, 0, 0, 0, 0x4a3a2a, K.leaf, 16, true); B.cyl(0.115, 0.11, 0, 0.06, 0, 0x54432f, K.leaf, 14, true, 0.1); B.cyl(0.118, 0.025, 0, 0.022, 0, 0xc8502e, K.leaf, 14, true); }, 'home-hat'); const dx = d[0] - t.x, dz = d[1] - t.z, l = Math.hypot(dx, dz) || 1; m.position.set(t.x + (dx / l) * 1.05 * t.s, L.ground(t.x, t.z) + 1.72 * t.s, t.z + (dz / l) * 1.05 * t.s); m.rotation.set(0.25, 0.4, 0.2); L.group.add(m); hat = { m, X: t.x + o.x, Z: t.z + o.z }; }
  function line(text, sec = Math.max(2.2, 1.2 + text.length * 0.06)) { call('ui', 'subtitle', LOOK.name, text, sec * 1000); call('npc', 'talk', MAN, true, text, sec); setTimeout(() => call('npc', 'talk', MAN, false), sec * 1000); }
  function meet() {
    const q = ask(), e = S0.ev; if (!e.met) { e.met = 1; line(q.L); if (q.k === 'hat') putHat(); return; }
    if (q.k === 'hat' ? !e.got : !(pantry && pantry.count(q.k) >= q.n)) { line(q.k === 'hat' ? 'הוא שם, על העץ. רואים אותו מכאן.' : `אין לך ${q.what}? לא נורא, אני מחכה. בסופר יש.`); return; }
    if (q.n) for (let i = 0; i < q.n; i++) pantry.spend(q.k); call('player', 'setAction', 'give'); setTimeout(() => call('player', 'setAction', null), 1200); line(q.ok); S0.helped++; S0.ask++; if (pantry) pantry.cheer(2); sfx('ding', 0.4); ctx.emit('home:helped', { n: S0.helped }); done(); man.go = 0.01;
  }
  function walkOff(dt) { man.go += dt; if (man.go < 2.6) return; const g = L.gate, dx = g[0] - man.x, dz = g[1] - man.z, d = Math.hypot(dx, dz); man.walk = 1; man.h += wrap(head(dx, dz) - man.h) * Math.min(1, dt * 5); man.x += (dx / d) * 1.3 * dt; man.z += (dz / d) * 1.3 * dt; const P = call('player', 'position'); if (d < 1 || man.go > 26 || (P && Math.hypot(P.x - man.x, P.z - man.z) > 40)) bye(); }

  // ---------- בתוך הבית: צינור ונתיך ----------
  function setUp() { // מה שמחכה בבית
    drop(); const e = S0.ev; if (!I || !e || call('missions', 'active')) return; // באמצע משימה הבית רגיל
    if (e.k === 'pipe') { let q = null, f = 0; I.plan.forEach((G, k) => { if (!q) { q = G.items.find((it) => it.k === 'basin') || null; f = k; } }); if (!q) { done(); return; }
      const n = { S: [0, 1], N: [0, -1], E: [1, 0], W: [-1, 0] }[q.face], cx = I.site.x0 + (q.x0 + q.x1) / 2, cz = I.site.z0 + (q.y0 + q.y1) / 2, y = I.hb + f * I.fh + 0.012, g = new THREE.Group(); g.name = 'home-leak'; const px = cx + n[0] * 0.34, pz = cz + n[1] * 0.34, a = W.nearestFree(f, cx + n[0] * 0.75, cz + n[1] * 0.75) || [px, pz];
      const pud = new THREE.BufferGeometry(), p = [], c = [], R = (i) => 0.34 + 0.13 * Math.sin(i * 1.7) + 0.07 * Math.sin(i * 3.1), N = 20; for (let i = 0; i < N; i++) { const u = (i / N) * 6.2832, v = ((i + 1) / N) * 6.2832; for (const [r, t, al] of [[0, 0, 0.6], [R(i), u, 0.42], [R((i + 1) % N), v, 0.42]]) { p.push(Math.cos(t) * r, 0, Math.sin(t) * r); c.push(0.62, 0.95, 1.25, al); } } pud.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); pud.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); pud.computeBoundingSphere();
      const pm = D.over(pud, 'home-puddle'), dr = D.mesh((B) => { B.ball(0.012, 0, 0, 0, 0xbfe8f8, S.chrome, 7, 5); }, 'home-drop', 400), wr = D.mesh((B) => { B.box(0.03, 0.012, 0.2, 0, 0, 0, 0xb8bec4, K.metal); B.box(0.07, 0.014, 0.05, 0, 0, 0.11, 0xb8bec4, K.metal); B.box(0.034, 0.016, 0.09, 0, 0, -0.06, 0xc8342a, S.rubber); }, 'home-wrench', 400); wr.visible = false; pm.position.set(px, y + 0.008, pz); g.add(pm, dr, wr); env.group.add(g); prop = { k: 'pipe', f, g, pm, dr, wr, x: a[0], z: a[1], cx, cz, px, pz, y, t: 0 };
    } else if (e.k === 'fuse') { const P = panelSpot(); if (!P) { done(); return; }
      const g = new THREE.Group(); g.name = 'home-fuse'; const lev = D.mesh((B) => { B.box(0.022, 0.045, 0.03, 0, 0, 0, 0xc8342a, S.carpaint); }, 'home-lever', 200); g.add(D.mesh((B) => { B.box(0.5, 0.42, 0.05, 0, 0, 0.025, 0xe8eaec, S.carpaint); B.box(0.44, 0.36, 0.01, 0, 0, 0.052, 0x3a4046, S.rubber); B.box(0.4, 0.02, 0.012, 0, 0.11, 0.056, 0xd8dcdf, K.metal); for (let i = 0; i < 7; i++) { B.box(0.045, 0.11, 0.03, -0.17 + i * 0.057, 0.0, 0.066, 0xf4f4f0, S.carpaint); if (i !== 4) B.box(0.022, 0.045, 0.03, -0.17 + i * 0.057, 0.022, 0.09, 0x2a2e33, S.carpaint); } B.box(0.36, 0.05, 0.004, 0, -0.11, 0.058, 0xf4ecd8, K.plain); B.box(0.5, 0.42, 0.012, -0.42, 0, 0.2, 0xdfe2e5, S.carpaint, 1.15); }, 'home-panel', 2000), lev); lev.position.set(0.058, -0.022, 0.09); g.position.set(P.x, I.hb + 1.5, P.z); g.rotation.y = P.yaw; env.group.add(g); prop = { k: 'fuse', f: 0, g, lev, x: P.at[0], z: P.at[1], cx: P.x, cz: P.z, t: 0 };
    }
  }
  function panelSpot() { // קיר פנוי בכניסה או במסדרון, לא על תמונה, ושאפשר לעמוד מולו
    const G = I.plan[0], N = { S: [0, 1], N: [0, -1], E: [1, 0], W: [-1, 0] }, R = ['entry', 'hall', 'kitchen', 'living', 'dining'], out = [], used = [...(I.frames || []).filter((q) => !q.f), ...G.items.filter((q) => q.wall).map((q) => ({ x: I.site.x0 + (q.x0 + q.x1) / 2, z: I.site.z0 + (q.y0 + q.y1) / 2, w: 1 }))];
    for (const gap of [0.42, 0.2]) if (!out.length) for (const w of G.walls || []) { const n = N[w.a], l = Math.hypot(w.x1 - w.x0, w.y1 - w.y0), k = R.indexOf((G.rooms[w.room] || {}).t); for (let u = 0.28; u <= l - 0.27; u += 0.15) { const x = I.site.x0 + w.x0 + ((w.x1 - w.x0) * u) / l, z = I.site.z0 + w.y0 + ((w.y1 - w.y0) * u) / l, at = [x + n[0] * 0.7, z + n[1] * 0.7]; if (used.some((q) => Math.hypot(q.x - x, q.z - z) < (q.w || 1) / 2 + gap) || !W.free(0, at[0], at[1])) continue; out.push([(k < 0 ? 9 : k) * 3 + Math.abs(u - l / 2), { x: x + n[0] * 0.004, z: z + n[1] * 0.004, at, yaw: Math.atan2(n[0], n[1]) }]); } }
    return out.length ? out.sort((a, b) => a[0] - b[0])[0][1] : null;
  }
  // מבט מקרוב מהצד, מנקודה פנויה בחדר
  function shot(x, y, z, L, fov = 46) { const f = prop.f, c = L.find(([a, , b]) => [0.4, 0.7, 1].every((k) => W.free(f, x + a * k, z + b * k))) || null; if (!c) return; const o = env.toW(x + c[0], z + c[2]), t = env.toW(x, z); call('player', 'cameraCut', { x: o.x, y: env.Y0 + y + c[1], z: o.z, lx: t.x, ly: env.Y0 + y, lz: t.z, fov, duration: 30, then: 'back' }); }
  function drop() { if (prop) { D.drop(prop.g); prop = null; } }
  function done() { S0.ev = null; S0.at = nowH(); }
  function fix() {
    const p = prop, st = W.st; st.yaw = head(p.cx - st.x, p.cz - st.z); st.speed = 0; hint(null); told = ''; let n = 0, auto = 0, t = 0, end = 0; call('player', 'setAction', p.k === 'pipe' ? 'crouch' : 'reach'); const NEED = p.k === 'pipe' ? 5 : 1; if (p.wr) { p.wr.visible = true; p.wr.position.set(p.px, p.y + 0.42, p.pz); }
    { const dx = st.x - p.cx, dz = st.z - p.cz, l = Math.hypot(dx, dz) || 1, n = [dx / l, dz / l], O = (o, sd, h) => [n[0] * o - n[1] * sd, h, n[1] * o + n[0] * sd], s = p.k === 'pipe' ? [O(1.5, 1.0, 0.75), O(1.5, -1.0, 0.75), O(1.1, 1.3, 0.8), O(1.1, -1.3, 0.8), O(1.9, 0.6, 1), O(1.9, -0.6, 1), O(0.8, 1.1, 0.8), O(0.8, -1.1, 0.8)] : [O(0.95, 0.75, 0.15), O(0.95, -0.75, 0.15), O(1.25, 0.6, 0.2), O(1.25, -0.6, 0.2), O(0.7, 0.8, 0.1), O(0.7, -0.8, 0.1)]; shot(p.cx, p.k === 'pipe' ? p.y + 0.45 : I.hb + 1.45, p.cz, s, p.k === 'pipe' ? 50 : 44); }
    busy = { step(dt, input) {
      t += dt; auto += dt; if (end) { end += dt; if (p.k === 'pipe') p.pm.scale.setScalar(Math.max(0.001, 1 - end / 1.6)); if (end < 1.7) return false; call('player', 'setAction', null); call('player', 'cameraCut', null); const k = p.k; drop(); done(); if (k === 'pipe') { const c = FINDS[S0.piped % FINDS.length]; S0.piped++; call('economy', 'add', c, 'home:מציאה'); sfx('coin', 0.5); say(S0.piped === 1 ? `יבש! ומאחורי הצינור הייתה קופסת פח ישנה עם ₪${c}` : `יבש! חסכת שרברב, ובכיס של ארגז הכלים מצאת ₪${c}`, 'home', 4600); } else { if (pantry) pantry.cheer(1); say('האור חזר. נשארו עוד שישה נתיכים להתרגש מהם', 'home', 3600); } ctx.emit('home:fixed', { k }); return true; }
      if (input.pressed('use') && t > 0.3) { call('player', 'setAction', null); call('player', 'cameraCut', null); if (p.wr) p.wr.visible = false; return true; } hintOnce(p.k === 'pipe' ? 'להדק את הצינור' : 'להרים את הנתיך', NEED > 1 ? `${n} מתוך ${NEED}` : 'האדום, זה שלמטה');
      if (t > 0.2 && (input.pressed('action') || (p.k === 'pipe' && auto > 1.4))) { n++; auto = 0; sfx(p.k === 'pipe' ? 'ratchet' : 'lever', 0.5); if (n >= NEED) { end = 0.01; hint(null); told = ''; if (p.k === 'fuse') { p.lev.position.y = 0.022; sfx('spark', 0.35); p.on = 1; } else { p.dr.visible = p.wr.visible = false; sfx('valve', 0.4); } } } return false;
    } }; ctx.emit('home:fixing', { k: p.k });
  }
  function hintOnce(text, sub) { const k = text + sub; if (k === told) return; told = k; hint({ keys: ['F'], text, sub }); }

  // ---------- מתי קורה משהו ----------
  function next() {
    if (S0.ev || act) return; if (S0.at == null) { S0.at = nowH() - EVERY + FIRST; return; } if (nowH() - S0.at < EVERY || nowH() < S0.at) { if (nowH() < S0.at) S0.at = nowH(); return; }
    for (let i = 0; i < ORDER.length; i++) { const k = ORDER[(S0.turn + i) % ORDER.length]; if (k === 'bird' && S0.nest >= 4) continue; S0.turn += i + 1; start(k); return; }
  }
  function start(k) { S0.ev = { k, day: day() }; told1 = false; ctx.emit('home:event', { k }); if (I) { if (k === 'pipe' || k === 'fuse') setUp(); } else redraw(); if (k === 'fuse' && I) { sfx('spark', 0.5); say('הנתיך קפץ. ארון החשמל על הקיר', 'home', 3600); } }
  const inHours = () => tod() > 8 && tod() < 20.5;

  return {
    attach(o) { bye(); kill(box); for (const b of bird) kill(b.m); box = null; bird = []; boxAt = null; L = o; near = false; const d = o.drive; L.gate = V(d.x0 - 2, (d.z0 + d.z1) / 2); },
    pantry(p) { pantry = p; }, rest, gain, vigor: () => (rest() ? 0.08 : 0), start, take, read, facts, get state() { return S0; }, redraw,
    enter(i, w, e, again) { I = i; W = w; env = e; busy = null; setUp(); if (!again && prop) { told1 = true; if (prop.k === 'pipe') { sfx('plop', 0.4); say('משהו מטפטף' + (prop.f ? ' למעלה' : '') + ', בחדר הרחצה', 'home', 4200); } else say('חשוך כאן. נתיך קפץ, ארון החשמל על הקיר', 'home', 4200); } },
    leave() { if (busy) { call('player', 'setAction', null); call('player', 'cameraCut', null); busy = null; } drop(); I = W = env = null; },
    tick(dt, inside) {
      if (!L) return; T += dt; if (man && man.go) walkOff(dt); if (near) birds(dt); if ((chk -= dt) > 0) return; chk = 0.7; act = !!call('missions', 'active'); if (inside && I && !busy) { if (act && prop) drop(); else if (!act && !prop && S0.ev && /pipe|fuse/.test(S0.ev.k)) setUp(); } const P = call('player', 'position'); if (!P) return; if (!act) { postman(); next(); }
      const d = Math.hypot(P.x - L.door.x, P.z - L.door.z), n = !inside && d < SEE; if (n !== near) { near = n; redraw(); } else if (near && bird.length && !light()) redraw(); for (const b of bird) b.m.visible = d < BIRDS; const e = S0.ev;
      if (e && e.k === 'neighbor') { if (!act && !told1 && inHours() && !inside && d > SEE) { told1 = true; say('פנחס השכן מחכה לך ליד הבית. הוא מבקש עזרה קטנה', 'home', 4600); } if (near && inHours() && !man && !act) comeOver(); if (man && !man.go && (!near || !inHours() || act)) bye(); } else if (man && !man.go) bye(); else if (man && !near) bye();
    },
    /** בחוץ, ברגל. true — ההנחיה שלנו על המסך */
    step(p, foot, input) {
      const set = (k, o) => { if (k !== key) { key = k; hint(o); } }; if (!L || !foot || act || !near || call('player', 'controlEnabled') === false) { if (key) set('', null); return false; }
      if (man && !man.go) { const dx = p.x - man.x, dz = p.z - man.z, d = Math.hypot(dx, dz); if (d < 9) man.h += wrap(head(dx, dz) - man.h) * 0.12; if (d < 2) { const q = ask(), e = S0.ev; if (!e) return false; const has = q.k === 'hat' ? e.got : pantry && pantry.count(q.k) >= q.n; set('man' + (e.met || 0) + (has ? 1 : 0), { keys: ['F'], text: !e.met ? 'פנחס השכן' : has ? (q.k === 'hat' ? 'להחזיר את הכובע' : `לתת ${q.what}`) : 'פנחס השכן', sub: e.met && !has ? (q.k === 'hat' ? 'הכובע על העץ' : `צריך ${q.what}`) : '' }); if (input.pressed('action')) { key = ''; hint(null); meet(); } return true; } }
      if (hat && S0.ev && S0.ev.met && !S0.ev.got && Math.hypot(p.x - hat.X, p.z - hat.Z) < 2.4) { set('hat', { keys: ['F'], text: 'להוריד את הכובע מהעץ' }); if (input.pressed('action')) { call('player', 'setAction', 'reach'); setTimeout(() => call('player', 'setAction', null), 1200); kill(hat.m); hat = null; S0.ev.got = 1; key = ''; hint(null); sfx('whoosh', 0.3); say(ASK[1].got, 'home', 2800); } return true; }
      if (boxAt && Math.hypot(p.x - boxAt[0], p.z - boxAt[1]) < 1.7) { const b = S0.ev && S0.ev.k === 'bird' && bird.length, n = S0.mail.length; if (!n && !b) { set('box0', { keys: [], text: 'אין דואר היום', sub: S0.nest >= 3 ? 'וקן על התיבה' : '' }); return false; } set(b ? 'bird' : 'mail' + n, b ? { keys: ['F'], text: 'לתת פירורים לציפור' } : { keys: ['F'], text: n === 1 ? 'מכתב בשבילך' : `${n} מכתבים בשבילך` }); if (input.pressed('action')) { key = ''; hint(null); if (b) crumbs(); else read(); } return true; }
      if (key) set('', null); return false;
    },
    // ---- בפנים ----
    get on() { return !!busy; }, stepIn(dt, input) { if (W) W.st.speed = 0; if (busy && busy.step(dt, input)) busy = null; },
    near() { if (!prop || !W || prop.f !== W.st.f || prop.on) return null; const d = Math.hypot(W.st.x - prop.x, W.st.z - prop.z), c = Math.hypot(W.st.x - prop.cx, W.st.z - prop.cz); return d < 0.8 || c < 1.05 ? { mine: 'fix', act: 'fix', k: prop.k, d: 0.1, label: prop.k === 'pipe' ? 'לתקן את הצינור' : 'ארון החשמל', sub: prop.k === 'pipe' ? 'מטפטף' : 'נתיך קפץ' } : null; }, fix,
    frame(dt) { if (!prop) return; prop.t += dt; prop.g.visible = !!W && (prop.f === W.st.f || !!W.st.climb); if (prop.k === 'pipe' && prop.dr.visible) { const u = (prop.t * 0.9) % 1, y = 0.5 - 4.9 * Math.max(0, u - 0.35) ** 2; prop.dr.position.set(prop.px, prop.y + Math.max(0.01, y), prop.pz); const s = u < 0.35 ? u / 0.35 : y > 0.01 ? 1 : 0.001; prop.dr.scale.setScalar(Math.max(0.001, s)); if (y <= 0.01 && !prop.pl) { prop.pl = 1; if (W && W.st.f === prop.f && Math.hypot(W.st.x - prop.px, W.st.z - prop.pz) < 9) sfx('plop', 0.12); } if (u < 0.3) prop.pl = 0; prop.pm.scale.x = 1 + 0.03 * Math.sin(prop.t * 5); } },
    /** נתיך שקפץ: המנורות כבויות, ונשאר אור מהחלון */
    dim(u) { if (!prop || prop.k !== 'fuse') return; const k = prop.on ? (Math.sin(T * 60) > 0 && busy ? 0.5 : 1) : 0.03; u.uLampC.value.multiplyScalar(k); if (!prop.on) { u.uAmb.value.multiplyScalar(0.5); u.uAmbG.value.multiplyScalar(0.45); } },
    save: () => JSON.parse(JSON.stringify(S0)),
    load(s) { const q = s && typeof s === 'object' ? s : {}, n = (v, d = 0) => (Number.isFinite(v) ? v : d), ids = (v) => (Array.isArray(v) ? v.filter((x) => letter(x)) : []); bye(); S0 = { ...fresh(), rest: q.rest && Number.isFinite(q.rest.k) && Number.isFinite(q.rest.until) ? { k: Math.min(20, q.rest.k), until: q.rest.until, sum: n(q.rest.sum) } : null, ev: q.ev && ORDER.includes(q.ev.k) ? { ...q.ev } : null, at: Number.isFinite(q.at) ? q.at : null, turn: n(q.turn), mail: ids(q.mail), had: ids(q.had), day: n(q.day), nest: Math.min(4, n(q.nest)), helped: n(q.helped), piped: n(q.piped), ask: n(q.ask), freed: n(q.freed) }; if (near) redraw(); },
    info: () => ({ ...JSON.parse(JSON.stringify(S0)), box: boxAt && boxAt.slice(), birds: bird.length, man: man && [man.x, man.z, man.go], hat: hat && [hat.X, hat.Z], prop: prop && { k: prop.k, f: prop.f, x: env.toW(prop.x, prop.z).x, z: env.toW(prop.x, prop.z).z }, busy: !!busy }),
    dispose() { bye(); kill(box); for (const b of bird) kill(b.m); box = null; bird = []; },
  };
}
