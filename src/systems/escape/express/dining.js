// אקספרס חצות — קרון 3, המסעדה: החידות, החפצים ומה שקורה כשנוגעים בכל דבר. בלי ציור של הקרון עצמו: הוא תלת־ממדי (build.js), והנקודות בו נקראות לפי שמות ה-hs שכאן.
export default (G) => {
'use strict';
const art = G.art;

/* ------------------------------------------------------------------ data */
const MENU = [['תה', 12], ['קפה', 15], ['מרק', 28], ['עוגה', 24], ['כריך', 32], ['סלט', 26]];
const ORDER = [['קפה', 2], ['מרק', 1], ['כריך', 1], ['עוגה', 1]];
const priceOf = n => MENU.find(m => m[0] === n)[1];
const TOTAL = ORDER.reduce((s, [n, q]) => s + priceOf(n) * q, 0);   // 114
const SPICES = [
  { n: 'פפריקה', c: '#d8452f', d: '#8b2417', note: 60, shape: 'circle' },
  { n: 'כורכום', c: '#f2b82c', d: '#a2740c', note: 62, shape: 'diamond' },
  { n: 'עשבי תיבול', c: '#62ab4a', d: '#2c6628', note: 64, shape: 'leaf' },
  { n: 'קינמון', c: '#ac6a38', d: '#6a3a1a', note: 67, shape: 'star' },
  { n: 'סומאק', c: '#92407c', d: '#561e46', note: 69, shape: 'tri' }
];
const f1 = n => Math.round(n * 10) / 10;

/* ------------------------------------------------------------------ small art helpers */
function shapeIcon(k, cx, cy, s, fill) {
  if (k === 'circle') return `<circle cx="${cx}" cy="${cy}" r="${s}" fill="${fill}"/>`;
  if (k === 'diamond') return `<path d="M${cx} ${f1(cy - s * 1.25)}L${f1(cx + s)} ${cy}L${cx} ${f1(cy + s * 1.25)}L${f1(cx - s)} ${cy}Z" fill="${fill}"/>`;
  if (k === 'leaf') return `<path d="M${f1(cx - s)} ${f1(cy + s)}Q${f1(cx - s)} ${f1(cy - s)} ${f1(cx + s)} ${f1(cy - s)}Q${f1(cx + s)} ${f1(cy + s)} ${f1(cx - s)} ${f1(cy + s)}Z" fill="${fill}"/>`;
  if (k === 'star') {
    let d = '';
    for (let i = 0; i < 10; i++) { const a = (-90 + i * 36) * Math.PI / 180, r = i % 2 ? s * .45 : s * 1.1; d += (i ? 'L' : 'M') + f1(cx + Math.cos(a) * r) + ' ' + f1(cy + Math.sin(a) * r); }
    return `<path d="${d}Z" fill="${fill}"/>`;
  }
  return `<path d="M${cx} ${f1(cy - s)}L${f1(cx + s)} ${f1(cy + s * .9)}L${f1(cx - s)} ${f1(cy + s * .9)}Z" fill="${fill}"/>`;
}

/* a spice jar; (x,y) top-left, w x h; gp = gradient id prefix for the spice colours */
function jar(sp, i, x, y, w, h, gp) {
  const body = `M${f1(x + w * .16)} ${f1(y + h * .13)}Q${x} ${f1(y + h * .16)} ${x} ${f1(y + h * .3)}V${f1(y + h - w * .22)}Q${x} ${y + h} ${f1(x + w * .22)} ${y + h}H${f1(x + w * .78)}Q${x + w} ${y + h} ${x + w} ${f1(y + h - w * .22)}V${f1(y + h * .3)}Q${x + w} ${f1(y + h * .16)} ${f1(x + w * .84)} ${f1(y + h * .13)}Z`;
  const fill = `M${f1(x + 1.5)} ${f1(y + h * .4)}Q${f1(x + w * .3)} ${f1(y + h * .34)} ${f1(x + w * .55)} ${f1(y + h * .4)}T${f1(x + w - 1.5)} ${f1(y + h * .39)}V${f1(y + h - w * .22)}Q${f1(x + w - 1.5)} ${f1(y + h - 1.5)} ${f1(x + w * .78)} ${f1(y + h - 1.5)}H${f1(x + w * .22)}Q${f1(x + 1.5)} ${f1(y + h - 1.5)} ${f1(x + 1.5)} ${f1(y + h - w * .22)}Z`;
  const lw = w * .74, lx = x + (w - lw) / 2, ly = y + h * .5, lh = h * .3;
  return `<path d="${body}" fill="rgba(255,255,255,.1)"/>
    <path d="${fill}" fill="url(#${gp}${i})"/>
    <path d="${body}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="${f1(Math.max(1, w * .04))}"/>
    <rect x="${f1(lx)}" y="${f1(ly)}" width="${f1(lw)}" height="${f1(lh)}" rx="${f1(w * .06)}" fill="#f6ecd2" stroke="#b79a5a" stroke-width=".8"/>
    ${shapeIcon(sp.shape, f1(x + w / 2), f1(ly + lh / 2), f1(lh * .27), sp.d)}
    <rect x="${f1(x + w * .1)}" y="${y}" width="${f1(w * .8)}" height="${f1(h * .15)}" rx="${f1(w * .08)}" fill="url(#gBrassH)" stroke="#6b4a10" stroke-width=".8"/>
    <rect x="${f1(x + w * .14)}" y="${f1(y + h * .02)}" width="${f1(w * .72)}" height="${f1(h * .025)}" rx="1" fill="#fff6c8" opacity=".7"/>
    <path d="M${f1(x + w * .15)} ${f1(y + h * .3)}V${f1(y + h * .86)}" stroke="#fff" stroke-opacity=".5" stroke-width="${f1(w * .07)}" stroke-linecap="round" fill="none"/>`;
}
function jarGrads(gp) {
  return SPICES.map((s, i) => `<linearGradient id="${gp}${i}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${s.c}"/><stop offset=".55" stop-color="${s.c}"/><stop offset="1" stop-color="${s.d}"/></linearGradient>`).join('');
}

/* the night city shown through the kitchen window; 300 x 300 units; p = id prefix */
function skyline(p) {
  const r = art.rng(31);
  let s = `<defs><linearGradient id="${p}S" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080a2b"/><stop offset=".5" stop-color="#2b1b5e"/><stop offset=".82" stop-color="#8d416c"/><stop offset="1" stop-color="#e8905c"/></linearGradient>
    <linearGradient id="${p}R" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#241b4c"/><stop offset="1" stop-color="#0a0920"/></linearGradient>
    <radialGradient id="${p}M"><stop offset="0" stop-color="#fff4d0" stop-opacity=".55"/><stop offset="1" stop-color="#fff4d0" stop-opacity="0"/></radialGradient></defs>
    <rect width="300" height="300" fill="url(#${p}S)"/>`;
  for (let i = 0; i < 30; i++) s += `<circle cx="${f1(r() * 300)}" cy="${f1(r() * 125)}" r="${f1(.5 + r() * 1.1)}" fill="#fff" opacity="${f1(.3 + r() * .6)}"/>`;
  s += `<circle cx="232" cy="52" r="46" fill="url(#${p}M)"/><path d="M240 30a24 24 0 1 0 14 42a19 19 0 1 1 -14 -42z" fill="#fff1c6"/>`;
  // far layer
  let x = -6;
  while (x < 300) { const w = 18 + r() * 22, h = 40 + r() * 55; s += `<rect x="${f1(x)}" y="${f1(222 - h)}" width="${f1(w)}" height="${f1(h + 10)}" fill="#2d2358"/>`; x += w + 2; }
  // landmarks
  s += `<path d="M36 106L50 56L64 106Z" fill="#1d1544"/><rect x="38" y="104" width="24" height="120" fill="#1d1544"/>
    <circle cx="50" cy="122" r="9" fill="#ffe7a2" stroke="#d9ab4c" stroke-width="2"/><path d="M50 122V116M50 122l5 3" stroke="#3a1a0a" stroke-width="1.6" stroke-linecap="round"/>
    <rect x="140" y="74" width="26" height="150" fill="#1b1442"/><path d="M153 74V40" stroke="#1b1442" stroke-width="2"/><circle cx="153" cy="39" r="3" fill="#ff5a4f"/><circle cx="153" cy="39" r="9" fill="#ff5a4f" opacity=".25"/>
    <rect x="204" y="156" width="52" height="68" fill="#1d1544"/><path d="M208 156a22 22 0 0 1 44 0z" fill="#241a52"/><path d="M230 134V122" stroke="#241a52" stroke-width="2"/><circle cx="230" cy="121" r="2.4" fill="#ffd77a"/>`;
  // mid layer with lit windows
  x = 0;
  while (x < 300) {
    const w = 22 + r() * 24, h = 46 + r() * 70, top = 236 - h;
    s += `<rect x="${f1(x)}" y="${f1(top)}" width="${f1(w)}" height="${f1(h)}" fill="#171238"/>`;
    for (let wy = top + 8; wy < 226; wy += 11) for (let wx = x + 4; wx < x + w - 5; wx += 8) if (r() > .5) s += `<rect x="${f1(wx)}" y="${f1(wy)}" width="3.6" height="5" fill="${r() > .3 ? '#ffd77a' : '#ffeab0'}"/>`;
    x += w + 3;
  }
  for (const lx of [44, 150, 230]) for (let wy = 140; wy < 220; wy += 12) s += `<rect x="${lx - 6 + (wy % 3) * 4}" y="${wy}" width="3.6" height="5" fill="#ffd77a" opacity=".9"/>`;
  // bridge + river
  s += `<rect x="0" y="236" width="300" height="64" fill="url(#${p}R)"/>
    <path d="M-10 240Q40 214 90 240T190 240T310 240" fill="none" stroke="#0a0820" stroke-width="5"/><rect x="0" y="238" width="300" height="5" fill="#0a0820"/>`;
  for (let i = 0; i < 9; i++) s += `<path d="M${i * 36} 236V224" stroke="#0a0820" stroke-width="2"/><circle cx="${i * 36}" cy="222" r="2.6" fill="#ffd77a"/>`;
  for (let i = 0; i < 26; i++) s += `<rect x="${f1(r() * 296)}" y="${f1(246 + r() * 48)}" width="${f1(1.5 + r() * 2)}" height="${f1(4 + r() * 12)}" fill="${r() > .3 ? '#ffd77a' : '#ff9a6a'}" opacity="${f1(.18 + r() * .3)}"/>`;
  s += `<path d="M0 262Q40 258 80 262T160 262T240 262T300 262M0 280Q50 276 100 280T200 280T300 280" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width="2"/>`;
  return s;
}

/* little dishes, drawn in a 100 x 100 box (plate centre about 50,74) */
const DISH = {
  soup: () => `<path d="M20 52h60q0 28-30 28T20 52z" fill="#f8f4ea" stroke="#8f9bb0" stroke-width="2"/>
    <path d="M20.6 56h58.8q-1.4 6-5 11H25.6q-3.6-5-5-11z" fill="#3f6fb0" opacity=".8"/>
    <path d="M66 62q5 10-9 17h13q10-8 7-17z" fill="#000" opacity=".1"/>
    <ellipse cx="50" cy="52" rx="30" ry="8" fill="#fffdf6" stroke="#8f9bb0" stroke-width="2"/>
    <ellipse cx="50" cy="52.6" rx="25" ry="6" fill="#e3842f"/><ellipse cx="45" cy="51.4" rx="15" ry="3.2" fill="#f6ac56"/>
    <circle cx="38" cy="53" r="2.6" fill="#ee6a20"/><circle cx="56" cy="51" r="2.4" fill="#ee6a20"/><circle cx="62" cy="54" r="2" fill="#6bb04a"/><circle cx="47" cy="55" r="1.8" fill="#6bb04a"/><circle cx="52" cy="53" r="1.6" fill="#f6e08a"/>
    <path d="M40 42q-5-6 0-12M50 40q-5-6 0-13M60 42q-5-6 0-12" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="3" stroke-linecap="round"/>`,
  cake: () => `<path d="M24 74L78 74L78 52L24 52Z" fill="#a8683a"/>
    <path d="M24 60H78V64H24zM24 69H78V72H24z" fill="#fff1d4"/>
    <path d="M78 52L90 58V76L78 74Z" fill="#7d4a24"/><path d="M24 52L36 44H90L78 52Z" fill="#f8c7d2"/>
    <path d="M24 52H78V57Q72 60 69 56Q64 61 58 56Q52 60 46 56Q40 61 34 56Q28 60 24 57Z" fill="#f2a3b5"/>
    <path d="M36 44H90L84 48H32Z" fill="#fff" opacity=".35"/>
    <circle cx="58" cy="42" r="6" fill="#d12a3a"/><circle cx="56" cy="40" r="2" fill="#ff9aa0"/><path d="M58 36Q60 30 66 28" fill="none" stroke="#4a7a2a" stroke-width="2" stroke-linecap="round"/>
    <path d="M26 62V72" stroke="#fff" stroke-opacity=".25" stroke-width="3"/>`,
  sandwich: () => `<path d="M20 70q0-6 6-6h48q6 0 6 6v3q0 4-6 4H26q-6 0-6-4z" fill="#d8a062"/>
    <path d="M20 64q0-3 4-3h52q4 0 4 3H20z" fill="#eebd7c"/>
    <path d="M22 62q6-6 11 0t11 0t11 0t11 0t11 0v3H22z" fill="#6fb04c"/>
    <rect x="24" y="56" width="52" height="5" rx="1" fill="#f4cc4c"/>
    <ellipse cx="38" cy="55" rx="7" ry="3.4" fill="#e04b3a"/><ellipse cx="58" cy="55" rx="7" ry="3.4" fill="#e04b3a"/><ellipse cx="38" cy="54.4" rx="4" ry="1.4" fill="#f58a78"/>
    <path d="M20 54q0-14 30-14t30 14q0 3-4 3H24q-4 0-4-3z" fill="#e2aa68"/><path d="M26 50q4-7 16-8" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/>
    <circle cx="36" cy="49" r="1.2" fill="#a06a30"/><circle cx="52" cy="46" r="1.2" fill="#a06a30"/><circle cx="64" cy="50" r="1.2" fill="#a06a30"/>
    <path d="M50 38V58" stroke="#c9a46a" stroke-width="2"/><circle cx="50" cy="36" r="4" fill="#5a6a2a"/>`,
  salad: () => `<path d="M18 54h64q0 26-32 26T18 54z" fill="#fff" stroke="#9aa6b0" stroke-width="2"/>
    <path d="M62 60q6 10-8 18h12q12-8 8-18z" fill="#000" opacity=".08"/>
    <g fill="#5cae4a"><ellipse cx="32" cy="50" rx="11" ry="6" transform="rotate(-20 32 50)"/><ellipse cx="66" cy="50" rx="11" ry="6" transform="rotate(22 66 50)"/><ellipse cx="50" cy="44" rx="13" ry="7"/></g>
    <g fill="#86c85c"><ellipse cx="42" cy="46" rx="9" ry="5" transform="rotate(14 42 46)"/><ellipse cx="58" cy="46" rx="9" ry="5" transform="rotate(-14 58 46)"/><ellipse cx="50" cy="40" rx="8" ry="4.5"/></g>
    <circle cx="38" cy="52" r="6" fill="#df4234"/><circle cx="36.5" cy="50.5" r="1.8" fill="#ff9a8a"/><circle cx="62" cy="53" r="5.5" fill="#df4234"/><circle cx="60.5" cy="51.5" r="1.6" fill="#ff9a8a"/>
    <circle cx="50" cy="52" r="5.5" fill="#cfe7a0" stroke="#7fae48" stroke-width="1.6"/><circle cx="50" cy="52" r="2.6" fill="none" stroke="#9cc866" stroke-width="1"/>
    <ellipse cx="46" cy="42" rx="2.4" ry="1.6" fill="#2a2a1a"/><ellipse cx="57" cy="43" rx="2.4" ry="1.6" fill="#2a2a1a"/>`,
  tea: () => `<ellipse cx="50" cy="72" rx="34" ry="8" fill="#fff" stroke="#b9b2a2" stroke-width="1.6"/><ellipse cx="50" cy="71" rx="22" ry="4.6" fill="#e9e3d4"/>
    <path d="M62 54q15-2 13 8q-2 9-14 7" fill="none" stroke="#f4f1ea" stroke-width="6" stroke-linecap="round"/><path d="M62 54q15-2 13 8q-2 9-14 7" fill="none" stroke="#b9b2a2" stroke-width=".9" opacity=".7"/>
    <path d="M26 48h44q0 28-22 28T26 48z" fill="#fff" stroke="#a9b2bf" stroke-width="2"/>
    <path d="M26.6 54h42.8q-.4 4-1.6 8H28.2q-1.2-4-1.6-8z" fill="#3f6fb0" opacity=".75"/>
    <ellipse cx="48" cy="48" rx="22" ry="5.4" fill="#fffdf6" stroke="#a9b2bf" stroke-width="2"/><ellipse cx="48" cy="48.4" rx="18.6" ry="4" fill="#c9742a"/><ellipse cx="44" cy="47.6" rx="9" ry="1.8" fill="#e8a458"/>
    <path d="M60 45.5a7 7 0 0 1 12-3z" fill="#f6dc5a" stroke="#d6b92e" stroke-width="1.2"/>
    <path d="M40 38q-5-6 0-12M50 36q-5-6 0-13M58 38q-5-6 0-12" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="3" stroke-linecap="round"/>`,
  cookies: () => `<g stroke="#8d5a28" stroke-width="2"><circle cx="34" cy="62" r="15" fill="#d4954f"/><circle cx="66" cy="64" r="15" fill="#c98a45"/><circle cx="50" cy="48" r="15" fill="#dba35b"/></g>
    <g fill="#4a2a14"><circle cx="30" cy="58" r="2.2"/><circle cx="39" cy="65" r="2"/><circle cx="31" cy="68" r="1.6"/><circle cx="62" cy="60" r="2.2"/><circle cx="71" cy="67" r="2"/><circle cx="62" cy="70" r="1.6"/><circle cx="46" cy="44" r="2.2"/><circle cx="55" cy="51" r="2"/><circle cx="53" cy="42" r="1.6"/></g>
    <path d="M24 56q6-7 14-8M56 56q6-5 12-4M40 42q5-4 10-4" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="2.4" stroke-linecap="round"/>`
};
const DISH_NAME = { soup: 'מרק', cake: 'עוגה', sandwich: 'כריך', salad: 'סלט', tea: 'תה', cookies: 'עוגיות' };

/* silver cloche, 100-box version (closed over a plate whose centre is 50,74) */
const CLOCHE100 = `<path d="M12 74C12 20 88 20 88 74Z" fill="url(#c3mSil)" stroke="#4b545e" stroke-width="1.6"/>
  <path d="M19 68C19 42 33 32 46 30" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="4" stroke-linecap="round"/>
  <path d="M80 68C80 54 76 44 70 38" fill="none" stroke="#2f363e" stroke-opacity=".28" stroke-width="5" stroke-linecap="round"/>
  <rect x="8" y="70" width="84" height="8" rx="4" fill="url(#c3mSil)" stroke="#4b545e" stroke-width="1.4"/>
  <rect x="46" y="27" width="8" height="6" fill="#8b949e"/><circle cx="50" cy="25" r="5.6" fill="url(#c3mSil)" stroke="#4b545e" stroke-width="1.2"/><circle cx="48.4" cy="23.4" r="1.7" fill="#fff"/>`;

/* ------------------------------------------------------------------ scene */





























/* ------------------------------------------------------------------ views (read-only close-ups) */
const VIEW_CSS = `<style>
.c3-chalk{background:radial-gradient(circle at 50% 30%,#34463d,#16201c);border:10px solid #5a3a1c;border-radius:12px;box-shadow:0 0 0 3px #d9ab4c,inset 0 0 40px rgba(0,0,0,.6),0 8px 20px rgba(0,0,0,.45);padding:18px 22px 16px;color:#f6ead0;max-width:420px;margin:0 auto}
.c3-chalk h3{font:400 38px var(--fd);text-align:center;color:#fff6dc;margin:0 0 2px;letter-spacing:1px}
.c3-chalk .sub{text-align:center;font-size:14px;opacity:.7;margin:0 0 10px}
.c3-chalk .orn{display:flex;align-items:center;gap:8px;margin:0 6% 8px;color:#ffd978}
.c3-chalk .orn i{flex:1;height:2px;background:#ffd978;opacity:.8;border-radius:2px}
.c3-chalk .orn b{width:9px;height:9px;transform:rotate(45deg);background:#ffd978}
.c3-chalk .r{display:flex;align-items:baseline;gap:8px;font-size:23px;font-weight:700;padding:3px 0}
.c3-chalk .r span:first-child{order:0}
.c3-chalk .r i{flex:1;border-bottom:3px dotted rgba(246,234,208,.4);transform:translateY(-5px)}
.c3-chalk .r b{color:#ffd978;font-variant-numeric:tabular-nums;min-width:2.2ch;text-align:left;direction:ltr}
.c3-slip{max-width:340px;margin:0 auto;transform:rotate(-1.6deg);background:#f6ecc9 repeating-linear-gradient(transparent 0 31px,rgba(120,150,190,.35) 31px 32px);position:relative;color:#2a1606;font-size:22px;line-height:32px;padding:14px 22px 16px;border-radius:3px}
.c3-slip:before{content:"";position:absolute;inset-inline-start:30px;top:0;bottom:0;border-inline-start:2px solid rgba(190,60,60,.45)}
.c3-slip h3{font:400 28px var(--fd);margin:0 0 4px;color:#5a1220;padding-inline-start:20px}
.c3-slip ul{list-style:none;margin:0;padding:0 0 0 0;padding-inline-start:20px}
.c3-slip li{display:flex;gap:10px;font-weight:700;font-style:italic}
.c3-slip li em{margin-inline-start:auto;font-style:normal;color:#7a5a2a;font-size:17px;font-variant-numeric:tabular-nums}
.c3-slip .tot{margin-top:6px;padding-inline-start:20px;font-weight:800;color:#5a1220}
.c3-letter{max-width:430px;margin:0 auto;font-size:19px;line-height:1.55;position:relative;transform:rotate(.6deg)}
.c3-letter p{margin:0 0 10px}
.c3-letter .sig{margin:10px 0 0;font:400 25px var(--fd);color:#5a1220;text-align:left}
.c3-letter .pin{position:absolute;top:-8px;left:50%;width:18px;height:18px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ff9aa2,#a8242e);box-shadow:0 3px 4px rgba(0,0,0,.4)}
</style>`;
function boardHtml() {
  return VIEW_CSS + `<div class="c3-chalk"><h3>תפריט</h3><p class="sub">המחירים בשקלים</p><div class="orn"><i></i><b></b><i></i></div>${MENU.map(([n, p]) => `<div class="r"><span>${n}</span><i></i><b>${p}</b></div>`).join('')}</div>`;
}
function slipHtml(easy) {
  return VIEW_CSS + `<div class="paper c3-slip"><h3>שולחן 7</h3><ul>${ORDER.map(([n, q]) => `<li><span>${n}${q > 1 ? ' × ' + q : ''}</span>${easy ? `<em>${q > 1 ? q + ' × ' : ''}${priceOf(n)} = ${q * priceOf(n)}</em>` : ''}</li>`).join('')}</ul><div class="tot">סך הכול: ______</div></div>`;
}
function noteHtml() {
  return VIEW_CSS + `<div class="paper c3-letter"><span class="pin"></span>
    <p>לנוסע היקר שלי,</p>
    <p>הקומקום הישן שלנו קפדן: הוא מתחמם כמו שצריך רק עם <b>4 ליטר מים בדיוק</b>. פחות מזה והתה יוצא חלש, יותר מזה והוא גולש על הכיריים.</p>
    <p>בארון שמתחת לדלפק מחכים שני כדים: אחד של 3 ליטר ואחד של 5 ליטר. אין עליהם שום סימון באמצע, אז תצטרך להסתדר.</p>
    <p>את מפתח הארון שמתי במגירה של הקופה. הקופה נפתחת בסכום ההזמנה שרשמתי על הפתק בשולחן 7, לפי המחירים שעל הלוח.</p>
    <p>שתה משהו חם, ותמשיך הלאה.</p>
    <p class="sig">הכרטיסן הזקן</p></div>`;
}

/* ------------------------------------------------------------------ puzzle UIs */
const BASE_CSS = `
.c3-top{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-bottom:12px}
.c3-chip{display:inline-flex;gap:6px;align-items:center;padding:4px 12px;border-radius:20px;background:rgba(0,0,0,.28);border:1px solid rgba(217,171,76,.45);font-weight:700;font-size:15px;color:var(--cream)}
.c3-chip b{color:var(--gold);font-variant-numeric:tabular-nums}
.c3-msg{min-height:26px;text-align:center;font-weight:700;color:var(--cream2);margin:10px 0 0}
.c3-msg.ok{color:var(--ok)}
.c3-tip{margin:10px 0 0;text-align:center;font-size:15px;color:var(--cream2)}
.c3-tip b{color:var(--gold)}
`;
function mkStyle(el, css) { const s = document.createElement('style'); s.textContent = BASE_CSS + css; el.appendChild(s); }
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---- 1. the cash register ---- */
const REG_CSS = `
.c3-reg{display:grid;grid-template-columns:minmax(0,310px) minmax(0,1fr);gap:18px;align-items:start;justify-content:center}
@media (max-width:640px){.c3-reg{grid-template-columns:minmax(0,1fr)}}
.c3-rbody{position:relative;padding:12px 12px 14px;border-radius:18px;background:linear-gradient(160deg,#f4d684,#c19232 45%,#8a6218);border:2px solid #ffe7a1;box-shadow:inset 0 2px 0 rgba(255,255,255,.55),inset 0 -8px 14px rgba(80,50,0,.45),0 12px 26px rgba(0,0,0,.5);color:#2a1606;max-width:340px;width:100%;margin:0 auto}
.c3-rhead{display:flex;justify-content:space-between;align-items:center;font:400 21px var(--fd);color:#5a1220;margin:0 4px 8px;text-shadow:0 1px 0 rgba(255,255,255,.5)}
.c3-rhead small{font:700 13px var(--ft);color:#5a3d0c}
.c3-disp{direction:ltr;display:flex;justify-content:flex-end;align-items:baseline;gap:10px;padding:8px 16px;border-radius:10px;background:linear-gradient(#0e0804,#2a1609);border:3px solid #6b4a14;box-shadow:inset 0 0 18px #000,0 1px 0 rgba(255,255,255,.5);min-height:70px;color:#ffc94a;font:400 46px/1.15 var(--fd);text-shadow:0 0 12px rgba(255,190,60,.75);letter-spacing:3px;overflow:hidden}
.c3-disp small{font-size:22px;opacity:.75;letter-spacing:0}
.c3-disp.bad{animation:c3blink .5s steps(2) 2;color:#ff7b6b}
@keyframes c3blink{50%{opacity:.2}}
.c3-keys{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;margin-top:12px;direction:ltr}
.c3-k{min-height:54px;border-radius:12px;border:1px solid #fff0b8;background:linear-gradient(#fffaea,#e3d0a0);color:#3a1a0a;font:400 27px var(--fd);cursor:pointer;box-shadow:0 3px 0 #6e4b12,inset 0 1px 0 #fff;touch-action:manipulation}
.c3-k:active{transform:translateY(3px);box-shadow:0 0 0 #6e4b12}
.c3-k:focus-visible{outline:3px solid #fff;outline-offset:2px}
.c3-k.c{background:linear-gradient(#f9c1b4,#dc7765);font:800 16px var(--ft)}
.c3-k.ok{background:linear-gradient(#b3f2d0,#43bd8b);font:800 17px var(--ft)}
.c3-k[disabled]{opacity:.55;cursor:default}
.c3-drawer{position:relative;margin-top:14px;height:58px;border-radius:8px;background:#180a06;box-shadow:inset 0 4px 10px #000;overflow:hidden}
.c3-dkey{position:absolute;inset:0;display:grid;place-items:center;opacity:0;transform:translateY(14px);transition:opacity .4s .25s,transform .4s .25s}
.c3-dkey svg{width:50px;height:50px;filter:drop-shadow(0 0 8px rgba(255,214,100,.9))}
.c3-dfront{position:absolute;inset:0 0 auto 0;height:46px;border-radius:8px;background:linear-gradient(#e9c36a,#a87a22);border:1px solid #fff0b8;box-shadow:0 3px 0 #5a3d0c,inset 0 1px 0 rgba(255,255,255,.6);transition:transform .7s cubic-bezier(.3,1.3,.5,1);display:grid;place-items:center}
.c3-dfront i{width:64px;height:12px;border-radius:6px;background:linear-gradient(#6b4a10,#3a2606)}
.c3-reg.open .c3-dfront{transform:translateY(54px)}
.c3-reg.open .c3-dkey{opacity:1;transform:none}
.c3-pad h3{font:400 22px var(--fd);margin:0 0 8px}
.c3-pad ul{list-style:none;margin:0 0 10px;padding:0;display:grid;gap:3px;font-size:17px}
.c3-pad li{display:flex;gap:8px;align-items:baseline}
.c3-pad li i{flex:1;border-bottom:2px dotted rgba(90,60,30,.4)}
.c3-pad li b{font-variant-numeric:tabular-nums}
.c3-pad .no{margin:0 0 10px;color:#7a5a3a;font-style:italic;font-size:15px}
.c3-pad .ez{margin:8px 0 0;padding:8px 10px;border-radius:8px;background:rgba(70,192,143,.2);font-size:15px}
`;
const KEY_SVG = `<svg viewBox="0 0 64 64" aria-hidden="true"><g transform="rotate(-40 32 32)"><circle cx="14" cy="32" r="11" fill="#e8b84d" stroke="#8a5a14" stroke-width="3"/><circle cx="14" cy="32" r="4.5" fill="#3a0f18"/><path d="M25 29H56V35H25Z" fill="#d9a03a" stroke="#8a5a14" stroke-width="2"/><path d="M44 35v8h5v-8M52 35v6h4v-6" fill="#d9a03a" stroke="#8a5a14" stroke-width="2"/><path d="M26 30.6H54" stroke="#fff3c0" stroke-width="1.5"/></g></svg>`;

function mountRegister(el, p) {
  mkStyle(el, REG_CSS);
  const st = p.ctx.st, timers = []; let val = '', locked = false, alive = true;
  const T = (f, ms) => { timers.push(setTimeout(() => { if (alive) f(); }, ms)); };
  const menuHtml = st.seenMenu
    ? `<ul>${MENU.map(([n, pr]) => `<li><span>${n}</span><i></i><b>${pr}</b></li>`).join('')}</ul>` : `<p class="no">עוד לא הסתכלת בלוח התפריט שעל הקיר.</p>`;
  const ordHtml = st.seenSlip
    ? `<ul>${ORDER.map(([n, q]) => `<li><span>${n}${q > 1 ? ' × ' + q : ''}</span></li>`).join('')}</ul>` : `<p class="no">עוד לא מצאת את פתק ההזמנה של הכרטיסן.</p>`;
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'].map(k =>
    k === 'del' ? `<button type="button" class="c3-k c" data-k="del" aria-label="מחיקת ספרה">מחק</button>`
      : k === 'ok' ? `<button type="button" class="c3-k ok" data-k="ok">סה״כ</button>`
        : `<button type="button" class="c3-k" data-k="${k}">${k}</button>`).join('');
  el.insertAdjacentHTML('beforeend', `<div class="c3-reg" id="c3reg">
    <div class="c3-rbody"><div class="c3-rhead"><span>הקופה הרושמת</span><small>הקלד את סכום ההזמנה</small></div>
      <output class="c3-disp" id="c3d" aria-live="polite"><small>₪</small><span id="c3v">0</span></output>
      <div class="c3-keys">${keys}</div>
      <div class="c3-drawer"><div class="c3-dkey">${KEY_SVG}</div><div class="c3-dfront"><i></i></div></div></div>
    <div class="paper c3-pad"><h3>מהפנקס</h3><b>מחירי התפריט</b>${menuHtml}<b>ההזמנה בשולחן 7</b>${ordHtml}
      ${p.easy ? `<p class="ez">טיפ: כפול כל מנה במחיר שלה, ואז חבר את כל השורות.</p>` : ''}</div></div>`);
  const reg = el.querySelector('#c3reg'), disp = el.querySelector('#c3d'), out = el.querySelector('#c3v');
  const show = () => { out.textContent = val || '0'; };
  function press(k) {
    if (locked) return;
    if (k === 'del') { val = val.slice(0, -1); p.sfx('click'); show(); return; }
    if (k === 'ok') {
      if (!val) { p.sfx('click'); return; }
      if (+val === TOTAL) {
        locked = true; reg.classList.add('open'); p.sfx('bell'); T(() => p.sfx('coin'), 350);
        el.querySelectorAll('.c3-k').forEach(b => { b.disabled = true; });
        T(() => p.solve(), 1000);
      } else {
        locked = true; disp.classList.add('bad'); p.wrong('הסכום לא מתאים להזמנה. בדוק שוב את המחירים והכמויות.');
        T(() => { disp.classList.remove('bad'); val = ''; show(); locked = false; }, 1000);
      }
      return;
    }
    if (val.length >= 4) return;
    val += k; p.sfx('click'); show();
  }
  const onClick = e => { const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); };
  const onKey = e => {
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('del');
    else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') press('ok');
  };
  el.addEventListener('click', onClick); el.addEventListener('keydown', onKey);
  return () => { alive = false; timers.forEach(clearTimeout); el.removeEventListener('click', onClick); el.removeEventListener('keydown', onKey); };
}

