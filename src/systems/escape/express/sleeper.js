// אקספרס חצות — קרון 4, השינה: החידות, החפצים ומה שקורה כשנוגעים בכל דבר. בלי ציור של הקרון עצמו: הוא תלת־ממדי (build.js), והנקודות בו נקראות לפי שמות ה-hs שכאן.
export default (G) => {
'use strict';
const art = G.art, esc = G.esc;
const r1 = n => Math.round(n * 10) / 10;

/* ---------------- data ---------------- */
const FAM = ['כהן', 'לוי', 'מזרחי', 'פרץ'];
const SOL = [1, 0, 2, 3];            // cabin index -> family index (cabin 1 = לוי, 2 = כהן, 3 = מזרחי, 4 = פרץ)
const CLUES = [
  { src: 'התווית על המזוודה החומה', txt: 'משפחת מזרחי ישנה בתא 3.',
    test: q => q[2] < 0 ? null : q[2] === 2 },
  { src: 'רשימת הנוסעים', txt: 'משפחת כהן ביקשה תא שקט באמצע הקרון, לא בקצה (לא תא 1 ולא תא 4).',
    test: q => q[0] < 0 ? null : (q[0] === 1 || q[0] === 2) },
  { src: 'התווית על קופסת הכובע', txt: 'משפחת פרץ ישנה בתא שצמוד לתא של משפחת מזרחי.',
    test: q => (q[3] < 0 || q[2] < 0) ? null : Math.abs(q[3] - q[2]) === 1 },
  { src: 'הפתק של הכרטיסן', txt: 'משפחת לוי לא ישנה בתא שצמוד לתא של משפחת מזרחי.',
    test: q => (q[1] < 0 || q[2] < 0) ? null : Math.abs(q[1] - q[2]) !== 1 }
];
const CLUE_NOTES = [
  'תווית המזוודה החומה: משפחת מזרחי בתא 3.',
  'רשימת הנוסעים: משפחת כהן לא בקצה הקרון (לא בתא 1 ולא בתא 4).',
  'תווית קופסת הכובע: משפחת פרץ בתא שצמוד למזרחי.',
  'פתק הכרטיסן: משפחת לוי לא בתא שצמוד למזרחי.'
];

const KEYS = [
  { name: 'אדום', c: '#e2504b', d: '#8a1f1c', m: 72, sh: 'circle' },
  { name: 'כתום', c: '#f2923d', d: '#9a4c0b', m: 74, sh: 'square' },
  { name: 'צהוב', c: '#f5d03f', d: '#9a7a08', m: 76, sh: 'triangle' },
  { name: 'ירוק', c: '#47b872', d: '#1d6b3c', m: 79, sh: 'diamond' },
  { name: 'כחול', c: '#4a8de6', d: '#1d4a8f', m: 81, sh: 'pentagon' },
  { name: 'סגול', c: '#9b63d9', d: '#53288f', m: 84, sh: 'star' }
];
const MEL = [2, 4, 3, 1, 0, 3, 5];       // yellow blue green orange red green purple
const MEL_EASY = [2, 4, 3, 1, 0];

let EASY = false;                        // refreshed on every render / handler call
let LAMP_LIVE = null;                    // puzzle-local state of the lamps puzzle (for the dynamic hint)
let DIFF_LIVE = null;

/* ---------------- tiny shape helper (also used for colour-blind friendly symbols) ---------------- */
function shape(kind, cx, cy, r, fill, extra = '') {
  const pts = (n, rot, rad, inner) => {
    const out = [];
    const total = inner ? n * 2 : n;
    for (let i = 0; i < total; i++) {
      const a = rot + i * Math.PI * 2 / total;
      const rr = inner && i % 2 ? rad * inner : rad;
      out.push(r1(cx + Math.cos(a) * rr) + ',' + r1(cy + Math.sin(a) * rr));
    }
    return out.join(' ');
  };
  const top = -Math.PI / 2;
  switch (kind) {
    case 'circle': return `<circle cx="${cx}" cy="${cy}" r="${r1(r * .78)}" fill="${fill}" ${extra}/>`;
    case 'square': return `<rect x="${r1(cx - r * .7)}" y="${r1(cy - r * .7)}" width="${r1(r * 1.4)}" height="${r1(r * 1.4)}" rx="${r1(r * .12)}" fill="${fill}" ${extra}/>`;
    case 'triangle': return `<polygon points="${pts(3, top, r * 1.05)}" fill="${fill}" ${extra}/>`;
    case 'diamond': return `<polygon points="${cx},${r1(cy - r)} ${r1(cx + r * .78)},${cy} ${cx},${r1(cy + r)} ${r1(cx - r * .78)},${cy}" fill="${fill}" ${extra}/>`;
    case 'pentagon': return `<polygon points="${pts(5, top, r)}" fill="${fill}" ${extra}/>`;
    default: return `<polygon points="${pts(5, top, r * 1.05, .45)}" fill="${fill}" ${extra}/>`;
  }
}

/* the coloured-dots sheet: used in the scene close-up, the bag, and inside the music box puzzle */
function sheetSvg(easy, w = 540) {
  const mel = easy ? MEL_EASY : MEL, n = mel.length, gap = easy ? 96 : 72;
  const x0 = (540 - (n - 1) * gap) / 2;
  let s = `<svg viewBox="0 0 540 170" style="width:min(${w}px,100%);height:auto;display:block" role="img" aria-label="דף נקודות צבעוניות">
  <defs><linearGradient id="c4shp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf1d6"/><stop offset="1" stop-color="#e4d2a2"/></linearGradient></defs>
  <rect x="4" y="6" width="532" height="158" rx="8" fill="url(#c4shp)" stroke="#b79a58" stroke-width="2"/>
  <path d="M4 38H536" stroke="#b79a58" stroke-width="1.5" opacity=".6"/>
  <text x="270" y="30" text-anchor="middle" font-size="19" font-weight="800" fill="#5a1220">ניגון לילה טוב</text>`;
  for (let i = 0; i < n - 1; i++) s += `<path d="M${x0 + i * gap + 30} 98H${x0 + (i + 1) * gap - 30}" stroke="#8c7440" stroke-width="2.5" stroke-dasharray="3 6" stroke-linecap="round"/>`;
  mel.forEach((k, i) => {
    const K = KEYS[k], cx = x0 + i * gap;
    s += `<circle cx="${cx}" cy="100" r="26" fill="${K.d}" opacity=".5" transform="translate(2 3)"/><circle cx="${cx}" cy="100" r="25" fill="${K.c}" stroke="${K.d}" stroke-width="3"/>
    <ellipse cx="${cx - 7}" cy="90" rx="9" ry="5" fill="#fff" opacity=".4"/>${shape(K.sh, cx, 101, 11, '#fff', 'opacity=".72"')}
    <text x="${cx}" y="152" text-anchor="middle" font-size="19" font-weight="800" fill="#3a2a14">${i + 1}</text>`;
  });
  return s + '</svg>';
}

/* ---------------- scene art ---------------- */


























const STAR_LABEL = [[0, -17], [17, -9], [19, 6], [17, 6], [10, -15], [18, -6], [19, 9], [12, 16], [17, 11], [-17, 11], [-18, 6], [-19, 6], [-18, -9]];
const STAR_PTS = [[200, 30], [262, 62], [262, 128], [222, 160], [222, 206], [264, 206], [264, 240], [222, 240], [222, 296], [178, 296], [178, 160], [138, 128], [138, 62]];

/* ---------------- puzzle logic helpers (also exposed on the car for tests) ---------------- */
function lampNb(i, easy) {
  if (easy) return [i - 1, i, i + 1].filter(j => j >= 0 && j < 5);
  const r = Math.floor(i / 3), c = i % 3, out = [i];
  if (r > 0) out.push(i - 3);
  if (r < 2) out.push(i + 3);
  if (c > 0) out.push(i - 1);
  if (c < 2) out.push(i + 1);
  return out;
}
const lampEff = easy => Array.from({ length: easy ? 5 : 9 }, (_, i) => lampNb(i, easy).reduce((m, j) => m | (1 << j), 0));
const popc = x => { let c = 0; while (x) { c += x & 1; x >>= 1; } return c; };
const lampBits = s => s.reduce((m, v, i) => m | (v ? 1 << i : 0), 0);
function lampSolve(bits, easy) {
  const N = easy ? 5 : 9, eff = lampEff(easy);
  let best = null;
  for (let m = 0; m < (1 << N); m++) {
    let x = 0;
    for (let i = 0; i < N; i++) if ((m >> i) & 1) x ^= eff[i];
    if (x === bits && (best === null || popc(m) < popc(best))) best = m;
  }
  return best === null ? null : Array.from({ length: N }, (_, i) => i).filter(i => (best >> i) & 1);
}
function lampGen(easy, rnd = Math.random) {
  const N = easy ? 5 : 9, eff = lampEff(easy);
  for (let tries = 0; tries < 400; tries++) {
    const k = easy ? 2 : 3 + (rnd() < .5 ? 1 : 0), cells = [];
    while (cells.length < k) { const c = Math.floor(rnd() * N); if (!cells.includes(c)) cells.push(c); }
    let x = 0; cells.forEach(c => { x ^= eff[c]; });
    const lit = popc(x);
    if (!x || lit < (easy ? 2 : 3) || lit > N - 1) continue;
    const sol = lampSolve(x, easy);
    if (!sol || sol.length < (easy ? 2 : 3)) continue;
    return Array.from({ length: N }, (_, i) => !!((x >> i) & 1));
  }
  return easy ? [true, true, false, true, false] : [true, false, true, false, true, false, true, false, false];
}
const CELL9 = ['הפינה העליונה משמאל', 'האמצע למעלה', 'הפינה העליונה מימין', 'האמצע משמאל', 'המרכז', 'האמצע מימין', 'הפינה התחתונה משמאל', 'האמצע למטה', 'הפינה התחתונה מימין'];
const CELL5 = ['הראשונה משמאל', 'השנייה', 'האמצעית', 'הרביעית', 'האחרונה מימין'];

const DIFFS = [
  { x: 118, y: 66, r: 30, name: 'הירח בחלון' },
  { x: 226, y: 94, r: 30, name: 'האהיל של המנורה' },
  { x: 322, y: 72, r: 30, name: 'מחוגי השעון' },
  { x: 203, y: 200, r: 30, name: 'הפס על השמיכה' },
  { x: 94, y: 270, r: 28, name: 'נעלי הבית' }
];

/* ---------------- shared puzzle styling ---------------- */
const CSS = `
.c4-wrap{display:grid;gap:12px;position:relative}
.c4-card{background:linear-gradient(165deg,#1d2c66,#0d1638);border:2px solid #b8923f;border-radius:14px;padding:10px;box-shadow:inset 0 0 28px rgba(0,0,0,.45),0 4px 14px rgba(0,0,0,.35)}
.c4-intro{margin:0;font-size:15px;color:var(--cream2);text-align:center}
.c4-msg{margin:0;min-height:1.7em;text-align:center;font-weight:800;color:var(--gold)}
.c4-msg.bad{color:#ffa49e}.c4-msg.ok{color:var(--ok)}
.c4-cab:focus-visible,.c4-tag:focus-visible,.c4-key:focus-visible,.c4-lamp:focus-visible{outline:3px solid var(--gold);outline-offset:2px}
@keyframes c4pop{from{transform:scale(1.4) rotate(-8deg);opacity:0}}
@keyframes c4sh{20%,60%{transform:translateX(-4px)}40%,80%{transform:translateX(4px)}}
@keyframes c4draw{to{stroke-dashoffset:0}}
@keyframes c4np{50%{opacity:.2}}
/* cabins */
.c4-cabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;direction:ltr}
.c4-cab{position:relative;display:grid;grid-template-rows:auto 1fr;min-height:118px;padding:0;overflow:hidden;border-radius:10px;border:2px solid #c9a24a;cursor:pointer;color:var(--cream);background:repeating-linear-gradient(90deg,#27408c 0 9px,#3e5bb0 9px 13px,#1b2e6c 13px 24px);box-shadow:0 4px 10px rgba(0,0,0,.5),inset 0 -28px 26px rgba(0,0,0,.35)}
.c4-no{display:block;background:linear-gradient(#f3d07a,#b8862b);color:#2a1606;font:400 20px/26px var(--fd);border-bottom:2px solid #6e4b12;text-align:center}
.c4-slot{display:grid;place-items:center;padding:6px 3px}
.c4-q{font:400 38px var(--fd);color:rgba(246,234,208,.32)}
.c4-fam{display:block;background:linear-gradient(#fbf1d6,#e4d2a2);color:#2a1a10;font-weight:800;font-size:17px;padding:8px 5px;border-radius:5px;border:1px solid #a8874c;box-shadow:0 3px 6px rgba(0,0,0,.5);transform:rotate(-3deg);animation:c4pop .25s ease-out;max-width:100%;text-align:center}
.c4-cab.target{box-shadow:0 0 0 3px rgba(255,207,74,.6),0 0 18px rgba(255,207,74,.45)}
.c4-cab.win{border-color:var(--ok);box-shadow:0 0 0 3px rgba(70,192,143,.6),0 0 18px rgba(70,192,143,.5)}
.c4-tags{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
.c4-tag{position:relative;min-width:76px;min-height:50px;padding:6px 14px 6px 14px;padding-inline-start:28px;border:1px solid #a8874c;border-radius:14px 5px 5px 14px;background:linear-gradient(#fbf1d6,#e4d2a2);color:#2a1a10;font-weight:800;font-size:18px;cursor:pointer;box-shadow:0 3px 6px rgba(0,0,0,.45);display:grid;justify-items:center;align-content:center;line-height:1.1;transition:transform .12s}
.c4-tag::before{content:"";position:absolute;inset-inline-start:9px;top:50%;width:10px;height:10px;margin-top:-5px;border-radius:50%;background:#14214e;box-shadow:inset 0 1px 2px #000}
.c4-tag.sel{transform:translateY(-4px);box-shadow:0 0 0 3px var(--gold),0 8px 14px rgba(0,0,0,.5)}
.c4-tag.used{opacity:.5}
.c4-tag small{font-size:12px;font-weight:800;color:#b0302a}
.c4-clues{margin:0;padding:0;list-style:none;display:grid;gap:9px}
.c4-clues li{display:flex;gap:10px;align-items:flex-start;font-size:15.5px;line-height:1.35}
.c4-st{flex:none;width:24px;height:24px;border-radius:50%;border:2px solid #8c7440;display:grid;place-items:center;margin-top:1px}
.c4-st svg{width:15px;height:15px}
.c4-clues li.ok .c4-st{background:#46c08f;border-color:#1f7a57}
.c4-clues li.bad .c4-st{background:#f0605b;border-color:#a3302b}
.c4-clues b{color:#5a1220}
/* music box */
.c4-mbsvg{width:100%;height:auto;display:block;max-width:520px;margin:0 auto}
.c4-tooth{transition:transform .08s}
.c4-tooth.hit{transform:translateY(5px)}
.c4-prog{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;min-height:26px}
.c4-pd{width:22px;height:22px;border-radius:50%;border:2px solid #b8923f;background:rgba(0,0,0,.3);transition:background .15s,transform .15s}
.c4-pd.on{transform:scale(1.12);border-color:#fff}
.c4-pd.bad{animation:c4sh .4s}
.c4-keys{display:flex;gap:6px;justify-content:center;direction:ltr}
.c4-key{flex:1 1 0;max-width:86px;min-width:0;min-height:86px;display:grid;justify-items:center;align-content:center;gap:4px;padding:6px 2px;border-radius:14px;border:2px solid var(--d);background:linear-gradient(var(--c),var(--d));color:var(--t,#fff);cursor:pointer;box-shadow:0 5px 0 rgba(0,0,0,.45),inset 0 2px 0 rgba(255,255,255,.4);transition:transform .06s}
.c4-key:active,.c4-key.hit{transform:translateY(4px);box-shadow:0 1px 0 rgba(0,0,0,.45),inset 0 2px 0 rgba(255,255,255,.4);filter:brightness(1.22)}
.c4-key svg{width:30px;height:30px}
.c4-key span{font-size:13px;font-weight:800}
@media (max-width:380px){.c4-fam{font-size:15px;padding:7px 2px}.c4-keys{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}.c4-key{max-width:none}}
/* lamps */
.c4-lgrid{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:5px;width:min(100%,var(--w));margin:0 auto;padding:10px;border-radius:14px;border:2px solid #b8923f;background:linear-gradient(170deg,#1b2a66,#0a1233);box-shadow:inset 0 0 30px rgba(0,0,0,.55),0 6px 16px rgba(0,0,0,.4);direction:ltr;transition:filter .6s}
.c4-lgrid.dark{filter:brightness(.62)}
.c4-lamp{padding:0;border:0;background:transparent;cursor:pointer;min-width:0;display:block;-webkit-tap-highlight-color:transparent}
.c4-lamp svg{display:block;width:100%;height:auto;overflow:visible}
.c4-bulb{fill:#39467c;transition:fill .25s}
.c4-glow,.c4-cone{opacity:0;transition:opacity .3s}
.c4-lamp.on .c4-bulb{fill:#ffe9a8}
.c4-lamp.on .c4-glow,.c4-lamp.on .c4-cone{opacity:1}
.c4-lamp:active svg{transform:scale(.95)}
.c4-lamp.pulse svg{animation:c4pop .22s ease-out}
.c4-stat{display:flex;gap:16px;justify-content:center;flex-wrap:wrap;font-weight:800;color:var(--cream2)}
.c4-stat b{color:var(--gold);font-family:var(--fd);font-weight:400;font-size:20px}
/* stars */
.c4-sky{width:100%;max-width:560px;margin:0 auto;display:block;border-radius:12px;border:2px solid #b8923f;background:#070d33;touch-action:manipulation;cursor:pointer}
.c4-sl{stroke-dasharray:var(--l);stroke-dashoffset:var(--l);animation:c4draw .45s ease-out forwards}
.c4-sl.old{animation:none;stroke-dashoffset:0}
.c4-next{animation:c4np 1.2s ease-in-out infinite}
/* differences */
.c4-dgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:10px}
.c4-pic{width:100%;height:auto;display:block;border-radius:10px;border:2px solid #b8923f;cursor:crosshair;touch-action:manipulation;background:#101a44}
.c4-ring{stroke-dasharray:230;stroke-dashoffset:230;animation:c4draw .5s ease-out forwards}
.c4-miss{animation:c4np .6s ease-out forwards}
.c4-count{display:flex;gap:8px;justify-content:center;align-items:center;font-weight:800}
.c4-count i{width:22px;height:22px;border-radius:50%;border:2px solid #b8923f;background:rgba(0,0,0,.3);transition:background .2s}
.c4-count i.on{background:var(--gold);border-color:#fff0b8}
@media (prefers-reduced-motion:reduce){.c4-sl,.c4-ring{animation:none;stroke-dashoffset:0}.c4-next,.c4-cab *,.c4-pd.bad{animation:none}}
`;
function addStyle(el) { const s = document.createElement('style'); s.textContent = CSS; el.appendChild(s); }
const ICO_OK = '<svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICO_NO = '<svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>';

/* ================= puzzle 1: cabins (logic grid) ================= */
function mountCabins(el, p) {
  addStyle(el);
  const st = p.st;
  if (!Array.isArray(st.as)) st.as = [-1, -1, -1, -1];
  if (p.easy && !st.pre) { st.pre = 1; st.as[2] = 2; }
  let sel = -1, finished = false, timer = 0;
  const root = document.createElement('div'); root.className = 'c4-wrap';
  root.innerHTML = `<p class="c4-intro">התאים ממוספרים 1 עד 4, משמאל לימין. לחץ על שם משפחה ואחר כך על התא שלה.${p.easy ? ' משפחת מזרחי כבר בתא 3, משם מתחילים.' : ''}</p>
    <div class="c4-cabs"></div><div class="c4-tags"></div><p class="c4-msg" aria-live="polite"></p>
    <div class="paper"><h3 style="font-size:19px;margin-bottom:8px">מה גילית בקרון</h3><ul class="c4-clues"></ul></div>
    <div class="xrow" style="justify-content:center"><button type="button" class="xb ghost sm" data-reset>נקה הכול</button></div>`;
  el.appendChild(root);
  const cabs = root.querySelector('.c4-cabs'), tags = root.querySelector('.c4-tags'), msg = root.querySelector('.c4-msg'), list = root.querySelector('.c4-clues');
  const pos = () => { const q = [-1, -1, -1, -1]; st.as.forEach((f, c) => { if (f >= 0) q[f] = c; }); return q; };
  const say = (t, k) => { msg.textContent = t || ''; msg.className = 'c4-msg' + (k ? ' ' + k : ''); };
  function draw() {
    const q = pos();
    cabs.innerHTML = [0, 1, 2, 3].map(c => {
      const f = st.as[c];
      return `<button type="button" class="c4-cab${sel >= 0 ? ' target' : ''}${finished ? ' win' : ''}" data-c="${c}" aria-label="תא ${c + 1}${f >= 0 ? ', משפחת ' + FAM[f] : ', ריק'}"><span class="c4-no">${c + 1}</span><span class="c4-slot">${f >= 0 ? `<span class="c4-fam">${FAM[f]}</span>` : '<span class="c4-q">?</span>'}</span></button>`;
    }).join('');
    tags.innerHTML = FAM.map((n, f) => `<button type="button" class="c4-tag${sel === f ? ' sel' : ''}${q[f] >= 0 ? ' used' : ''}" data-f="${f}" aria-pressed="${sel === f}">${n}${q[f] >= 0 ? `<small>תא ${q[f] + 1}</small>` : ''}</button>`).join('');
    list.innerHTML = CLUES.map(c => {
      const r = c.test(q);
      return `<li class="${r === true ? 'ok' : r === false ? 'bad' : ''}"><span class="c4-st">${r === true ? ICO_OK : r === false ? ICO_NO : ''}</span><span><b>${c.src}:</b> ${c.txt}</span></li>`;
    }).join('');
  }
  function check() {
    const q = pos();
    if (q.some(v => v < 0)) { say(''); return; }
    const res = CLUES.map(c => c.test(q));
    if (res.every(r => r === true)) {
      finished = true; sel = -1; draw(); say('כל הרמזים מסתדרים. כולם במקומם!', 'ok');
      p.sfx('unlock');
      timer = setTimeout(() => p.solve(), 900);
    } else {
      const i = res.findIndex(r => r === false);
      say(`משהו לא מסתדר: ${CLUES[i].src}.`, 'bad');
      p.wrong(`הרמז "${CLUES[i].src}" לא מסתדר.`);
    }
  }
  root.addEventListener('click', e => {
    if (finished) return;
    if (e.target.closest('[data-reset]')) { st.as = [-1, -1, -1, -1]; sel = -1; p.sfx('click'); say(''); draw(); return; }
    const t = e.target.closest('[data-f]'), c = e.target.closest('[data-c]');
    if (t) {
      const f = +t.dataset.f, q = pos();
      if (q[f] >= 0) { st.as[q[f]] = -1; sel = f; } else sel = sel === f ? -1 : f;
      p.sfx('click'); say(sel >= 0 ? `משפחת ${FAM[sel]}: בחר תא.` : ''); draw(); return;
    }
    if (c) {
      const i = +c.dataset.c;
      if (sel >= 0) { st.as[i] = sel; sel = -1; p.sfx('slide'); p.tone(520 + i * 70, .14, { type: 'triangle', vol: .08 }); say(''); }
      else if (st.as[i] >= 0) { sel = st.as[i]; st.as[i] = -1; p.sfx('click'); } else return;
      draw(); check();
    }
  });
  draw(); check();
  return () => clearTimeout(timer);
}

/* ================= puzzle 2: music box ================= */
function mbSvg(keys) {
  const n = keys.length, x0 = 92, x1 = 328, step = (x1 - x0) / (n - 1);
  let s = `<svg class="c4-mbsvg" viewBox="0 0 420 224" role="img" aria-label="תיבת נגינה פתוחה עם גליל ומסרק">
  <defs><linearGradient id="c4mW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a633b"/><stop offset="1" stop-color="#4a2813"/></linearGradient>
  <linearGradient id="c4mC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#454e5b"/><stop offset=".3" stop-color="#e7edf4"/><stop offset=".62" stop-color="#9aa6b4"/><stop offset="1" stop-color="#333a44"/></linearGradient>
  <linearGradient id="c4mV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#912641"/><stop offset="1" stop-color="#3a0916"/></linearGradient>
  <linearGradient id="c4mB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe8a3"/><stop offset=".45" stop-color="#d4a443"/><stop offset="1" stop-color="#7c5414"/></linearGradient></defs>
  <ellipse cx="210" cy="214" rx="196" ry="8" fill="#000" opacity=".4"/>
  <path d="M54 8H366L398 64H22Z" fill="url(#c4mV)" stroke="#5c3418" stroke-width="6" stroke-linejoin="round"/>
  <path d="M62 16H358L386 56H34Z" fill="none" stroke="#e9c36a" stroke-opacity=".5" stroke-width="2"/>
  <path d="M212 20a17 17 0 1 0 10 30a13 13 0 1 1 -10 -30z" fill="#e9c36a"/><circle cx="172" cy="30" r="2.4" fill="#fff3c0"/><circle cx="262" cy="26" r="2" fill="#fff3c0"/><circle cx="286" cy="44" r="2.6" fill="#fff3c0"/><circle cx="148" cy="46" r="1.8" fill="#fff3c0"/>
  <rect x="10" y="60" width="400" height="146" rx="15" fill="url(#c4mW)"/><rect x="10" y="60" width="400" height="146" rx="15" fill="none" stroke="#2a1608" stroke-width="3"/>
  <path d="M22 196Q120 190 210 196T398 194" stroke="#000" stroke-opacity=".18" stroke-width="3" fill="none"/><path d="M22 70Q110 66 210 71T398 69" stroke="#fff" stroke-opacity=".12" stroke-width="2.5" fill="none"/>
  <rect x="24" y="72" width="372" height="116" rx="9" fill="url(#c4mV)"/><rect x="24" y="72" width="372" height="116" rx="9" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="4"/>
  <rect x="36" y="80" width="12" height="48" rx="3" fill="url(#c4mB)" stroke="#5a3d0e"/><rect x="372" y="80" width="12" height="48" rx="3" fill="url(#c4mB)" stroke="#5a3d0e"/>
  <rect x="46" y="86" width="328" height="36" rx="3" fill="url(#c4mC)"/>`;
  for (let k = 1; k < 9; k++) s += `<path d="M${46 + k * 36.4} 86v36" stroke="#000" stroke-opacity=".16" stroke-width="1.5"/>`;
  s += `<g class="c4-pins"></g>
  <rect x="52" y="128" width="316" height="8" rx="3" fill="url(#c4mB)" stroke="#5a3d0e"/>`;
  for (let x = 58; x < 364; x += 7) s += `<rect x="${x}" y="136" width="3.4" height="${14 + ((x * 7) % 5) * 3}" fill="#c9a24a" opacity=".85"/>`;
  keys.forEach((K, k) => {
    const x = r1(x0 + k * step), L = 40 - k * 2.5;
    s += `<g class="c4-tooth" data-t="${k}"><rect x="${r1(x - 7)}" y="136" width="14" height="${L}" rx="3" fill="${K.c}" stroke="${K.d}" stroke-width="1.5"/><rect x="${r1(x - 4.5)}" y="138" width="3" height="${L - 5}" rx="1.5" fill="#fff" opacity=".45"/></g>`;
  });
  s += `<rect x="150" y="190" width="120" height="12" rx="4" fill="url(#c4mB)" stroke="#5a3d0e"/><circle cx="210" cy="196" r="2.2" fill="#2a1606"/>
  <rect x="412" y="122" width="4" height="4" fill="none"/><g class="c4-crank"><path d="M404 150V122" stroke="#d9ab4c" stroke-width="5" stroke-linecap="round"/><circle cx="404" cy="119" r="7" fill="url(#c4mB)" stroke="#5a3d0e" stroke-width="1.5"/></g><circle cx="404" cy="150" r="7" fill="url(#c4mB)" stroke="#5a3d0e" stroke-width="1.5"/>
  </svg>`;
  return s;
}

function mountMusic(el, p) {
  addStyle(el);
  const easy = p.easy, keys = easy ? KEYS.slice(0, 5) : KEYS, mel = easy ? MEL_EASY : MEL, n = keys.length;
  const x0 = 92, x1 = 328, stepX = (x1 - x0) / (n - 1), stepA = Math.PI * 2 / mel.length;
  const root = document.createElement('div'); root.className = 'c4-wrap';
  const hasSheet = p.has('sleeper_sheet');
  root.innerHTML = `<p class="c4-intro">${easy ? 'לחץ על המקשים לפי הנקודות בדף. אפשר ללחוץ "השמע לי" כדי לשמוע את הניגון.' : 'לחץ על המקשים הצבעוניים לפי סדר הנקודות בדף שמצאת.'}</p>
    <div class="c4-card">${mbSvg(keys)}</div><div class="c4-prog" aria-hidden="true"></div>
    <div class="c4-keys">${keys.map((K, k) => `<button type="button" class="c4-key" data-k="${k}" style="--c:${K.c};--d:${K.d};--t:${k === 1 || k === 2 ? '#2a1606' : '#fff'}" aria-label="מקש ${K.name}"><svg viewBox="0 0 40 40">${shape(K.sh, 20, 20, 15, 'currentColor', 'opacity=".85"')}</svg><span>${K.name}</span></button>`).join('')}</div>
    <p class="c4-msg" aria-live="polite"></p>
    <div class="xrow" style="justify-content:center">${easy ? '<button type="button" class="xb sm" data-listen>השמע לי את הניגון</button>' : ''}<button type="button" class="xb ghost sm" data-restart>מההתחלה</button></div>
    ${hasSheet ? `<div class="paper" style="padding:8px">${sheetSvg(easy, 520)}</div>` : '<p class="c4-intro">עוד לא מצאת את דף הנקודות הצבעוניות. חפש אותו ליד תיבת הנגינה.</p>'}`;
  el.appendChild(root);
  const svg = root.querySelector('.c4-mbsvg'), pinsG = svg.querySelector('.c4-pins'), crank = svg.querySelector('.c4-crank');
  const prog = root.querySelector('.c4-prog'), msg = root.querySelector('.c4-msg'), keysEl = root.querySelector('.c4-keys');
  const NS = 'http://www.w3.org/2000/svg';
  const pins = mel.map((k, j) => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('fill', '#d9ab4c'); c.setAttribute('stroke', '#5a3d0e'); c.setAttribute('stroke-width', '.8'); pinsG.appendChild(c); return { c, x: x0 + k * stepX, th: Math.PI / 2 - j * stepA }; });
  prog.innerHTML = mel.map(() => '<i class="c4-pd"></i>').join('');
  const dots = [...prog.children];
  let pos = 0, busy = false, done = false, phi = 0, target = 0, raf = 0;
  const timers = [];
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
  const say = (t, k) => { msg.textContent = t || ''; msg.className = 'c4-msg' + (k ? ' ' + k : ''); };
  function drawPins() {
    pins.forEach(o => {
      const a = o.th + phi, vis = Math.cos(a), y = 104 + Math.sin(a) * 15;
      o.c.setAttribute('cx', r1(o.x)); o.c.setAttribute('cy', r1(y));
      o.c.setAttribute('r', r1(3.4 * (.55 + .45 * Math.max(vis, 0))));
      o.c.setAttribute('opacity', vis > .05 ? 1 : 0);
    });
    crank.setAttribute('transform', `rotate(${r1(phi * 57.3)} 404 150)`);
  }
  function frame() {
    raf = 0; const d = target - phi;
    if (Math.abs(d) < .003) phi = target; else { phi += d * .2; raf = requestAnimationFrame(frame); }
    drawPins();
  }
  function spin(a) { target += a; if (G.REDUCE) { phi = target; drawPins(); return; } if (!raf) raf = requestAnimationFrame(frame); }
  function sound(k) {
    const f = G.midi(keys[k].m);
    G.tone(f, 1.7, { type: 'sine', vol: .2 }); G.tone(f * 2, .8, { type: 'sine', vol: .07 }); G.tone(f * 4.02, .22, { type: 'triangle', vol: .03 });
  }
  function flash(k) {
    const t = svg.querySelector(`[data-t="${k}"]`), b = keysEl.querySelector(`[data-k="${k}"]`);
    if (t) { t.classList.add('hit'); later(() => t.classList.remove('hit'), 160); }
    if (b) { b.classList.add('hit'); later(() => b.classList.remove('hit'), 160); }
  }
  function paintDots() { dots.forEach((d, j) => { d.className = 'c4-pd' + (j < pos ? ' on' : ''); d.style.background = j < pos ? keys[mel[j]].c : ''; }); }
  function reset() { if (pos) spin(-pos * stepA); pos = 0; paintDots(); }
  function press(k) {
    if (done || busy) return;
    if (G.audio && G.audio.init) G.audio.init();
    sound(k); flash(k);
    if (k === mel[pos]) {
      pos++; paintDots(); spin(stepA); say('');
      if (pos === mel.length) win();
    } else {
      busy = true; say('לא הצליל הזה. מתחילים מההתחלה, בלי למהר.', 'bad');
      G.tone(G.midi(50), .6, { type: 'triangle', vol: .09 });
      dots.forEach((d, j) => { if (j < pos) d.classList.add('bad'); });
      later(() => { reset(); busy = false; say(''); }, 700);
    }
  }
  function win() {
    done = true; busy = true; say('הניגון הושלם!', 'ok');
    mel.forEach((k, j) => later(() => { const f = G.midi(keys[k].m + 12); G.tone(f, .9, { vol: .08 }); }, 250 + j * 110));
    later(() => p.solve(), 1250);
  }
  function listen() {
    if (done || busy) return;
    reset(); busy = true; say('מקשיבים...');
    mel.forEach((k, j) => later(() => { sound(k); flash(k); spin(stepA); }, 300 + j * 640));
    later(() => { spin(-mel.length * stepA); busy = false; say('עכשיו נסה אתה.'); }, 300 + mel.length * 640 + 200);
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-k]');
    if (b) return press(+b.dataset.k);
    if (e.target.closest('[data-listen]')) return listen();
    if (e.target.closest('[data-restart]') && !done && !busy) { p.sfx('click'); reset(); say(''); }
  });
  drawPins(); paintDots();
  return () => { timers.forEach(clearTimeout); if (raf) cancelAnimationFrame(raf); };
}

