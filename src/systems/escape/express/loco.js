// אקספרס חצות — קרון 5, הקטר: החידות, החפצים ומה שקורה כשנוגעים בכל דבר. בלי ציור של הקרון עצמו: הוא תלת־ממדי (build.js), והנקודות בו נקראות לפי שמות ה-hs שכאן.
export default (G) => {
const esc = G.esc;

/* =====================================================================
   לוגיקה (נבדקת ב-node דרך def._test)
   ===================================================================== */

/* --- מדי הלחץ: 3 מדים, 3 שסתומים, לכל שסתום 4 עמדות. כל שסתום מזיז שני מדים. --- */
const GA = { start: [2, 3, 1], target: [7, 6, 5], valves: [[0, 1], [1, 2], [0, 2]], names: ['א׳', 'ב׳', 'ג׳'] };
const gaugeVals = pos => GA.start.map((s, i) => s + GA.valves.reduce((a, v, k) => a + (v.includes(i) ? pos[k] : 0), 0));
const gaugeHits = (vals, tol) => vals.map((v, i) => Math.abs(v - GA.target[i]) <= tol);

/* --- מפת המסילה --- */
const N_ = 1, E_ = 2, S_ = 4, W_ = 8;
const DX = { 1: 0, 2: 1, 4: 0, 8: -1 }, DY = { 1: -1, 2: 0, 4: 1, 8: 0 };
const opp = b => ((b << 2) | (b >> 2)) & 15;
const rotM = m => ((m << 1) | (m >> 3)) & 15;
const BASE = { s: N_ | S_, c: N_ | E_, t: N_ | E_ | S_ };
const maskOf = (t, r) => { let m = BASE[t]; const k = ((r % 4) + 4) % 4; for (let i = 0; i < k; i++) m = rotM(m); return m; };
const dirBetween = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1]; return dx === 1 ? E_ : dx === -1 ? W_ : dy === 1 ? S_ : N_; };

function allPaths(cols, rows, r0, r1) {
  const out = [], seen = new Set(), path = [];
  const dfs = (x, y) => {
    path.push([x, y]); seen.add(x + ',' + y);
    if (x === cols - 1 && y === r1) out.push(path.slice());
    else for (const b of [N_, E_, S_, W_]) {
      const nx = x + DX[b], ny = y + DY[b];
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || seen.has(nx + ',' + ny)) continue;
      dfs(nx, ny);
    }
    path.pop(); seen.delete(x + ',' + y);
  };
  dfs(0, r0); return out;
}

function evalTrack(m, rots) {
  const { cols, rows, r0, r1, types } = m;
  const mask = i => maskOf(types[i], rots[i]);
  const lit = new Set(); let ok = false;
  const start = r0 * cols;
  if (!(mask(start) & W_)) return { lit, ok };
  const q = [start]; lit.add(start);
  while (q.length) {
    const i = q.pop(), x = i % cols, y = Math.floor(i / cols), mk = mask(i);
    for (const b of [N_, E_, S_, W_]) {
      if (!(mk & b)) continue;
      const nx = x + DX[b], ny = y + DY[b];
      if (nx >= cols) { if (y === r1 && b === E_) ok = true; continue; }
      if (nx < 0 || ny < 0 || ny >= rows) continue;
      const j = ny * cols + nx;
      if (lit.has(j) || !(mask(j) & opp(b))) continue;
      lit.add(j); q.push(j);
    }
  }
  return { lit, ok };
}

function makeTrack(cols, rows, rnd) {
  const pick = a => a[Math.floor(rnd() * a.length)];
  let r0 = 0, r1 = rows - 1, paths = [];
  for (let tries = 0; tries < 60 && !paths.length; tries++) {
    r0 = Math.floor(rnd() * rows); r1 = Math.floor(rnd() * rows);
    paths = allPaths(cols, rows, r0, r1).filter(p => p.length >= cols + 2);
  }
  if (!paths.length) { r0 = 0; r1 = rows - 1; paths = allPaths(cols, rows, r0, r1); }
  const path = pick(paths);
  const total = cols * rows, types = new Array(total), sol = new Array(total).fill(0), onPath = [];
  const tIdx = path.length > 3 ? 1 + Math.floor(rnd() * (path.length - 2)) : -1;
  path.forEach(([x, y], i) => {
    const need = (i === 0 ? W_ : dirBetween(path[i], path[i - 1])) | (i === path.length - 1 ? E_ : dirBetween(path[i], path[i + 1]));
    const t = i === tIdx ? 't' : (need === 5 || need === 10) ? 's' : 'c';
    const id = y * cols + x; types[id] = t; onPath.push(id);
    for (let r = 0; r < 4; r++) if ((maskOf(t, r) & need) === need) { sol[id] = r; break; }
  });
  for (let i = 0; i < total; i++) if (!types[i]) { const v = rnd(); types[i] = v < .4 ? 's' : v < .8 ? 'c' : 't'; sol[i] = Math.floor(rnd() * 4); }
  const model = { cols, rows, r0, r1, types, sol, path: onPath };
  const rots = types.map(() => Math.floor(rnd() * 4));
  let guard = 0;
  while (evalTrack(model, rots).ok && guard++ < 20) { const k = onPath[Math.floor(rnd() * onPath.length)]; rots[k] = (rots[k] + 1) % 4; }
  model.rots = rots;
  return model;
}

/* --- צופר --- */
const SIGNALS = [
  { id: 'go', name: 'יציאה', seq: 'LL' },
  { id: 'warn', name: 'אזהרה', seq: 'SSS' },
  { id: 'stop', name: 'בקשת עצירה', seq: 'SLS' },
  { id: 'arrive', name: 'הגעה לתחנה', seq: 'LSL' }
];
const TARGET_SIGNAL = 'LSL';

/* --- הבלם: ארבעה סמלים לפי הסדר, והספרות מכרטיסי קרונות 1-4 --- */
const ORDER = ['moon', 'cup', 'box', 'env'];
const FALLBACK_CAR = { box: 1, env: 2, cup: 3, moon: 4 };
const carOfSym = sym => { for (let n = 1; n <= 4; n++) if (G.CARS && G.CARS[n] && G.CARS[n].sym === sym) return n; return FALLBACK_CAR[sym]; };
const expectedCode = () => ORDER.map(s => G.CODE[carOfSym(s) - 1]).join('');

/* =====================================================================
   ציור: מד לחץ (משותף לתמונת הקרון ולחלון החידה)
   ===================================================================== */
const ANG = v => -125 + Math.max(0, Math.min(10, v)) / 10 * 250;
const PT = (a, r) => { const t = a * Math.PI / 180; return [100 + Math.sin(t) * r, 100 - Math.cos(t) * r]; };
const f1 = n => n.toFixed(1);
const ARC = (a0, a1, r) => { const p = PT(a0, r), q = PT(a1, r); return `M${f1(p[0])} ${f1(p[1])}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${f1(q[0])} ${f1(q[1])}`; };

function gaugeSvg(o) {
  const z0 = Math.max(0, o.T - o.tol - .5), z1 = Math.min(10, o.T + o.tol + .5);
  let ticks = '', nums = '';
  for (let k = 0; k <= 20; k++) {
    const major = k % 2 === 0, a = ANG(k / 2), p = PT(a, major ? 57 : 63), q = PT(a, 70);
    ticks += `<line x1="${f1(p[0])}" y1="${f1(p[1])}" x2="${f1(q[0])}" y2="${f1(q[1])}" stroke="#3a2c1a" stroke-width="${major ? 3 : 1.6}" stroke-linecap="round"/>`;
  }
  for (let v = 0; v <= 10; v += 2) { const p = PT(ANG(v), 43); nums += `<text x="${f1(p[0])}" y="${f1(p[1])}" font-size="16" font-weight="800" fill="#3a2c1a" text-anchor="middle" dominant-baseline="central">${v}</text>`; }
  const a = ANG(o.val);
  const needle = `<polygon points="100,24 106,100 100,114 94,100" fill="#b3261e"/><polygon points="100,24 100,100 94,100" fill="#e8584a"/><circle cx="100" cy="100" r="9" fill="#2b2f35" stroke="#c9a24b" stroke-width="2"/><circle cx="100" cy="100" r="3.5" fill="#e8c46c"/>`;
  const needleG = o.anim ? `<g class="c5-needle" style="transform:rotate(${a}deg)">${needle}</g>` : `<g transform="rotate(${a} 100 100)">${needle}</g>`;
  return `<circle cx="100" cy="100" r="98" fill="#101214"/><circle cx="100" cy="100" r="94" fill="url(#${o.bz})"/><circle cx="100" cy="100" r="83" fill="#2a1d0c"/><circle cx="100" cy="100" r="79" fill="url(#${o.face})"/>
  <path d="${ARC(ANG(9), ANG(10), 67)}" stroke="#d9433c" stroke-width="9" fill="none"/>
  <path d="${ARC(ANG(z0), ANG(z1), 67)}" stroke="#2fae78" stroke-width="11" fill="none"/>
  <path d="${ARC(ANG(z0), ANG(z1), 67)}" stroke="#9af0c4" stroke-width="3" fill="none" opacity=".7"/>
  ${ticks}${nums}
  <text x="100" y="136" font-size="13" font-weight="700" fill="#5a4426" text-anchor="middle">מד ${o.i + 1}</text>
  ${needleG}
  <ellipse cx="78" cy="64" rx="44" ry="26" transform="rotate(-28 78 64)" fill="#fff" opacity=".14"/>`;
}

