// אקספרס חצות — קרון 1, המטען: החידות, החפצים ומה שקורה כשנוגעים בכל דבר. בלי ציור של הקרון עצמו: הוא תלת־ממדי (build.js), והנקודות בו נקראות לפי שמות ה-hs שכאן.
export default (G) => {
'use strict';
const A = G.art;

/* ------------------------------------------------------------------ data */
const COL = { red: '#d9453b', green: '#2fa36b', blue: '#3b82d6', yellow: '#e8b830' };
const COLN = { red: 'אדומה', green: 'ירוקה', blue: 'כחולה', yellow: 'צהובה' };
const COLM = { red: 'אדום', green: 'ירוק', blue: 'כחול', yellow: 'צהוב' };
const WHEELS = ['green', 'blue', 'red'];                 // wheel order on the trunk, left to right
const DIGIT = { red: 6, green: 2, blue: 9 };             // digit on each coloured tag
const CODE = WHEELS.map(c => DIGIT[c]).join('');         // "296"
const WIRES = ['red', 'yellow', 'green', 'blue'];        // left terminals, top to bottom
const SYMS = ['square', 'triangle', 'star', 'circle'];   // right terminals, top to bottom
const WIRE_SYM = { red: 'triangle', yellow: 'circle', green: 'square', blue: 'star' };
const SYMN = { triangle: 'משולש', circle: 'עיגול', square: 'ריבוע', star: 'כוכב' };


const DARK = ['חשוך מדי, אי אפשר לראות כלום.', 'אין מספיק אור כדי לבדוק את זה.', 'רק פסים דקים של אור ירח. צריך מקור אור.'];

/* torch light pool follows the pointer (scene only, harmless elsewhere) */



/* ------------------------------------------------------------ svg helpers */
function symSvg(s, cx, cy, r, fill, stroke) {
  const f = `fill="${fill}"` + (stroke ? ` stroke="${stroke}" stroke-width="3" stroke-linejoin="round"` : '');
  if (s === 'circle') return `<circle cx="${cx}" cy="${cy}" r="${r}" ${f}/>`;
  if (s === 'square') return `<rect x="${cx - r * .9}" y="${cy - r * .9}" width="${r * 1.8}" height="${r * 1.8}" rx="3" ${f}/>`;
  if (s === 'triangle') return `<path d="M${cx} ${cy - r} L${cx + r * 1.05} ${cy + r * .8} L${cx - r * 1.05} ${cy + r * .8}Z" ${f} />`;
  let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r * 1.05; d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ' ' + (cy + Math.sin(a) * rr).toFixed(1); }
  return `<path d="${d}Z" ${f}/>`;
}








function tagArt(col, digit, sc, withDigit) {
  const dots = withDigit ? `<text x="0" y="86" text-anchor="middle" font-size="${digit === null ? 0 : 36}" font-weight="800" fill="#fff" stroke="#00000066" stroke-width="1">${digit}</text>`
    : `<path d="M-9 72h18M-6 82h12" stroke="#fff" stroke-opacity=".85" stroke-width="3" stroke-linecap="round"/>`;
  return `<g transform="scale(${sc})"><path d="M0 -6 C-14 -26 14 -26 0 -6" fill="none" stroke="#d8c08a" stroke-width="3"/>
    <path d="M-23 24 L23 24 L31 40 L31 110 Q31 118 23 118 L-23 118 Q-31 118 -31 110 L-31 40 Z" fill="#00000040" transform="translate(3 4)"/>
    <path d="M-23 24 L23 24 L31 40 L31 110 Q31 118 23 118 L-23 118 Q-31 118 -31 110 L-31 40 Z" fill="#efdfb6" stroke="#8a6a36" stroke-width="2"/>
    <path d="M-23 24 L23 24 L31 40 L-31 40Z" fill="#fff" opacity=".35"/>
    <circle cx="0" cy="36" r="7.5" fill="#caa25a" stroke="#6a4a18" stroke-width="2"/><circle cx="0" cy="36" r="3.4" fill="#2a1a0a"/>
    <circle cx="0" cy="80" r="23" fill="${COL[col]}" stroke="#fff" stroke-opacity=".85" stroke-width="3"/><circle cx="0" cy="80" r="23" fill="url(#c1ShV)"/>${dots.replace('y="86"', 'y="92"')}
    <path d="M-20 52h40M-20 62h28" stroke="#8a6a36" stroke-opacity=".5" stroke-width="2"/></g>`;
}













/* ------------------------------------------------------------- item icons */
const ICO = {
  torch: `<g transform="rotate(-38 32 32)"><rect x="25" y="22" width="14" height="36" rx="4" fill="#4d5863"/><rect x="25" y="22" width="5" height="36" rx="2.5" fill="#9aa7b4"/><path d="M19 8h26l-3 14H22z" fill="#6b7782"/><path d="M19 8h26l-1.5 5h-23z" fill="#b3c0cc"/><ellipse cx="32" cy="8.5" rx="13" ry="3.6" fill="#1d2630"/><rect x="29" y="32" width="6" height="9" rx="3" fill="#232a31"/><rect x="25" y="52" width="14" height="5" fill="#2f3840"/></g>`,
  torchOn: `<g transform="rotate(-38 32 32)"><path d="M19 8 L2 -22 H62 L45 8Z" fill="#ffe58a" opacity=".5"/><rect x="25" y="22" width="14" height="36" rx="4" fill="#4d5863"/><rect x="25" y="22" width="5" height="36" rx="2.5" fill="#9aa7b4"/><path d="M19 8h26l-3 14H22z" fill="#6b7782"/><path d="M19 8h26l-1.5 5h-23z" fill="#b3c0cc"/><ellipse cx="32" cy="8.5" rx="13" ry="3.6" fill="#fff6c0"/><rect x="29" y="32" width="6" height="9" rx="3" fill="#ffcf4a"/><rect x="25" y="52" width="14" height="5" fill="#2f3840"/></g>`,
  batt: `<g><rect x="13" y="16" width="17" height="42" rx="3" fill="#2f3b4a"/><rect x="13" y="16" width="17" height="13" rx="3" fill="#d9ab4c"/><rect x="18" y="11" width="7" height="6" rx="1.5" fill="#c3c9d0"/><rect x="13" y="16" width="5" height="42" rx="2" fill="#fff" opacity=".22"/><path d="M17 44h9M21.5 40v8" stroke="#d9ab4c" stroke-width="2.4"/>
    <rect x="35" y="12" width="17" height="42" rx="3" fill="#2f3b4a"/><rect x="35" y="12" width="17" height="13" rx="3" fill="#d9ab4c"/><rect x="40" y="7" width="7" height="6" rx="1.5" fill="#c3c9d0"/><rect x="35" y="12" width="5" height="42" rx="2" fill="#fff" opacity=".22"/><path d="M39 40h9M43.5 36v8" stroke="#d9ab4c" stroke-width="2.4"/></g>`,
  fuse: `<g><rect x="12" y="24" width="40" height="18" rx="6" fill="#efe3c8" stroke="#a89468" stroke-width="2"/><rect x="8" y="21" width="12" height="24" rx="4" fill="#d9ab4c"/><rect x="44" y="21" width="12" height="24" rx="4" fill="#d9ab4c"/><path d="M20 33h24" stroke="#555" stroke-width="2"/><rect x="18" y="27" width="28" height="4" rx="2" fill="#fff" opacity=".6"/><rect x="8" y="21" width="12" height="6" rx="3" fill="#fff" opacity=".35"/><rect x="44" y="21" width="12" height="6" rx="3" fill="#fff" opacity=".35"/></g>`,
  note: `<g><rect x="14" y="8" width="38" height="48" rx="3" fill="#f3e6c6" stroke="#a88a52" stroke-width="2" transform="rotate(-4 32 32)"/><path d="M20 20h26M20 27h22M20 34h26M20 41h16" stroke="#5a3a1a" stroke-width="2.2" stroke-linecap="round" opacity=".7" transform="rotate(-4 32 32)"/><circle cx="32" cy="12" r="4.5" fill="#c23a35"/><circle cx="31" cy="11" r="1.5" fill="#fff" opacity=".7"/></g>`,
  card: `<g transform="rotate(-8 32 32)"><rect x="8" y="16" width="48" height="34" rx="3" fill="#f1e3bd" stroke="#9a7c44" stroke-width="2"/><path d="M8 16h48v10l-6 4 -5 -3 -6 6 -5 -4 -6 5 -6 -5 -6 4 -8 -3z" fill="#1e3a6e"/><circle cx="46" cy="22" r="3.4" fill="#fff4d6"/><path d="M12 44q8 -9 14 -2t14 -4 12 4" stroke="#6d7488" stroke-width="4" fill="none"/><path d="M30 16l6 8 -3 5 5 6 -4 6" stroke="#f1e3bd" stroke-width="2.6" fill="none"/></g>`
};

