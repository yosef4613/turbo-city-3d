// "סוד המבצר" · הארמון: שלושת האגנים, 13 שולחן החותמות, והסיום: המים חוזרים, האש נדלקת, ורואים את זה מהעיר.
import { FORT, fortW, RIM, STORES, KEEP, HOUSE, CISTERN, GATE } from '../../../shared/fortress.js';
import { SIG, SEALS, OUTLET, NEED, sealsOk, KEY, Y } from './data.js';
import { MID, LOW, PASS } from './layout.js';
import { PAL, sig, slab, text } from './kit.js';
import { sealId } from './top.js';
import { createFlow } from './flow.js';
import { esc } from './engine.js';

export const ITEMS = {}, SAFE = { a: 70, b: -4, y: MID, d: [1, 0.4] };
const PRIZE = 4000, AGAIN = 600, T = { a: 75.5, b: 0 }, ELK = 'fort_elkana';
const st = (G) => { const s = G.ls('seals', { seat: [], to: {} }); while (s.seat.length < 6) s.seat.push(null); return s; }, have = (G) => SEALS.filter((q) => G.has(sealId(q.s)));
export const PUZ = {
  seals: { id: 'seals', zone: 3, at: [75.5, 0], open: (G) => G.solved('flow'), title: 'שולחן החותמות', next: () => 'שש חותמות, ודגם של המבצר באולם העמודים העגול. כל חותם יושב במקומו, ומצביע אל הבא שהמים עוברים בו', keep: true,
    hints: ['איפה מצאת כל חותם? שם הוא יושב בדגם. הפנקס זוכר.', 'קרא את המשפטים שעל החותמות, וסדר אותן מהגבוה לנמוך. הסולם ראשון, הגלגל אחרון לפני המפתח. החץ של כל אחד הולך אל הבא אחריו.', 'סולם אל פטיש, פטיש אל כד, כד אל קשת, קשת אל דלי, דלי אל גלגל, וגלגל אל המפתח.'], async after(G) { G.close(); await finale(G); } },
};
const BAS = [{ k: 'A', a: 80.6, b: -8.5, y: MID, n: 'אולם העמודים', d: [0, 1] }, { k: 'B', a: 95.6, b: -8.6, y: LOW, n: 'החצר התחתונה', d: [0, 1] }, { k: 'C', a: 102.6, b: 3.4, y: LOW, n: 'הצוק', d: [-1, 0] }];
export function spots(R) {
  void R; return [
    ...BAS.map((q) => ({ id: 'basin' + q.k, a: q.a + q.d[0] * 1.25, b: q.b + q.d[1] * 1.25, y: q.y, r: 1.5, text: 'להסתכל על האגן', when: (G) => G.solved('gate') && !G.solved('flow'), run(G) { G.S.seen['basin' + q.k] = 1; G.note(`אגן "${q.n}": חרוטים בו ${NEED[q.k]} קווים.`); G.say(`על האגן כתוב "${q.n}", ומתחת חרוטים ${NEED[q.k]} קווים.`); } })),
    { id: 'seals', a: T.a, b: 1.8, y: MID, r: 1.8, text: 'להניח את החותמות', sub: (G) => `${have(G).length} מתוך 6 בתיק`, when: (G) => G.solved('flow') && !G.solved('seals'), run: sealsWin },
    { id: 'sealsLook', a: T.a, b: 1.8, y: MID, r: 1.8, text: 'להסתכל על השולחן', when: (G) => G.solved('gate') && !G.solved('flow'), run: (G) => G.say('דגם של המבצר מאבן, ובו שישה שקעים עגולים. בקצה חרוט מפתח. צריך קודם מים שיזרמו לכאן.', 'יוסף') },
  ];
}
// ---------- 13. השולחן ----------
const A0 = -80, A1 = 106, BH = 48, px = (a) => (a - A0) / (A1 - A0), pz = (b) => (b + BH) / (2 * BH);
function modelDraw(g, w, q, G) {
  const X = (a) => px(a) * w, Z = (b) => pz(b) * q, s = st(G), S = w / (A1 - A0); slab(g, w, q, '#cfa470', '#7a4a24'); g.fillStyle = '#e6cb98'; g.strokeStyle = '#7a4a24'; g.lineWidth = 4; g.beginPath(); RIM.forEach((p, i) => (i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1])))); g.closePath(); g.fill(); g.stroke();
  const box = (a0, b0, a1, b1, c) => { g.fillStyle = c; g.fillRect(X(a0), Z(b0), (a1 - a0) * S, (b1 - b0) * S); g.strokeRect(X(a0), Z(b0), (a1 - a0) * S, (b1 - b0) * S); }; g.lineWidth = 2.5; const D = STORES; for (let i = 0; i < 8; i++) for (const [x, y] of [[D.b0, D.bm0], [D.bm1, D.b1]]) box(D.a0 + i * 4.75, x, D.a0 + (i + 1) * 4.75, y, '#d9b27a'); box(KEEP.a - 5, KEEP.b - 5, KEEP.a + 5, KEEP.b + 5, '#b98a55'); box(HOUSE.a0, HOUSE.b0, HOUSE.a1, HOUSE.b1, '#d9b27a'); box(CISTERN.a0, CISTERN.b0, CISTERN.a1, CISTERN.b1, '#7fb0ae'); box(GATE.a - 6, GATE.b, GATE.a - 2, GATE.b + 6, '#b98a55'); box(GATE.a + 2, GATE.b, GATE.a + 6, GATE.b + 6, '#b98a55'); g.setLineDash([9, 7]); box(29, -33, 41, -13, 'rgba(110,70,35,.25)'); g.setLineDash([]); box(34, -12, 48, 12, '#d9b27a'); for (const [a, r] of [[50, 12], [75.5, 8], [96, 10]]) { g.fillStyle = '#dfc08c'; g.beginPath(); g.arc(X(a), Z(0), r * S, 0, 7); g.fill(); g.stroke(); }
  const P = (i) => (i === 6 ? OUTLET.at : SEALS[i].at), xy = (i) => [X(P(i)[0]), Z(P(i)[1])], r = w * 0.031; for (let i = 0; i < 7; i++) { const [x, y] = xy(i); g.fillStyle = i === 6 ? '#2f7a80' : '#4a2c14'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (i === 6) sig(g, KEY, x, y, r * 1.3, '#ffe9b8', 10); else if (s.seat[i] != null) { g.fillStyle = '#e0ad58'; g.beginPath(); g.arc(x, y, r * 0.93, 0, 7); g.fill(); sig(g, s.seat[i], x, y, r * 1.25, '#3a2413', 11); } }
  for (let i = 0; i < 6; i++) { const m = s.seat[i], to = m == null ? null : s.to[m]; if (to == null) continue; const j = to === KEY ? 6 : s.seat.indexOf(to); if (j < 0) continue; const [x, y] = xy(i), [u, v] = xy(j), l = Math.hypot(u - x, v - y), c = (u - x) / l, k = (v - y) / l; g.strokeStyle = g.fillStyle = '#1f7f86'; g.lineWidth = w * 0.007; g.beginPath(); g.moveTo(x + c * r, y + k * r); g.lineTo(u - c * r * 1.6, v - k * r * 1.6); g.stroke(); g.beginPath(); g.moveTo(u - c * r * 1.05, v - k * r * 1.05); g.lineTo(u - c * r * 1.9 - k * r * 0.45, v - k * r * 1.9 + c * r * 0.45); g.lineTo(u - c * r * 1.9 + k * r * 0.45, v - k * r * 1.9 - c * r * 0.45); g.fill(); }
}
function sealsWin(G) {
  const s = st(G), miss = SEALS.filter((q) => !G.has(sealId(q.s))); if (miss.length) { G.say(`חסרות לי ${miss.length === 1 ? 'חותם אחד' : miss.length + ' חותמות'}. ${G.S.mode === 'hard' ? 'שווה לחזור אל: ' + miss.map((q) => q.place).join(', ') + '.' : ''}`, 'יוסף'); return; }
  let chip = -1, from = -1; G.openPuzzle('seals', (el, M) => {
    const w = Math.min(820, innerWidth - 110), H = Math.round((w * 2 * BH) / (A1 - A0)); el.innerHTML = `<p>בוחרים חותם ומניחים בשקע. אחר כך F על חותם שמונח, ואז על המקום הבא: כך מכוונים את החץ.</p><div data-m style="position:relative;width:${w}px;height:${H}px;margin:auto;direction:ltr"><canvas width="${w * 2}" height="${H * 2}" style="width:100%;height:100%;border-radius:8px"></canvas></div><div data-c></div>`; const box = el.querySelector('[data-m]'), bar = el.querySelector('[data-c]'), g = box.firstChild.getContext('2d');
    for (let i = 0; i < 7; i++) { const P = i === 6 ? OUTLET.at : SEALS[i].at, b = document.createElement('button'); b.type = 'button'; b.dataset.k = i; b.setAttribute('aria-label', i === 6 ? 'המפתח' : 'שקע'); b.style.cssText = `position:absolute;left:${px(P[0]) * w - 26}px;top:${pz(P[1]) * H - 26}px;width:52px;height:52px;padding:0;border-radius:50%;background:transparent;border-color:transparent`; box.append(b); }
    const draw = M.redraw = () => { modelDraw(g, w * 2, H * 2, G); [...box.querySelectorAll('button')].forEach((b, i) => { b.style.borderColor = from === i ? '#5fd0c8' : 'transparent'; }); bar.innerHTML = `<div class="row" style="justify-content:center;gap:8px;margin:8px 0">${SEALS.map((q) => `<button type="button" data-s="${q.s}" class="${chip === q.s ? 'on' : ''}" style="padding:7px 13px${s.seat.includes(q.s) ? ';opacity:.6' : ''}">${SIG[q.s].n}</button>`).join('')}<button type="button" class="gold" data-go>לסובב את המפתח</button></div><p class="muted" style="text-align:center;min-height:28px">${chip >= 0 ? `על החותם כתוב: "${esc(SEALS.find((q) => q.s === chip).t)}"` : from >= 0 && s.seat[from] != null ? `${SIG[s.seat[from]].n} מצביע אל…` : ''}</p>`; }; draw();
    const on = (e) => { const b = e.target.closest('button'); if (!b || G.solved('seals')) return; const d = b.dataset; if (d.s != null) { chip = chip === +d.s ? -1 : +d.s; from = -1; } else if (d.k != null) { const i = +d.k; if (chip >= 0) { if (i === 6) { G.wrong('המפתח חרוט באבן. הוא לא זז.'); return; } const was = s.seat.indexOf(chip), old = s.seat[i]; if (was >= 0) s.seat[was] = old === chip ? null : old; s.seat[i] = was === i ? null : chip; chip = -1; G.sfx('lever'); } else if (from >= 0 && from !== i) { const t = i === 6 ? KEY : s.seat[i]; if (t == null) { G.wrong('אין שם חותם.'); return; } s.to[s.seat[from]] = t; from = -1; G.sfx('click'); } else if (from === i) from = -1; else if (i !== 6 && s.seat[i] != null) from = i; } else if (d.go != null) { if (sealsOk(s.seat, s.to)) G.solve('seals'); else { const n = SEALS.filter((q, i) => s.seat[i] === q.s).length; G.wrong(n < 6 ? (G.S.mode === 'hard' ? `המפתח נעצר. ${n} מתוך 6 חותמות במקום שבו נמצאו.` : 'המפתח נעצר.') : 'כל החותמות במקום, אבל המים לא עוברים בדרך הזאת.'); } return; } G.save(); G.sync(); draw(); };
    el.addEventListener('click', on); return () => el.removeEventListener('click', on);
  });
}