/* ---- 2. the jugs ---- */
const JUG_CSS = `
.c3-jg{display:grid;gap:12px}
.c3-jsvg{width:100%;height:auto;display:block;max-height:340px;border-radius:14px;background:radial-gradient(120% 90% at 50% 20%,#6a1c2d,#2a0710);border:1px solid rgba(217,171,76,.4)}
.c3-water{transition:transform .65s cubic-bezier(.4,.1,.3,1)}
.c3-wave{animation:c3wv 2.6s linear infinite}
@keyframes c3wv{to{transform:translateX(-100px)}}
.c3-stream{opacity:0;transition:opacity .15s}
.c3-stream.on{opacity:.85}
.c3-jb{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.c3-jb .xb{min-height:46px;padding:6px 8px;font-size:15px;line-height:1.2;text-align:center}
.c3-jb .xb.wide{grid-column:1/-1}
.c3-goal{fill:#ffcf4a;font-weight:800}
.c3-jsvg.win .c3-gline{stroke:#46c08f}
`;
function mountJugs(el, p) {
  mkStyle(el, JUG_CSS);
  const st = p.st, CAP = [3, 5], U = 42, BASE = 272, GAP = 0;
  if (typeof st.a !== 'number') { st.a = 0; st.b = 0; st.moves = 0; }
  const geo = [{ x: 78, w: 104, h: CAP[0] * U }, { x: 300, w: 122, h: CAP[1] * U }];
  let busy = false, alive = true; const timers = [];
  const T = (f, ms) => { timers.push(setTimeout(() => { if (alive) f(); }, ms)); };
  const body = g => `M0 0V${g.h - 18}Q0 ${g.h} 18 ${g.h}H${g.w - 18}Q${g.w} ${g.h} ${g.w} ${g.h - 18}V0Z`;
  const wave = w => { let d = `M-20 0`; for (let i = 0; i < Math.ceil((w + 140) / 50); i++) d += `q12.5 -7 25 0t25 0`; return d + `V${900}H-20Z`; };
  const jugSvg = (g, i) => {
    const id = i ? 'B' : 'A', ticks = [];
    for (let k = 1; k <= CAP[i]; k++) ticks.push(`<path d="M-9 ${g.h - k * U}H${k === CAP[i] ? 0 : 12}" stroke="#f6ead0" stroke-opacity=".75" stroke-width="2"/><text x="-14" y="${g.h - k * U + 5}" text-anchor="end" font-size="15" font-weight="700" fill="#f6ead0">${k}</text><path d="M${g.w - 12} ${g.h - k * U}H${g.w + (k === CAP[i] ? 0 : -2)}" stroke="#f6ead0" stroke-opacity=".4" stroke-width="2"/>`);
    return `<g transform="translate(${g.x} ${BASE - g.h})">
      <clipPath id="c3jc${id}"><path d="${body(g)}"/></clipPath>
      <path d="M${g.w - 4} ${g.h * .22}C${g.w + 38} ${g.h * .16} ${g.w + 38} ${g.h * .56} ${g.w - 4} ${g.h * .5}" fill="none" stroke="rgba(215,235,255,.55)" stroke-width="9" stroke-linecap="round"/>
      <path d="${body(g)}" fill="rgba(210,235,255,.12)"/>
      <g clip-path="url(#c3jc${id})"><g class="c3-water" id="c3w${id}"><path class="c3-wave" d="${wave(g.w)}" fill="url(#c3WaterG)"/><rect x="-20" y="-6" width="${g.w + 40}" height="3" fill="#cfeaff" opacity=".6"/></g>
        <path d="M14 8V${g.h - 22}" stroke="#fff" stroke-opacity=".35" stroke-width="7" stroke-linecap="round"/></g>
      <path d="${body(g)}" fill="none" stroke="rgba(235,247,255,.85)" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M-5 0H${g.w + 5}" stroke="rgba(235,247,255,.95)" stroke-width="5" stroke-linecap="round"/>
      ${ticks.join('')}
      ${i ? `<path d="M-7 ${g.h - 4 * U}H${g.w + 8}" class="c3-gline" stroke="#ffcf4a" stroke-width="2.6" stroke-dasharray="7 5" fill="none"/><text x="${g.w + 14}" y="${g.h - 4 * U + 5}" font-size="15" class="c3-goal">4</text>` : ''}
      <rect id="c3stream${id}" class="c3-stream" x="${g.w / 2 - 4}" y="-60" width="8" height="70" rx="4" fill="url(#c3WaterG)"/></g>
      <text x="${g.x + g.w / 2}" y="${BASE + 30}" text-anchor="middle" font-size="18" font-weight="800" fill="#f6ead0">${i ? 'הכד הגדול' : 'הכד הקטן'} · ${CAP[i]} ליטר</text>
      <text id="c3lv${id}" x="${g.x + g.w / 2}" y="${BASE - g.h - 14}" text-anchor="middle" font-size="26" fill="#ffd978" style="font-family:var(--fd)"></text>`;
  };
  el.insertAdjacentHTML('beforeend', `<div class="c3-jg">
    <div class="c3-top"><span class="c3-chip">המטרה: <b>4 ליטר</b> בדיוק באחד הכדים</span><span class="c3-chip">מהלכים: <b id="c3mv">0</b></span></div>
    <svg class="c3-jsvg" id="c3js" viewBox="0 0 520 330" role="img" aria-label="שני כדים, קטן של 3 ליטר וגדול של 5 ליטר"><defs><linearGradient id="c3WaterG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc4f4"/><stop offset="1" stop-color="#2f78c0"/></linearGradient></defs>
      <rect x="10" y="${BASE}" width="500" height="14" rx="5" fill="#4a2a14"/><rect x="10" y="${BASE}" width="500" height="3" rx="1.5" fill="#d9ab4c" opacity=".8"/>
      ${jugSvg(geo[0], 0)}${jugSvg(geo[1], 1)}</svg>
    <p class="c3-msg" id="c3jm"></p>
    <div class="c3-jb">
      <button type="button" class="xb" data-a="fillA">מלא את הקטן</button><button type="button" class="xb" data-a="fillB">מלא את הגדול</button>
      <button type="button" class="xb ghost" data-a="emptyA">רוקן את הקטן</button><button type="button" class="xb ghost" data-a="emptyB">רוקן את הגדול</button>
      <button type="button" class="xb" data-a="pourAB">מזוג מהקטן אל הגדול</button><button type="button" class="xb" data-a="pourBA">מזוג מהגדול אל הקטן</button>
      <button type="button" class="xb sm ghost wide" data-a="reset">התחלה מחדש</button></div>
    ${p.easy ? `<p class="c3-tip"><b>טיפ:</b> מלא את הגדול, מזוג אותו לקטן, ובדוק כמה נשאר בגדול.</p>` : ''}</div>`);
  const svg = el.querySelector('#c3js'), mv = el.querySelector('#c3mv'), msg = el.querySelector('#c3jm');
  const W = [el.querySelector('#c3wA'), el.querySelector('#c3wB')], LV = [el.querySelector('#c3lvA'), el.querySelector('#c3lvB')], STR = [el.querySelector('#c3streamA'), el.querySelector('#c3streamB')];
  const btns = [...el.querySelectorAll('[data-a]')];
  const lv = () => [st.a, st.b];
  function paint(first) {
    const L = lv();
    L.forEach((v, i) => {
      const g = geo[i], y = v === 0 ? g.h + 14 : (1 - v / CAP[i]) * g.h;
      W[i].style.transform = `translateY(${y}px)`;
      LV[i].textContent = v ? v + ' ל׳' : '';
    });
    mv.textContent = st.moves;
    btns.forEach(b => {
      const a = b.dataset.a; let off = false;
      if (a === 'fillA') off = st.a >= CAP[0]; else if (a === 'fillB') off = st.b >= CAP[1];
      else if (a === 'emptyA') off = st.a === 0; else if (a === 'emptyB') off = st.b === 0;
      else if (a === 'pourAB') off = st.a === 0 || st.b >= CAP[1]; else if (a === 'pourBA') off = st.b === 0 || st.a >= CAP[0];
      b.disabled = off || busy;
    });
  }
  function act(a) {
    if (busy) return;
    if (a === 'reset') { st.a = 0; st.b = 0; st.moves = 0; msg.textContent = ''; msg.className = 'c3-msg'; p.sfx('click'); paint(); p.save(); return; }
    let pour = -1;
    if (a === 'fillA') st.a = CAP[0]; else if (a === 'fillB') st.b = CAP[1];
    else if (a === 'emptyA') st.a = 0; else if (a === 'emptyB') st.b = 0;
    else if (a === 'pourAB') { const t = Math.min(st.a, CAP[1] - st.b); st.a -= t; st.b += t; pour = 1; }
    else if (a === 'pourBA') { const t = Math.min(st.b, CAP[0] - st.a); st.b -= t; st.a += t; pour = 0; }
    st.moves++;
    if (pour >= 0) { p.sfx('whoosh'); STR[pour].classList.add('on'); T(() => STR[pour].classList.remove('on'), 520); }
    else p.sfx(a.startsWith('fill') ? 'steam' : 'slide');
    paint(); p.save();
    if (st.a === 4 || st.b === 4) {
      busy = true; paint(); svg.classList.add('win');
      msg.className = 'c3-msg ok'; msg.textContent = 'בדיוק 4 ליטר! הקומקום מרוצה.';
      T(() => p.solve(), 900);
    } else if (a !== 'reset') {
      msg.textContent = '';
    }
  }
  const onClick = e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) act(b.dataset.a); };
  el.addEventListener('click', onClick);
  paint(true);
  return () => { alive = false; timers.forEach(clearTimeout); el.removeEventListener('click', onClick); };
}