/* ----------------------------------------------------------- postcard art */
function pcArt() {
  const r = A.rng(21); let stars = '';
  for (let i = 0; i < 46; i++) stars += `<circle cx="${(r() * 600).toFixed(1)}" cy="${(r() * 170).toFixed(1)}" r="${(.6 + r() * 1.3).toFixed(1)}" fill="#fff" opacity="${(.3 + r() * .6).toFixed(2)}"/>`;
  let bj = '', hj = '';
  for (let k = 0; k < 8; k++) { const yy = 214 + k * 14.5; hj += `M0 ${yy.toFixed(1)}H600`; for (let xx = (k % 2 ? 0 : 12); xx < 600; xx += 24) bj += `M${xx} ${yy.toFixed(1)}v14.5`; }
  let arches = '', piers = '', trees = '';
  for (let i = 0; i < 6; i++) { const cx = 50 + i * 100; arches += `<path d="M${cx - 38} 334V272A38 38 0 0 1 ${cx + 38} 272V334Z" fill="url(#c1pcArch)"/><path d="M${cx - 38} 334V272A38 38 0 0 1 ${cx + 38} 272V334" fill="none" stroke="#2a2f42" stroke-width="3"/><path d="M${cx - 44} 272A44 44 0 0 1 ${cx + 44} 272" fill="none" stroke="#8d93a8" stroke-width="5" opacity=".6"/>`; }
  for (let i = 0; i <= 6; i++) piers += `<rect x="${i * 100 - 11}" y="214" width="22" height="122" fill="#000" opacity=".16"/>`;
  const fir = (x, y, s) => `<path d="M${x} ${y - 70 * s} l${16 * s} ${26 * s} h${-9 * s} l${14 * s} ${24 * s} h${-10 * s} l${16 * s} ${28 * s} h${-62 * s} l${16 * s} ${-28 * s} h${-10 * s} l${14 * s} ${-24 * s} h${-9 * s}z" fill="#0a1530"/>`;
  trees = fir(18, 332, 1.1) + fir(56, 336, .85) + fir(576, 332, 1.15) + fir(536, 338, .8) + fir(590, 338, .7);
  const win = (x, y) => `<rect x="${x}" y="${y}" width="10" height="13" rx="1.5" fill="#ffd37a"/><rect x="${x}" y="${y}" width="10" height="4" rx="1.5" fill="#fff4c0" opacity=".7"/>`;
  let cars = '';
  for (let c = 0; c < 3; c++) {
    const cx = 322 + c * 72;
    cars += `<rect x="${cx}" y="150" width="66" height="36" rx="4" fill="#2c3550"/><rect x="${cx}" y="144" width="66" height="9" rx="4" fill="#1b2237"/><rect x="${cx}" y="170" width="66" height="2.5" fill="#d9ab4c" opacity=".8"/>${[0, 1, 2, 3].map(k => win(cx + 6 + k * 15, 156)).join('')}<rect x="${cx + 52}" y="150" width="14" height="36" fill="#000" opacity=".22"/><circle cx="${cx + 12}" cy="188" r="6.5" fill="#0b0f1b"/><circle cx="${cx + 54}" cy="188" r="6.5" fill="#0b0f1b"/><path d="M${cx - 6} 178h6" stroke="#0b0f1b" stroke-width="3"/>`;
  }
  const puffs = [[146, 118, 9, .55], [166, 99, 14, .5], [198, 81, 19, .42], [236, 66, 24, .34], [284, 56, 28, .25], [338, 52, 30, .16]].map(([a, b, rr, o]) => `<circle cx="${a}" cy="${b}" r="${rr}" fill="#d3dcf0" opacity="${o}"/>`).join('');
  return `<defs>
    <linearGradient id="c1pcSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#091128"/><stop offset=".55" stop-color="#1e3a6e"/><stop offset="1" stop-color="#7189b8"/></linearGradient>
    <linearGradient id="c1pcArch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a4880"/><stop offset=".7" stop-color="#17294f"/><stop offset="1" stop-color="#0c1836"/></linearGradient>
    <linearGradient id="c1pcStone" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a90a6"/><stop offset=".5" stop-color="#6b7288"/><stop offset="1" stop-color="#4d5368"/></linearGradient>
    <radialGradient id="c1pcHalo"><stop offset="0" stop-color="#fff4d6" stop-opacity=".5"/><stop offset="1" stop-color="#fff4d6" stop-opacity="0"/></radialGradient>
    <linearGradient id="c1pcBeam" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#fff0b0" stop-opacity=".7"/><stop offset="1" stop-color="#fff0b0" stop-opacity="0"/></linearGradient>
    <linearGradient id="c1pcRiver" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d3a70"/><stop offset="1" stop-color="#0a1736"/></linearGradient>
  </defs>
  <g id="c1pcArt">
  <rect width="600" height="400" fill="url(#c1pcSky)"/>${stars}
  <circle cx="110" cy="78" r="86" fill="url(#c1pcHalo)"/><circle cx="110" cy="78" r="35" fill="#fff4d6"/><circle cx="122" cy="68" r="7" fill="#e6d8b4"/><circle cx="98" cy="92" r="5" fill="#e6d8b4"/><circle cx="124" cy="94" r="3.5" fill="#e6d8b4"/>
  <ellipse cx="400" cy="74" rx="70" ry="11" fill="#3a5ea0" opacity=".5"/><ellipse cx="470" cy="104" rx="56" ry="9" fill="#3a5ea0" opacity=".4"/><ellipse cx="260" cy="120" rx="48" ry="7" fill="#3a5ea0" opacity=".35"/>
  <path d="M0 252Q80 206 170 238T330 228T480 240T600 218V340H0Z" fill="#17274f"/><path d="M0 292Q100 262 200 285T400 280T600 268V340H0Z" fill="#0f1d3f"/>
  <rect y="322" width="600" height="78" fill="url(#c1pcRiver)"/>
  <g fill="#fff4d6">${[[100, 336, 46], [108, 346, 70], [96, 356, 36], [112, 368, 54], [104, 380, 28]].map(([a, b, ww]) => `<rect x="${a - ww / 2}" y="${b}" width="${ww}" height="3" rx="1.5" opacity=".35"/>`).join('')}</g>
  <g stroke="#9fb6e8" stroke-width="2" opacity=".28" fill="none"><path d="M300 350q20 -5 40 0M420 366q22 -5 44 0M520 346q16 -4 32 0M220 376q24 -5 48 0M40 358q16 -4 32 0"/></g>
  <rect y="196" width="600" height="138" fill="url(#c1pcStone)"/>
  <path d="${bj}" stroke="#2b3046" stroke-width="1.3" opacity=".55" fill="none"/><path d="${hj}" stroke="#2b3046" stroke-width="1.6" opacity=".6" fill="none"/>
  ${arches}${piers}
  <rect y="186" width="600" height="12" fill="#585f76"/><rect y="186" width="600" height="3" fill="#aab1c6" opacity=".6"/>${Array.from({ length: 30 }, (_, i) => `<rect x="${i * 20 + 4}" y="176" width="3" height="11" fill="#3d4358"/>`).join('')}<rect y="174" width="600" height="3" fill="#3d4358"/>
  <path d="M120 162 L0 130 V198 L120 168Z" fill="url(#c1pcBeam)" opacity=".5"/>
  ${puffs}
  <path d="M140 150v-22h-3l-5-8h26l-5 8h-3v22z" fill="#161c2c"/><rect x="128" y="150" width="96" height="34" rx="14" fill="#1b2233"/><rect x="132" y="152" width="88" height="5" rx="2.5" fill="#6d7ba0" opacity=".5"/><circle cx="178" cy="148" r="9" fill="#232c42"/><circle cx="194" cy="147" r="5" fill="#d9ab4c"/>
  <rect x="214" y="130" width="42" height="56" rx="3" fill="#232c42"/><rect x="210" y="124" width="50" height="9" rx="3" fill="#161c2c"/><rect x="222" y="140" width="22" height="18" rx="2" fill="#ffd37a"/><rect x="222" y="140" width="22" height="6" rx="2" fill="#fff4c0" opacity=".7"/>
  <circle cx="124" cy="164" r="6" fill="#fff5c0"/><circle cx="152" cy="187" r="11" fill="#0b0f1b"/><circle cx="182" cy="187" r="11" fill="#0b0f1b"/><circle cx="236" cy="186" r="14" fill="#0b0f1b"/><circle cx="152" cy="187" r="4" fill="#d9ab4c"/><circle cx="182" cy="187" r="4" fill="#d9ab4c"/><circle cx="236" cy="186" r="5" fill="#d9ab4c"/><path d="M152 187H236" stroke="#d9ab4c" stroke-width="2.5"/>
  <rect x="258" y="152" width="56" height="34" rx="3" fill="#232c42"/><path d="M262 152q10 -14 22 -4t24 -3v8z" fill="#0d1018"/>
  ${cars}
  ${trees}
  <path d="M0 400q30 -40 40 -62 6 28 10 62zM560 400q10 -34 20 -58 4 30 20 58z" fill="#060d20"/>
  </g>`;
}