// ---------- מה שרואים ----------
export function build(R, K) {
  const G = R.G, h = G.h, W = PAL, o = K.out(0.34); void PASS;
  o.at2(T.a, T.b, MID, [0, 1]); o.box(0, 0, 0, 1.5, 0.78, 0.8, W.stone).box(0, 0.78, 0, 3.7, 0.14, 2.0, W.stoneL); h.model = K.board(T.a, MID + 0.935, T.b, [0, 1], 3.5, 3.5 * (2 * BH) / (A1 - A0), 1024, (g, w, q) => modelDraw(g, w, q, G), { flat: true });
  for (const s of [-1, 1]) o.lantern(s * 1.7, 0.92, -0.85); K.halo([[T.a + 1.7, MID + 1.1, T.b - 0.85, 2.4], [T.a - 1.7, MID + 1.1, T.b - 0.85, 2.4]]);
  for (const q of BAS) { o.at2(q.a, q.b, q.y, q.d); o.box(0, 0, 0, 1.7, 0.62, 0.9, W.stone).box(0, 0.62, 0, 1.9, 0.12, 1.1, W.stoneL).box(0, 0.68, 0, 1.4, 0.08, 0.7, '#4a3a28').box(0, 0.7, 0.62, 1.7, 1.1, 0.16, W.stoneL); K.board(q.a - q.d[0] * 0.53, q.y + 1.3, q.b - q.d[1] * 0.53, q.d, 1.5, 0.92, 300, (g, w, u) => { slab(g, w, u); text(g, q.n, w / 2, 46, 40); const n = NEED[q.k]; g.fillStyle = '#8a2a18'; for (let i = 0; i < n; i++) g.fillRect(w / 2 + (i - (n - 1) / 2) * 28 - 6, 86, 12, 64); }); K.halo([[q.a + q.d[0] * 0.7, q.y + 1.9, q.b + q.d[1] * 0.7, 2.2]]); }
  o.at2(66.3, -4, MID, [1, 0]); o.box(0, 0, 0, 1.7, 2.5, 0.05, ['#040302', 0]); for (const s of [-1, 1]) o.box(s * 1.0, 0, 0, 0.34, 2.65, 0.3, W.stoneL); o.box(0, 2.5, 0, 2.4, 0.36, 0.34, W.stoneL); h.palSlab = K.mv(66.42, MID, -4, [1, 0], (p) => { p.box(0, 0, 0, 1.7, 2.5, 0.08, '#d9b98a'); p.box(0, 0.6, -0.05, 1.5, 1.7, 0.03, W.red); }, 0.4); h.palB = K.board(66.52, MID + 1.45, -4, [1, 0], 0.8, 0.8, 128, (g, w) => sig(g, KEY, w / 2, w / 2, w * 0.9, '#ffe9b8', 9), { clear: true });
  o.done('palace'); h.flow = null; let mk = '', sl = 0;
  return {
    sync() { const s = st(G), k = s.seat.join() + JSON.stringify(s.to); if (k !== mk) { mk = k; h.model.redraw(); } },
    snap() { sl = G.solved('gears') ? 1 : 0; },
    step(_, dt) { sl += ((G.solved('gears') ? 1 : 0) - sl) * Math.min(1, dt * 1.2); h.palSlab.visible = h.palB.visible = sl < 0.95; K.place(h.palSlab, 66.42, MID - sl * 2.6, -4); K.place(h.palB, 66.52, MID + 1.45 - sl * 2.6, -4); if (h.flow) h.flow.step(dt); },
    dispose() { if (h.flow) h.flow.dispose(); try { R.ctx.api('npc').despawn(ELK + '_end'); } catch { /* */ } },
  };
}