/* =====================================================================
   צורות עזר לתמונת הקרון
   ===================================================================== */

/* חלקי הסצנה */

/* =====================================================================
   חלון החידה: עיצוב משותף
   ===================================================================== */
const CSS = `
.c5-wrap{display:grid;gap:12px}
.c5-lead{margin:0;color:var(--cream2)}
.c5-panel{position:relative;border-radius:16px;padding:14px 12px;background:linear-gradient(#383d44,#1a1c20);border:2px solid #7a5e22;box-shadow:inset 0 2px 0 rgba(255,255,255,.1),inset 0 -12px 26px rgba(0,0,0,.4),0 10px 24px rgba(0,0,0,.45)}
.c5-panel::before,.c5-panel::after{content:"";position:absolute;top:7px;width:9px;height:9px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#b4bdc8,#2a2e34)}
.c5-panel::before{inset-inline-start:7px}.c5-panel::after{inset-inline-end:7px}
.c5-gauges,.c5-valves{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.c5-gc{display:grid;justify-items:center;gap:2px;padding:6px 2px;border-radius:14px;border:2px solid transparent;transition:background .3s,border-color .3s,box-shadow .3s}
.c5-gc svg{width:100%;height:auto;display:block}
.c5-gc.ok{border-color:#46c08f;background:rgba(70,192,143,.12);box-shadow:0 0 18px rgba(70,192,143,.5)}
.c5-gc.pulse{animation:c5pulse .75s ease-out}
@keyframes c5pulse{0%{box-shadow:0 0 0 0 rgba(255,207,74,.9)}100%{box-shadow:0 0 0 16px rgba(255,207,74,0)}}
.c5-needle{transform-origin:100px 100px;transition:transform 1s cubic-bezier(.3,1.7,.45,1)}
.c5-tg{font-size:14px;font-weight:700;color:var(--cream);text-align:center;line-height:1.2}
.c5-tg b{color:var(--gold);font-size:19px}
.c5-pipe{height:14px;margin:8px 5%;border-radius:7px;background:linear-gradient(#ffe8a3,#d4a443 45%,#7c5414);box-shadow:0 3px 6px rgba(0,0,0,.5)}
.c5-valve{display:grid;gap:6px;justify-items:center;align-content:start}
.c5-wb{width:100%;aspect-ratio:1;max-width:100px;padding:0;border:0;border-radius:50%;background:none;cursor:pointer;touch-action:manipulation}
.c5-wb svg{width:100%;height:100%;display:block}
.c5-wb:active svg{transform:scale(.96)}
.c5-wheel{transform-origin:50px 50px;transition:transform .45s cubic-bezier(.3,1.5,.5,1)}
.c5-vn{font-weight:800;color:var(--gold);font-size:15px}
.c5-chip{font-size:12.5px;padding:1px 8px;border-radius:10px;background:rgba(255,207,74,.16);color:var(--cream);text-align:center;line-height:1.3}
.c5-minus{width:100%;min-height:44px;padding:4px 6px}
.c5-stat{font-size:17px;font-weight:700;flex:1;min-width:150px}
.c5-tsvg{width:100%;height:auto;display:block;border-radius:14px;touch-action:manipulation;-webkit-user-select:none;user-select:none;box-shadow:0 8px 20px rgba(0,0,0,.5)}
.c5-cell{cursor:pointer;outline:none}
.c5-cell .c5-hv{opacity:0;transition:opacity .15s}
.c5-cell:hover .c5-hv{opacity:.12}
.c5-cell:focus-visible .c5-hv{opacity:.3}
.c5-rot{transform-box:fill-box;transform-origin:center;transition:transform .3s cubic-bezier(.3,1.5,.5,1)}
.c5-gl{opacity:0;transition:opacity .35s}
.c5-cell.on .c5-gl{opacity:.6}
.c5-cell.on .c5-rs{stroke:#ffeab8}
.c5-lampL{transition:fill .4s}
.c5-brake{display:grid;gap:12px;justify-items:center;text-align:center}
.c5-bplate{width:100%;max-width:340px;padding:16px 12px 14px;border-radius:16px;background:linear-gradient(#d8b567,#8f6721);border:2px solid #4a3410;box-shadow:inset 0 2px 0 rgba(255,255,255,.45),inset 0 -8px 16px rgba(60,35,5,.35),0 10px 22px rgba(0,0,0,.5);color:#22140d;display:grid;gap:10px;justify-items:center;position:relative}
.c5-bplate::before,.c5-bplate::after{content:"";position:absolute;top:8px;width:9px;height:9px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff3c4,#6d4a10)}
.c5-bplate::before{inset-inline-start:9px}.c5-bplate::after{inset-inline-end:9px}
.c5-bplate h3{font-size:22px;color:#3a2200;text-shadow:0 1px 0 rgba(255,255,255,.4)}
.c5-syms{display:flex;gap:8px;justify-content:center;direction:ltr}
.c5-sym{width:52px;display:grid;justify-items:center;gap:2px}
.c5-sym i{display:grid;place-items:center;width:52px;height:52px;border-radius:10px;background:linear-gradient(#25282d,#0e0f11);box-shadow:inset 0 2px 6px #000,0 1px 0 rgba(255,255,255,.4);color:#ffd27a}
.c5-sym i svg{width:36px;height:36px}
.c5-sym small{font-size:12px;font-weight:800;color:#3a2200;line-height:1.1;min-height:14px}
.c5-lever{width:112px;height:auto;display:block}
.c5-lever .lv{transform-origin:60px 112px;transition:transform .5s cubic-bezier(.3,1.3,.5,1);transform:rotate(10deg)}
.c5-lever.pulled .lv{transform:rotate(-28deg)}
.c5-locked{padding:18px;border-radius:14px;background:rgba(0,0,0,.28);border:2px dashed #7a5e22;text-align:center;display:grid;gap:10px;justify-items:center}
.c5-lamp{width:18px;height:18px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#ff9d95,#d9433c 55%,#6b1410);box-shadow:0 0 12px #e0453d}
.c5-fire{width:100%;max-width:340px;margin:0 auto}
.c5-fire svg{width:100%;height:auto;display:block}
.c5-flames{transform-origin:120px 150px;transition:transform .6s cubic-bezier(.3,1.5,.5,1)}
.c5-fl{transform-origin:120px 150px;animation:c5fl .9s ease-in-out infinite alternate}
.c5-fl.b{animation-duration:.7s;animation-delay:-.3s}.c5-fl.c{animation-duration:.55s;animation-delay:-.15s}
@keyframes c5fl{0%{transform:scaleY(.95) skewX(-2deg)}100%{transform:scaleY(1.07) skewX(2.5deg)}}
.c5-glow{transition:opacity .6s}
.c5-sp{opacity:0;transform-box:fill-box;transform-origin:center}
.c5-sp.go{animation:c5sp .8s ease-out forwards}
@keyframes c5sp{0%{opacity:1;transform:translate(0,0)}100%{opacity:0;transform:translate(var(--dx),var(--dy))}}
.c5-bar{position:relative;height:60px;border-radius:14px;direction:ltr;border:3px solid #6d5320;background:linear-gradient(90deg,#27405f,#34707f 38%,#c9a24b 70%,#b3382c);box-shadow:inset 0 4px 10px rgba(0,0,0,.5),0 6px 14px rgba(0,0,0,.4);overflow:hidden;touch-action:manipulation}
.c5-bar::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,rgba(0,0,0,.28) 0 2px,transparent 2px 6.25%);pointer-events:none}
.c5-zone{position:absolute;top:0;bottom:0;background:rgba(46,200,130,.82);border-inline:3px solid #b8ffd9;box-shadow:0 0 22px #46c08f,inset 0 0 14px rgba(255,255,255,.4);transition:left .45s ease,width .3s;z-index:1}
.c5-ptr{position:absolute;top:-2px;bottom:-2px;width:8px;margin-left:-4px;border-radius:4px;background:linear-gradient(#fff,#f6ead0);box-shadow:0 0 12px rgba(255,255,255,.9),0 0 0 2px #22140d;z-index:2}
.c5-ptr::before,.c5-ptr::after{content:"";position:absolute;left:50%;margin-left:-9px;border:9px solid transparent}
.c5-ptr::before{top:0;border-top-color:#f6ead0}.c5-ptr::after{bottom:0;border-bottom-color:#f6ead0}
.c5-bar.hit{animation:c5hit .4s}.c5-bar.miss{animation:c5miss .35s}
@keyframes c5hit{50%{box-shadow:0 0 0 6px rgba(70,192,143,.7)}}
@keyframes c5miss{50%{box-shadow:0 0 0 6px rgba(240,96,91,.6)}}
.c5-pips{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
.c5-pips i{width:28px;height:36px;border-radius:6px;border:2px solid #7a5e22;background:linear-gradient(#2a2d33,#111214);transition:all .3s}
.c5-pips i.on{background:linear-gradient(#ffe29a,#f08a1f);border-color:#ffe9b0;box-shadow:0 0 12px rgba(255,160,50,.9)}
.c5-msg{min-height:26px;text-align:center;font-weight:800;color:var(--cream)}
.c5-add{min-width:min(100%,260px);min-height:62px;font-size:22px;touch-action:manipulation}
.c5-hornp{display:grid;gap:12px;justify-items:center}
.c5-disp{width:100%;max-width:380px;min-height:84px;display:flex;align-items:center;justify-content:center;direction:ltr}
.c5-disp svg{width:100%;height:auto;display:block}
.c5-dsl{transition:fill .12s,stroke .12s}
.c5-dsl.lit{fill:#fff6b0!important;filter:drop-shadow(0 0 5px #fff6b0)}
.c5-keys{display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%;max-width:380px}
.c5-keys .xb{min-height:60px;font-size:20px;flex-direction:column;gap:2px}
.c5-keys svg{width:56px;height:16px}
.c5-ctl{display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%;max-width:380px}
.c5-pull{width:100%;max-width:380px;min-height:60px;font-size:21px}
.c5-hornsvg{width:min(220px,70%);height:auto;display:block;margin:0 auto}
.c5-wv{opacity:0;transform-box:fill-box;transform-origin:center}
.c5-hornsvg.play .c5-wv{animation:c5wv .6s ease-out infinite}
.c5-hornsvg.play .c5-wv.w2{animation-delay:.15s}.c5-hornsvg.play .c5-wv.w3{animation-delay:.3s}
@keyframes c5wv{0%{opacity:.9;transform:scale(.7)}100%{opacity:0;transform:scale(1.35)}}
.c5-hornsvg.play{animation:c5shake .12s linear infinite}
@keyframes c5shake{25%{transform:translate(1px,-1px)}75%{transform:translate(-1px,1px)}}
@media (prefers-reduced-motion:reduce){.c5-fl,.c5-hornsvg.play,.c5-gc.pulse{animation:none}.c5-needle,.c5-wheel,.c5-rot{transition:none}}
`;
function injectCss(el) { const st = document.createElement('style'); st.textContent = CSS; el.appendChild(st); }

