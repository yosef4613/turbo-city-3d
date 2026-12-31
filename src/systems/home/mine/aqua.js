// האקווריום בבית (r9-myhome): הדגים שהשחקן עצמו תפס, שוחים, עם שם ומשקל, ומאכילים אותם.
// המכל עצמו (ארון, חול, סלעים, אלמוגים) נבנה עם הבית (pieces.js · drawPiece). כאן מה שזז: הדגים (הדגמים של הדיג), בועות, אור ואוכל, והמבט מקרוב.
// השמירה: tanks — לפי מזהה הפריט (u): { L: [שורת דג מהצידנית + nick, kg0], fed: היום האחרון שאכלו }.
import * as THREE from 'three';
import { piece } from '../../../shared/furnish.js';
import * as D from '../life/dishes.js';

const YAW = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 }, TAU = Math.PI * 2, cl = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const NICK = ['קפטן', 'בועה', 'סנפיר', 'טורבו', 'קשקש', 'שפריץ', 'צוללן', 'אדמירל', 'מלפפון', 'פיצי', 'גומי', 'רעם', 'לימון', 'כוכב', 'חבר', 'ברק', 'סוכריה', 'מצפן', 'עוגן', 'פלפל', 'גל', 'שרקן', 'קוקוס', 'נחשון'];
const DAY_GROW = 0.02, MAX_GROW = 1.25, FEED = 7;
const h2 = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