function postBack() {
  return `<div class="paper" style="max-width:540px;margin:0 auto;transform:rotate(-.8deg);position:relative">
    <svg viewBox="0 0 120 80" style="position:absolute;top:10px;left:12px;width:84px" aria-hidden="true"><rect x="22" y="6" width="56" height="64" fill="#f6ead0" stroke="#a37a3a" stroke-width="2" stroke-dasharray="3 2"/><rect x="28" y="12" width="44" height="52" fill="#2a4a85"/><circle cx="62" cy="24" r="6" fill="#fff4d6"/><path d="M28 52h44v12H28z" fill="#6d7488"/><rect x="34" y="42" width="26" height="9" rx="2" fill="#161c2c"/><circle cx="86" cy="52" r="20" fill="none" stroke="#7a1d1d" stroke-opacity=".5" stroke-width="2"/><path d="M70 48q16 -8 34 0M70 56q16 -8 34 0" stroke="#7a1d1d" stroke-opacity=".5" stroke-width="2" fill="none"/></svg>
    <p style="margin:0 0 8px 96px;font:400 20px var(--fd);color:#5a1220">לנוסע שהתעורר בין הארגזים,</p>
    <p style="margin:0 0 10px">הגשר שבתמונה הוא הגשר שעליו עבר הקטר הראשון שלי. בלילה הוא נראה ארוך כל כך, ובכל זאת הוא החזיק, אבן אחרי אבן.</p>
    <p style="margin:0 0 10px">גם אתה תחזיק: קרון אחרי קרון, חידה אחרי חידה. אין צורך למהר ואין ממה לפחד. אני סומך עליך, והרכבת סומכת עליך.</p>
    <p style="margin:0;font:400 18px var(--fd);color:#5a1220">הכרטיסן הזקן</p></div>`;
}

function legendHtml() {
  const row = c => `<div style="display:flex;align-items:center;gap:12px;margin:6px 0"><span style="width:34px;height:12px;border-radius:6px;background:${COL[c]};box-shadow:inset 0 2px 0 rgba(255,255,255,.4)"></span><b style="min-width:54px">${COLM[c]}</b><span>&larr;</span><svg viewBox="-22 -22 44 44" width="34" height="34" aria-hidden="true">${symSvg(WIRE_SYM[c], 0, 0, 14, '#3a2a14')}</svg><b>${SYMN[WIRE_SYM[c]]}</b></div>`;
  return WIRES.map(row).join('');
}
function noteHtml() {
  return `<div class="paper" style="max-width:520px;margin:0 auto;transform:rotate(.6deg)"><h3 style="margin-bottom:8px">פתק מהכרטיסן</h3>
    <p style="margin:0 0 8px">נוסע יקר, אם אתה קורא את זה, כבר הצלחת להדליק פנס ולפתוח מזוודה. כל הכבוד.</p>
    <p style="margin:0 0 8px">הנתיך החלופי שלי עכשיו אצלך. לוח הנתיכים שעל הקיר אוהב סדר, וכל חוט שייך למסוף אחד בלבד, לפי הצבע:</p>
    <div style="background:#e9d9ae;border-radius:8px;padding:6px 14px;margin:8px 0">${legendHtml()}</div>
    <p style="margin:0;font:400 18px var(--fd);color:#5a1220">הכרטיסן הזקן</p></div>`;
}
function tagHtml(col) {
  return `<div class="center"><svg viewBox="-50 -20 100 150" style="width:min(220px,60vw);height:auto" aria-hidden="true">${tagArt(col, DIGIT[col], 1, true)}</svg><p style="margin:0;font-size:18px">התווית ה${COLN[col]}: בעיגול ${COLM[col]} כתובה הספרה <b style="font-size:26px">${DIGIT[col]}</b>.</p></div>`;
}