/* גרדיאנטים לחלונות החידה (מוסתרים, מזהים עם הקידומת c5m) */
const MODAL_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="c5mBrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe8a3"/><stop offset=".45" stop-color="#d4a443"/><stop offset="1" stop-color="#7c5414"/></linearGradient>
<linearGradient id="c5mBrassH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7c5414"/><stop offset=".45" stop-color="#f3d07a"/><stop offset="1" stop-color="#7c5414"/></linearGradient>
<radialGradient id="c5mFace" cx=".4" cy=".34" r=".85"><stop offset="0" stop-color="#fffaf0"/><stop offset=".6" stop-color="#eddcb0"/><stop offset="1" stop-color="#c7ae79"/></radialGradient>
<radialGradient id="c5mDisk" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#4a5058"/><stop offset="1" stop-color="#15171a"/></radialGradient>
<linearGradient id="c5mRed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7a68"/><stop offset=".5" stop-color="#c0392b"/><stop offset="1" stop-color="#6a120c"/></linearGradient>
<linearGradient id="c5mSteel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a525b"/><stop offset=".3" stop-color="#d6dde4"/><stop offset=".62" stop-color="#7f8994"/><stop offset="1" stop-color="#2a2f35"/></linearGradient>
<radialGradient id="c5mGlow"><stop offset="0" stop-color="#ffb04a" stop-opacity=".95"/><stop offset=".5" stop-color="#ff7a1f" stop-opacity=".4"/><stop offset="1" stop-color="#ff5a10" stop-opacity="0"/></radialGradient>
<pattern id="c5mGravel" width="26" height="26" patternUnits="userSpaceOnUse"><rect width="26" height="26" fill="#2b2926"/><circle cx="5" cy="6" r="2" fill="#4a463f"/><circle cx="17" cy="4" r="1.4" fill="#1b1a18"/><circle cx="22" cy="15" r="2.2" fill="#3c3832"/><circle cx="9" cy="19" r="1.6" fill="#141312"/><circle cx="14" cy="12" r="1.2" fill="#57524a"/><circle cx="3" cy="24" r="1.3" fill="#3c3832"/></pattern>
</defs></svg>`;

/* =====================================================================
   חידה 1: מדי הלחץ
   ===================================================================== */
function mountGauges(el, p) {
  const tol = p.easy ? 1 : 0;
  const S = p.st; if (!Array.isArray(S.rot)) S.rot = [0, 0, 0];
  const noted = S.noted || (S.noted = {});
  const posOf = () => S.rot.map(r => ((r % 4) + 4) % 4);
  const timers = []; let finished = false, firstApply = true;
  const gauges = [0, 1, 2].map(i => `<div class="c5-gc" data-g="${i}"><svg viewBox="0 0 200 200" role="img" aria-label="מד לחץ ${i + 1}">${gaugeSvg({ i, val: gaugeVals(posOf())[i], T: GA.target[i], tol, bz: 'c5mBrass', face: 'c5mFace', anim: true })}</svg><div class="c5-tg">יעד <b>${GA.target[i]}</b></div></div>`).join('');
  const wheel = i => `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="url(#c5mDisk)" stroke="#0a0b0d" stroke-width="2"/>${[0, 1, 2, 3].map(k => { const a = k * Math.PI / 2; return `<circle class="c5-dot" data-k="${k}" cx="${(50 + Math.sin(a) * 41).toFixed(1)}" cy="${(50 - Math.cos(a) * 41).toFixed(1)}" r="4" fill="#3a3f46"/>`; }).join('')}
    <g class="c5-wheel" style="transform:rotate(${S.rot[i] * 90}deg)">${[0, 1, 2, 3, 4, 5].map(k => `<line x1="50" y1="50" x2="50" y2="26" stroke="#d4a443" stroke-width="5" stroke-linecap="round" transform="rotate(${k * 60} 50 50)"/>`).join('')}<circle cx="50" cy="50" r="25" fill="none" stroke="url(#c5mRed)" stroke-width="8"/><circle cx="50" cy="22" r="6.5" fill="url(#c5mBrass)" stroke="#5a3e0e" stroke-width="1.5"/></g>
    <circle cx="50" cy="50" r="9" fill="url(#c5mBrass)" stroke="#5a3e0e" stroke-width="2"/><circle cx="47" cy="47" r="3" fill="#fff" opacity=".7"/></svg>`;
  const valves = [0, 1, 2].map(i => `<div class="c5-valve" data-v="${i}"><button type="button" class="c5-wb" data-act="${i}:1" aria-label="סובב שסתום ${GA.names[i]}">${wheel(i)}</button><div class="c5-vn">שסתום ${GA.names[i]}</div>${p.easy ? `<div class="c5-chip">מזיז מד ${GA.valves[i][0] + 1} ומד ${GA.valves[i][1] + 1}</div>` : ''}<button type="button" class="xb ghost sm c5-minus" data-act="${i}:-1" aria-label="סובב לאחור שסתום ${GA.names[i]}">חזרה</button></div>`).join('');
  el.innerHTML = `${MODAL_DEFS}<div class="c5-wrap"><p class="c5-lead">הבא את שלושת המחוגים אל הקטע הירוק. כל שסתום משפיע על שני מדים בבת אחת. הקש על גלגל השסתום כדי לסובב אותו.</p>
    <div class="c5-panel"><div class="c5-gauges">${gauges}</div><div class="c5-pipe"></div><div class="c5-valves">${valves}</div></div>
    <div class="xrow"><div class="screen c5-stat" role="status" aria-live="polite"></div><button type="button" class="xb ghost sm" data-reset>איפוס</button></div></div>`;
  injectCss(el);
  const cells = [...el.querySelectorAll('.c5-gc')], needles = [...el.querySelectorAll('.c5-needle')];
  const wheels = [...el.querySelectorAll('.c5-wheel')], stat = el.querySelector('.c5-stat');
  const apply = pulse => {
    const pos = posOf(), vals = gaugeVals(pos), hits = gaugeHits(vals, tol);
    needles.forEach((n, i) => { n.style.transform = `rotate(${ANG(vals[i])}deg)`; });
    wheels.forEach((w, i) => { w.style.transform = `rotate(${S.rot[i] * 90}deg)`; el.querySelectorAll(`[data-v="${i}"] .c5-dot`).forEach(d => d.setAttribute('fill', +d.dataset.k === pos[i] ? '#ffcf4a' : '#3a3f46')); });
    cells.forEach((c, i) => { c.classList.toggle('ok', hits[i]); if (pulse && pulse.includes(i)) { c.classList.remove('pulse'); void c.offsetWidth; c.classList.add('pulse'); } });
    const n = hits.filter(Boolean).length;
    stat.textContent = `באזור הירוק: ${n} מתוך 3`;
    const cs = p.ctx.st; cs.gv = vals; cs.vp = pos;
    if (n === 3 && !finished) {
      finished = true; p.sfx('steam');
      timers.push(setTimeout(() => p.solve(), firstApply ? 200 : 1000));
    }
    firstApply = false;
  };
  el.addEventListener('click', e => {
    if (finished) return;
    const r = e.target.closest('[data-reset]');
    if (r) { S.rot = S.rot.map(v => v + ((4 - ((v % 4) + 4) % 4) % 4)); p.sfx('slide'); apply([0, 1, 2]); p.save(); return; }
    const b = e.target.closest('[data-act]'); if (!b) return;
    const [vi, d] = b.dataset.act.split(':').map(Number);
    S.rot[vi] += d; p.sfx('clank'); G.hiss && G.hiss(.2, { f: 2600, f2: 1200, q: .8, vol: .1 });
    apply(GA.valves[vi]); p.save();
    if (!noted[vi]) { noted[vi] = 1; p.ctx.note(`שסתום ${GA.names[vi]} מזיז את מד ${GA.valves[vi][0] + 1} ואת מד ${GA.valves[vi][1] + 1}`); }
  });
  apply(null);
  return () => timers.forEach(clearTimeout);
}

/* =====================================================================
   חידה 2: מפת המסילה
   ===================================================================== */
function pieceSvg(type) {
  const TIE = '#6b4a2e', RAIL = '#c4ccd4';
  const tie = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${TIE}" stroke-width="8" stroke-linecap="butt"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#a07a4c" stroke-width="2" opacity=".6" transform="translate(0 -2.4)"/>`;
  const rail = d => `<path d="${d}" fill="none" stroke="#0c0d0f" stroke-width="8" stroke-linecap="butt"/><path d="${d}" class="c5-rs" fill="none" stroke="${RAIL}" stroke-width="4.6" stroke-linecap="butt"/><path d="${d}" fill="none" stroke="#fff" stroke-width="1.2" opacity=".55" transform="translate(-1.2 0)"/>`;
  let glow = '', ties = '', rails = '';
  const vt = [10, 30, 50, 70, 90];
  if (type === 's') {
    glow = '<path d="M50 0V100" stroke="#ffb74a" stroke-width="30" stroke-linecap="butt"/>';
    ties = vt.map(y => tie(28, y, 72, y)).join('');
    rails = rail('M38 0V100') + rail('M62 0V100');
  } else if (type === 'c') {
    glow = '<path d="M50 0A50 50 0 0 0 100 50" stroke="#ffb74a" stroke-width="30" fill="none"/>';
    ties = [168.75, 146.25, 123.75, 101.25].map(deg => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return tie((100 + 28 * c).toFixed(1), (28 * s).toFixed(1), (100 + 72 * c).toFixed(1), (72 * s).toFixed(1)); }).join('');
    rails = rail('M62 0A38 38 0 0 0 100 38') + rail('M38 0A62 62 0 0 0 100 62');
  } else {
    glow = '<path d="M50 0V100M50 50H100" stroke="#ffb74a" stroke-width="30" stroke-linecap="butt"/>';
    ties = vt.filter(y => y !== 50).map(y => tie(28, y, 72, y)).join('') + [68, 88].map(x => tie(x, 30, x, 70)).join('');
    rails = rail('M38 0V100') + rail('M62 0V38') + rail('M62 62V100') + rail('M62 38H100') + rail('M62 62H100');
  }
  return `<g class="c5-gl">${glow}</g>${ties}${rails}`;
}