/* ================= puzzle 3: reading lamps (lights out) ================= */
const LAMP_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <linearGradient id="c4lgShade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d07a"/><stop offset=".5" stop-color="#c89a38"/><stop offset="1" stop-color="#7c5414"/></linearGradient>
  <radialGradient id="c4lgGlow"><stop offset="0" stop-color="#ffd890" stop-opacity=".7"/><stop offset=".5" stop-color="#ffb24a" stop-opacity=".22"/><stop offset="1" stop-color="#ff9a2a" stop-opacity="0"/></radialGradient>
  <linearGradient id="c4lgCone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a8" stop-opacity=".5"/><stop offset="1" stop-color="#ffe7a8" stop-opacity="0"/></linearGradient></defs></svg>`;
const LAMP_SVG = `<svg viewBox="0 0 80 100" aria-hidden="true"><rect x="31" y="1" width="18" height="9" rx="3" fill="#b8862b" stroke="#5a3d0e"/><path d="M40 9V30" stroke="#b8862b" stroke-width="4"/>
  <path class="c4-cone" d="M16 60L64 60L80 100L0 100Z" fill="url(#c4lgCone)"/><circle class="c4-glow" cx="40" cy="68" r="38" fill="url(#c4lgGlow)"/>
  <path d="M12 60Q40 16 68 60Z" fill="url(#c4lgShade)" stroke="#5a3d0e" stroke-width="1.5"/><path d="M24 50Q38 28 52 38" stroke="#fff" stroke-opacity=".45" stroke-width="3" fill="none" stroke-linecap="round"/>
  <rect x="10" y="57" width="60" height="6" rx="3" fill="#8a6420" stroke="#5a3d0e"/><circle class="c4-bulb" cx="40" cy="70" r="9" stroke="#8a6420" stroke-width="1.5"/><ellipse cx="37" cy="67" rx="3" ry="2" fill="#fff" opacity=".5"/></svg>`;

function mountLamps(el, p) {
  addStyle(el);
  const easy = p.easy, N = easy ? 5 : 9, st = p.st;
  if (!Array.isArray(st.s) || st.s.length !== N) { st.s = lampGen(easy); st.start = st.s.slice(); st.moves = 0; }
  LAMP_LIVE = st;
  const eff = lampNb;
  const root = document.createElement('div'); root.className = 'c4-wrap';
  root.innerHTML = `${LAMP_DEFS}<p class="c4-intro">${easy ? 'כל לחיצה מחליפה את המנורה ואת השכנות שלה משני הצדדים. כבה את כולן.' : 'כל לחיצה מחליפה את המנורה ואת ארבע שכנותיה (למעלה, למטה, ימין, שמאל). כבה את כולן.'}</p>
    <div class="c4-lgrid" style="--n:${easy ? 5 : 3};--w:${easy ? '100%' : '300px'}">${Array.from({ length: N }, (_, i) => `<button type="button" class="c4-lamp" data-i="${i}">${LAMP_SVG}</button>`).join('')}</div>
    <div class="c4-stat"><span>מהלכים: <b class="c4-mv">0</b></span><span>דולקות: <b class="c4-on">0</b></span></div>
    <p class="c4-msg" aria-live="polite"></p>
    <div class="xrow" style="justify-content:center"><button type="button" class="xb ghost sm" data-reset>התחלה מחדש</button></div>`;
  el.appendChild(root);
  const grid = root.querySelector('.c4-lgrid'), btns = [...grid.children], mv = root.querySelector('.c4-mv'), onEl = root.querySelector('.c4-on'), msg = root.querySelector('.c4-msg');
  let finished = false, timer = 0;
  function paint(pulse) {
    btns.forEach((b, i) => {
      b.classList.toggle('on', !!st.s[i]);
      b.setAttribute('aria-label', `מנורה ${i + 1}, ${st.s[i] ? 'דולקת' : 'כבויה'}`);
      if (pulse && pulse.includes(i)) { b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); }
    });
    mv.textContent = st.moves; onEl.textContent = st.s.filter(Boolean).length;
    p.ctx.st.lampView = st.s.slice();
  }
  function press(i) {
    if (finished) return;
    if (G.audio && G.audio.init) G.audio.init();
    const nb = eff(i, easy);
    nb.forEach(j => { st.s[j] = !st.s[j]; });
    st.moves++; p.sfx('click'); p.tone(240 + i * 14, .12, { type: 'triangle', vol: .06 });
    paint(nb);
    if (!st.s.some(Boolean)) {
      finished = true; grid.classList.add('dark');
      msg.className = 'c4-msg ok'; msg.textContent = 'כולן כבויות. הנוסעים נרדמים בשקט.';
      G.tone(G.midi(67), 1.6, { vol: .1 }); G.tone(G.midi(74), 1.8, { vol: .08, at: .15 });
      timer = setTimeout(() => p.solve(), 1100);
    }
  }
  grid.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) press(+b.dataset.i); });
  root.querySelector('[data-reset]').addEventListener('click', () => {
    if (finished) return;
    st.s = st.start.slice(); st.moves = 0; p.sfx('slide'); msg.textContent = ''; paint();
  });
  paint();
  return () => clearTimeout(timer);
}

/* ================= bonus 1: star chart ================= */
function mountStars(el, p) {
  addStyle(el);
  const st = p.st, N = STAR_PTS.length, easy = p.easy;
  if (typeof st.step !== 'number') st.step = 0;
  const rnd = art.rng(404);
  let s = `<svg class="c4-sky" viewBox="0 0 400 330" role="img" aria-label="מפת כוכבים. לחץ על הכוכבים לפי המספרים">
  <defs><radialGradient id="c4sBg" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#1b2f86"/><stop offset=".6" stop-color="#0c1650"/><stop offset="1" stop-color="#050a28"/></radialGradient>
  <radialGradient id="c4sNeb" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#6d8dff" stop-opacity=".22"/><stop offset="1" stop-color="#6d8dff" stop-opacity="0"/></radialGradient>
  <filter id="c4sBlur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter></defs>
  <rect width="400" height="330" fill="url(#c4sBg)"/><ellipse cx="120" cy="90" rx="150" ry="70" fill="url(#c4sNeb)" transform="rotate(-24 120 90)"/><ellipse cx="300" cy="250" rx="120" ry="60" fill="url(#c4sNeb)" transform="rotate(20 300 250)"/>
  <circle cx="200" cy="165" r="150" fill="none" stroke="#9db6ff" stroke-opacity=".12" stroke-width="1.5"/><circle cx="200" cy="165" r="100" fill="none" stroke="#9db6ff" stroke-opacity=".1" stroke-width="1.5"/>
  <path d="M200 8V322M40 165H360" stroke="#9db6ff" stroke-opacity=".08" stroke-width="1.2"/>`;
  for (let k = 0; k < 70; k++) {
    const x = rnd() * 400, y = rnd() * 330;
    if (STAR_PTS.some(([a, b]) => Math.hypot(a - x, b - y) < 22)) continue;
    s += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(.6 + rnd() * 1.4)}" fill="#fff" opacity="${r1(.25 + rnd() * .5)}"/>`;
  }
  if (easy) s += `<polygon points="${STAR_PTS.map(q => q.join(',')).join(' ')}" fill="none" stroke="#9db6ff" stroke-opacity=".2" stroke-width="2" stroke-dasharray="3 7" stroke-linecap="round"/>`;
  s += '<g class="c4-fill"></g><g class="c4-lines"></g>';
  STAR_PTS.forEach(([x, y], i) => {
    const [dx, dy] = STAR_LABEL[i];
    s += `<g class="c4-star" data-s="${i}"><circle class="c4-halo" cx="${x}" cy="${y}" r="14" fill="#8fb0ff" opacity=".13"/><circle class="c4-ring2" cx="${x}" cy="${y}" r="13" fill="none" stroke="#ffe48a" stroke-width="2" opacity="0"/>
      <path class="c4-sp" transform="translate(${x} ${y})" d="M0 -8L2.2 -2.2L8 0L2.2 2.2L0 8L-2.2 2.2L-8 0L-2.2 -2.2Z" fill="#c9d8ff"/>
      <text class="c4-num" x="${x + dx}" y="${y + dy + 5.5}" text-anchor="middle" font-size="16" font-weight="800" fill="#bcd0ff" opacity=".8">${i + 1}</text></g>`;
  });
  s += '</svg>';
  const root = document.createElement('div'); root.className = 'c4-wrap';
  root.innerHTML = `<p class="c4-intro">${easy ? 'לחץ על הכוכבים לפי המספרים: 1, 2, 3 ... הכוכב הבא מהבהב.' : 'לחץ על הכוכבים לפי המספרים: 1, 2, 3 ... ומצא איזה צורה הם מציירים.'}</p>${s}
    <p class="c4-msg" aria-live="polite"></p><div class="c4-count"><span>כוכבים מחוברים: <b class="c4-n">0</b> מתוך ${N}</span></div>
    <div class="xrow" style="justify-content:center"><button type="button" class="xb ghost sm" data-reset>התחלה מחדש</button></div>`;
  el.appendChild(root);
  const svg = root.querySelector('.c4-sky'), linesG = svg.querySelector('.c4-lines'), fillG = svg.querySelector('.c4-fill'), msg = root.querySelector('.c4-msg'), cnt = root.querySelector('.c4-n');
  const starEls = [...svg.querySelectorAll('.c4-star')];
  let done = false, fresh = false, timer = 0;
  const say = (t, k) => { msg.textContent = t || ''; msg.className = 'c4-msg' + (k ? ' ' + k : ''); };
  const SCALE = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96, 98, 100];
  function paint() {
    const step = st.step;
    let L = '';
    for (let j = 1; j < step; j++) {
      const [ax, ay] = STAR_PTS[j - 1], [bx, by] = STAR_PTS[j], len = Math.ceil(Math.hypot(bx - ax, by - ay)), isNew = fresh && j === step - 1;
      L += `<path d="M${ax} ${ay}L${bx} ${by}" stroke="#ffd34d" stroke-opacity=".28" stroke-width="9" stroke-linecap="round" filter="url(#c4sBlur)"/><path class="c4-sl${isNew ? '' : ' old'}" style="--l:${len}" d="M${ax} ${ay}L${bx} ${by}" stroke="#ffe48a" stroke-width="3" stroke-linecap="round"/>`;
    }
    if (step === N) {
      const [ax, ay] = STAR_PTS[N - 1], [bx, by] = STAR_PTS[0], len = Math.ceil(Math.hypot(bx - ax, by - ay));
      L += `<path d="M${ax} ${ay}L${bx} ${by}" stroke="#ffd34d" stroke-opacity=".28" stroke-width="9" stroke-linecap="round" filter="url(#c4sBlur)"/><path class="c4-sl${fresh ? '' : ' old'}" style="--l:${len}" d="M${ax} ${ay}L${bx} ${by}" stroke="#ffe48a" stroke-width="3" stroke-linecap="round"/>`;
      fillG.innerHTML = `<polygon points="${STAR_PTS.map(q => q.join(',')).join(' ')}" fill="#ffd34d" fill-opacity=".2"/>`;
    } else fillG.innerHTML = '';
    linesG.innerHTML = L;
    starEls.forEach((g, i) => {
      const on = i < step, nxt = i === step;
      g.querySelector('.c4-sp').setAttribute('fill', on ? '#fff2b8' : '#c9d8ff');
      g.querySelector('.c4-halo').setAttribute('fill', on ? '#ffd34d' : '#8fb0ff'); g.querySelector('.c4-halo').setAttribute('opacity', on ? .35 : .13);
      g.querySelector('.c4-num').setAttribute('opacity', on ? .4 : .85);
      const rg = g.querySelector('.c4-ring2'); rg.setAttribute('opacity', easy && nxt && !done ? 1 : 0); rg.setAttribute('class', 'c4-ring2' + (easy && nxt ? ' c4-next' : ''));
    });
    cnt.textContent = step;
  }
  function tapAt(e) {
    if (done) return;
    const m = svg.getScreenCTM(); if (!m) return;
    const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const q = pt.matrixTransform(m.inverse());
    const d = i => Math.hypot(STAR_PTS[i][0] - q.x, STAR_PTS[i][1] - q.y), nxt = st.step;
    let hit = -1;
    if (nxt < N && d(nxt) <= 34) hit = nxt;
    else { let best = 1e9; for (let i = 0; i < N; i++) { const di = d(i); if (di <= 26 && di < best) { best = di; hit = i; } } }
    if (hit < 0) return;
    if (hit === nxt) {
      if (G.audio && G.audio.init) G.audio.init();
      st.step++; fresh = true; paint(); fresh = false;
      G.tone(G.midi(SCALE[Math.min(st.step - 1, SCALE.length - 1)]), 1.1, { vol: .14 }); G.tone(G.midi(SCALE[Math.min(st.step - 1, SCALE.length - 1)]) * 2, .5, { vol: .04 });
      if (st.step === N) {
        done = true; say('זה מפתח! קבוצת הכוכבים הושלמה.', 'ok'); p.sfx('spark');
        timer = setTimeout(() => p.solve(), 1300);
      } else say(easy ? `יפה. הכוכב הבא: ${st.step + 1}.` : '');
    } else if (hit < nxt) { p.sfx('click'); } else { say(`זה לא הכוכב הבא. חפש את הכוכב מספר ${nxt + 1}.`, 'bad'); p.wrong(`הכוכב הבא הוא מספר ${nxt + 1}.`); }
  }
  svg.addEventListener('click', tapAt);
  root.querySelector('[data-reset]').addEventListener('click', () => { if (done) return; st.step = 0; p.sfx('slide'); say(''); paint(); });
  paint();
  return () => clearTimeout(timer);
}