/* --------------------------------------------------------------- game logic */
function light(ctx) {
  ctx.st.lamp = true; ctx.sfx('beep'); ctx.refresh();
  ctx.say('הפנס נדלק! אלומת אור חמה נעה על הארגזים והמזוודות. עכשיו אפשר לראות מה יש בקרון.');
  ctx.solve('lamp');
}
const lit = fn => (ctx, item) => {
  if (!ctx.st.lamp) { ctx.sfx('click'); ctx.say(DARK[Math.floor(Math.random() * DARK.length)]); return item ? true : undefined; }
  return fn(ctx, item);
};
function tagHs(col) {
  return lit((ctx, item) => {
    if (item) return;
    const t = ctx.st.tags = ctx.st.tags || {}; t[col] = 1;
    ctx.view({ title: 'תווית מזוודה', html: tagHtml(col) });
    ctx.note(`תווית ${COLN[col]}: ספרה ${DIGIT[col]}`);
  });
}
function screwHs(i) {
  return lit((ctx, item) => {
    if (item) return;
    const st = ctx.st; st.screws = st.screws || [];
    if (st.screws.includes(i)) return;
    st.screws.push(i); ctx.sfx('coin');
    const k = st.screws.length; ctx.progress('screws', k + '/5');
    ctx.say(k >= 5 ? 'זה הבורג החמישי! כל ברגי הזהב אצלך.' : `בורג זהב קטן! יש לך ${k} מתוך 5.`);
    ctx.refresh();
    if (k >= 5) ctx.solve('screws');
  });
}

/* ------------------------------------------------------------ puzzle UIs */
function addStyle(el, css) { const s = document.createElement('style'); s.textContent = css; el.appendChild(s); }

function mountSuitcase(el, p) {
  const st = p.st; st.val = st.val || [0, 0, 0];
  addStyle(el, `.c1-lk{display:grid;gap:14px;justify-items:center}
  .c1-pl{background:linear-gradient(#e6bf6a,#8f6721);border-radius:16px;padding:14px 14px 12px;box-shadow:inset 0 2px 0 rgba(255,255,255,.5),0 8px 22px rgba(0,0,0,.5);display:flex;gap:12px;direction:ltr;border:2px solid #5a3b0c;transition:box-shadow .4s}
  .c1-pl.good{box-shadow:inset 0 2px 0 rgba(255,255,255,.5),0 0 28px 6px rgba(120,240,170,.55)}
  .c1-w{display:grid;justify-items:center;gap:4px}
  .c1-cap{width:62px;height:14px;border-radius:7px 7px 2px 2px;background:var(--c);box-shadow:inset 0 2px 0 rgba(255,255,255,.45),0 0 12px var(--c)}
  .c1-cn{font-size:13px;font-weight:800;color:#2a1a08;margin-bottom:2px}
  .c1-w button{width:62px;height:44px;border-radius:9px;border:1px solid #4a3208;background:linear-gradient(#f3d98c,#b78a35);cursor:pointer;display:grid;place-items:center;color:#3a2406;touch-action:manipulation}
  .c1-w button:active{transform:translateY(1px);filter:brightness(.9)}
  .c1-w button svg{width:22px;height:22px}
  .c1-w output{width:62px;height:72px;display:grid;place-items:center;border-radius:8px;background:linear-gradient(#fff8e6,#d8c49a 50%,#fff8e6);color:#22140d;font:400 42px var(--fd);box-shadow:inset 0 4px 8px rgba(0,0,0,.4);border-bottom:5px solid var(--c);transition:background .3s}
  .c1-w output.ok{background:linear-gradient(#eaffef,#9be3b8 50%,#eaffef)}
  .c1-help{font-size:13px;min-height:20px;color:var(--gold);font-weight:800}
  .c1-chips{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;align-items:center}
  .c1-chip{display:inline-flex;align-items:center;gap:6px;background:rgba(0,0,0,.28);border-radius:20px;padding:3px 12px 3px 4px}
  .c1-chip i{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font:400 18px var(--fd);font-style:normal;color:#fff;background:var(--c);box-shadow:inset 0 -3px 5px rgba(0,0,0,.3),inset 0 2px 3px rgba(255,255,255,.4)}`);
  const box = document.createElement('div'); box.className = 'c1-lk';
  const tags = p.ctx.st.tags || {};
  const found = Object.keys(tags);
  box.innerHTML = `<p class="muted" style="margin:0;text-align:center">גלגלי המנעול צבועים. כל ספרה שמצאת על תווית שייכת לגלגל באותו צבע.</p>
    <div class="c1-pl" id="c1pl">${WHEELS.map((c, i) => `<div class="c1-w" style="--c:${COL[c]}"><span class="c1-cn">${COLM[c]}</span><div class="c1-cap"></div><button type="button" data-d="${i}" data-s="1" aria-label="הגדלת הספרה בגלגל ה${COLM[c]}">${G.ICON.up}</button><output aria-live="polite">${st.val[i]}</output><button type="button" data-d="${i}" data-s="-1" aria-label="הקטנת הספרה בגלגל ה${COLM[c]}">${G.ICON.down}</button><span class="c1-help" data-h="${i}"></span></div>`).join('')}</div>
    <div class="c1-chips" id="c1ch">${found.length ? '<span class="muted">התוויות שמצאת:</span>' + found.map(c => `<span class="c1-chip" style="--c:${COL[c]}"><i>${DIGIT[c]}</i>${COLM[c]}</span>`).join('') : '<span class="muted">עוד לא בדקת תוויות. חפש תוויות מזוודה בקרון ולחץ עליהן.</span>'}</div>
    <button type="button" class="xb gold" id="c1try">נסה לפתוח</button>`;
  el.appendChild(box);
  const outs = [...box.querySelectorAll('output')], helps = [...box.querySelectorAll('[data-h]')];
  const draw = () => outs.forEach((o, i) => {
    o.textContent = st.val[i];
    const okw = p.easy && st.val[i] === DIGIT[WHEELS[i]];
    o.classList.toggle('ok', okw);
    helps[i].textContent = p.easy && tags[WHEELS[i]] ? 'מצאת: ' + DIGIT[WHEELS[i]] : '';
  });
  draw();
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.d != null) { const i = +b.dataset.d; st.val[i] = (st.val[i] + +b.dataset.s + 10) % 10; p.sfx('click'); draw(); return; }
    if (b.id === 'c1try') {
      if (st.val.join('') === CODE) { p.sfx('unlock'); box.querySelector('#c1pl').classList.add('good'); box.querySelectorAll('output').forEach(o => o.classList.add('ok')); setTimeout(() => p.solve(), 450); }
      else { p.sfx('locked'); p.wrong('הקוד לא נכון. בדוק שכל ספרה נמצאת בגלגל שבצבע של התווית שלה.'); }
    }
  });
}