function mountTrack(el, p) {
  const S = p.st;
  if (!S.model) { const cols = p.easy ? 3 : 4, rows = 3; S.model = makeTrack(cols, rows, Math.random); S.rots = S.model.rots.slice(); }
  const m = S.model, cols = m.cols, rows = m.rows, M = 84, W = cols * 100 + M * 2, H = rows * 100 + 24;
  const cum = S.rots.map(r => r);        /* סיבוב מצטבר, כדי שהאנימציה תמיד תהיה קדימה */
  let finished = false; const timers = [];
  const cy0 = 12 + m.r0 * 100 + 50, cy1 = 12 + m.r1 * 100 + 50, xe = M + cols * 100;
  const stub = (x1, x2, y) => `${[0, 1, 2, 3].map(k => `<line x1="${x1 + 10 + k * 20}" y1="${y - 22}" x2="${x1 + 10 + k * 20}" y2="${y + 22}" stroke="#6b4a2e" stroke-width="8"/>`).join('')}
    <path d="M${x1} ${y - 12}H${x2}M${x1} ${y + 12}H${x2}" stroke="#0c0d0f" stroke-width="8"/><path class="c5-stubrail" d="M${x1} ${y - 12}H${x2}M${x1} ${y + 12}H${x2}" stroke="#c4ccd4" stroke-width="4.6" fill="none"/>`;
  let cellsSvg = '';
  for (let i = 0; i < cols * rows; i++) {
    const x = M + (i % cols) * 100, y = 12 + Math.floor(i / cols) * 100;
    cellsSvg += `<g class="c5-cell" data-i="${i}" transform="translate(${x} ${y})" tabindex="0" role="button" aria-label="משבצת מסילה, סיבוב רבע"><rect width="100" height="100" fill="url(#c5mGravel)"/><rect x="1.5" y="1.5" width="97" height="97" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="3"/>
      <g class="c5-rot" style="transform:rotate(${cum[i] * 90}deg)"><rect width="100" height="100" fill="none"/>${pieceSvg(m.types[i])}</g><rect class="c5-hv" width="100" height="100" fill="#fff"/></g>`;
  }
  const train = `<g transform="translate(6 ${cy0})"><rect x="2" y="-17" width="70" height="34" rx="14" fill="#15171a" stroke="#000" stroke-width="2"/><rect x="2" y="-17" width="70" height="12" rx="6" fill="#fff" opacity=".1"/>
    <rect x="6" y="-14" width="20" height="28" rx="4" fill="#2a2e34" stroke="#0c0d0f" stroke-width="1.5"/><circle cx="48" cy="0" r="9" fill="url(#c5mBrass)" stroke="#5a3e0e" stroke-width="2"/><circle cx="46" cy="-2" r="3" fill="#fff" opacity=".6"/><circle cx="34" cy="0" r="5" fill="url(#c5mBrass)"/>
    <rect x="60" y="-11" width="14" height="22" rx="5" fill="url(#c5mRed)"/><circle class="c5-headlamp" cx="76" cy="0" r="6" fill="#4a4a3a" stroke="#0c0d0f" stroke-width="1.5"/><path d="M10 -17v-6M10 17v6" stroke="#000" stroke-width="3"/></g>`;
  const stat = `<g transform="translate(${xe + 8} ${cy1})"><rect x="22" y="-26" width="54" height="52" rx="6" fill="#6a1626" stroke="#2a070e" stroke-width="2.5"/><path d="M18 -26L49 -48L80 -26Z" fill="#8a2a22" stroke="#2a070e" stroke-width="2"/>${[0, 1, 2, 3].map(i => `<path d="M${26 + i * 13} -26L${24 + i * 13} -42" stroke="#000" stroke-opacity=".25" stroke-width="2"/>`).join('')}
    <rect x="32" y="-10" width="14" height="22" rx="2" fill="#ffd27a"/><rect x="54" y="-10" width="14" height="14" rx="2" fill="#ffd27a"/><rect x="26" y="-16" width="44" height="4" fill="#f0d27c" opacity=".7"/>
    <circle class="c5-lampL" cx="49" cy="-52" r="6" fill="#e0453d" stroke="#2a070e" stroke-width="2"/><path d="M62 30h10" stroke="#e8c46c" stroke-width="4"/></g>`;
  el.innerHTML = `${MODAL_DEFS}<div class="c5-wrap"><p class="c5-lead">הקטר מחכה בצד אחד, תחנת הבוקר בצד השני. הקש על משבצת כדי לסובב אותה רבע סיבוב, עד שהקו הזהוב מחבר ביניהם.</p>
    <svg class="c5-tsvg" viewBox="0 0 ${W} ${H}" role="group" aria-label="לוח מסילה"><rect width="${W}" height="${H}" rx="16" fill="#1c1b19"/><rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="14" fill="none" stroke="#7a5e22" stroke-width="4"/>
    ${stub(4, M + 2, cy0)}${stub(xe - 2, xe + 34, cy1)}${cellsSvg}${train}${stat}</svg>
    <div class="xrow"><div class="screen c5-stat" role="status" aria-live="polite"></div><button type="button" class="xb ghost sm" data-reset>התחלה מחדש</button></div></div>`;
  injectCss(el);
  const svg = el.querySelector('.c5-tsvg'), cellEls = [...el.querySelectorAll('.c5-cell')], stRail = [...el.querySelectorAll('.c5-stubrail')];
  const lampEl = el.querySelector('.c5-lampL'), headEl = el.querySelector('.c5-headlamp'), stat_ = el.querySelector('.c5-stat');
  const refresh = () => {
    const rots = cum.map(v => ((v % 4) + 4) % 4); S.rots = rots;
    const r = evalTrack(m, rots);
    cellEls.forEach((c, i) => { c.classList.toggle('on', r.lit.has(i)); c.querySelector('.c5-rot').style.transform = `rotate(${cum[i] * 90}deg)`; });
    const startOn = r.lit.size > 0;
    stRail[0].setAttribute('stroke', startOn ? '#ffeab8' : '#c4ccd4'); stRail[1].setAttribute('stroke', r.ok ? '#ffeab8' : '#c4ccd4');
    headEl.setAttribute('fill', startOn ? '#ffe27a' : '#4a4a3a'); lampEl.setAttribute('fill', r.ok ? '#4be39a' : '#e0453d');
    stat_.textContent = r.ok ? 'הקו רצוף! הרכבת יוצאת לדרך.' : `משבצות מחוברות לקטר: ${r.lit.size}`;
    if (r.ok && !finished) { finished = true; p.sfx('whistle'); timers.push(setTimeout(() => p.solve(), 1200)); }
    p.save();
  };
  const turn = c => { if (finished || !c) return; const i = +c.dataset.i; cum[i]++; p.sfx('clank'); refresh(); };
  svg.addEventListener('click', e => turn(e.target.closest('.c5-cell')));
  svg.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const c = e.target.closest('.c5-cell'); if (c) { e.preventDefault(); turn(c); } } });
  el.querySelector('[data-reset]').addEventListener('click', () => {
    if (finished) return;
    S.model.rots.forEach((init, i) => { cum[i] += ((init - cum[i]) % 4 + 4) % 4; });
    p.sfx('slide'); refresh();
  });
  refresh();
  return () => timers.forEach(clearTimeout);
}