/* ================= bonus 2: spot the differences ================= */
function cabinSvg(v) {
  const R = v === 'R', id = 'c4c' + v;
  let s = `<svg class="c4-pic" data-v="${v}" viewBox="0 0 400 300" role="img" aria-label="ציור של תא שינה ${R ? 'ימני' : 'שמאלי'}">
  <defs><linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22357a"/><stop offset="1" stop-color="#131f4c"/></linearGradient>
  <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070d2c"/><stop offset="1" stop-color="#2a3d82"/></linearGradient>
  <linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3326"/><stop offset="1" stop-color="#2a1c14"/></linearGradient>
  <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe8a3"/><stop offset=".5" stop-color="#d4a443"/><stop offset="1" stop-color="#7c5414"/></linearGradient>
  <linearGradient id="${id}k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3c63bf"/><stop offset="1" stop-color="#22397e"/></linearGradient></defs>
  <rect width="400" height="300" fill="url(#${id}w)"/>`;
  for (let k = 0; k < 20; k++) s += `<path d="M${k * 20 + 10} 0V250" stroke="#fff" stroke-opacity=".045" stroke-width="6"/>`;
  s += `<rect y="246" width="400" height="54" fill="url(#${id}f)"/><rect y="244" width="400" height="8" fill="#120a06"/>`;
  for (let k = 0; k < 6; k++) s += `<path d="M${k * 80 + 20} 252L${k * 80 - 10} 300" stroke="#000" stroke-opacity=".3" stroke-width="2"/>`;
  // window
  s += `<rect x="30" y="28" width="128" height="118" rx="8" fill="#0b1235"/><rect x="36" y="34" width="116" height="106" rx="5" fill="url(#${id}s)"/>
  <path d="M36 112Q62 92 88 106T152 98V140H36Z" fill="#101a45"/><path d="M36 126Q70 108 104 122T152 116V140H36Z" fill="#0a1236"/>
  <rect x="104" y="108" width="14" height="10" fill="#0a1236"/><path d="M101 108l10-8 10 8z" fill="#0a1236"/><rect x="109" y="111" width="4" height="4" fill="#ffd27a"/>`;
  if (R) s += `<path d="M118 56l2 5 5 .5-4 3.5 1.4 5-4.4-3-4.4 3 1.4-5-4-3.5 5-.5z" fill="#fff4d6"/><path d="M96 70l1.6 3.8 4 .4-3 2.6 1 3.8-3.6-2.2-3.4 2.2 1-3.8-3-2.6 4-.4z" fill="#fff4d6"/>`;
  else s += `<circle cx="118" cy="66" r="20" fill="#fff4d6" opacity=".12"/><path d="M122 52a15 15 0 1 0 6 26a11.5 11.5 0 1 1 -6 -26z" fill="#fff4d6"/>`;
  s += `<circle cx="62" cy="54" r="1.6" fill="#fff"/><circle cx="82" cy="46" r="1.2" fill="#fff"/><circle cx="140" cy="48" r="1.4" fill="#fff"/><circle cx="52" cy="76" r="1.1" fill="#fff"/>
  <rect x="36" y="34" width="116" height="106" rx="5" fill="none" stroke="url(#${id}b)" stroke-width="5"/><path d="M94 34V140M36 82H152" stroke="url(#${id}b)" stroke-width="3"/>
  <path d="M22 24H46V150Q34 156 22 150Z" fill="#c9b27a"/><path d="M142 24H166V150Q154 156 142 150Z" fill="#c9b27a"/><path d="M28 24V148M36 24V152M148 24V152M156 24V148" stroke="#8a7440" stroke-opacity=".6" stroke-width="2"/>`;
  // lamp
  s += `<path d="M186 88Q196 64 220 76" stroke="url(#${id}b)" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="180" y="82" width="10" height="16" rx="3" fill="url(#${id}b)"/>
  <path d="M212 104L252 104L260 170L204 170Z" fill="#ffe7a8" opacity=".1"/>
  <path d="M206 104L246 104L238 80L214 80Z" fill="${R ? '#6cb6d8' : '#e8b93f'}" stroke="#2a1606" stroke-width="2" stroke-linejoin="round"/><path d="M216 84L220 100" stroke="#fff" stroke-opacity=".5" stroke-width="3"/><ellipse cx="226" cy="105" rx="14" ry="3" fill="#fff6c2"/>`;
  // clock
  s += `<circle cx="322" cy="72" r="28" fill="#1a1006"/><circle cx="322" cy="72" r="25.5" fill="url(#${id}b)"/><circle cx="322" cy="72" r="21" fill="#f4ead2"/>`;
  for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; s += `<path d="M${r1(322 + Math.sin(a) * 17)} ${r1(72 - Math.cos(a) * 17)}L${r1(322 + Math.sin(a) * 20)} ${r1(72 - Math.cos(a) * 20)}" stroke="#2a1a10" stroke-width="${k % 3 ? 1.2 : 2.2}"/>`; }
  s += R ? `<path d="M322 72L322 58" stroke="#2a1a10" stroke-width="3.6" stroke-linecap="round"/><path d="M322 72L340 74" stroke="#2a1a10" stroke-width="2.4" stroke-linecap="round"/>`
    : `<path d="M322 72L312 62" stroke="#2a1a10" stroke-width="3.6" stroke-linecap="round"/><path d="M322 72L322 54" stroke="#2a1a10" stroke-width="2.4" stroke-linecap="round"/>`;
  s += `<circle cx="322" cy="72" r="2.6" fill="#b0302a"/>`;
  // shelf
  const bc = ['#8a2230', '#2f6f78', '#d9ab4c', '#4a5fb0', '#9a5a2a', '#5b7a3a'];
  s += `<rect x="262" y="128" width="118" height="8" rx="2" fill="#6a4226"/><rect x="262" y="134" width="118" height="3" fill="#000" opacity=".3"/>`;
  bc.forEach((c, k) => { const h = 20 + (k * 5) % 11; s += `<rect x="${268 + k * 14}" y="${128 - h}" width="11" height="${h}" fill="${c}"/><rect x="${268 + k * 14}" y="${128 - h}" width="3" height="${h}" fill="#fff" opacity=".18"/>`; });
  s += `<path d="M358 128l-3-14M358 128l5-12M358 128l-9-8" stroke="#3f7a3a" stroke-width="3" stroke-linecap="round"/><rect x="351" y="124" width="16" height="6" rx="2" fill="#9a5a2a"/>`;
  // rug + bed
  s += `<rect x="40" y="256" width="320" height="34" rx="6" fill="#2a3a7a"/><rect x="48" y="262" width="304" height="22" rx="4" fill="none" stroke="#d9ab4c" stroke-opacity=".5" stroke-width="2" stroke-dasharray="8 6"/>
  <rect x="38" y="150" width="16" height="100" rx="4" fill="#5a3820"/><rect x="38" y="150" width="16" height="6" rx="3" fill="#8a5a36"/><rect x="348" y="192" width="16" height="58" rx="4" fill="#5a3820"/>
  <rect x="52" y="214" width="298" height="30" fill="#3a2414"/><rect x="52" y="196" width="298" height="26" rx="6" fill="#e9dfc7"/><rect x="52" y="196" width="298" height="5" rx="2.5" fill="#fff" opacity=".6"/>
  <rect x="112" y="178" width="238" height="50" rx="10" fill="url(#${id}k)"/><rect x="112" y="178" width="238" height="6" rx="3" fill="#fff" opacity=".22"/>
  <rect x="140" y="178" width="10" height="50" fill="#e9c36a"/><rect x="262" y="178" width="10" height="50" fill="#e9c36a"/>
  <rect x="196" y="178" width="14" height="50" fill="${R ? '#3bb08a' : '#d84a4a'}"/><rect x="196" y="178" width="14" height="50" fill="#fff" opacity=".1"/>
  <path d="M112 200Q230 214 350 200" stroke="#000" stroke-opacity=".2" stroke-width="3" fill="none"/>
  <rect x="58" y="168" width="52" height="30" rx="12" fill="#f4ead2"/><path d="M66 176Q84 172 102 176" stroke="#cdbb98" stroke-width="2" fill="none"/><rect x="58" y="168" width="52" height="5" rx="2.5" fill="#fff" opacity=".7"/>
  <rect x="52" y="244" width="12" height="10" fill="#2a1608"/><rect x="338" y="244" width="12" height="10" fill="#2a1608"/>`;
  if (!R) s += `<ellipse cx="82" cy="271" rx="14" ry="6.5" fill="#a1503a"/><ellipse cx="82" cy="269" rx="10" ry="3.5" fill="#f4ead2"/><ellipse cx="108" cy="275" rx="14" ry="6.5" fill="#a1503a"/><ellipse cx="108" cy="273" rx="10" ry="3.5" fill="#f4ead2"/>`;
  // small case
  s += `<rect x="296" y="262" width="52" height="28" rx="5" fill="#7d4f2a"/><rect x="296" y="262" width="52" height="7" rx="3" fill="#a97545"/><rect x="316" y="272" width="12" height="8" rx="2" fill="#d9ab4c"/><path d="M308 262q14 -12 28 0" stroke="#24120a" stroke-width="3" fill="none"/>`;
  return s + '<g class="c4-hints"></g><g class="c4-marks"></g></svg>';
}