/* ---- 3. the silver cloches (memory) ---- */
const MEM_CSS = `
.c3-cloth{padding:14px;border-radius:16px;background:#f8f2e2 repeating-linear-gradient(90deg,rgba(138,31,51,.1) 0 22px,transparent 22px 44px),repeating-linear-gradient(0deg,rgba(138,31,51,.1) 0 22px,transparent 22px 44px);border:2px solid #d9ab4c;box-shadow:inset 0 0 30px rgba(120,90,40,.3),0 8px 22px rgba(0,0,0,.4)}
.c3-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;max-width:520px;margin:0 auto}
.c3-card{position:relative;aspect-ratio:1;padding:0;border:0;border-radius:14px;background:transparent;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:transform .15s}
.c3-card:hover{transform:translateY(-2px)}
.c3-card:focus-visible{outline:3px solid var(--lac2);outline-offset:1px}
.c3-card svg{width:100%;height:100%;display:block;overflow:visible}
.c3-cl{transition:transform .42s cubic-bezier(.3,1.2,.4,1),opacity .3s .05s;transform-origin:50px 74px}
.c3-dish{opacity:0;transition:opacity .25s .12s}
.c3-card.open .c3-cl{transform:translate(8px,-40px) rotate(16deg);opacity:0}
.c3-card.open .c3-dish{opacity:1}
.c3-card.match svg{filter:drop-shadow(0 0 7px rgba(255,190,40,.95))}
.c3-card.match .c3-dish{animation:c3pop .5s ease-out}
.c3-card.match .c3-plate{stroke:#e0a42a;stroke-width:3}
@keyframes c3pop{40%{transform:scale(1.14) translateY(-4px)}}
.c3-card.miss{animation:c3sh .35s}
@keyframes c3sh{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
.c3-mem .c3-chip{background:rgba(0,0,0,.35)}
`;
function mountMemory(el, p) {
  mkStyle(el, MEM_CSS);
  const st = p.st, easy = p.easy, kinds = easy ? ['soup', 'cake', 'tea', 'sandwich'] : ['soup', 'cake', 'sandwich', 'salad', 'tea', 'cookies'];
  if (!Array.isArray(st.deck) || st.deck.length !== kinds.length * 2) { st.deck = shuffle([...kinds, ...kinds]); st.matched = []; st.moves = 0; }
  const timers = []; let alive = true, lock = false, faceUp = [];
  const T = (f, ms) => { timers.push(setTimeout(() => { if (alive) f(); }, ms)); };
  el.insertAdjacentHTML('beforeend', `<div class="c3-mem"><div class="c3-top"><span class="c3-chip">זוגות: <b id="c3pr"></b></span><span class="c3-chip">מהלכים: <b id="c3mm"></b></span></div>
    <svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="c3mSil" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5c6670"/><stop offset=".22" stop-color="#d8dfe5"/><stop offset=".42" stop-color="#fff"/><stop offset=".62" stop-color="#aab4be"/><stop offset="1" stop-color="#4b545e"/></linearGradient></defs></svg>
    <div class="c3-cloth"><div class="c3-grid">${st.deck.map((k, i) => `<button type="button" class="c3-card" data-i="${i}" aria-label="מכסה כסוף ${i + 1}"><svg viewBox="0 0 100 100" aria-hidden="true">
      <ellipse cx="50" cy="83" rx="44" ry="9" fill="#000" opacity=".16"/>
      <ellipse class="c3-plate" cx="50" cy="75" rx="42" ry="9.5" fill="#fffdf6" stroke="#bdb59f" stroke-width="2"/><ellipse cx="50" cy="74" rx="29" ry="5.6" fill="none" stroke="#d9ab4c" stroke-width="1.4"/>
      <g class="c3-dish">${DISH[k]()}</g><g class="c3-cl">${CLOCHE100}</g></svg></button>`).join('')}</div></div>
    <p class="c3-msg" id="c3mmsg">פתח שני מכסים בכל תור וחפש מנות זהות.</p></div>`);
  const cards = [...el.querySelectorAll('.c3-card')], pr = el.querySelector('#c3pr'), mm = el.querySelector('#c3mm'), msg = el.querySelector('#c3mmsg');
  if (!easy) el.querySelector('.c3-grid').style.maxWidth = '470px';
  const total = kinds.length;
  const matchedIdx = k => st.matched.includes(k);
  const upd = () => { pr.textContent = st.matched.length + ' מתוך ' + total; mm.textContent = st.moves; };
  st.deck.forEach((k, i) => { if (matchedIdx(k)) { cards[i].classList.add('open', 'match'); cards[i].setAttribute('aria-label', DISH_NAME[k]); } });
  upd();
  function flip(i) {
    if (lock || faceUp.includes(i) || matchedIdx(st.deck[i])) return;
    const c = cards[i]; c.classList.add('open'); c.setAttribute('aria-label', DISH_NAME[st.deck[i]]);
    p.sfx('slide'); faceUp.push(i);
    if (faceUp.length < 2) { msg.textContent = DISH_NAME[st.deck[i]] + '. עכשיו מכסה שני.'; return; }
    lock = true; st.moves++; upd();
    const [a, b] = faceUp, ka = st.deck[a], kb = st.deck[b];
    if (ka === kb) {
      T(() => {
        st.matched.push(ka); cards[a].classList.add('match'); cards[b].classList.add('match'); faceUp = []; lock = false; upd(); p.sfx('pick'); p.save();
        if (st.matched.length === total) { msg.className = 'c3-msg ok'; msg.textContent = 'כל המנות נמצאו!'; p.sfx('bell'); T(() => p.solve(), 800); lock = true; }
        else msg.textContent = 'זוג של ' + DISH_NAME[ka] + '! ממשיכים.';
      }, 420);
    } else {
      msg.textContent = DISH_NAME[ka] + ' ו' + DISH_NAME[kb] + ': לא אותו דבר. זכור איפה הן.';
      T(() => { cards[a].classList.add('miss'); cards[b].classList.add('miss'); }, 500);
      T(() => {
        [a, b].forEach(x => { cards[x].classList.remove('open', 'miss'); cards[x].setAttribute('aria-label', 'מכסה כסוף ' + (x + 1)); });
        faceUp = []; lock = false; p.sfx('click'); p.save();
      }, 1100);
    }
  }
  const onClick = e => { const b = e.target.closest('.c3-card'); if (b) flip(+b.dataset.i); };
  el.addEventListener('click', onClick);
  return () => { alive = false; timers.forEach(clearTimeout); el.removeEventListener('click', onClick); };
}