// ---------- הסיום ----------
async function finale(G) {
  const R = G.R, h = G.h, { call, ctx, mem, wait } = R, S = G.S, alive = () => !G.dead; G.shown = false; G.ui.hud(''); call('ui', 'showObjective', ''); h.flow = createFlow({ env: R.env, kit: R.kit, k0: 0 });
  await R.cine('finale', async (play) => {
    const c = (a, b, y, l, fov = 50) => ({ a, b, y, fov, l: { a: l[0], b: l[1], y: l[2] } }), fade = async (t, x = '') => { G.ui.shade(true, x); await wait(t); }, N = () => { try { return ctx.api('npc'); } catch { return null; } };
    R.put({ a: 68.2, b: 4.4, y: MID, d: [-0.4, 1] }); G.sfx('lever'); play((t) => c(70.7 + t * 0.05, 2.9, MID + 2.1, [66.9 + t * 0.25, 7.4, MID + 1.0], 66)); h.flow.set(1); await wait(700); G.sfx('valve'); await wait(3600); if (!alive()) return; // המים פורצים מהקיר
    play((t) => c(98.5 - t * 0.2, -4.5, LOW + 3.2 + t * 0.25, [88.6, 7.5, LOW + 5.2], 60)); G.sfx('splash'); await wait(4200); if (!alive()) return; // אל החצר
    h.flow.set(1, true); for (const f of h.flames) f.set(2.3); G.sfx('ignite'); play((t) => c(172 - t * 2.4, 62 - t * 1.2, Y - 30 + t * 1.6, [84, 4, Y - 26 + t * 0.7], 44)); await wait(6200); if (!alive()) return; // מהאוויר: המפל, והחומה דולקת
    await fade(420); const f = fortW(90, 4), e = (t) => { const k = Math.min(1, t / 5.5), u = k * k * (3 - 2 * k); return 40 * (4.6 / 40) ** u; }; play((t) => ({ x: 1868, y: 176, z: 1796, lx: f[0], ly: Y - 24, lz: f[1], fov: e(t) })); await wait(500); G.ui.shade(false); await wait(1200); G.say('יש אור במבצר! ותראה, יורד שם מפל!', 'בכיכר העיר'); await wait(6400); if (!alive()) return; // מהעיר: מתקרבים לאט אל ההר
    await fade(500); const n = N(), p = fortW(73.4, 3.4), y = fortW(72.2, 2.0); if (n) { try { const F = (d) => R.kit.yawOf(d); n.spawn(ELK + '_end', { x: p[0], z: p[1], y: MID, heading: F([-0.8, -1]), state: 'stand', look: ELK_LOOK }); } catch { /* */ } } call('player', 'teleport', y[0], y[1], R.kit.yawOf([0.8, 1]), MID); play((t) => c(69.9 + t * 0.03, -0.6, MID + 1.95, [73.2, 3.6, MID + 1.3], 50)); await wait(400); G.ui.shade(false);
    for (const id of ['fort.end.1', 'fort.end.2', 'fort.end.3', 'fort.end.4']) { if (!alive()) return; await R.line(id); }
  });
  if (!alive()) return; const sec = Math.round(S.t), first = !mem.wins, stars = G.stars(), pay = first ? PRIZE : AGAIN, crown = S.mode === 'vhard' && !S.eased, master = S.marks.length === 7 && !S.third; S.done = true; mem.wins = (mem.wins || 0) + 1; if (crown) mem.crown = 1; const b = mem.best; if (!b || stars > b.stars || (stars === b.stars && sec < b.t)) mem.best = { t: sec, stars, mode: S.mode };
  call('economy', 'add', pay, 'escape:fort'); call('goals', 'bump', 'fortSecret', 1); if (master && !mem.master) { mem.master = 1; call('goals', 'bump', 'fortMaster', 1); } ctx.emit('escape:done', { room: 'fort', stars, t: sec }); R.host.save();
  const star = (on) => `<svg viewBox="0 0 20 20" width="62" aria-hidden="true"><path d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.8l-5.2 2.8 1-5.8L1.5 7.7l5.9-.8z" fill="${on ? '#ffcf4a' : 'none'}" stroke="#ffcf4a" stroke-width="1.2"/></svg>`;
  await G.dialog(`<div style="text-align:center">${[1, 2, 3].map((k) => star(stars >= k)).join('')}${crown ? '<p style="font-size:20px;color:#7fe0d8;font-weight:800">רמה קשה מאוד, בלי אף רמז</p>' : ''}<p style="font-size:22px">המים חזרו לארמון. מהלילה הם זורמים כאן תמיד, בכל ביקור.</p><div class="row" style="justify-content:center;gap:34px"><span>זמן <b>${esc(G.fmt(sec))}</b></span><span>סימנים <b>${S.marks.length}/7</b></span><span>רמזים <b>${Object.values(S.hint).reduce((x, v) => x + v, 0)}</b></span><span>פרס <b>₪${pay.toLocaleString('he-IL')}</b></span></div>${first ? '<p>גביע "סוד המבצר" מחכה על המדף בבית.</p>' : ''}${master ? '<p>וגם "ראש הבנאים": כל שבעת הסימנים, בלי אף רמז שלישי.</p>' : S.marks.length < 7 ? `<p class="muted">נשארו ${7 - S.marks.length} סימני בנאים חרוטים בקירות. אפשר לשחק שוב.</p>` : ''}</div><div class="row" style="justify-content:center"><button type="button" class="gold" data-v="ok">לחזור אל העיר</button></div>`, { title: 'המבצר נפתח!', id: 'end' });
  R.end('done');
}
const ELK_LOOK = { id: ELK + '_end', name: 'ד"ר אלקנה', age: 58, height: 1.74, build: { width: 1.03, belly: 0.3, shoulders: 1 }, skin: '#d2a07c', hair: { style: 'receding', color: '#b9b6b0' }, beard: { style: 'full', color: '#c4c1bb' }, glasses: { style: 'round', color: '#5a4a2a' }, face: { jaw: 1, nose: 'round', cheeks: 0.5, wrinkles: 0.6 }, outfit: { top: 'shirt', shirt: '#d9c79c', main: '#d9c79c', trousers: '#6b5b43', trim: '#6b5b43', shoes: '#4a3320' }, accessories: ['kippah'], anim: { posture: 0.2, energy: 0.6, gesture: 'lively' } };
void FORT;