function mountDiff(el, p) {
  addStyle(el);
  const st = p.st, easy = p.easy;
  if (!Array.isArray(st.found)) st.found = [];
  DIFF_LIVE = st;
  const root = document.createElement('div'); root.className = 'c4-wrap';
  root.innerHTML = `<p class="c4-intro">${easy ? 'בין שני הציורים יש 5 הבדלים. מסומנים בקו מקווקו 4 אזורים. לחץ על ההבדל בכל אחד מהציורים.' : 'בין שני הציורים יש 5 הבדלים. לחץ על ההבדל בכל אחד מהציורים.'}</p>
    <div class="c4-dgrid">${cabinSvg('L')}${cabinSvg('R')}</div>
    <p class="c4-msg" aria-live="polite"></p><div class="c4-count"><span>נמצאו</span>${[0, 1, 2, 3, 4].map(() => '<i></i>').join('')}</div>`;
  el.appendChild(root);
  const svgs = [...root.querySelectorAll('.c4-pic')], msg = root.querySelector('.c4-msg'), pips = [...root.querySelectorAll('.c4-count i')];
  let misses = 0, timer = 0, done = false;
  const timers = [];
  const say = (t, k) => { msg.textContent = t || ''; msg.className = 'c4-msg' + (k ? ' ' + k : ''); };
  function paint(newIdx) {
    svgs.forEach(sv => {
      sv.querySelector('.c4-marks').innerHTML = st.found.map(i => `<circle class="c4-ring${i === newIdx ? '' : ' old'}" style="${i === newIdx ? '' : 'animation:none;stroke-dashoffset:0'}" cx="${DIFFS[i].x}" cy="${DIFFS[i].y}" r="${DIFFS[i].r + 4}" fill="rgba(255,207,74,.14)" stroke="#ffcf4a" stroke-width="4"/>`).join('');
      sv.querySelector('.c4-hints').innerHTML = easy ? DIFFS.slice(0, 4).map((d, i) => st.found.includes(i) ? '' : `<circle cx="${d.x}" cy="${d.y}" r="${d.r + 18}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2.5" stroke-dasharray="6 6"/>`).join('') : '';
    });
    pips.forEach((q, i) => q.classList.toggle('on', i < st.found.length));
  }
  function tap(e) {
    if (done) return;
    const sv = e.currentTarget, m = sv.getScreenCTM(); if (!m) return;
    const pt = sv.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const q = pt.matrixTransform(m.inverse());
    let hit = -1, best = 1e9;
    DIFFS.forEach((d, i) => { const dd = Math.hypot(d.x - q.x, d.y - q.y); if (dd <= d.r + 8 && dd < best) { best = dd; hit = i; } });
    if (hit >= 0) {
      if (st.found.includes(hit)) { p.sfx('click'); say('את ההבדל הזה כבר מצאת.'); return; }
      st.found.push(hit); paint(hit); p.sfx('spark'); say(`נמצא: ${DIFFS[hit].name}!`, 'ok');
      if (st.found.length === DIFFS.length) { done = true; say('מצאת את כל ההבדלים!', 'ok'); timer = setTimeout(() => p.solve(), 1200); }
    } else {
      misses++; p.sfx('click');
      const g = sv.querySelector('.c4-marks'), c = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      c.setAttribute('class', 'c4-miss'); c.innerHTML = `<path d="M${r1(q.x - 9)} ${r1(q.y - 9)}l18 18M${r1(q.x + 9)} ${r1(q.y - 9)}l-18 18" stroke="#ff7b73" stroke-width="4" stroke-linecap="round"/>`;
      g.appendChild(c); timers.push(setTimeout(() => c.remove(), 650));
      if (misses % 5 === 0) say('השווה חלק אחרי חלק: חלון, מנורה, שעון, מיטה ורצפה.');
    }
  }
  svgs.forEach(sv => sv.addEventListener('click', tap));
  paint();
  return () => { clearTimeout(timer); timers.forEach(clearTimeout); };
}