/* ---- 4. the spice jars (repeat the sequence) ---- */
const SP_CSS = `
.c3-shelf{padding:18px 10px 0;border-radius:14px;background:linear-gradient(#5a1424,#33080f);border:1px solid rgba(217,171,76,.45);box-shadow:inset 0 0 30px rgba(0,0,0,.5)}
.c3-jars{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;max-width:470px;margin:0 auto;padding-bottom:2px}
.c3-jr{position:relative;aspect-ratio:3/5;padding:0;border:0;background:transparent;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:transform .12s,filter .12s}
.c3-jr svg{width:100%;height:100%;display:block;overflow:visible}
.c3-jr .gl{opacity:0;transition:opacity .12s}
.c3-jr:active{transform:translateY(2px)}
.c3-jr:focus-visible{outline:3px solid var(--gold);outline-offset:3px;border-radius:10px}
.c3-jr.lit{transform:translateY(-8px) scale(1.07);filter:brightness(1.35) saturate(1.2) drop-shadow(0 0 12px var(--c))}
.c3-jr.lit .gl{opacity:.75}
.c3-plank{height:16px;margin:0 -10px;border-radius:0 0 12px 12px;background:linear-gradient(#a8693a,#6a3a1a 60%,#4a2810);box-shadow:0 5px 8px rgba(0,0,0,.5),inset 0 2px 0 rgba(255,225,170,.5)}
.c3-pips{display:inline-flex;gap:6px}
.c3-pips i{width:16px;height:16px;border-radius:50%;border:2px solid var(--gold);background:transparent;transition:background .3s,box-shadow .3s}
.c3-pips i.on{background:var(--gold);box-shadow:0 0 10px rgba(255,207,74,.8)}
.c3-pips i.cur{box-shadow:0 0 0 3px rgba(255,207,74,.35)}
.c3-sbt{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:12px}
`;
function mountSpices(el, p) {
  mkStyle(el, SP_CSS);
  const st = p.st, easy = p.easy, LEN = easy ? [2, 3, 4] : [3, 5, 7];
  if (!Array.isArray(st.seq) || st.seq.length !== LEN[2]) { st.seq = Array.from({ length: LEN[2] }, () => Math.floor(Math.random() * 5)); st.round = 0; }
  const timers = []; let alive = true, phase = 'idle', pos = 0;
  const T = (f, ms) => { timers.push(setTimeout(() => { if (alive) f(); }, ms)); };
  el.insertAdjacentHTML('beforeend', `<div class="c3-sp"><div class="c3-top"><span class="c3-chip">סבב <b id="c3rn"></b> מתוך 3</span><span class="c3-pips" id="c3pp"><i></i><i></i><i></i></span></div>
    <svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${jarGrads('c3mS')}</defs></svg><div class="c3-shelf"><div class="c3-jars">${SPICES.map((sp, i) => `<button type="button" class="c3-jr" data-j="${i}" style="--c:${sp.c}" aria-label="צנצנת ${sp.n}"><svg viewBox="0 0 60 100" aria-hidden="true"><circle class="gl" cx="30" cy="62" r="40" fill="${sp.c}" opacity=".5"/>${jar(sp, i, 6, 8, 48, 90, 'c3mS')}</svg></button>`).join('')}</div><div class="c3-plank"></div></div>
    <p class="c3-msg" id="c3sm"></p>
    <div class="c3-sbt"><button type="button" class="xb gold" id="c3go">התחל</button><button type="button" class="xb ghost" id="c3rp" hidden>שמע שוב</button></div>
    ${easy ? `<p class="c3-tip">בכל צנצנת יש צורה אחרת, ולכל אחת צליל משלה. אפשר לנסות אותן בחופשיות לפני שמתחילים.</p>` : ''}</div>`);
  const jars = [...el.querySelectorAll('.c3-jr')], msg = el.querySelector('#c3sm'), go = el.querySelector('#c3go'), rp = el.querySelector('#c3rp'), rn = el.querySelector('#c3rn'), pips = [...el.querySelectorAll('#c3pp i')];
  const say = (t, ok) => { msg.textContent = t; msg.className = 'c3-msg' + (ok ? ' ok' : ''); };
  const len = () => LEN[st.round];
  function head() { rn.textContent = st.round + 1; pips.forEach((x, i) => { x.classList.toggle('on', i < st.round); x.classList.toggle('cur', i === st.round); }); }
  function light(i, dur) { const j = jars[i]; j.classList.add('lit'); p.tone(G.midi(SPICES[i].note), .5, { type: 'triangle', vol: .22 }); p.tone(G.midi(SPICES[i].note + 12), .3, { type: 'sine', vol: .05 }); T(() => j.classList.remove('lit'), dur); }
  function playRound() {
    phase = 'show'; pos = 0; go.hidden = true; rp.hidden = true; head(); jars.forEach(j => j.classList.remove('lit'));
    say('הקשב וצפה...');
    const gap = easy ? 850 : 680;
    for (let k = 0; k < len(); k++) T(() => light(st.seq[k], gap - 200), 600 + k * gap);
    T(() => { phase = 'input'; pos = 0; rp.hidden = false; say('עכשיו אתה. חזור על הרצף (' + len() + ' צנצנות).'); }, 600 + len() * gap);
  }
  function press(i) {
    if (phase === 'show' || phase === 'wait') return;
    if (phase === 'idle') { light(i, 260); return; }
    light(i, 260);
    if (i === st.seq[pos]) {
      pos++; say(pos + ' מתוך ' + len());
      if (pos === len()) {
        phase = 'wait';
        if (st.round >= 2) { say('הרצף המלא! התבלינים מרוצים.', true); p.sfx('bell'); T(() => p.solve(), 900); }
        else { st.round++; p.save(); head(); say('סבב הושלם! מתחילים סבב ארוך יותר.', true); p.sfx('pick'); T(playRound, 1500); }
      }
    } else {
      phase = 'wait'; p.wrong('לא נורא, שומעים את אותו סבב שוב.'); say('כמעט. מקשיבים שוב לאותו סבב...');
      T(playRound, 1300);
    }
  }
  head();
  if (st.round > 0) { go.textContent = 'המשך'; say('אפשר להמשיך מסבב ' + (st.round + 1) + '.'); } else say('ללחוץ על "התחל" כדי לשמוע את הרצף הראשון.');
  const onClick = e => {
    const j = e.target.closest('.c3-jr'); if (j) return press(+j.dataset.j);
    if (e.target.closest('#c3go')) return playRound();
    if (e.target.closest('#c3rp') && phase === 'input') { timers.forEach(clearTimeout); timers.length = 0; playRound(); }
  };
  el.addEventListener('click', onClick);
  return () => { alive = false; timers.forEach(clearTimeout); el.removeEventListener('click', onClick); };
}