/* =====================================================================
   חידה 3: ידית הבלם
   ===================================================================== */
function leverSvg() {
  return `<svg class="c5-lever" viewBox="0 0 120 130" aria-hidden="true"><ellipse cx="60" cy="124" rx="44" ry="6" fill="#000" opacity=".35"/><path d="M26 124L94 124L86 104L34 104Z" fill="#2a2e34" stroke="#0c0d0f" stroke-width="2"/><rect x="50" y="86" width="20" height="20" fill="url(#c5mSteel)"/>
  <g class="lv"><rect x="54" y="26" width="12" height="90" rx="6" fill="url(#c5mSteel)"/><rect x="45" y="2" width="30" height="48" rx="14" fill="url(#c5mRed)" stroke="#3a0805" stroke-width="2"/><rect x="51" y="8" width="5" height="34" rx="2.5" fill="#fff" opacity=".45"/></g>
  <circle cx="60" cy="112" r="11" fill="url(#c5mBrass)" stroke="#5a3e0e" stroke-width="2"/></svg>`;
}

function mountBrake(el, p) {
  const gOk = p.solved('gauges'), tOk = p.solved('track');
  if (!(gOk && tOk)) {
    const need = [!gOk ? 'להביא את מדי הלחץ אל האזור הירוק' : '', !tOk ? 'לסדר את מסילת הקו על המפה' : ''].filter(Boolean).join(' ואת ');
    injectCss(el);
    el.innerHTML = `<div class="c5-locked"><div class="c5-lamp"></div><h3>הלוח נעול</h3><p style="margin:0">ידית הבלם מחוברת לקיטור ולמסילה. קודם צריך ${esc(need)}.</p></div>`;
    p.say('לוח הבלם נעול. קודם סדר את הקיטור והמסילה.');
    return;
  }
  const code = expectedCode(); let pulled = false; const timers = [];
  const syms = ORDER.map(k => { const n = carOfSym(k); return `<div class="c5-sym"><i aria-label="${esc(G.SYMNAME[k] || k)}"><svg viewBox="0 0 64 64">${G.SYM[k] || ''}</svg></i><small>${p.easy ? `כרטיס קרון ${n}` : ''}</small></div>`; }).join('');
  el.innerHTML = `${MODAL_DEFS}<div class="c5-brake"><p class="c5-lead" style="margin:0">ארבעה סמלים, ארבע ספרות. כל סמל מופיע על אחד מכרטיסי הנסיעה שמצאת בקרונות. כתוב את הספרה שלו מתחת לסמל, משמאל לימין.</p>
    ${leverSvg()}<div class="c5-bplate"><h3>בלם חירום</h3><div class="c5-slotbox" style="display:grid;gap:10px;justify-items:center"><div class="c5-syms">${syms}</div></div></div></div>`;
  injectCss(el);
  const box = el.querySelector('.c5-slotbox'), lever = el.querySelector('.c5-lever');
  G.ui.lock(box, {
    len: 4, label: 'משוך את הבלם',
    onTry(c) {
      if (pulled) return true;
      if (c === code) {
        pulled = true; lever.classList.add('pulled'); p.sfx('clank');
        timers.push(setTimeout(() => p.solve(), 700));
        return true;
      }
      p.wrong('הבלם לא זז. בדוק בפנקס: הספרה של כל סמל, לפי סדר הסמלים על הלוח.');
      return false;
    }
  });
  return () => timers.forEach(clearTimeout);
}

/* =====================================================================
   חידה 4: דוד הפחם (בונוס)
   ===================================================================== */