/* ---------------- close-ups (read-only views) ---------------- */
const VCSS = '<style>.c4v{display:grid;gap:12px;justify-items:center;text-align:center}.c4v .paper{width:min(460px,100%);text-align:start}.c4v h3{font-size:22px;margin-bottom:10px}.c4v ul{margin:0;padding:0;list-style:none;display:grid;gap:6px}.c4v li{background:#fbf1d6;border:1px solid #cdb87f;border-radius:4px;padding:6px 12px;font-weight:800;font-size:19px;box-shadow:0 2px 4px rgba(0,0,0,.2)}.c4v .ink{font-style:italic;color:#2c3f8f;font-size:18px;line-height:1.65;margin:0 0 8px}.c4v .red{color:#b0302a;font-weight:800}.c4v .sig{text-align:end;font-size:20px;color:#5a1220;margin:8px 0 0;font-family:var(--fd)}</style>';

function boardView() {
  return VCSS + `<div class="c4v"><div class="paper"><h3>רשימת נוסעים: קרון השינה</h3><ul>${FAM.map(f => `<li>משפחת ${f}</li>`).join('')}</ul>
    <p class="ink" style="margin-top:14px">בשוליים, בכתב יד: <span class="red">"משפחת כהן ביקשה תא שקט באמצע הקרון. לא בקצה."</span></p></div>
    <p class="muted" style="margin:0">התאים ממוספרים 1 עד 4, משמאל לימין.</p></div>`;
}
function tagView(big, sub, sub2) {
  return VCSS + `<div class="c4v"><svg viewBox="0 0 320 214" style="width:min(340px,100%);height:auto" role="img" aria-label="${esc(big + ' ' + sub)}">
  <defs><linearGradient id="c4tg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf1d6"/><stop offset="1" stop-color="#e2cf9f"/></linearGradient></defs>
  <path d="M196 4C150 14 112 36 120 66" stroke="#6b4a2a" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M196 4C150 14 112 36 120 66" stroke="#b58a52" stroke-width="1.2" fill="none" stroke-dasharray="3 4"/>
  <path d="M62 66H258a10 10 0 0 1 10 10V196a10 10 0 0 1-10 10H62a10 10 0 0 1-10-10V76a10 10 0 0 1 10-10z" fill="#000" opacity=".28" transform="translate(5 6)"/>
  <path d="M62 66H258a10 10 0 0 1 10 10V196a10 10 0 0 1-10 10H62a10 10 0 0 1-10-10V76a10 10 0 0 1 10-10z" fill="url(#c4tg)" stroke="#9c8650" stroke-width="3"/>
  <circle cx="160" cy="84" r="9" fill="#3a2a14"/><circle cx="160" cy="84" r="9" fill="none" stroke="#b58a52" stroke-width="3"/>
  <text x="160" y="140" text-anchor="middle" font-size="36" font-weight="800" fill="#2a1a10">${esc(big)}</text>
  <text x="160" y="176" text-anchor="middle" font-size="28" font-weight="800" fill="${sub2 ? '#2c3f8f' : '#b0302a'}">${esc(sub)}</text></svg></div>`;
}
function noteView() {
  return VCSS + `<div class="c4v"><div class="paper"><p class="ink" style="font-size:20px">לנוסע היקר,</p>
    <p class="ink">הקרון הזה ישן כבר שעה, אז בשקט, בבקשה.</p>
    <p class="ink">סידרתי את התאים לפי רשימה, אבל התוויות התבלבלו לי בין המזוודות. זכור רק כלל אחד: <span class="red">משפחת לוי לא ישנה ליד משפחת מזרחי</span>. הלוויים קמים עם הציפורים, והמזרחים מתעוררים מכל חריקה.</p>
    <p class="ink">את מפתח תיבת הנגינה השארתי אצל המשפחה השקטה, ליתר ביטחון. כשכל המנורות כבויות, הלילה הוא של כולם.</p>
    <p class="sig">הכרטיסן הזקן</p></div></div>`;
}
function sheetViewHtml() {
  return VCSS + `<div class="c4v"><div class="paper" style="padding:10px">${sheetSvg(EASY, 520)}</div><p class="muted" style="margin:0">כל צבע הוא מקש בתיבת הנגינה. מנגנים לפי המספרים. הצורה בתוך הנקודה עוזרת לזהות את הצבע.</p></div>`;
}
const sheetNote = () => 'ניגון התיבה לפי הסדר: ' + (EASY ? MEL_EASY : MEL).map(k => KEYS[k].name).join(', ') + '.';