/* ---- 5. the kitchen window (3x3 sliding tiles) ---- */
const WIN_CSS = `
.c3-bd{position:relative;width:min(100%,400px);aspect-ratio:1;margin:0 auto;border-radius:18px;padding:0;background:#1a0b06;border:7px solid #d9ab4c;box-shadow:0 0 0 3px #7c5414,inset 0 0 20px #000,0 12px 26px rgba(0,0,0,.55)}
.c3-bd .in{position:absolute;inset:0;border-radius:10px;overflow:hidden;background:#12081a}
.c3-tl{position:absolute;width:33.3333%;height:33.3333%;padding:2px;border:0;background:transparent;cursor:pointer;transition:left .2s ease-out,top .2s ease-out,opacity .4s;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.c3-tl > span{display:block;width:100%;height:100%;border-radius:7px;overflow:hidden;position:relative;box-shadow:0 0 0 1.5px rgba(255,220,140,.65),0 2px 5px rgba(0,0,0,.5)}
.c3-tl svg{display:block;width:100%;height:100%}
.c3-tl:focus-visible{outline:3px solid var(--gold);outline-offset:-3px;z-index:2}
.c3-tl.nope{animation:c3sh .3s}
.c3-tl.blank{opacity:0;pointer-events:none}
.c3-tl i{position:absolute;top:3px;inset-inline-start:3px;min-width:20px;height:20px;border-radius:10px;background:rgba(10,4,6,.72);color:var(--gold);font:800 13px/20px var(--ft);text-align:center;font-style:normal}
.c3-peek{position:absolute;inset:0;border-radius:10px;overflow:hidden;opacity:0;pointer-events:none;transition:opacity .25s;z-index:3}
.c3-peek.on{opacity:1;pointer-events:auto}
.c3-peek svg{width:100%;height:100%;display:block}
.c3-bd.done .in{box-shadow:inset 0 0 0 3px #ffcf4a}
.c3-bd.done{box-shadow:0 0 0 3px #7c5414,0 0 34px rgba(255,207,74,.7)}
@keyframes c3sh{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
`;
function mountWindow(el, p) {
  mkStyle(el, WIN_CSS);
  const st = p.st, easy = p.easy, STEPS = easy ? 12 : 30;
  const scramble = () => {
    let pos, b, last;
    do {
      pos = [0, 1, 2, 3, 4, 5, 6, 7, 8]; b = 8; last = -1;
      for (let k = 0; k < STEPS; k++) {
        const r = Math.floor(b / 3), c = b % 3, nb = [];
        if (r > 0) nb.push(b - 3); if (r < 2) nb.push(b + 3); if (c > 0) nb.push(b - 1); if (c < 2) nb.push(b + 1);
        const cand = nb.filter(x => x !== last), m = cand[Math.floor(Math.random() * cand.length)];
        pos[b] = pos[m]; pos[m] = 8; last = b; b = m;
      }
    } while (pos.every((v, i) => v === i));
    return pos;
  };
  if (!Array.isArray(st.pos) || st.pos.length !== 9 || st.pos.every((v, i) => v === i)) { st.pos = scramble(); st.moves = 0; }
  const timers = []; let alive = true, done = false;
  const T = (f, ms) => { timers.push(setTimeout(() => { if (alive) f(); }, ms)); };
  el.insertAdjacentHTML('beforeend', `<div class="c3-win"><div class="c3-top"><span class="c3-chip">מהלכים: <b id="c3wm">0</b></span><button type="button" class="xb sm ghost" id="c3pk">הצץ בתמונה</button></div>
    <svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><g id="c3wpic">${skyline('c3w')}</g></defs></svg>
    <div class="c3-bd" id="c3bd"><div class="in" id="c3in">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map(t => `<button type="button" class="c3-tl${t === 8 ? ' blank' : ''}" data-t="${t}" aria-label="${t === 8 ? 'המשבצת הריקה' : 'חלק ' + (t + 1)}"><span><svg viewBox="${(t % 3) * 100} ${Math.floor(t / 3) * 100} 100 100" preserveAspectRatio="none" aria-hidden="true"><use href="#c3wpic"/></svg>${easy && t < 8 ? `<i>${t + 1}</i>` : ''}</span></button>`).join('')}
      <div class="c3-peek" id="c3pe"><svg viewBox="0 0 300 300" aria-hidden="true"><use href="#c3wpic"/></svg></div></div></div>
    <p class="c3-msg" id="c3wmsg">החלק ריבועים אל המקום הריק כדי להרכיב את התמונה.</p></div>`);
  const tiles = [...el.querySelectorAll('.c3-tl')], mv = el.querySelector('#c3wm'), msg = el.querySelector('#c3wmsg'), bd = el.querySelector('#c3bd'), pe = el.querySelector('#c3pe'), pk = el.querySelector('#c3pk');
  function layout() {
    tiles.forEach((tl, t) => { const c = st.pos.indexOf(t); tl.style.left = (c % 3) * 33.3333 + '%'; tl.style.top = Math.floor(c / 3) * 33.3333 + '%'; });
    mv.textContent = st.moves;
  }
  function tap(t) {
    if (done || t === 8) return;
    const c = st.pos.indexOf(t), b = st.pos.indexOf(8);
    const adj = Math.abs(Math.floor(c / 3) - Math.floor(b / 3)) + Math.abs(c % 3 - b % 3) === 1;
    if (!adj) { const tl = tiles[t]; tl.classList.remove('nope'); void tl.offsetWidth; tl.classList.add('nope'); p.sfx('click'); return; }
    st.pos[b] = t; st.pos[c] = 8; st.moves++; p.sfx('slide'); layout(); p.save();
    if (st.pos.every((v, i) => v === i)) {
      done = true; tiles[8].classList.remove('blank'); bd.classList.add('done'); msg.className = 'c3-msg ok'; msg.textContent = 'התמונה שלמה: העיר הלילית נגלית מהחלון!';
      p.sfx('spark'); T(() => p.sfx('bell'), 300); T(() => p.solve(), 1000);
    }
  }
  let peekT = 0;
  const onClick = e => {
    const tl = e.target.closest('.c3-tl'); if (tl) return tap(+tl.dataset.t);
    if (e.target.closest('#c3pk')) { pe.classList.add('on'); p.sfx('page'); clearTimeout(peekT); peekT = setTimeout(() => pe.classList.remove('on'), 2600); return; }
    if (e.target.closest('#c3pe')) { pe.classList.remove('on'); }
  };
  el.addEventListener('click', onClick);
  layout();
  return () => { alive = false; clearTimeout(peekT); timers.forEach(clearTimeout); el.removeEventListener('click', onClick); };
}