export function createAqua({ ctx, call, say, hint, sfx, open, day }) {
  let data = {}, I = null, W = null, env = null, F3 = null, tanks = [], seq = 0, time = 0, spec = null, nick = 0;
  let on = null, fresh = 0, sel = -1, cam = null, told = '', keys = [], picking = false; // המבט מקרוב
  const of = (u) => data[u] || (data[u] = { L: [], fed: 0 }), kg = (v) => call('fishing', 'kgText', v) || `${v} ק״ג`;
  const creel = () => (call('fishing', 'creel') || []).map((r, i) => ({ ...r, i })), fits = (p, r) => r.len <= p.max;
  const lodOf = (len) => (len < 0.26 ? 1 : 0);

  // ---------- לבנות את מה ששוחה ----------
  function find() { // המכלים שעומדים עכשיו בבית
    const out = []; I.plan.forEach((G, f) => { for (const it of G.items) { const p = it.u && piece(it.p); if (p && p.tank) out.push({ u: it.u, p, f, x: I.site.x0 + (it.x0 + it.x1) / 2, z: I.site.z0 + (it.y0 + it.y1) / 2, y: I.hb + f * I.fh + 0.012, yaw: YAW[it.face], face: it.face, room: it.room }); } }); return out;
  }
  async function build() {
    const my = ++seq; clear(); const L = find(); if (!L.length) return;
    tanks = L.map((t) => { const g = new THREE.Group(); g.name = 'home-aqua'; g.position.set(t.x, t.y, t.z); g.rotation.y = t.yaw; env.group.add(g); const q = { ...t, g, F: [], feed: 0, fx: null }; q.fx = effects(q); g.add(q.fx.mesh); return q; });
    if (!F3) F3 = await import('../../fishing/models/index.js');
    if (my !== seq) return; await F3.setup(ctx); if (my !== seq || !I) return; for (const t of tanks) stockUp(t);
  }
  function clear() { for (const t of tanks) { for (const f of t.F) f.m.dispose(); D.drop(t.fx.mesh); if (t.g.parent) t.g.parent.remove(t.g); } tanks = []; }
  function stockUp(t) { // הדגים שבשמירה ↔ הדגים שבמים
    if (!F3) return; const L = of(t.u).L; for (const f of t.F.slice()) if (!L.includes(f.r)) { f.m.dispose(); t.F.splice(t.F.indexOf(f), 1); }
    L.forEach((r) => { if (t.F.some((f) => f.r === r)) return; const n = t.F.length, real = r.len / 100, len = Math.min(real, t.p.w * 0.3), m = F3.fishMesh(r.id, len, { lod: lodOf(len) }); m.group.traverse((o) => { o.userData.shadow = false; }); t.g.add(m.group); t.F.push({ r, m, len, a: h2(n, 1) * TAU, q: h2(n, 2), k: h2(n, 3), dir: n % 3 === 2 ? -1 : 1, hd: null, x: 0, y: 0, z: 0, go: 0 }); });
  }

  // בועות, קרני אור מהמנורה ופתיתי אוכל: רשת אחת בחומר הזכוכית של הבית
  function effects(t) {
    const [y0, y1] = t.p.tank, w = t.p.w - 0.12, d = t.p.d - 0.12, NB = Math.round(12 * t.p.w / 2), NF = 26, NR = 5, N = (NB * 2 + NF + NR) * 6, pos = new Float32Array(N * 3), col = new Float32Array(N * 4), geo = new THREE.BufferGeometry(); let n = 0;
    const paint = (r, g, b, a) => { for (let i = 0; i < 6; i++) { const top = i === 2 || i === 4 || i === 5, o = (n + i) * 4; col[o] = r; col[o + 1] = g; col[o + 2] = b; col[o + 3] = Array.isArray(a) ? a[top ? 1 : 0] : a; } n += 6; };
    for (let i = 0; i < NR; i++) paint(1.5, 1.9, 1.9, [0, 0.13]); for (let i = 0; i < NB * 2; i++) paint(2, 2.3, 2.4, i % 2 ? 0.85 : 0.3); for (let i = 0; i < NF; i++) paint(...[[2.2, 0.9, 0.3], [1.9, 1.5, 0.4], [1.5, 0.45, 0.3]][i % 3], 1);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4)); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, (y0 + y1) / 2, 0), t.p.w);
    const mesh = D.over(geo, 'home-aqua-fx'); mesh.renderOrder = 2; let k = 0; const V = (x, y, z) => { pos[k++] = x; pos[k++] = y; pos[k++] = z; }, quad = (xa, xb, ya, yb, z, sk = 0) => { V(xa + sk, ya, z); V(xb + sk, ya, z); V(xb, yb, z); V(xa + sk, ya, z); V(xb, yb, z); V(xa, yb, z); };
    return { mesh, step(T) {
      k = 0; const H = y1 - y0; for (let i = 0; i < NR; i++) { const x = (-0.42 + 0.84 * (i + 0.5) / NR) * w + 0.05 * Math.sin(T * 0.35 + i * 2), b = 0.05 + 0.035 * Math.sin(T * 0.5 + i * 3); quad(x - b, x + b, y0 + 0.08, y1, -d * 0.18 + 0.12 * (i % 3) - 0.05, 0.11 * Math.sin(T * 0.22 + i)); }
      for (let i = 0; i < NB; i++) { const s = i % 2 ? 0.36 : -0.31, v = 0.16 + 0.1 * h2(i, 7), u = (T * v + h2(i, 8) * H) % H, r = 0.004 + 0.006 * h2(i, 9) + 0.004 * u / H, x = s * w + 0.018 * Math.sin(T * 3 + i * 5) * (0.4 + u), z = -d * 0.12 + 0.03 * (i % 3); quad(x - r, x + r, y0 + 0.05 + u * 0.96 - r, y0 + 0.05 + u * 0.96 + r, z); const e = r * 0.35; quad(x - e * 1.6, x + e * 0.4, y0 + 0.05 + u * 0.96, y0 + 0.05 + u * 0.96 + e * 2, z + 0.002); }
      for (let i = 0; i < NF; i++) { const q = t.feed > 0 ? FEED - t.feed - h2(i, 11) * 1.4 : -1, life = 3.2 + 1.6 * h2(i, 12), r = q > 0 && q < life ? 0.006 + 0.004 * h2(i, 13) : 0, y = y1 - 0.03 - Math.max(0, q) * (0.05 + 0.05 * h2(i, 14)); quad((h2(i, 15) - 0.5) * w * 0.7 + 0.02 * Math.sin(q * 3 + i) - r, (h2(i, 15) - 0.5) * w * 0.7 + 0.02 * Math.sin(q * 3 + i) + r, y - r * 0.7, y + r * 0.7, (h2(i, 16) - 0.4) * d * 0.5); }
      geo.attributes.position.needsUpdate = true;
    } };
  }

  // ---------- שוחים: אליפסה ארוכה עם פנייה בקצוות, כל דג בגובה ובקצב שלו; כשיש אוכל כולם עולים ----------
  function swim(t, dt) {
    const [y0, y1] = t.p.tank, H = y1 - y0, eat = t.feed > 0.6 && t.feed < FEED - 0.5, hungry = day() - of(t.u).fed > 1 ? 0.75 : 1;
    const star = on === t && sel >= 0 ? of(t.u).L[sel] : null; // הדג שמכירים בא אל הזכוכית, והאחרים נותנים לו מקום
    for (let i = 0; i < t.F.length; i++) for (let j = 0; j < i; j++) { // לא נוגעים: מי שמתקרב עולה או יורד קצת
      const a = t.F[i], b = t.F[j]; if (a.hd == null || b.hd == null) continue; const need = Math.max(a.m.girth.up, a.m.girth.down) + Math.max(b.m.girth.up, b.m.girth.down) + 0.03, side = (a.len + b.len) * 0.52, dx = Math.abs(a.x - b.x), dy = a.y - b.y, dz = Math.abs(a.z - b.z); if (dx > side || Math.abs(dy) > need || dz > (a.len + b.len) * 0.3 + 0.06) continue; const s = (dy === 0 ? (i % 2 ? 1 : -1) : Math.sign(dy)) * (1 - Math.abs(dy) / need) * dt * 0.5, w = b.len / (a.len + b.len); a.oy = (a.oy || 0) + s * w; b.oy = (b.oy || 0) - s * (1 - w);
    }
    for (const f of t.F) {
      f.oy = (f.oy || 0) * (1 - Math.min(1, dt * 0.12)); f.st = (f.st || 0) + ((star ? (f.r === star ? 1 : -1) : 0) - (f.st || 0)) * Math.min(1, dt * 1.6); f.go += ((eat ? 1 : 0) - f.go) * Math.min(1, dt * (0.8 + f.q)); const hh = f.m.girth, up = Math.max(hh.up, 0.02), dn = Math.max(hh.down, 0.02), ax = Math.max(0.1, t.p.w / 2 - 0.11 - f.len * 0.5), az = Math.max(0.03, t.p.d / 2 - 0.1 - Math.max(hh.side, f.len * 0.16)), flat = f.r.id === 'FS-SE-13';
      const sp = (0.13 + 0.12 * f.k) * (f.len < 0.3 ? 1.35 : 1) * hungry * (1 + 1.3 * f.go); if (!flat) f.a += (sp / Math.max(0.3, ax)) * dt * f.dir * 1.9;
      let y; const x = flat ? (f.q - 0.5) * ax * 1.4 : Math.cos(f.a) * ax * (0.82 + 0.18 * f.q) * (1 - 0.35 * f.go), z0 = flat ? az * 0.4 : Math.sin(f.a) * az * 0.8, z = f.st > 0 ? z0 + (az * 0.9 - z0) * f.st : z0 - (z0 * 0.6 + az * 0.4) * -f.st, lo = y0 + 0.12 + dn, hi = y1 - 0.05 - up; y = flat ? y0 + 0.085 : lo + Math.max(0, hi - lo) * cl(0.08 + 0.84 * f.k + (0.94 - f.k) * 0.86 * f.go, 0, 1) + 0.025 * Math.sin(time * 0.6 + f.q * 9) + f.oy;
      if (!flat) { if (y < lo) { f.oy += lo - y; y = lo; } else if (y > hi) { f.oy += hi - y; y = Math.max(lo, hi); } }
      const vx = -Math.sin(f.a) * f.dir * ax, vz = Math.cos(f.a) * f.dir * az, want = flat ? f.q * 6 : Math.atan2(vx, -vz * 1.3); f.hd = f.hd == null ? want : f.hd + wrap(want - f.hd) * Math.min(1, dt * 3.2); const turn = cl(wrap(want - f.hd), -1, 1), vy = (y - f.y) / Math.max(dt, 1e-3);
      f.x = x; f.y = y; f.z = z; f.m.group.position.set(x, y, z); f.m.group.rotation.set(cl(vy * 1.2, -0.3, 0.3), -f.hd, 0, 'YXZ'); f.m.swim(time, flat ? 0.05 : 0.22 + sp * 1.5, turn * 0.6);
    }
  }

  // ---------- מקרוב ----------
  const onKey = (e) => { if (e.ctrlKey || e.metaKey || e.altKey || call('ui', 'isOpen')) return; if (e.code === 'Space' || e.code === 'KeyX' || e.code === 'Delete') { if (!e.repeat) keys.push(e.code); e.preventDefault(); e.stopImmediatePropagation(); } };
  const can = (t) => creel().filter((r) => fits(t.p, r)), room = (t) => t.p.cap - of(t.u).L.length;
  function look(a) {
    const t = tanks.filter((q) => q.f === a.f).sort((p, q) => Math.hypot(p.x - a.cx, p.z - a.cz) - Math.hypot(q.x - a.cx, q.z - a.cz))[0]; if (!t) return false;
    on = t; fresh = 2; sel = -1; cam = null; told = ''; keys = []; if (env.hide) env.hide(true); window.addEventListener('keydown', onKey, true); sfx('click', 0.35); if (!of(t.u).L.length && can(t).length) add(); return true;
  }
  function shut() { if (!on) return; on = null; cam = null; told = ''; window.removeEventListener('keydown', onKey, true); if (env && env.hide) env.hide(false); call('render', 'setCameraOverride', null); hint(null); }
  function tell(t) {
    const L = of(t.u).L, r = L[sel], ate = of(t.u).fed === day(), n = can(t).length, put = room(t) > 0 && n ? `רווח — להכניס דג (${n} בצידנית)` : '';
    const text = r ? `${r.nick} · ${r.name}, ${kg(r.kg)}` : L.length ? (ate ? 'הדגים אכלו היום' : 'להאכיל את הדגים') : 'המכל מחכה לדג הראשון';
    const sub = r ? [`${Math.round(r.len)} ס״מ`, r.day ? `נתפס ביום ${r.day}` : '', 'F — אוכל', 'X — לצידנית', 'E — לצאת'].filter(Boolean).join(' · ') : [L.length ? 'חצים — להכיר דג' : n ? '' : creel().length ? 'הדגים שבצידנית גדולים מדי למכל הזה' : 'דגים ששמרת בצידנית יכולים לגור כאן', put, 'E — לצאת'].filter(Boolean).join(' · ');
    const k = text + sub; if (k === told) return; told = k; hint({ keys: [L.length ? 'F' : n ? 'רווח' : 'E'], text, sub });
  }
  function feed(t = on) {
    const T = of(t.u); if (!T.L.length || t.feed > 0) return false; t.feed = FEED; sfx('place', 0.3); told = ''; if (T.fed === day()) return true; const gap = T.fed ? day() - T.fed : 0; T.fed = day(); let up = null;
    for (const r of T.L) { const k = Math.min(r.kg0 * MAX_GROW, r.kg * (1 + DAY_GROW)); if (k > r.kg + 1e-6) { r.len *= Math.cbrt(k / r.kg); r.kg = k; if (!up || r.kg > up.kg) up = r; } }
    ctx.emit('home:fishfed', { n: T.L.length }); say(gap > 2 ? 'הם היו רעבים. תודה שחזרת!' : up ? `אוכלים! ${up.nick} כבר ${kg(up.kg)}` : 'אוכלים!', 'home', 2800); return true;
  }
  const art = (id) => ({ draw(c) { const g = c.getContext('2d'), w = c.width, h = c.height, s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#7fd6e2'); s.addColorStop(0.55, '#2f8fb0'); s.addColorStop(1, '#12506e'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 4; i++) { const x = w * (0.12 + i * 0.24); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w * 0.09, 0); g.lineTo(x - w * 0.02, h); g.lineTo(x - w * 0.16, h); g.fill(); } g.fillStyle = '#d9bf86'; g.beginPath(); g.ellipse(w / 2, h * 1.04, w * 0.7, h * 0.16, 0, 0, 7); g.fill(); art2(g, id, w, h); } });
  const art2 = (g, id, w, h) => Promise.all([spec || (spec = ctx.data.json('fishing/life.json').then((j) => new Map(j.species.map((s) => [s.id, s])))), import('../../fishing/life/draw.js')]).then(([S, m]) => { const s = S.get(id); if (s) m.drawFish(g, s, w / 2, h * 0.48, Math.min(w * 0.76, (h * 0.62) / Math.max(0.2, s.girth)), {}); }).catch(() => {});
  function add(t = on) { // הצידנית במסך גדול
    if (!t) return; const L = can(t).sort((a, b) => b.kg - a.kg), big = creel().filter((r) => !fits(t.p, r)), n = room(t); told = '';
    if (n <= 0) { say('המכל מלא. X מחזיר דג לצידנית', 'home', 2600); return; } if (!L.length) { say(big.length ? 'הדגים שבצידנית גדולים מדי למכל הזה' : 'הצידנית ריקה. דג שתופסים ושומרים יכול לגור כאן', 'home', 3400); return; }
    const cards = L.slice(0, 40).map((r) => ({ item: { name: r.name, note: `${Math.round(r.len)} ס״מ · ${kg(r.kg)}`, say: r.day ? `נתפס ביום ${r.day}.` : '', verb: 'להכניס למים', art: art(r.id) }, run: () => { picking = false; move(t, [r]); } }));
    if (L.length > 1 && n > 1) cards.unshift({ item: { name: L.length <= n ? 'את כולם' : `את ${n} הגדולים`, note: `${Math.min(n, L.length)} דגים`, verb: 'להכניס למים', art: art(L[0].id) }, run: () => { picking = false; move(t, L.slice(0, n)); } });
    picking = true; hint(null); open('איזה דג עובר לגור בבית?', cards, 'full', () => { picking = false; });
  }
  function move(t, L) {
    let k = 0; for (const r of L.slice().sort((a, b) => b.i - a.i)) { const q = call('fishing', 'pick', r.i); if (!q) continue; const used = new Set(Object.values(data).flatMap((T) => T.L.map((x) => x.nick))), free = NICK.filter((x) => !used.has(x)); of(t.u).L.push({ ...q, kg0: q.kg, nick: free.length ? free[(nick++ * 7) % free.length] : NICK[nick++ % NICK.length] }); k++; }
    if (!k) return; const T = of(t.u); stockUp(t); if (on === t) sel = k === 1 ? T.L.length - 1 : -1; told = ''; sfx('splash', 0.5); const r = T.L[T.L.length - 1]; say(k === 1 ? `${r.nick} שוחה בבית` : `${k} דגים שוחים בבית`, 'home', 2600); ctx.emit('home:fish', { n: T.L.length, id: r.id });
  }
  function out(t, i) { const T = of(t.u), r = T.L[i]; if (!r) return; const { nick: n, kg0, ...row } = r; if (!call('fishing', 'keep', row)) { say('הצידנית מלאה', 'home', 2200); return; } void kg0; T.L.splice(i, 1); stockUp(t); sel = -1; told = ''; sfx('splash', 0.4); say(`${n} חזר לצידנית`, 'home', 2200); }

  const api = {
    enter(i, w, e) { I = i; W = w; env = e; if (on) { const u = on.u; on = null; hint(null); void u; } build().catch((x) => ctx.warn('אקווריום: ' + (x && x.message))); },
    leave() { shut(); seq++; clear(); I = W = env = null; },
    get on() { return !!on; }, look, feed, add, get tanks() { return tanks; },
    /** שורת ההסבר ליד המכל */
    label: (a) => { const t = tanks.find((q) => q.f === a.f && Math.hypot(q.x - a.cx, q.z - a.cz) < 0.5), T = t && of(t.u); if (!T) return null; const n = T.L.length, c = can(t).length; return n ? { text: T.fed === day() ? 'האקווריום שלך' : 'להאכיל את הדגים', sub: `${n === 1 ? 'דג אחד' : n + ' דגים'}${c && room(t) > 0 ? ` · ${c} מחכים בצידנית` : ''}` } : { text: 'האקווריום שלך', sub: c ? `${c === 1 ? 'דג אחד מחכה' : c + ' דגים מחכים'} בצידנית` : 'מחכה לדג הראשון' }; },
    step(dt, input) {
      if (!on || !W) return; W.st.speed = 0; const ks = keys; keys = []; if (picking || call('ui', 'isOpen')) return; if (fresh > 0) { fresh--; return; } const t = on, L = of(t.u).L;
      if (input.pressed('use') || input.pressed('pause')) { input.consume && input.consume('use'); shut(); return; }
      const d = (input.pressed('right') ? 1 : 0) - (input.pressed('left') ? 1 : 0); if (d && L.length) { sel = sel < 0 ? (d > 0 ? 0 : L.length - 1) : (sel + d + L.length + 1) % (L.length + 1); if (sel === L.length) sel = -1; sfx('click', 0.3); } if (input.pressed('up') || input.pressed('down')) sel = -1;
      if (ks.includes('Space')) { add(); return; } if (sel >= 0 && (ks.includes('KeyX') || ks.includes('Delete'))) out(t, sel); if (input.pressed('action')) { if (L.length) feed(t); else add(); if (picking) return; } tell(t);
    },
    frame(dt) {
      if (!I || !tanks.length) return; dt = Math.min(dt, 0.1); time += dt; const st = W.st;
      for (const t of tanks) { t.g.visible = t.f === st.f || !!st.climb; if (!t.g.visible) continue; if (t.feed > 0) t.feed = Math.max(0, t.feed - dt); swim(t, dt); t.fx.step(time); }
      if (F3 && F3.frame) F3.frame(dt, time); if (!on) return;
      const t = on, [y0, y1] = t.p.tank, f = sel >= 0 ? t.F.find((q) => q.r === of(t.u).L[sel]) : null, R = I.plan[t.f].rooms[t.room], v = t.face === 'S' || t.face === 'N', deep = (v ? R.y1 - R.y0 : R.x1 - R.x0) - t.p.d - 0.45, wide = (t.p.w / 2 + 0.12) / 0.66, dd = Math.min(wide, Math.max(0.9, deep)), fov = dd < wide ? Math.min(62, 2 * Math.atan(Math.tan(0.358) * wide / dd) * 57.3) : 41, my = (y0 + y1) / 2;
      const q = f ? [f.x * 0.7, Math.max(my + (f.y - my) * 0.6, y0 + 0.3), t.p.d / 2 + Math.min(dd, 0.42 + f.len * 1.15), f.x, Math.max(f.y - 0.02, y0 + 0.2), f.z, 40] : [0.0, my + 0.1, t.p.d / 2 + dd, 0, my + 0.02, 0, fov], s = cam ? 1 - Math.exp(-dt * 4.5) : 1; cam = cam || q.slice(); for (let i = 0; i < 7; i++) cam[i] += (q[i] - cam[i]) * s;
      const c = Math.cos(t.yaw), n = Math.sin(t.yaw), P = (x, y, z) => { const lx = t.x + c * x + n * z, lz = t.z - n * x + c * z, o = env.toW(lx, lz); return [o.x, env.Y0 + t.y + y, o.z]; }, a = P(cam[0], cam[1], cam[2]), b = P(cam[3], cam[4], cam[5]); call('render', 'setCameraOverride', { x: a[0], y: a[1], z: a[2], lx: b[0], ly: b[1], lz: b[2], fov: cam[6] });
    },
    save: () => JSON.parse(JSON.stringify(data)),
    load(s) {
      data = {}; for (const [u, T] of Object.entries(s && typeof s === 'object' ? s : {})) if (T && Array.isArray(T.L)) data[u] = { L: T.L.filter((r) => r && typeof r.id === 'string' && r.len > 0 && r.kg > 0).slice(0, 24).map((r) => ({ ...r, kg0: r.kg0 > 0 ? r.kg0 : r.kg, nick: String(r.nick || NICK[0]), name: String(r.name || 'דג') })), fed: Number(T.fed) || 0 }; nick = Object.values(data).reduce((n, T) => n + T.L.length, 0);
    },
    info: () => ({ on: on && on.u, sel, picking, tanks: tanks.map((t) => ({ u: t.u, f: t.f, feed: t.feed, fish: t.F.map((f) => ({ id: f.r.id, nick: f.r.nick, x: f.x, y: f.y, z: f.z, len: f.len })) })), data: JSON.parse(JSON.stringify(data)) }),
  };
  return api;
}