function fireSvg() {
  const sparks = [[-60, -80], [-30, -110], [10, -120], [50, -95], [75, -60], [-80, -40], [30, -70], [-10, -90]];
  return `<svg viewBox="0 0 240 170" role="img" aria-label="תנור הקטר">
  <path d="M14 170V84Q14 10 120 10Q226 10 226 84V170Z" fill="#1b1d21" stroke="#4a5058" stroke-width="7"/>
  <path d="M30 170V88Q30 28 120 28Q210 28 210 88V170Z" fill="#0a0605"/>
  <circle class="c5-glow" cx="120" cy="140" r="104" fill="url(#c5mGlow)" opacity=".2"/>
  <g class="c5-flames" style="transform:scale(.2)"><g class="c5-fl"><path d="M66 150C54 108 84 90 94 58C104 84 112 68 118 36C130 72 140 84 148 60C158 94 186 110 174 150Z" fill="#d9380f"/></g>
    <g class="c5-fl b"><path d="M86 150C80 120 100 108 108 82C116 102 124 96 128 72C140 100 158 114 154 150Z" fill="#ff8a1f"/></g>
    <g class="c5-fl c"><path d="M104 150C100 130 114 122 120 102C128 122 142 130 138 150Z" fill="#ffd54a"/></g></g>
  <path d="M30 170Q50 138 86 150Q120 130 154 150Q190 138 210 170Z" fill="#0d0e10"/>
  ${[[56, 156, 9], [86, 152, 11], [118, 146, 10], [150, 152, 12], [182, 158, 9], [102, 160, 8], [136, 160, 9]].map(([x, y, r]) => `<polygon points="${x - r},${y} ${x - r * .4},${y - r * .8} ${x + r * .5},${y - r * .7} ${x + r},${y + r * .1} ${x + r * .2},${y + r * .6}" fill="#1f2227" stroke="#050506"/><path d="M${x - r * .5} ${y - r * .4}l${r * .7} ${-r * .25}" stroke="#ff7a1f" stroke-width="1.6" opacity=".8" stroke-linecap="round"/>`).join('')}
  ${sparks.map(([dx, dy], i) => `<circle class="c5-sp" cx="${110 + i * 4}" cy="120" r="${3 + i % 3}" fill="#ffd54a" style="--dx:${dx}px;--dy:${dy}px"/>`).join('')}
  <rect x="6" y="160" width="228" height="10" rx="3" fill="url(#c5mBrass)"/></svg>`;
}

function mountCoal(el, p) {
  const need = p.easy ? 3 : 5, S = p.st; if (typeof S.hits !== 'number') S.hits = 0;
  const half = p.easy ? .14 : .085;           /* חצי רוחב האזור הירוק */
  let speed = p.easy ? .4 : .62, zc = .62, phase = 0.1, pos = .1, raf = 0, last = performance.now(), finished = false, msgT = 0; const timers = [];
  el.innerHTML = `${MODAL_DEFS}<div class="c5-wrap"><p class="c5-lead">התנור מתקרר. הוסף פחם בדיוק כשהמחוג בתוך הקטע הירוק. ${need} הצלחות מציתות את האש. פספוס רק מחליש מעט את הלהבה.</p>
    <div class="c5-fire">${fireSvg()}</div>
    <div class="c5-bar" aria-hidden="true"><div class="c5-zone"></div><div class="c5-ptr"></div></div>
    <div class="c5-pips" aria-label="התקדמות">${Array.from({ length: need }, () => '<i></i>').join('')}</div>
    <div class="c5-msg" role="status" aria-live="polite"></div>
    <div class="center"><button type="button" class="xb gold c5-add">הוסף פחם</button></div></div>`;
  injectCss(el);
  const bar = el.querySelector('.c5-bar'), zone = el.querySelector('.c5-zone'), ptr = el.querySelector('.c5-ptr'), msg = el.querySelector('.c5-msg');
  const flames = el.querySelector('.c5-flames'), glow = el.querySelector('.c5-glow'), pips = [...el.querySelectorAll('.c5-pips i')], sparks = [...el.querySelectorAll('.c5-sp')], btn = el.querySelector('.c5-add');
  const say = t => { msg.textContent = t; clearTimeout(msgT); msgT = setTimeout(() => { msg.textContent = ''; }, 1800); };
  const setZone = () => { zone.style.left = ((zc - half) * 100).toFixed(1) + '%'; zone.style.width = (half * 200).toFixed(1) + '%'; };
  const draw = () => {
    const f = S.hits / need;
    flames.style.transform = `scale(${(.2 + .8 * f).toFixed(2)})`; glow.setAttribute('opacity', (.12 + .8 * f).toFixed(2));
    pips.forEach((x, i) => x.classList.toggle('on', i < S.hits));
    p.ctx.st.fire = Math.round(f * 5);
  };
  const frame = now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    phase = (phase + dt * speed) % 2; pos = phase < 1 ? phase : 2 - phase;
    ptr.style.left = (pos * 100).toFixed(2) + '%';
    raf = requestAnimationFrame(frame);
  };
  const flash = cls => { bar.classList.remove('hit', 'miss'); void bar.offsetWidth; bar.classList.add(cls); };
  const act = () => {
    if (finished) return;
    if (Math.abs(pos - zc) <= half) {
      S.hits++; flash('hit'); p.sfx('clank'); timers.push(setTimeout(() => p.sfx('spark'), 120));
      sparks.forEach(s => { s.classList.remove('go'); void s.getBoundingClientRect(); s.classList.add('go'); });
      speed = Math.min(p.easy ? .55 : .95, speed * (p.easy ? 1.04 : 1.08));
      let nz; do { nz = .18 + Math.random() * .64; } while (Math.abs(nz - zc) < .22);
      zc = nz; setZone(); draw(); p.save();
      if (S.hits >= need) { finished = true; say('התנור בוער בעוז!'); p.sfx('steam'); timers.push(setTimeout(() => p.solve(), 900)); }
      else say(['פחם נכנס!', 'מצוין, הלהבה גדלה.', 'בדיוק בזמן!', 'כמעט שם.'][Math.min(3, S.hits - 1)]);
    } else {
      flash('miss'); p.sfx('slide');
      if (!p.easy && S.hits > 0) { S.hits--; draw(); p.save(); say(pos < zc ? 'מוקדם מדי. הלהבה נחלשה מעט.' : 'מאוחר מדי. הלהבה נחלשה מעט.'); }
      else say(pos < zc ? 'מוקדם מדי, חכה לירוק.' : 'מאוחר מדי, נסה בסיבוב הבא.');
    }
  };
  btn.addEventListener('pointerdown', e => { e.preventDefault(); act(); });
  btn.addEventListener('click', e => { if (e.detail === 0) act(); });
  bar.addEventListener('pointerdown', e => { e.preventDefault(); act(); });
  setZone(); draw(); raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); clearTimeout(msgT); timers.forEach(clearTimeout); };
}

/* =====================================================================
   חידה 5: צופר הקטר (בונוס)
   ===================================================================== */
function sigSvg(seq, color, h = 18) {
  let x = 4, out = '';
  for (const ch of seq) {
    if (ch === 'S') { out += `<circle cx="${x + 8}" cy="${h / 2 + 2}" r="7" fill="${color}"/>`; x += 22; }
    else { out += `<rect x="${x}" y="${h / 2 - 5}" width="40" height="14" rx="7" fill="${color}"/>`; x += 48; }
  }
  return `<svg viewBox="0 0 ${x} ${h + 4}" width="${x * .9}" height="${(h + 4) * .9}" aria-hidden="true" style="vertical-align:middle">${out}</svg>`;
}