/* ------------------------------------------------------------------ the car */
G.car({
  id: 'dining', n: 3, name: 'קרון המסעדה', sym: 'cup', scenery: 'city',
  enterText: 'קרון המסעדה: מפות לבנות, מנורות קטנות וריח של תה חם. מישהו הזמין ארוחה ולא הספיק לסיים. נסה להבין מה הוזמן, ומה הכרטיסן הזקן השאיר לך על הדלפק.',
  items: {
    dining_key: {
      name: 'מפתח הארון', desc: 'מפתח פליז קטן מהמגירה של הקופה. הוא מתאים לארון שמתחת לדלפק.',
      icon: '<g transform="rotate(-40 32 32)"><circle cx="14" cy="32" r="11" fill="#e8b84d" stroke="#8a5a14" stroke-width="3"/><circle cx="14" cy="32" r="4.5" fill="#3a0f18"/><path d="M25 29H56V35H25Z" fill="#d9a03a" stroke="#8a5a14" stroke-width="2"/><path d="M44 35v8h5v-8M52 35v6h4v-6" fill="#d9a03a" stroke="#8a5a14" stroke-width="2"/><path d="M26 30.6H54" stroke="#fff3c0" stroke-width="1.5"/><path d="M8 26q4-6 10-5" fill="none" stroke="#fff3c0" stroke-width="2" stroke-linecap="round"/></g>'
    }
  },
  combos: [],
  puzzles: {
    register: {
      title: 'הקופה הרושמת', kind: 'main',
      hints: [
        'הקופה נפתחת בסכום של ההזמנה. על הקיר יש לוח תפריט עם מחירים, ועל אחד השולחנות מונח פתק ההזמנה של הכרטיסן.',
        'לכל מנה בפתק מצא את המחיר בלוח. מנה שמוזמנת פעמיים נספרת פעמיים. חבר הכול.',
        'שני קפה (15 + 15) + מרק 28 + כריך 32 + עוגה 24. הסכום הוא 114.'
      ],
      mount: mountRegister,
      onSolve(ctx) {
        ctx.st.drawer = true;
        ctx.give('dining_key', 'המגירה נפתחה בצלצול, ובתוכה מפתח פליז קטן. הוא נכנס לתיק.');
        ctx.note('המפתח מהקופה מתאים לארון הכדים שמתחת לדלפק');
      }
    },
    jugs: {
      title: 'הכדים', kind: 'main',
      hints: [
        'הקומקום צריך בדיוק 4 ליטר. אין סימון באמצע הכדים, אז צריך להגיע ל-4 בעזרת מזיגות בין הכד של 3 והכד של 5.',
        'מלא את הכד הגדול, מזוג ממנו לקטן, רוקן את הקטן ומזוג שוב. עקוב אחרי כמה נשאר בכל כד.',
        'מלא את ה-5 ומזוג ל-3 (נשארו 2 בגדול). רוקן את ה-3 ומזוג אליו את ה-2. מלא שוב את ה-5 ומזוג ממנו לקטן עד שיתמלא: בגדול נשארים 4.'
      ],
      mount: mountJugs,
      onSolve(ctx) {
        ctx.st.kettleOn = true; ctx.sfx('steam');
        ctx.say('בדיוק 4 ליטר! הקומקום החל להעלות אדים, וריח של תה ממלא את הקרון.');
      }
    },
    memory: {
      title: 'מכסי הכסף', kind: 'main',
      hints: [
        'מתחת לכל מכסה כסוף מסתתרת מנה, ולכל מנה יש בת זוג. פותחים שני מכסים בכל תור.',
        'כששתי המנות זהות, המכסים נשארים פתוחים. אם לא, הם נסגרים וצריך לזכור מה ראית ואיפה.',
        'בסבב הראשון פשוט פתח מכסים והתבונן. אחרי כמה תורות תדע איפה נמצאות רוב המנות, ואז חפש את הזוגות אחד אחד.'
      ],
      mount: mountMemory,
      onSolve(ctx) { ctx.sfx('bell'); ctx.say('כל המכסים הורמו: מרק, עוגה וכריך מחכים על השולחן.'); }
    },
    spices: {
      title: 'צנצנות התבלינים', kind: 'bonus',
      hints: [
        'על המדף שבקיר חמש צנצנות תבלינים. כל אחת מאירה ומשמיעה צליל משלה. התחל בלחיצה על "התחל".',
        'צפה באורות ובצלילים, ואז לחץ על אותן צנצנות באותו סדר. טעות לא מאפסת הכול, רק משמיעה שוב את אותו סבב.',
        'אל תנסה לזכור הכול בבת אחת: חלק את הרצף לקבוצות קטנות של שניים או שלוש צנצנות, ושנן כל קבוצה בנפרד.'
      ],
      mount: mountSpices,
      onSolve(ctx) { ctx.say('המדף מנצנץ: כל התבלינים בסדר, והקרון מריח נהדר.'); }
    },
    window: {
      title: 'חלון המטבח', kind: 'bonus',
      hints: [
        'החלון העגול שליד הלוח מכוסה אדים, ומתחתיו תמונה מפורקת לריבועים. החלק ריבועים אל המקום הריק.',
        'אפשר להזיז רק ריבוע שצמוד למקום הריק. סדר קודם את השורה העליונה, אחר כך את האמצעית, ובסוף את התחתונה.',
        'לחץ על "הצץ בתמונה". למעלה שמיים וירח, באמצע קו הבניינים עם מגדל השעון, ולמטה הגשר והנהר. סדר כל שורה לפי זה.'
      ],
      mount: mountWindow,
      onSolve(ctx) { ctx.say('האדים התפוגגו, והעיר הלילית נראית בבירור דרך החלון העגול.'); }
    }
  },
  
  hs: {
    board(ctx, item) {
      if (item) return;
      ctx.st.seenMenu = true;
      ctx.view({ title: 'לוח התפריט', html: boardHtml() });
      ctx.note('מחירים: תה 12, קפה 15, מרק 28, עוגה 24, כריך 32, סלט 26 (שקלים)');
    },
    slip(ctx, item) {
      if (item) return;
      ctx.st.seenSlip = true;
      ctx.view({ title: 'פתק הזמנה', html: slipHtml(ctx.easy) });
      ctx.note('ההזמנה בשולחן 7: 2 קפה, מרק, כריך ועוגה');
    },
    register(ctx, item) {
      if (item) return;
      if (ctx.solved('register')) return ctx.say('המגירה פתוחה וריקה. המפתח כבר אצלך.');
      ctx.open('register');
    },
    note(ctx, item) {
      if (item) return;
      ctx.st.seenNote = true;
      ctx.view({ title: 'פתק מהכרטיסן הזקן', html: noteHtml() });
      ctx.note('הקומקום צריך בדיוק 4 ליטר. בארון הדלפק יש כדים של 3 ו-5 ליטר, והמפתח בקופה');
    },
    kettle(ctx, item) {
      if (item) return;
      if (ctx.solved('jugs')) return ctx.say('הקומקום מלא בדיוק 4 ליטר, והאדים עולים ממנו. ריח של תה בכל הקרון.');
      ctx.say('קומקום נחושת ישן וריק. על הדופן חרוט: "4 ל׳". כנראה שצריך להביא לו בדיוק 4 ליטר מים.');
      ctx.note('על הקומקום חרוט "4 ל׳": הוא צריך בדיוק 4 ליטר');
    },
    jugs(ctx, item) {
      if (ctx.solved('jugs')) return ctx.say('הארון פתוח. הכדים מוכנים, והקומקום כבר מלא.');
      if (!ctx.st.jugsOpen) {
        if (item && item !== 'dining_key') return;
        if (!item && !ctx.has('dining_key')) {
          ctx.sfx('locked');
          ctx.say('ארון הדלפק נעול במנעול פליז קטן. אולי המפתח נמצא במקום שעוסק בכסף...');
          return;
        }
        ctx.st.jugsOpen = true; ctx.take('dining_key'); ctx.sfx('unlock'); ctx.refresh();
        ctx.say('המפתח מסתובב, והארון נפתח: שני כדים זכוכית מחכים בפנים.');
        ctx.open('jugs');
        return true;
      }
      if (item) return;
      ctx.open('jugs');
    },
    cloches(ctx, item) {
      if (item) return;
      if (ctx.solved('memory')) return ctx.say('המכסים הורמו: מרק, עוגה וכריך מחכים על השולחן.');
      ctx.open('memory');
    },
    spices(ctx, item) {
      if (item) return;
      if (ctx.solved('spices')) return ctx.say('חמש צנצנות תבלינים מסודרות להפליא. הקרון מריח נהדר.');
      ctx.open('spices');
    },
    window(ctx, item) {
      if (item) return;
      if (ctx.solved('window')) return ctx.say('דרך החלון העגול נראית עיר לילית עם מגדל שעון וגשר מואר.');
      ctx.open('window');
    }
  }
});
};