/* dynamic third hints */
const lampHint3 = () => {
  const s = LAMP_LIVE && LAMP_LIVE.s;
  if (!s) return 'לחץ על כל מנורה לכל היותר פעם אחת. נסה לחשוב איזה צירוף של לחיצות משאיר את כולן כבויות.';
  const bits = lampBits(s);
  if (!bits) return 'כל המנורות כבויות כבר.';
  const easy = s.length === 5, sol = lampSolve(bits, easy);
  return 'מהמצב הנוכחי מספיקות ' + sol.length + ' לחיצות, כל אחת פעם אחת: ' + sol.map(i => (easy ? CELL5 : CELL9)[i]).join(', ') + '.';
};
const melHint3 = () => 'הסדר הוא: ' + (EASY ? MEL_EASY : MEL).map(k => KEYS[k].name).join(', ') + '.';

/* ---------------- the car ---------------- */


const P = {
  cabins: {
    title: 'מי ישן איפה', kind: 'main',
    hints: [
      'לחץ על אחד מארבעת התאים כדי לשבץ את המשפחות. ארבע עובדות מפוזרות בקרון: תווית על המזוודה החומה, תווית על קופסת הכובע, רשימת הנוסעים על הקיר והפתק של הכרטיסן. כולן נרשמות בפנקס.',
      'התחל מהעובדה הברורה ביותר (מי בתא 3). אחר כך שלול: מי לא יכולה להיות בקצה? מי חייבת להיות צמודה למשפחת מזרחי? ברשימה שבחידה כל רמז נצבע בירוק כשהוא מסתדר.',
      'מזרחי בתא 3. כהן באמצע, אז בתא 2. פרץ צמודה למזרחי, אז בתא 4. נשארה משפחת לוי, בתא 1.'
    ],
    mount: mountCabins,
    onSolve(ctx) {
      ctx.st.cabinsDone = true;
      ctx.note('המפתח של תיבת הנגינה מחכה בתא 2, אצל משפחת כהן.');
      ctx.say('בתא 2 הווילון זז קצת. על הכרית נוצץ משהו קטן ומוזהב.');
    }
  },
  musicbox: {
    title: 'תיבת הנגינה', kind: 'main',
    hints: [
      'קודם צריך את המפתח: הכרטיסן השאיר אותו אצל המשפחה השקטה, בתא שלה. אחר כך חפש ליד התיבה דף עם נקודות צבעוניות.',
      'כל נקודה בדף היא מקש בצבע שלה, והמספרים מראים את הסדר. נגן אותם לפי הסדר. טעות? הניגון פשוט מתחיל מחדש.',
      'placeholder'
    ],
    mount: mountMusic,
    onSolve(ctx) { ctx.say('מהתיבה עולה ניגון עדין, והמכסה נשאר פתוח. מתחתיו הלילה נראה קצת פחות מפחיד.'); }
  },
  lamps: {
    title: 'מנורות הקריאה', kind: 'main',
    hints: [
      'לוח המנורות תלוי על הקיר מימין, מעל תיבת הנגינה. כל לחיצה מחליפה מנורה אחת ואת השכנות שלה.',
      'אל תלחץ פעמיים על אותה מנורה: זה מבטל את עצמו. חפש לחיצה שמכבה כמה דולקות בבת אחת. אם נתקעת, "התחלה מחדש" מחזירה למצב ההתחלה.',
      'placeholder'
    ],
    mount: mountLamps,
    onSolve(ctx) { ctx.say('כל המנורות כבויות, ואור הירח נכנס. על הקיר מימין מופיעה כתובת קטנה.'); }
  },
  stars: {
    title: 'קבוצת הכוכבים', kind: 'bonus',
    hints: [
      'על הקיר מימין תלויה מפה עגולה של שמיים. הכוכבים הקטנים ממוספרים.',
      'חבר את הכוכבים לפי המספרים: 1, 2, 3 ... הקו נמשך מכוכב לכוכב, ובסוף חוזר לכוכב 1 לבד.',
      'הצורה היא מפתח: טבעת למעלה, שוק ארוך למטה ושן אחת בצד ימין. התחל מהכוכב העליון ביותר, מספר 1.'
    ],
    mount: mountStars,
    onSolve(ctx) { ctx.say('הכוכבים התחברו למפתח זוהר, והוא נשאר תלוי על הקיר.'); }
  },
  diff: {
    title: 'מצא את ההבדלים', kind: 'bonus',
    hints: [
      'שני ציורים ממוסגרים של אותו תא תלויים על הקיר מימין. השווה אותם חלק אחרי חלק.',
      'חמישה הבדלים: אחד בחלון, אחד במנורה, אחד בשעון, אחד בשמיכה ואחד על הרצפה.',
      'בחלון: ירח באחד וכוכבים בשני. במנורה: צבע האהיל. בשעון: המחוגים. בשמיכה: צבע הפס. ליד המיטה: נעלי בית.'
    ],
    mount: mountDiff,
    onSolve(ctx) { ctx.say('כל ההבדלים נמצאו. שני הציורים כבר נראים לך כמו אחד.'); }
  }
};
Object.defineProperty(P.musicbox.hints, 2, { get: melHint3, enumerable: true, configurable: true });
Object.defineProperty(P.lamps.hints, 2, { get: lampHint3, enumerable: true, configurable: true });