function mountHorn(el, p) {
  const cap = p.easy ? 3 : 6; let seq = '', playing = false, finished = false; const timers = [];
  const hornSvg = `<svg class="c5-hornsvg" viewBox="0 0 200 150" aria-hidden="true">
    <ellipse cx="100" cy="142" rx="70" ry="6" fill="#000" opacity=".35"/><rect x="40" y="118" width="120" height="20" rx="6" fill="url(#c5mBrass)" stroke="#5a3e0e" stroke-width="2"/>
    <rect x="52" y="60" width="26" height="62" rx="8" fill="url(#c5mBrassH)" stroke="#5a3e0e" stroke-width="2"/><rect x="87" y="30" width="26" height="92" rx="8" fill="url(#c5mBrassH)" stroke="#5a3e0e" stroke-width="2"/><rect x="122" y="76" width="26" height="46" rx="8" fill="url(#c5mBrassH)" stroke="#5a3e0e" stroke-width="2"/>
    <ellipse cx="65" cy="62" rx="9" ry="4" fill="#2a1d0c"/><ellipse cx="100" cy="32" rx="9" ry="4" fill="#2a1d0c"/><ellipse cx="135" cy="78" rx="9" ry="4" fill="#2a1d0c"/>
    <path d="M52 66h26M87 38h26M122 82h26" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>
    ${[1, 2, 3].map(k => `<path class="c5-wv w${k}" d="M${100 - 30 - k * 14} ${30 - k * 6}Q${100 - 46 - k * 14} 60 ${100 - 30 - k * 14} ${90 + k * 6}M${100 + 30 + k * 14} ${30 - k * 6}Q${100 + 46 + k * 14} 60 ${100 + 30 + k * 14} ${90 + k * 6}" fill="none" stroke="#f4f8fb" stroke-width="4" stroke-linecap="round"/>`).join('')}</svg>`;
  el.innerHTML = `${MODAL_DEFS}<div class="c5-wrap"><p class="c5-lead">הרכבת מתקרבת לתחנה, וצריך להודיע על כך בצפירה. בספר הכללים שעל המדף כתוב איך נראה כל אות. הרכב את האות ״הגעה לתחנה״ ומשוך בחבל.${p.easy ? ' האות הזה מורכב משלושה צלילים.' : ''}</p>
    <div class="c5-panel"><div class="c5-hornp">${hornSvg}<div class="c5-disp screen" aria-live="polite"></div>
    <div class="c5-keys"><button type="button" class="xb" data-k="S"><svg viewBox="0 0 56 16" aria-hidden="true"><circle cx="28" cy="8" r="7" fill="#2a1606"/></svg>קצר</button><button type="button" class="xb" data-k="L"><svg viewBox="0 0 56 16" aria-hidden="true"><rect x="8" y="1" width="40" height="14" rx="7" fill="#2a1606"/></svg>ארוך</button></div>
    <div class="c5-ctl"><button type="button" class="xb ghost sm" data-undo>מחיקת הצליל האחרון</button><button type="button" class="xb ghost sm" data-clear>ניקוי</button></div>
    <button type="button" class="xb gold c5-pull" data-pull>למשוך בחבל</button></div></div></div>`;
  injectCss(el);
  const disp = el.querySelector('.c5-disp'), hsvg = el.querySelector('.c5-hornsvg');
  const drawDisp = () => {
    let x = 14, out = '';
    for (let i = 0; i < cap; i++) {
      const ch = seq[i];
      if (ch === 'S') { out += `<circle class="c5-dsl" data-i="${i}" cx="${x + 12}" cy="26" r="11" fill="#7cf2b0"/>`; x += 38; }
      else if (ch === 'L') { out += `<rect class="c5-dsl" data-i="${i}" x="${x}" y="15" width="62" height="22" rx="11" fill="#7cf2b0"/>`; x += 76; }
      else { out += `<circle cx="${x + 12}" cy="26" r="9" fill="none" stroke="#2c3b33" stroke-width="2.5" stroke-dasharray="4 4"/>`; x += 38; }
    }
    disp.innerHTML = `<svg viewBox="0 0 ${Math.max(x, 120)} 52" role="img" aria-label="${seq ? esc(seq.split('').map(c => c === 'S' ? 'קצר' : 'ארוך').join(', ')) : 'עוד לא הוקלד אות'}">${out}</svg>`;
  };
  const tick = (c) => { if (G.tone) G.tone(c === 'S' ? 880 : 620, c === 'S' ? .09 : .22, { type: 'triangle', vol: .12 }); };
  const setBusy = b => { el.querySelectorAll('button').forEach(x => { x.disabled = b; }); };
  const play = () => {
    playing = true; setBusy(true); hsvg.classList.add('play'); p.sfx('click');
    let t = .2; const events = [];
    [...seq].forEach((c, i) => {
      const d = c === 'S' ? .28 : .85;
      if (G.tone) {
        G.tone(740, d, { type: 'triangle', vol: .17, att: .03, vib: 5, at: t });
        G.tone(932, d, { type: 'triangle', vol: .14, att: .03, vib: 5, at: t });
        G.tone(1480, d, { type: 'sine', vol: .04, att: .04, at: t });
      }
      if (G.hiss) G.hiss(d, { f: 2200, q: 1.2, vol: .05, at: t });
      events.push([t, d, i]); t += d + .2;
    });
    events.forEach(([st, d, i]) => {
      timers.push(setTimeout(() => { const n = disp.querySelector(`[data-i="${i}"]`); if (n) n.classList.add('lit'); }, st * 1000));
      timers.push(setTimeout(() => { const n = disp.querySelector(`[data-i="${i}"]`); if (n) n.classList.remove('lit'); }, (st + d) * 1000));
    });
    timers.push(setTimeout(() => {
      hsvg.classList.remove('play'); playing = false; setBusy(false);
      if (seq === TARGET_SIGNAL) { finished = true; setBusy(true); timers.push(setTimeout(() => p.solve(), 350)); return; }
      const other = SIGNALS.find(s => s.seq === seq);
      p.wrong(other ? `זה אות ״${other.name}״. חפש בספר הכללים את השורה ״הגעה לתחנה״.` : 'את האות הזה אין בספר הכללים. עיין שוב בשורה ״הגעה לתחנה״.');
    }, (t + .1) * 1000));
  };
  el.addEventListener('click', e => {
    if (playing || finished) return;
    const k = e.target.closest('[data-k]'), u = e.target.closest('[data-undo]'), c = e.target.closest('[data-clear]'), pu = e.target.closest('[data-pull]');
    if (k) { if (seq.length >= cap) { p.sfx('locked'); p.say('האות ארוך מדי. מחק צליל או נקה ונסה שוב.'); return; } seq += k.dataset.k; tick(k.dataset.k); drawDisp(); }
    else if (u) { seq = seq.slice(0, -1); p.sfx('click'); drawDisp(); }
    else if (c) { seq = ''; p.sfx('click'); drawDisp(); }
    else if (pu) { if (!seq) { p.wrong('קודם הרכב אות בעזרת הכפתורים קצר וארוך.'); return; } play(); }
  });
  drawDisp();
  return () => timers.forEach(clearTimeout);
}

/* =====================================================================
   תוכן הצגה: ספר הכללים והפתק
   ===================================================================== */
function bookHtml() {
  const rows = SIGNALS.map(s => `<tr><td>${esc(s.name)}</td><td>${sigSvg(s.seq, '#5a1220')}</td></tr>`).join('');
  return `<style>.c5b{font-size:17px;line-height:1.55}.c5b h3{margin:0 0 6px;font-size:24px}.c5b h4{margin:14px 0 4px;font-size:18px;color:#5a1220}.c5b table{width:100%;border-collapse:collapse;margin-top:6px}.c5b td{padding:8px 6px;border-bottom:1px dashed #a8874c;vertical-align:middle}.c5b td:first-child{font-weight:800;width:42%}.c5b .lg{display:flex;gap:16px;flex-wrap:wrap;margin:4px 0 0;font-size:15px}</style>
  <div class="paper c5b"><h3>ספר הכללים של הקטר</h3>
  <h4>עמוד 1: לחץ הקיטור</h4><p style="margin:0">הלחץ נקרא במדים. כל מחוג צריך לעמוד בקטע הירוק. כל שסתום פועל על שני מדים בבת אחת, ולא על מד אחד.</p>
  <h4>עמוד 2: אותות צפירה</h4><p style="margin:0">צלילים קצרים וארוכים, בסדר הנכון.</p>
  <div class="lg"><span>${sigSvg('S', '#5a1220')} קצר</span><span>${sigSvg('L', '#5a1220')} ארוך</span></div>
  <table>${rows}</table></div>`;
}
const NOTE_HTML = `<div class="paper" style="font-size:18px;line-height:1.7;transform:rotate(-.6deg)"><h3 style="font-size:24px;margin:0 0 8px">לנוסע הנכבד,</h3>
<p style="margin:0 0 8px">אם אתה קורא את הפתק הזה, הגעת עד הקטר. כל הכבוד!</p>
<p style="margin:0 0 8px">הנהג יצא לפני שעות, ואני, הכרטיסן הזקן, כבר לא מספיק לרוץ בין הקרונות. הקיטור רוצה סבלנות: כל שסתום מזיז שני מדים, לא אחד. והמסילה צריכה להיות רציפה עד תחנת הבוקר.</p>
<p style="margin:0 0 8px">את ידית הבלם אפשר למשוך רק כשהקטר רגוע. הקוד שלה נמצא בכרטיסי הנסיעה שאספת בדרך: ארבע ספרות, לפי סדר הסמלים שעל הלוח.</p>
<p style="margin:0 0 8px">אני מאמין שתצליח. השחר כבר מתקרב, אבל יש עוד זמן.</p>
<p style="margin:0;font-weight:800;color:#5a1220">הכרטיסן הזקן</p></div>`;