function mountFuses(el, p) {
  const st = p.st; st.w = st.w || {};                  // left index -> right index
  const timers = []; let pend = null, spark = null, done = false;
  addStyle(el, `.c1-fz{display:grid;gap:10px;justify-items:center}
  .c1-fz svg.c1-bd{width:min(100%,460px);height:auto;touch-action:manipulation;user-select:none}
  .c1-fz [data-t]{cursor:pointer}
  .c1-fz [data-t]:focus-visible{outline:none}
  .c1-fz [data-t]:focus-visible .c1-ring{stroke:#fff}
  @keyframes c1pulse{0%{stroke-opacity:1;transform:scale(1)}100%{stroke-opacity:.2;transform:scale(1.18)}}
  .c1-pu{transform-box:fill-box;transform-origin:center;animation:c1pulse .7s ease-in-out infinite alternate}
  @keyframes c1spk{0%{opacity:1;transform:scale(.4)}100%{opacity:0;transform:scale(1.6)}}
  .c1-sp{transform-box:fill-box;transform-origin:center;animation:c1spk .55s ease-out forwards}
  .c1-lg{display:flex;gap:14px;flex-wrap:wrap;justify-content:center;font-size:14px;font-weight:700}
  .c1-lg span{display:inline-flex;align-items:center;gap:6px;background:rgba(0,0,0,.28);border-radius:14px;padding:2px 10px 2px 6px}`);
  const wrap = document.createElement('div'); wrap.className = 'c1-fz'; el.appendChild(wrap);
  const LY = i => 66 + i * 86, LX = 88, RX = 352;
  const draw = () => {
    const nW = Object.keys(st.w).length;
    let s = `<defs><linearGradient id="c1fzP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#56635f"/><stop offset=".5" stop-color="#37423f"/><stop offset="1" stop-color="#232b29"/></linearGradient><radialGradient id="c1fzG"><stop offset="0" stop-color="#ffe9a0" stop-opacity=".9"/><stop offset="1" stop-color="#ffe9a0" stop-opacity="0"/></radialGradient></defs>
      <rect x="4" y="4" width="432" height="372" rx="20" fill="url(#c1fzP)" stroke="#d9ab4c" stroke-width="4"/><rect x="10" y="10" width="420" height="360" rx="15" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="2"/>
      ${[[24, 24], [416, 24], [24, 356], [416, 356]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="6" fill="#8d9a98" stroke="#1b2422" stroke-width="2"/><path d="M${a - 3.5} ${b - 3.5}l7 7" stroke="#1b2422" stroke-width="1.8"/>`).join('')}
      <text x="${LX}" y="30" text-anchor="middle" font-size="15" font-weight="800" fill="#cdbb98">חוטים</text><text x="${RX}" y="30" text-anchor="middle" font-size="15" font-weight="800" fill="#cdbb98">מסופים</text>
      <rect x="${RX - 52}" y="40" width="104" height="${86 * 3 + 52}" rx="14" fill="#1a2220" stroke="#0c100f" stroke-width="3"/><rect x="${RX - 52}" y="40" width="104" height="${86 * 3 + 52}" rx="14" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width="2"/>`;
    WIRES.forEach((c, i) => { s += `<path d="M10 ${LY(i)}H${LX}" stroke="#0a0e0c" stroke-width="17" stroke-linecap="round"/><path d="M10 ${LY(i)}H${LX}" stroke="${COL[c]}" stroke-width="12" stroke-linecap="round"/><path d="M10 ${LY(i) - 3}H${LX}" stroke="#fff" stroke-opacity=".4" stroke-width="3" stroke-linecap="round"/><rect x="${LX - 36}" y="${LY(i) - 11}" width="12" height="22" rx="3" fill="#2a2f2d" opacity=".9"/>`; });
    // cables
    Object.entries(st.w).forEach(([l, r]) => {
      const x1 = LX, y1 = LY(+l), x2 = RX, y2 = LY(+r), c = COL[WIRES[l]], d = `M${x1} ${y1}C${x1 + 120} ${y1} ${x2 - 120} ${y2} ${x2} ${y2}`;
      s += `<path d="${d}" stroke="#0a0e0c" stroke-width="17" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${c}" stroke-width="11" fill="none" stroke-linecap="round"/><path d="${d}" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none" stroke-linecap="round" transform="translate(0 -3)"/>`;
    });
    // terminals
    WIRES.forEach((c, i) => {
      const used = i in st.w, on = pend && pend.side === 'L' && pend.i === i;
      s += `<g data-t="L${i}" role="button" tabindex="0" aria-label="חוט ${COLM[c]}"><circle cx="${LX}" cy="${LY(i)}" r="40" fill="transparent"/><circle class="c1-ring" cx="${LX}" cy="${LY(i)}" r="30" fill="url(#gBrass)" stroke="${on ? '#fff' : '#4a3208'}" stroke-width="${on ? 4 : 3}"/><circle cx="${LX}" cy="${LY(i)}" r="20" fill="#1a1209"/><circle cx="${LX}" cy="${LY(i)}" r="13" fill="${COL[c]}"/><circle cx="${LX - 4}" cy="${LY(i) - 4}" r="4" fill="#fff" opacity=".55"/>${used || done ? `<circle cx="${LX}" cy="${LY(i)}" r="36" fill="url(#c1fzG)" opacity=".7"/>` : ''}${on ? `<circle class="c1-pu" cx="${LX}" cy="${LY(i)}" r="38" fill="none" stroke="#ffe9a0" stroke-width="3"/>` : ''}</g>`;
    });
    SYMS.forEach((sy, i) => {
      const used = Object.values(st.w).includes(i), on = pend && pend.side === 'R' && pend.i === i;
      const cc = COL[WIRES.find(c => WIRE_SYM[c] === sy)];
      s += `<g data-t="R${i}" role="button" tabindex="0" aria-label="מסוף ${SYMN[sy]}"><circle cx="${RX}" cy="${LY(i)}" r="40" fill="transparent"/><circle class="c1-ring" cx="${RX}" cy="${LY(i)}" r="30" fill="url(#gBrass)" stroke="${on ? '#fff' : '#4a3208'}" stroke-width="${on ? 4 : 3}"/><circle cx="${RX}" cy="${LY(i)}" r="22" fill="${used ? '#35261a' : '#1a1209'}"/>${p.easy ? `<circle cx="${RX}" cy="${LY(i)}" r="26" fill="none" stroke="${cc}" stroke-width="3" stroke-dasharray="5 5" opacity=".85"/>` : ''}${symSvg(sy, RX, LY(i) + 1, 11, used || done ? '#ffe9a0' : '#d9ab4c')}${used || done ? `<circle cx="${RX}" cy="${LY(i)}" r="36" fill="url(#c1fzG)" opacity=".7"/>` : ''}${on ? `<circle class="c1-pu" cx="${RX}" cy="${LY(i)}" r="38" fill="none" stroke="#ffe9a0" stroke-width="3"/>` : ''}</g>`;
    });
    if (spark) { let r = ''; for (let k = 0; k < 9; k++) { const a = k * Math.PI * 2 / 9; r += `<path d="M${(spark.x + Math.cos(a) * 14).toFixed(1)} ${(spark.y + Math.sin(a) * 14).toFixed(1)}L${(spark.x + Math.cos(a) * 36).toFixed(1)} ${(spark.y + Math.sin(a) * 36).toFixed(1)}" stroke="#ffe27a" stroke-width="4" stroke-linecap="round"/>`; } s += `<g class="c1-sp">${r}<circle cx="${spark.x}" cy="${spark.y}" r="9" fill="#fff6c0"/></g>`; }
    s += `<text x="220" y="364" text-anchor="middle" font-size="13" font-weight="700" fill="#cdbb98">${nW} מתוך 4 חוטים מחוברים</text>`;
    wrap.querySelector('svg').innerHTML = s;
  };
  wrap.innerHTML = `${p.easy ? `<div class="c1-lg">${WIRES.map(c => `<span><b style="width:22px;height:9px;border-radius:5px;background:${COL[c]};display:inline-block"></b>${COLM[c]} &larr; ${SYMN[WIRE_SYM[c]]}</span>`).join('')}</div>` : '<p class="muted" style="margin:0;text-align:center">חבר כל חוט צבעוני למסוף עם הסימן שלו. הפתק של הכרטיסן בפנקס.</p>'}
    <svg class="c1-bd" viewBox="0 0 440 380" role="group" aria-label="לוח חיווט"></svg>
    <button type="button" class="xb ghost sm" id="c1rs">התחלה מחדש</button>`;
  draw();
  const attempt = (l, r) => {
    const ok = WIRE_SYM[WIRES[l]] === SYMS[r];
    pend = null;
    if (!ok) { spark = { x: RX, y: LY(r) }; p.sfx('spark'); p.wrong(`הניצוץ קפץ! החוט ה${COLM[WIRES[l]]} לא שייך למסוף הזה.`); draw(); timers.push(setTimeout(() => { spark = null; draw(); }, 650)); return; }
    st.w[l] = r; p.sfx('clank'); draw();
    if (Object.keys(st.w).length === 4) { done = true; draw(); p.sfx('whoosh'); timers.push(setTimeout(() => p.solve(), 800)); }
  };
  const tap = t => {
    if (done) return;
    const side = t[0], i = +t.slice(1);
    if (side === 'L' && i in st.w) { p.sfx('click'); return; }
    if (side === 'R' && Object.values(st.w).includes(i)) { p.sfx('click'); return; }
    if (pend && pend.side !== side) { return side === 'R' ? attempt(pend.i, i) : attempt(i, pend.i); }
    pend = pend && pend.side === side && pend.i === i ? null : { side, i }; p.sfx('click'); draw();
  };
  wrap.addEventListener('click', e => { const g = e.target.closest('[data-t]'); if (g) tap(g.dataset.t); else if (e.target.id === 'c1rs') { st.w = {}; pend = null; done = false; spark = null; p.sfx('click'); draw(); } });
  wrap.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const g = e.target.closest && e.target.closest('[data-t]'); if (g) { e.preventDefault(); tap(g.dataset.t); } });
  return () => timers.forEach(clearTimeout);
}

function shuffle9(rnd) {
  rnd = rnd || Math.random;
  for (;;) {
    const a = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    for (let i = 8; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    if (a.filter((v, i) => v === i).length <= 1) return a;      // never solved, at most one piece already home
  }
}

function mountPostcard(el, p) {
  const st = p.st; if (!Array.isArray(st.perm) || st.perm.length !== 9) st.perm = shuffle9();
  const TW = 200, TH = 400 / 3, timers = []; let sel = null, busy = false;
  addStyle(el, `.c1-pc{display:grid;gap:10px;justify-items:center}
  .c1-pc svg.c1-bd{width:min(100%,640px);height:auto;touch-action:manipulation;user-select:none;filter:drop-shadow(0 8px 14px rgba(0,0,0,.5))}
  .c1-tl{cursor:pointer;transition:transform .38s cubic-bezier(.3,1.2,.4,1)}
  .c1-tl.lk{cursor:default}
  .c1-tl rect.c1-ed{fill:none;stroke:#2a1a0a;stroke-opacity:.55;stroke-width:2}
  .c1-tl.lk rect.c1-ed{stroke:#ffcf4a;stroke-opacity:1;stroke-width:4}
  .c1-tl rect.c1-gl{fill:#ffcf4a;opacity:0;transition:opacity .5s}
  .c1-tl.lk rect.c1-gl{opacity:.18}
  .c1-tl.sl rect.c1-ed{stroke:#fff;stroke-opacity:1;stroke-width:5}
  .c1-tl:hover:not(.lk) rect.c1-ed{stroke:#ffe9a0;stroke-opacity:.9}
  .c1-th{display:flex;gap:12px;align-items:center;font-size:13px}
  .c1-th svg{width:120px;height:auto;border-radius:4px;border:2px dashed #d9ab4c;opacity:.5}`);
  const wrap = document.createElement('div'); wrap.className = 'c1-pc'; el.appendChild(wrap);
  let tiles = '';
  for (let t = 0; t < 9; t++) { const sx = (t % 3) * TW, sy = Math.floor(t / 3) * TH; tiles += `<g class="c1-tl" data-t="${t}" role="button" tabindex="0" aria-label="חלק ${t + 1}"><svg x="0" y="0" width="${TW}" height="${TH.toFixed(2)}" viewBox="${sx} ${sy.toFixed(2)} ${TW} ${TH.toFixed(2)}"><use href="#c1pcArt"/></svg><rect class="c1-gl" width="${TW}" height="${TH.toFixed(2)}"/><rect class="c1-ed" x="1" y="1" width="${TW - 2}" height="${(TH - 2).toFixed(2)}"/></g>`; }
  wrap.innerHTML = `${p.easy ? `<div class="c1-th"><svg viewBox="0 0 600 400" aria-hidden="true"><rect width="600" height="400" fill="#10192e"/><use href="#c1pcArt"/><path d="M200 0v400M400 0v400M0 133.3h600M0 266.7h600" stroke="#fff" stroke-opacity=".5" stroke-width="3"/></svg><span class="muted">תמונת עזר: כך התמונה אמורה להיראות.</span></div>` : '<p class="muted" style="margin:0;text-align:center">לחץ על שני חלקים כדי להחליף ביניהם. חלק במקומו הנכון מקבל מסגרת זהב ננעל.</p>'}
    <svg class="c1-bd" viewBox="0 0 620 420" role="group" aria-label="גלויה קרועה"><defs></defs>${pcArt()}<rect x="0" y="0" width="620" height="420" rx="10" fill="#f1e3bd"/><rect x="0" y="0" width="620" height="420" rx="10" fill="none" stroke="#9a7c44" stroke-width="3"/><g transform="translate(10 10)" id="c1bd">${tiles}</g></svg>
    <div class="xrow" style="justify-content:center"><span class="muted" id="c1cnt"></span><button type="button" class="xb ghost sm" id="c1rs">ערבב מחדש</button></div>`;
  // the art lives in <defs>-less group c1pcArt: move it into defs so it is not drawn twice
  const svg = wrap.querySelector('svg.c1-bd'); const art = svg.querySelector('#c1pcArt'); const defs = svg.querySelector('defs');
  if (art && defs) defs.appendChild(art);
  const gs = [...svg.querySelectorAll('.c1-tl')], cnt = wrap.querySelector('#c1cnt');
  const pos = slot => `translate(${(slot % 3) * TW}px,${(Math.floor(slot / 3) * TH).toFixed(2)}px)`;
  const refresh = () => {
    let ok = 0;
    st.perm.forEach((tile, slot) => { const g = gs[tile]; g.style.transform = pos(slot); const lk = tile === slot; if (lk) ok++; g.classList.toggle('lk', lk); g.classList.toggle('sl', sel === slot); g.dataset.s = slot; });
    cnt.textContent = `במקום הנכון: ${ok} מתוך 9`;
    return ok;
  };
  const instant = () => { gs.forEach(g => { g.style.transition = 'none'; }); refresh(); void svg.getBoundingClientRect(); gs.forEach(g => { g.style.transition = ''; }); };
  instant();
  const tap = slot => {
    if (busy) return;
    if (st.perm[slot] === slot) { p.sfx('click'); return; }
    if (sel === null) { sel = slot; p.sfx('click'); refresh(); return; }
    if (sel === slot) { sel = null; p.sfx('click'); refresh(); return; }
    const a = sel, b = slot; sel = null;
    const before = st.perm.map((t, i) => t === i);
    const t = st.perm[a]; st.perm[a] = st.perm[b]; st.perm[b] = t;
    p.sfx('slide');
    const ok = refresh();
    const gained = st.perm.some((tile, i) => tile === i && !before[i]);
    if (gained) timers.push(setTimeout(() => p.sfx('coin'), 260));
    if (ok === 9) { busy = true; timers.push(setTimeout(() => p.solve(), 900)); }
  };
  svg.addEventListener('click', e => { const g = e.target.closest('.c1-tl'); if (g) tap(+g.dataset.s); });
  svg.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const g = e.target.closest && e.target.closest('.c1-tl'); if (g) { e.preventDefault(); tap(+g.dataset.s); } });
  wrap.querySelector('#c1rs').addEventListener('click', () => { if (busy) return; st.perm = shuffle9(); sel = null; p.sfx('paper'); refresh(); });
  return () => timers.forEach(clearTimeout);
}

/* ------------------------------------------------------------------ the car */
G.car({
  id: 'cargo', n: 1, name: 'קרון המטען', sym: 'box', scenery: 'forest',
  enterText: 'יוסף מתעורר בין ארגזים בקרון מטען חשוך, והרכבת דוהרת בלילה דרך היער. רק פסי אור ירח כחולים נכנסים מהחלונות, ואפשר לנסות למצוא בהם משהו שיאיר.',

  items: {
    cargo_torch: { name: 'פנס ריק', desc: 'פנס כבד ממתכת. בתוכו אין סוללות.', icon: ICO.torch },
    cargo_batt: { name: 'סוללות', desc: 'שתי סוללות עגולות, עדיין טובות.', icon: ICO.batt },
    cargo_torch_on: { name: 'פנס דולק', desc: 'פנס עם סוללות, מאיר באור חם.', icon: ICO.torchOn },
    cargo_fuse: { name: 'נתיך חלופי', desc: 'נתיך קרמי עם קצוות פליז.', icon: ICO.fuse },
    cargo_note: { name: 'פתק הכרטיסן', desc: 'פתק כתוב ביד עם מקרא צבעים וסימנים.', icon: ICO.note, view: { title: 'פתק מהכרטיסן', html: noteHtml() } },
    cargo_postcard: { name: 'חלקי גלויה', desc: 'חלקים קרועים של גלויה ישנה. לחץ על השק כדי לחבר אותם.', icon: ICO.card }
  },

  combos: [{ a: 'cargo_torch', b: 'cargo_batt', out: 'cargo_torch_on', text: 'הכנסת את הסוללות לפנס, ואז לחצת על הכפתור.', then: ctx => light(ctx) }],

  puzzles: {
    lamp: {
      title: 'פנס בלי סוללות', kind: 'main', external: true,
      hints: ['בחושך רואים רק מה שאור הירח נוגע בו: משהו תלוי על וו ליד הדלת האחורית, וארגז קטן על הרצפה.',
        'קח את הפנס מהוו, פתח את הארגז הקטן ושלב בתיק את הפנס עם מה שמצאת בארגז.',
        'לחץ בתיק על הפנס הריק ואז על הסוללות. הפנס יידלק.']
    },
    suitcase: {
      title: 'המזוודה הנעולה', kind: 'main',
      hints: ['שלוש תוויות מזוודה מפוזרות בקרון: על ערימת הארגזים שמשמאל, על המזוודות שמתחת ללוח החשמל ועל החבל התלוי ליד הדלת הקדמית. בכל אחת ספרה בעיגול צבעוני.',
        'לכל גלגל במנעול יש צבע. הספרה שבעיגול הירוק שייכת לגלגל הירוק, וכן הלאה. סדר את הספרות לפי סדר הגלגלים, משמאל לימין.',
        `הגלגל הירוק ${DIGIT.green}, הכחול ${DIGIT.blue}, האדום ${DIGIT.red}. הקוד משמאל לימין הוא ${WHEELS.map(c => DIGIT[c]).join('-')}.`],
      mount: mountSuitcase,
      onSolve(ctx) {
        ctx.sfx('unlock'); ctx.give('cargo_fuse', 'המזוודה נפתחה! בפנים נתיך חלופי ופתק כתוב ביד.');
        ctx.give('cargo_note', false);
        ctx.view({ title: 'פתק מהכרטיסן', html: noteHtml() });
        ctx.note('מקרא החוטים: אדום משולש, צהוב עיגול, ירוק ריבוע, כחול כוכב');
      }
    },
    fuses: {
      title: 'לוח הנתיכים', kind: 'main',
      hints: ['הפתק של הכרטיסן (בתיק ובפנקס) מסביר איזה חוט שייך לאיזה סימן.',
        'לחץ על קצה של חוט ואחר כך על המסוף מהצד השני. אם החיבור לא נכון, יתיז ניצוץ ולא יקרה כלום.',
        'אדום אל המשולש, צהוב אל העיגול, ירוק אל הריבוע, כחול אל הכוכב.'],
      mount: mountFuses,
      onSolve(ctx) { ctx.st.power = true; ctx.sfx('whoosh'); ctx.say('חזר החשמל! המנורות שבתקרה נדלקות אחת אחרי השנייה, והקרון מואר כולו.'); }
    },
    screws: {
      title: 'ברגי הזהב', kind: 'bonus', external: true,
      hints: ['חמישה ברגי זהב קטנים מוסתרים בקרון. הם נראים רק באור הפנס. חפש נצנוץ זהוב קטן.',
        'הם תקועים בדיוק במקומות שבהם יש ברגים רגילים או מסמרים: בארגזים, בלוח החשמל, בקירות וברצפה.',
        'ארגז גדול משמאל (למטה), פינת לוח החשמל, הרצפה מול המזוודה הגדולה, פינת לוח העץ שבקיר השמאלי, ומהדק קטן על הקיר בין החלון ללוח החשמל.']
    },
    postcard: {
      title: 'הגלויה הקרועה', kind: 'bonus',
      hints: ['בשקים שליד הדלת הקדמית משהו לבן מציץ החוצה. חפש שם.',
        'חלקי הגלויה הם תמונה אחת. לחץ על חלק ואחר כך על חלק אחר כדי להחליף ביניהם. חלק במקומו הנכון נדלק בזהב.',
        'למעלה שמיים עם ירח, באמצע גשר אבן עם רכבת על גבו, ולמטה הנהר. התחל מהירח, ואחר כך סדר את הרכבת.'],
      mount: mountPostcard,
      onSolve(ctx) { ctx.view({ title: 'גב הגלויה', html: postBack() }); ctx.note('גב הגלויה: הכרטיסן סומך עליך, והרכבת סומכת עליך'); }
    }
  },

  

  hs: {
    torch(ctx, item) {
      const st = ctx.st;
      if (item === 'cargo_batt') {
        if (st.torchTaken) return;
        ctx.take('cargo_batt'); st.torchTaken = true;
        ctx.give('cargo_torch_on', 'הכנסת את הסוללות לפנס שעל הוו, והוא נדלק!');
        light(ctx); return true;
      }
      if (item) return;
      if (st.torchTaken) { ctx.say('על המוט נשארו שני ווי פליז ריקים. פעם תלו עליהם פנסים.'); return; }
      st.torchTaken = true; ctx.sfx('clank');
      ctx.give('cargo_torch', 'הורדת פנס ישן מהוו. כשלוחצים על הכפתור לא קורה כלום, כי אין בו סוללות.');
      ctx.refresh();
    },
    smallcrate(ctx, item) {
      const st = ctx.st;
      if (item) return;
      if (!st.crateOpen) {
        st.crateOpen = true; st.battTaken = true; ctx.sfx('clank'); ctx.refresh();
        ctx.give('cargo_batt', 'המכסה של הארגז הקטן נתקע, ואז נפתח בחריקה. בין הקש מונחות שתי סוללות!');
        return;
      }
      ctx.say(st.battTaken ? 'בארגז הקטן נשאר רק קש ישן.' : 'בארגז יש סוללות.');
    },
    pinned: lit((ctx, item) => {
      if (item) return;
      ctx.view({ title: 'פתק על הקיר', html: `<div class="paper" style="max-width:480px;margin:0 auto;transform:rotate(-1deg)"><p style="margin:0 0 8px">למי שהתעורר כאן,</p><p style="margin:0 0 8px">הנתיך החלופי שלי נעול במזוודה הגדולה שעל הרצפה. הקוד פשוט: שלוש תוויות מזוודה מפוזרות בקרון, ובכל אחת ספרה בעיגול צבעוני. הגלגלים של המנעול צבועים באותם צבעים.</p><p style="margin:0;font:400 18px var(--fd);color:#5a1220">הכרטיסן הזקן</p></div>` });
      ctx.note('פתק על הקיר: הקוד של המזוודה הגדולה הוא ספרה לכל צבע, לפי צבעי הגלגלים');
    }),
    crates: lit((ctx, item) => {
      if (item) return;
      ctx.say(['על הארגזים כתוב בסטנסיל: "כלי זכוכית", "תפוחי עץ". כנראה משלוח לעיירה הבאה.', 'ארגזים כבדים וישנים. על אחד מהם תלויה תווית.'][Math.floor(Math.random() * 2)]);
    }),
    barrel: lit((ctx, item) => { if (item) return; ctx.say('חבית ריקה, עם ריח קלוש של תפוחים.'); }),
    tagR: tagHs('red'), tagG: tagHs('green'), tagB: tagHs('blue'),
    suitcase: lit((ctx, item) => {
      if (item) return;
      if (ctx.solved('suitcase')) { ctx.view({ title: 'פתק מהכרטיסן', html: noteHtml() }); return; }
      ctx.open('suitcase');
    }),
    fusebox: lit((ctx, item) => {
      const st = ctx.st;
      if (ctx.solved('fuses')) { if (item) return; ctx.say('לוח הנתיכים פועל. נורית ירוקה דולקת והקרון מואר.'); return; }
      if (item === 'cargo_fuse') {
        ctx.take('cargo_fuse'); st.fuseIn = true; ctx.sfx('clank'); ctx.refresh();
        ctx.say('הנתיך נכנס למקומו בין שני המהדקים. עכשיו צריך לחבר את החוטים.');
        ctx.open('fuses'); return true;
      }
      if (item) return;
      if (!st.fuseIn) { ctx.sfx('click'); ctx.say('בתיבה חסר הנתיך הראשי: רק שני מהדקי פליז ריקים. צריך נתיך חלופי, אולי במזוודה הגדולה.'); return; }
      ctx.open('fuses');
    }),
    sacks: lit((ctx, item) => {
      const st = ctx.st;
      if (item === 'cargo_postcard') { ctx.open('postcard'); return true; }
      if (item) return;
      if (ctx.solved('postcard')) { ctx.view({ title: 'גב הגלויה', html: postBack() }); return; }
      if (!st.pcFound) { st.pcFound = true; ctx.give('cargo_postcard', 'בתוך השק מצאת חלקים קרועים של גלויה ישנה. לחץ שוב על השק כדי לנסות לחבר אותם.'); ctx.refresh(); return; }
      ctx.open('postcard');
    }),
    screw1: screwHs(1), screw2: screwHs(2), screw3: screwHs(3), screw4: screwHs(4), screw5: screwHs(5)
  },
  
});
};