const hsBerth = i => (ctx, item) => {
  if (item) return;
  if (i === 1 && ctx.solved('cabins') && !ctx.st.keyTaken) {
    ctx.st.keyTaken = true;
    ctx.give('sleeper_key', 'על הכרית שמאחורי הווילון מונח מפתח פליז קטן. לקחת אותו בשקט, בלי להעיר אף אחד.');
    return;
  }
  if (ctx.solved('cabins')) { ctx.say(`תא ${i + 1}: משפחת ${FAM[SOL[i]]} ישנה בשלום.`); return; }
  ctx.open('cabins');
};

G.car({
  id: 'sleeper', n: 4, name: 'קרון השינה', sym: 'moon', scenery: 'hills',
  enterText: 'קרון השינה שקט מאוד. מאחורי הווילונות הכחולים הנוסעים ישנים, ורק מנורות הקריאה עוד דולקות. התקדם על קצות האצבעות.',
  items: {
    sleeper_key: {
      name: 'מפתח הניגון', desc: 'מפתח פליז קטן של תיבת הנגינה.',
      icon: '<g transform="rotate(-40 32 32)"><circle cx="14" cy="32" r="10" fill="none" stroke="#7c5414" stroke-width="7.5"/><circle cx="14" cy="32" r="10" fill="none" stroke="#d9ab4c" stroke-width="4.5"/><path d="M8 28a8 8 0 0 1 8-4" stroke="#fff3c0" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="22" y="29" width="34" height="7" rx="2.5" fill="#d9ab4c" stroke="#7c5414" stroke-width="1.5"/><rect x="23" y="30" width="32" height="2.4" fill="#fff3c0" opacity=".6"/><rect x="42" y="36" width="5" height="9" fill="#c4953a" stroke="#7c5414" stroke-width="1.2"/><rect x="50" y="36" width="5" height="6" fill="#c4953a" stroke="#7c5414" stroke-width="1.2"/></g>'
    },
    sleeper_sheet: {
      name: 'דף נקודות צבעוניות', desc: 'ניגון מצויר בנקודות צבעוניות.',
      icon: '<g transform="rotate(-6 32 32)"><rect x="10" y="8" width="44" height="50" rx="3" fill="#000" opacity=".25" transform="translate(2 3)"/><rect x="10" y="8" width="44" height="50" rx="3" fill="#f3e6c6" stroke="#b79a58" stroke-width="2"/><circle cx="22" cy="23" r="6.5" fill="#f5d03f" stroke="#9a7a08" stroke-width="1.5"/><circle cx="42" cy="23" r="6.5" fill="#4a8de6" stroke="#1d4a8f" stroke-width="1.5"/><circle cx="22" cy="43" r="6.5" fill="#47b872" stroke="#1d6b3c" stroke-width="1.5"/><circle cx="42" cy="43" r="6.5" fill="#e2504b" stroke="#8a1f1c" stroke-width="1.5"/><path d="M29 23h6M29 43h6" stroke="#8c7440" stroke-width="2" stroke-dasharray="2 3"/></g>',
      view: { title: 'דף נקודות צבעוניות', get html() { return sheetViewHtml(); } }
    }
  },
  combos: [],
  puzzles: P,
  
  hs: {
    board(ctx, item) { if (item) return; ctx.view({ title: 'רשימת הנוסעים', html: boardView(), note: CLUE_NOTES[1] }); },
    bagBrown(ctx, item) { if (item) return; ctx.view({ title: 'תווית המזוודה החומה', html: tagView('משפחת מזרחי', 'תא 3', ''), note: CLUE_NOTES[0] }); },
    hatbox(ctx, item) { if (item) return; ctx.view({ title: 'תווית קופסת הכובע', html: tagView('משפחת פרץ', 'התא שליד המזרחי', 'x'), note: CLUE_NOTES[2] }); },
    trunk(ctx, item) { if (item) return; ctx.view({ title: 'תיבת הכרטיסן', html: tagView('לא להעיר', 'ציוד הכרטיסן. לא לגעת.', 'x') }); },
    note(ctx, item) { if (item) return; ctx.view({ title: 'פתק של הכרטיסן הזקן', html: noteView(), note: CLUE_NOTES[3] }); },
    berth1: hsBerth(0), berth2: hsBerth(1), berth3: hsBerth(2), berth4: hsBerth(3),
    musicbox(ctx, item) {
      if (item && item !== 'sleeper_key') return;
      EASY = ctx.easy;
      if (ctx.solved('musicbox')) { ctx.say('התיבה פתוחה ומנגנת בשקט. הניגון הזה כבר שייך לך.'); return item ? true : undefined; }
      if (!ctx.has('sleeper_key')) {
        ctx.sfx('locked');
        ctx.say('התיבה נעולה. בחזית יש חור קטן למפתח. הכרטיסן כתב שהשאיר אותו אצל המשפחה השקטה.');
        return;
      }
      ctx.sfx('unlock'); ctx.open('musicbox');
      return item ? true : undefined;
    },
    sheet(ctx, item) {
      if (item) return;
      EASY = ctx.easy;
      if (!ctx.has('sleeper_sheet')) ctx.give('sleeper_sheet', false);
      ctx.view({ title: 'דף נקודות צבעוניות', html: sheetViewHtml(), note: sheetNote() });
    },
    lamps(ctx, item) { if (item) return; if (ctx.solved('lamps')) { ctx.say('המנורות כבויות. הקרון ישן בשלום.'); return; } ctx.open('lamps'); },
    starchart(ctx, item) { if (item) return; if (ctx.solved('stars')) { ctx.say('הכוכבים מאירים בצורת מפתח.'); return; } ctx.open('stars'); },
    postcards(ctx, item) { if (item) return; if (ctx.solved('diff')) { ctx.say('שני הציורים זהים בעיניך עכשיו, ויש להם כוכב קטן בפינה.'); return; } ctx.open('diff'); },
    clock(ctx, item) { if (item) return; ctx.say('השעון מראה כמעט חצות. הרכבת ממשיכה לנסוע בחושך.'); },
    moonwall(ctx, item) { if (item) return; ctx.say('באור הירח נראית כתובת קטנה: "לילה טוב". חתום: הכרטיסן.'); }
  },
  
});
};