/* =====================================================================
   הגדרת הקרון
   ===================================================================== */
G.car({
  id: 'loco', n: 5, name: 'הקטר', scenery: 'dawn',
  enterText: 'הגעת אל הקטר, הקרון האחרון בדרך. אין כאן נהג, רק קיטור שקט, אש זוהרת ומדים שרועדים. מבעד לחלונות השמיים מחווירים: עוד מעט שחר. כדי לעצור את הרכבת צריך להרגיע את הקיטור, לסדר את המסילה ולפתוח את הבלם.',
  items: {},
  combos: [],
  puzzles: {
    gauges: {
      title: 'מדי הלחץ', kind: 'main',
      hints: [
        'על לוח הקטר שלושה מדים עם קטע ירוק, ומתחתם שלושה שסתומים. ליד כל מד כתוב היעד שלו.',
        'כל שסתום מזיז שני מדים בו זמנית. סובב שסתום אחד וראה אילו שני מחוגים זזו. כך תמפה את שלושת השסתומים.',
        'שסתום א׳ מזיז את מד 1 ו־2, שסתום ב׳ את מד 2 ו־3, שסתום ג׳ את מד 1 ו־3. סובב את א׳ פעמיים, את ב׳ פעם אחת ואת ג׳ שלוש פעמים קדימה.'
      ],
      mount: mountGauges,
      onSolve(ctx) { ctx.say('הלחץ התייצב. שלושת המחוגים עומדים בירוק והקיטור שקט.'); }
    },
    track: {
      title: 'מפת המסילה', kind: 'main',
      hints: [
        'המפה שעל הקיר מראה את הדרך: מהקטר בצד אחד אל תחנת הבוקר בצד השני. בלוח צריך להרכיב קו רצוף ביניהם.',
        'הקש על משבצת כדי לסובב אותה רבע סיבוב. התחל מהקטר: סובב את המשבצת הראשונה עד שהקו יוצא ממנה אל הבאה. קטע מחובר זוהר בזהב.',
        'התקדם משבצת אחרי משבצת, מהקטר אל התחנה. איפה שהזהב נעצר, שם צריך לסובב. ישר ממשיך ישר, קשת מפנה, ומשבצת עם שלוש זרועות יכולה לשמש כישר או כקשת.'
      ],
      mount: mountTrack,
      onSolve(ctx) { ctx.say('המסילה רצופה עד תחנת הבוקר. הרכבת יכולה להיעצר שם.'); }
    },
    brake: {
      title: 'ידית הבלם', kind: 'main',
      hints: [
        'על לוח הבלם ארבעה סמלים: ירח, ספל, ארגז ומעטפה. אותם סמלים מודפסים על כרטיסי הנסיעה שמצאת בקרונות 1 עד 4.',
        'פתח את הפנקס וחפש את כרטיסי הנסיעה. לכל סמל בלוח, משמאל לימין, כתוב את הספרה שעל הכרטיס עם אותו סמל.',
        'ירח 2, ספל 8, ארגז 5, מעטפה 3. הקוד הוא 2853.'
      ],
      mount: mountBrake
    },
    coal: {
      title: 'דוד הפחם', kind: 'bonus',
      hints: [
        'בדלת התנור יש סרגל לחץ עם קטע ירוק. המחוג נע לאורכו הלוך ושוב.',
        'לחץ על ״הוסף פחם״ בדיוק כשהמחוג בתוך הקטע הירוק. אל תמהר, עדיף לחכות לסיבוב הבא.',
        'עקוב אחרי המחוג כשהוא מתקרב לירוק, ולחץ כשהוא באמצע. חמש הצלחות (שלוש במצב משפחתי) מציתות את האש. פספוס רק מחליש מעט את הלהבה.'
      ],
      mount: mountCoal
    },
    horn: {
      title: 'צופר הקטר', kind: 'bonus',
      hints: [
        'ספר הכללים מונח על המדף משמאל. בעמוד השני כתוב איך נראה כל אות צפירה.',
        'מצא בספר את השורה ״הגעה לתחנה״. נקודה היא צליל קצר ופס הוא צליל ארוך. הרכב את אותו סדר בכפתורים ומשוך בחבל.',
        'הגעה לתחנה: ארוך, קצר, ארוך. לחץ ארוך, קצר, ארוך ומשוך בחבל.'
      ],
      mount: mountHorn,
      onSolve(ctx) { ctx.say('הצופר מהדהד בעמק. תחנת הבוקר שומעת אותך.'); }
    }
  },

  

  hs: {
    gauges(ctx, item) {
      if (item) return;
      if (ctx.solved('gauges')) return ctx.say('שלושת המחוגים עומדים בקטע הירוק. הקיטור רגוע.');
      ctx.open('gauges');
    },
    track(ctx, item) {
      if (item) return;
      if (ctx.solved('track')) return ctx.say('הקו מסומן בזהב מהמחסן ועד תחנת הבוקר. המסילה רצופה.');
      ctx.note('מפת המסילה: צריך קו רצוף מהקטר אל תחנת הבוקר');
      ctx.open('track');
    },
    brake(ctx, item) {
      if (item) return;
      if (ctx.solved('brake')) return ctx.say('הבלם מוכן. הידית משוחררת ומחכה למשיכה.');
      const g = ctx.solved('gauges'), t = ctx.solved('track');
      if (!g || !t) {
        ctx.sfx('locked');
        const need = !g && !t ? 'להרגיע את מדי הלחץ ולסדר את המסילה' : !g ? 'להרגיע את מדי הלחץ' : 'לסדר את המסילה';
        return ctx.say(`לוח הבלם נעול. הבלם מחובר לקיטור ולמסילה, ולכן קודם צריך ${need}.`);
      }
      ctx.open('brake');
    },
    firebox(ctx, item) {
      if (item) return;
      if (ctx.solved('coal')) return ctx.say('האש בוערת בעוז. הדוד מלא פחם.');
      ctx.open('coal');
    },
    horn(ctx, item) {
      if (item) return;
      if (ctx.solved('horn')) return ctx.say('הצופר כבר הודיע על ההגעה לתחנה.');
      ctx.open('horn');
    },
    rulebook(ctx, item) {
      if (item) return;
      ctx.note('ספר הכללים: כל שסתום פועל על שני מדים');
      ctx.view({ title: 'ספר הכללים של הקטר', html: bookHtml(), note: 'אותות צפירה: יציאה ארוך־ארוך. אזהרה שלושה קצרים. בקשת עצירה קצר־ארוך־קצר. הגעה לתחנה ארוך־קצר־ארוך' });
    },
    note(ctx, item) {
      if (item) return;
      ctx.view({ title: 'פתק מהכרטיסן הזקן', html: NOTE_HTML, note: 'הפתק: קוד הבלם הוא ארבע ספרות מכרטיסי הנסיעה, לפי סדר הסמלים שעל לוח הבלם' });
    },
    levers(ctx, item) {
      if (item) return;
      ctx.say('המווסת והמהפך. הם ננעלו במקומם והרכבת ממשיכה לבד. אין צורך לגעת בהם.');
    },
    tender(ctx, item) {
      if (item) return;
      ctx.say(ctx.solved('coal') ? 'ערימת פחם שחורה וגבוהה. עוד הרבה לילות של נסיעה.' : 'ערימת פחם שחורה וגבוהה, ומעדר נשען עליה. את הפחם הזה מכניסים לתנור, בדלת האש שבמרכז.');
    }
  },

  
});
};
