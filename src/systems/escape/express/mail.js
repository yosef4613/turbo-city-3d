// אקספרס חצות — קרון 2, הדואר: החידות, החפצים ומה שקורה כשנוגעים בכל דבר. בלי ציור של הקרון עצמו: הוא תלת־ממדי (build.js), והנקודות בו נקראות לפי שמות ה-hs שכאן.
export default (G) => {
'use strict';
const esc = G.esc;
const FD = 'font-family:var(--fd),Georgia,serif', FT = 'font-family:var(--ft),Assistant,sans-serif';
const KG = 'ק״ג';
const LTR = '‭', POP = '‬';

/* ---------------------------------------------------------------- data */
const CITIES = ['חיפה', 'ירושלים', 'טבריה', 'אילת', 'צפת', 'באר שבע'];
const CITY_SYM = ['lighthouse', 'tower', 'waves', 'palm', 'mountain', 'wheat'];
const SYMN = { lighthouse: 'מגדלור', tower: 'חומה ומגדל', waves: 'גלים', palm: 'דקל', mountain: 'הר', wheat: 'שיבולים' };
const LETTERS = [
  { sym: 'wheat', name: 'משפחת לוי' }, { sym: 'palm', name: 'מר כהן' }, { sym: 'tower', name: 'משפחת ברק' },
  { sym: 'lighthouse', name: 'משפחת דהן' }, { sym: 'mountain', name: 'מר שפירא' }, { sym: 'waves', name: 'משפחת רוזן' }
].map(l => Object.assign(l, { to: CITY_SYM.indexOf(l.sym) }));

const WORD = 'גשר';
const MORSE = { א: '-', ב: '..-', ג: '.-.', ל: '-..', מ: '--', ר: '..', ש: '-.', ת: '.-' };
const MORSE_ORDER = ['א', 'ב', 'ג', 'ל', 'מ', 'ר', 'ש', 'ת'];

const PARCEL = 13;
const AL = 'אבגדהוזחטיכלמנסעפצקרשת', NA = AL.length, KEY = 4, STEP = 360 / NA;
const FIN = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
const norm = s => [...s].map(c => FIN[c] || c).join('');
const shiftTxt = (s, k) => [...s].map(c => { const i = AL.indexOf(c); return i < 0 ? c : AL[(((i + k) % NA) + NA) % NA]; }).join('');
const CLEAN = ['דרך צלחה לנוסעי הלילה', 'תודה על כל המכתבים'];
const PLAIN = CLEAN.map(norm), CIPHER = PLAIN.map(s => shiftTxt(s, KEY));

/* ---------------------------------------------------------------- drawn symbols (64x64) */
const SYM = {
  lighthouse: (c, a) => `<path d="M23 58L26 24H38L41 58Z" fill="${c}"/><path d="M25.4 31H38.6L39 36H25ZM24.3 44H39.7L40.2 49H23.8Z" fill="${a}"/><rect x="27" y="16" width="10" height="8" rx="1" fill="${a}" stroke="${c}" stroke-width="2"/><path d="M24 16L32 7L40 16Z" fill="${c}"/><circle cx="32" cy="5.5" r="1.8" fill="${c}"/><path d="M44 17L60 11M44 21L61 23M20 17L4 11M20 21L3 23" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/><path d="M8 58H56" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`,
  tower: (c, a) => `<rect x="5" y="38" width="54" height="20" fill="${c}"/>${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${(5 + i * 9.4).toFixed(1)}" y="33" width="5" height="5" fill="${c}"/>`).join('')}<rect x="23" y="16" width="18" height="42" fill="${c}"/>${[0, 1, 2].map(i => `<rect x="${23 + i * 7}" y="10" width="4" height="6" fill="${c}"/>`).join('')}<path d="M28 58V50A4 4 0 0 1 36 50V58Z" fill="${a}"/><rect x="30.5" y="22" width="3" height="9" rx="1.5" fill="${a}"/><rect x="11" y="44" width="3" height="7" rx="1.5" fill="${a}"/><rect x="49" y="44" width="3" height="7" rx="1.5" fill="${a}"/>`,
  palm: (c, a) => {
    let f = '';
    [-165, -130, -90, -50, -15].forEach(th => {
      const r = th * Math.PI / 180, R = 22, tx = 32 + R * Math.cos(r), ty = 24 + R * Math.sin(r) + Math.abs(Math.cos(r)) * 9, mx = 32 + R * .55 * Math.cos(r), my = 24 + R * .55 * Math.sin(r) - 6;
      f += `<path d="M32 24Q${mx.toFixed(1)} ${my.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}" stroke="${c}" stroke-width="4.5" stroke-linecap="round" fill="none"/>`;
    });
    return `<path d="M29 58Q35 42 32 24" stroke="${c}" stroke-width="5" stroke-linecap="round" fill="none"/>${f}<circle cx="29.5" cy="27" r="2.8" fill="${c}"/><circle cx="35" cy="27.5" r="2.8" fill="${c}"/><path d="M20 59H44" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`;
  },
  waves: (c, a) => [0, 1, 2].map(i => `<path d="M2 ${20 + i * 14}q8 -9 15 0t15 0t15 0t15 0" stroke="${c}" stroke-width="5" stroke-linecap="round" fill="none" opacity="${(1 - i * .15).toFixed(2)}"/>`).join('') + `<path d="M12 10q5 -5 10 0" stroke="${c}" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M40 8q5 -5 10 0" stroke="${c}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`,
  mountain: (c, a) => `<path d="M2 56L24 16L36 36L44 26L62 56Z" fill="${c}"/><path d="M24 16L31 28L26 25L22 29L17 25Z" fill="${a}"/><path d="M44 26L48.5 33.5L45 32L42.5 35Z" fill="${a}"/><path d="M24 16L36 36L28 56H16Z" fill="#000" opacity=".16"/>`,
  wheat: (c, a) => [[16, 22, 14], [32, 32, 6], [48, 42, 14]].map(([x1, x0, top]) => {
    let g = '';
    for (let j = 0; j < 5; j++) {
      const y = top + 4 + j * 7, x = x1 + (x0 - x1) * ((y - top) / (58 - top)), l = (x - 4.5).toFixed(1), r = (x + 4.5).toFixed(1);
      g += `<ellipse cx="${l}" cy="${y + 1}" rx="4.2" ry="2.1" transform="rotate(-35 ${l} ${y + 1})" fill="${c}"/><ellipse cx="${r}" cy="${y + 1}" rx="4.2" ry="2.1" transform="rotate(35 ${r} ${y + 1})" fill="${c}"/>`;
    }
    return `<path d="M${x0} 60L${x1} ${top}" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>${g}<ellipse cx="${x1}" cy="${top - 1}" rx="2.2" ry="4.5" fill="${c}"/>`;
  }).join('')
};
const MOT = {
  sun: (c, a) => `<circle cx="32" cy="32" r="11" fill="${c}"/><circle cx="29" cy="29" r="4" fill="${a}" opacity=".4"/>` + [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const r = i * Math.PI / 4; return `<path d="M${(32 + 16 * Math.cos(r)).toFixed(1)} ${(32 + 16 * Math.sin(r)).toFixed(1)}L${(32 + 26 * Math.cos(r)).toFixed(1)} ${(32 + 26 * Math.sin(r)).toFixed(1)}" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`; }).join(''),
  pine: (c, a) => `<rect x="29" y="48" width="6" height="11" fill="${c}"/><path d="M32 5L45 26H19Z" fill="${c}"/><path d="M32 18L50 44H14Z" fill="${c}"/><path d="M32 18L50 44H41Z" fill="#000" opacity=".15"/><path d="M32 5L45 26H39Z" fill="#000" opacity=".15"/>`,
  boat: (c, a) => `<path d="M8 44H56L47 56H17Z" fill="${c}"/><path d="M32 6V44" stroke="${c}" stroke-width="3"/><path d="M35 9V41H54Z" fill="${c}"/><path d="M29 15V41H13Z" fill="${c}" opacity=".72"/><path d="M4 60q6 -4 12 0t12 0t12 0t12 0t12 0" stroke="${c}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`
};
const symSvg = (k, c = '#1f5a4a', a = '#fbf1d8', cls = '') => `<svg viewBox="0 0 64 64" class="${cls}" aria-hidden="true">${SYM[k](c, a)}</svg>`;

/* envelope with a stamp (viewBox 160x106) */
function envSvg(sym, name) {
  return `<svg viewBox="0 0 160 106" aria-hidden="true"><rect x="2" y="3" width="156" height="102" rx="7" fill="#000" opacity=".18"/><rect x="2" y="2" width="156" height="100" rx="7" fill="#f3e6c6" stroke="#b9a173" stroke-width="2"/><rect x="6" y="6" width="148" height="92" rx="5" fill="none" stroke="#c4553f" stroke-width="2" stroke-dasharray="10 7" opacity=".55"/>
  <g transform="translate(112 11)"><rect width="38" height="46" fill="#fff8e6" stroke="#2a3d33" stroke-width="1.4" stroke-dasharray="2.4 2.4"/><rect x="3" y="3" width="32" height="40" fill="#e9f1e4"/><g transform="translate(3 7) scale(.5)">${SYM[sym]('#1f5a4a', '#e9f1e4')}</g></g>
  <circle cx="100" cy="42" r="16" fill="none" stroke="#7b2a2a" stroke-width="1.6" opacity=".5"/><path d="M80 36q7 -4 14 0t14 0M80 44q7 -4 14 0t14 0M80 52q7 -4 14 0t14 0" stroke="#7b2a2a" stroke-width="1.3" fill="none" opacity=".45"/>
  <text x="146" y="72" font-size="11" fill="#7a6841" text-anchor="end" style="${FT}">לכבוד</text><text x="146" y="90" font-size="16" fill="#2a1606" text-anchor="end" style="${FT};font-weight:700">${esc(name)}</text></svg>`;
}

/* stamp (viewBox 100x100) */
function stampSvg(color, motif, num, bg) {
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="3" y="4" width="94" height="94" fill="#000" opacity=".25"/><rect x="2" y="2" width="96" height="96" fill="#fbf1d8"/><rect x="10" y="10" width="80" height="80" fill="${color}" fill-opacity=".13" stroke="${color}" stroke-width="1.6"/><g transform="translate(17 12) scale(1.0)">${MOT[motif](color, '#fbf1d8')}</g><text x="84" y="85" font-size="17" font-weight="800" fill="${color}" text-anchor="end" style="${FD}">${num}</text><rect x="2" y="2" width="96" height="96" fill="none" stroke="${bg}" stroke-width="7" stroke-dasharray="0 9" stroke-linecap="round"/></svg>`;
}

const mk = code => [...code].map(c => c === '.' ? '<i class="d"></i>' : '<i class="l"></i>').join('');

/* ---------------------------------------------------------------- scene art */
























/* ---------------------------------------------------------------- close-ups */
const VCSS = `<style>.m2v{display:grid;gap:14px;justify-items:center;color:var(--ink);font-family:var(--ft)}.m2v .pp{background:var(--paper);color:var(--ink);border-radius:8px;padding:16px 18px;box-shadow:0 4px 14px rgba(0,0,0,.4),inset 0 0 40px rgba(160,120,60,.25);width:min(100%,520px)}.m2v h3{margin:0 0 8px;font-family:var(--fd);color:#5a1220;font-size:22px;text-align:center}.m2v .g6{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.m2v .g6 div{display:grid;justify-items:center;gap:2px;padding:8px 4px;border:2px solid #a8823f;border-radius:8px;background:rgba(255,255,255,.35)}.m2v .g6 svg{width:58px;height:58px}.m2v .g6 b{font-size:14px;color:#6a5a3a}.m2v .g6 span{font-family:var(--fd);font-size:19px;color:#5a1220}.m2v .mrow{display:flex;gap:12px;align-items:center;justify-content:space-between;padding:6px 10px;border-bottom:1px dashed #a8823f}.m2v .mrow b{font-family:var(--fd);font-size:28px;color:#2a1606;min-width:30px}.m2v i.d{display:inline-block;width:11px;height:11px;border-radius:50%;background:#7a1f2a;margin:0 3px}.m2v i.l{display:inline-block;width:32px;height:11px;border-radius:6px;background:#7a1f2a;margin:0 3px}.m2v .mcode{direction:ltr;display:flex;align-items:center}.m2v p{margin:6px 0;line-height:1.65;font-size:17px}.m2v .sig{text-align:left;font-family:var(--fd);color:#5a1220;margin-top:10px}</style>`;

const chartHtml = () => `${VCSS}<div class="m2v"><div class="pp"><h3>לוח הסמלים של מחלקת המיון</h3><div class="g6">${CITY_SYM.map(k => `<div>${symSvg(k)}<b>${SYMN[k]}</b><span>${CITIES[CITY_SYM.indexOf(k)]}</span></div>`).join('')}</div><p style="text-align:center;color:#6a5a3a;font-size:15px">כל מכתב נושא בול עם סמל. הסמל אומר לאן המכתב שייך.</p></div></div>`;
const morseHtml = () => `${VCSS}<div class="m2v"><div class="pp"><h3>קוד הרכבת</h3>${MORSE_ORDER.map(ch => `<div class="mrow"><b>${ch}</b><span class="mcode">${mk(MORSE[ch])}</span></div>`).join('')}<p style="text-align:center;color:#6a5a3a;font-size:15px">נקודה היא צליל קצר, קו הוא צליל ארוך. בין אות לאות יש הפסקה.</p></div></div>`;
const slipHtml = () => `${VCSS}<div class="m2v"><div class="pp" style="transform:rotate(-1deg)"><h3>תעודת משלוח</h3><p>מאת: מחלקת המיון, קרון הדואר</p><p>אל: תחנת הקצה</p><p>תיאור: חבילה אחת, עטופה בנייר חום ובחבל.</p><p style="text-align:center;margin-top:14px">משקל החבילה:</p><p style="text-align:center;font-family:var(--fd);font-size:48px;color:#a82a2a;margin:0;border:3px solid #a82a2a;border-radius:10px;display:table;padding:2px 22px;margin-inline:auto;transform:rotate(-3deg)">${PARCEL} ${KG}</p><p class="sig">נבדק ונחתם</p></div></div>`;
const noteHtml = () => `${VCSS}<div class="m2v"><div class="pp" style="background:#f6ecd2;transform:rotate(1deg)"><h3 style="font-size:20px">פתק מהכרטיסן הזקן</h3><p>לנוסע היקר,</p><p>קרון הדואר עובד כל הלילה, גם כשהרכבת חוצה את הנהר. אל תיבהל מהמכתבים הפזורים. כל בול נושא סמל, והלוח התלוי על הקיר מספר לאיזו עיר הוא שייך.</p><p>את תעודת המשלוח תמצא במגירה, אחרי שכל מכתב ישב במקומו. וכשמשקלים חבילה, זכור: <b>לפעמים מוסיפים משקל דווקא לצד של החבילה.</b></p><p>והטלגרף יודע לצפצף מילה אחת בלבד, אבל היא חשובה לנהר.</p><p class="sig">הכרטיסן הזקן</p></div></div>`;
const sackHtml = () => `${VCSS}<div class="m2v"><div class="pp" style="width:min(100%,340px);text-align:center"><h3>תווית על שק הדואר</h3><svg viewBox="0 0 220 170" style="width:100%;max-width:260px"><path d="M30 8Q110 -8 190 8" stroke="#6b3f1c" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="40" y="22" width="140" height="132" rx="6" fill="#f3e6c6" stroke="#7a5a2a" stroke-width="3"/><circle cx="110" cy="80" r="40" fill="none" stroke="#b02a2a" stroke-width="5"/><circle cx="110" cy="80" r="33" fill="none" stroke="#b02a2a" stroke-width="1.8"/><text x="110" y="98" text-anchor="middle" font-size="54" fill="#b02a2a" style="${FD}">${KEY}</text><text x="110" y="138" text-anchor="middle" font-size="17" fill="#2a1606" style="${FT};font-weight:700">מפתח הלילה</text></svg><p>בול מיוחד נחתם על התווית: <b>${KEY}</b>. ליד המספר כתוב: "מפתח הלילה".</p></div></div>`;

/* ---------------------------------------------------------------- puzzle styles */
const BASE_CSS = `.m2{display:grid;gap:14px;color:var(--cream)}.m2-tip{margin:0;text-align:center;color:var(--cream2);font-size:15px;line-height:1.5}.m2 .rowc{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;align-items:center}@keyframes m2b{20%,60%{transform:translateX(-9px) rotate(-3deg)}40%,80%{transform:translateX(9px) rotate(3deg)}}@keyframes m2pop{0%{transform:scale(.3);opacity:0}70%{transform:scale(1.12)}100%{transform:scale(1);opacity:1}}`;

const SORT_CSS = BASE_CSS + `.m2-letters{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;min-height:40px}.m2-let{width:min(31%,150px);min-width:98px;background:none;border:0;padding:0;cursor:pointer;border-radius:8px;transition:transform .18s,filter .18s}.m2-let svg{width:100%;height:auto;display:block;filter:drop-shadow(0 5px 6px rgba(0,0,0,.5))}.m2-let:hover{transform:translateY(-3px)}.m2-let.sel{transform:translateY(-9px) rotate(-2deg);filter:drop-shadow(0 0 9px var(--gold))}.m2-let.bounce{animation:m2b .5s}.m2-holes{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:12px;border-radius:12px;background:linear-gradient(#7a4f2c,#432610);border:2px solid #2a160a;box-shadow:inset 0 0 22px rgba(0,0,0,.55),0 6px 16px rgba(0,0,0,.4)}.m2-hole{display:grid;gap:4px;padding:6px 6px 0;background:#4a2c16;border:1px solid #2a160a;border-radius:4px;cursor:pointer;color:inherit;font:inherit;transition:filter .15s}.m2-hole:hover{filter:brightness(1.15)}.m2-hole .plate{display:flex;align-items:center;justify-content:center;gap:5px;min-height:28px;border-radius:4px;background:linear-gradient(#f3d07a,#b98a2e);color:#2a1606;font-weight:800;font-size:15px;border:1px solid #5a3a0c;box-shadow:inset 0 1px 0 rgba(255,255,255,.5)}.m2-hole .plate svg{width:20px;height:20px}.m2-hole .cav{position:relative;height:62px;overflow:hidden;border-radius:3px;background:linear-gradient(#0d0703,#2c1a0c);box-shadow:inset 0 6px 8px rgba(0,0,0,.7)}.m2-hole .cav svg{position:absolute;left:8%;bottom:-18px;width:84%;height:auto;animation:m2pop .35s}.m2-hole.ok{filter:drop-shadow(0 0 6px rgba(70,192,143,.7))}.m2-hole.ok .plate{background:linear-gradient(#bff0d6,#46c08f)}.m2-hole::after{content:"";display:block;height:6px;margin:0 -6px;background:linear-gradient(#86592f,#432610)}.m2-leg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px}.m2-leg div{display:grid;justify-items:center;padding:6px 2px;border-radius:8px;background:var(--paper);color:var(--ink)}.m2-leg svg{width:44px;height:44px}.m2-leg b{font-size:13px;color:#6a5a3a}.m2-leg span{font-family:var(--fd);font-size:16px;color:#5a1220}`;

const MORSE_CSS = BASE_CSS + `.m2-panel{display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:center}.m2-panel>svg{width:118px;height:auto}.m2-tape{display:flex;gap:18px;flex-wrap:wrap;justify-content:center;align-items:flex-start;direction:ltr;min-height:78px}.m2-tape .g{display:grid;justify-items:center;gap:6px}.m2-tape .mkr{display:flex;gap:6px;align-items:center;height:16px}.m2-tape i.d{width:11px;height:11px;border-radius:50%;background:#7cf2b0;box-shadow:0 0 8px #7cf2b0;display:block}.m2-tape i.l{width:32px;height:11px;border-radius:6px;background:#7cf2b0;box-shadow:0 0 8px #7cf2b0;display:block}.m2-tape .ch{font-family:var(--fd);font-size:26px;color:#ffe9a0;min-height:34px;direction:rtl}.m2-tape .ph{color:#5fae86;font-size:15px;align-self:center;direction:rtl}.m2-ans{display:flex;gap:10px;justify-content:center;direction:rtl}.m2-ans b{width:64px;height:74px;display:grid;place-items:center;font-family:var(--fd);font-size:40px;color:#2a1606;background:linear-gradient(#f6ead0,#d9c79c);border-radius:8px;border:2px solid #8f6721;box-shadow:inset 0 -6px 10px rgba(120,80,20,.25),0 4px 8px rgba(0,0,0,.35)}.m2-ans b.e{background:rgba(0,0,0,.25);border:2px dashed var(--brass);box-shadow:none;color:transparent}.m2-ans b.pop{animation:m2pop .25s}.m2-pad{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.m2-key{display:grid;justify-items:center;gap:5px;padding:8px 4px;min-height:64px;border-radius:10px;border:2px solid #f7d88a;background:linear-gradient(#e9c36a,#b98a2e);color:#2a1606;cursor:pointer;box-shadow:0 3px 0 #6e4b12;font:inherit}.m2-key:active{transform:translateY(2px);box-shadow:0 1px 0 #6e4b12}.m2-key b{color:#2a1606;font-family:var(--fd);font-size:28px;line-height:1}.m2-key .mc{display:flex;gap:3px;align-items:center;direction:ltr;height:8px}.m2-key i.d{width:7px;height:7px;border-radius:50%;background:#4a0f1b;display:block}.m2-key i.l{width:19px;height:7px;border-radius:4px;background:#4a0f1b;display:block}@media(max-width:420px){.m2-panel{grid-template-columns:1fr;justify-items:center}.m2-panel>svg{width:96px}.m2-key b{font-size:24px}}`;

const SCALE_CSS = BASE_CSS + `.m2-sc{width:100%;max-width:560px;margin:0 auto;display:block;touch-action:manipulation;user-select:none}.m2-sc [data-pan]{cursor:pointer}.m2-sc [data-pw]{cursor:pointer}.m2-tray{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}.m2-w{display:grid;justify-items:center;gap:2px;width:66px;padding:8px 4px 6px;border-radius:12px;border:2px solid #f7d88a;background:linear-gradient(#e9c36a,#b98a2e);color:#2a1606;cursor:pointer;font:inherit;box-shadow:0 3px 0 #6e4b12;transition:transform .15s}.m2-w b{font-family:var(--fd);font-size:26px;line-height:1}.m2-w small{font-size:12px;font-weight:700}.m2-w svg{width:34px;height:30px}.m2-w.sel{transform:translateY(-6px);box-shadow:0 0 0 3px var(--gold),0 8px 12px rgba(0,0,0,.5)}.m2-w.on{opacity:.45;filter:saturate(.5)}.m2-info{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}.m2-info span{background:rgba(0,0,0,.28);border:1px solid var(--brass);border-radius:999px;padding:4px 14px;font-size:15px}.m2-info b{color:var(--gold)}`;

const CIPHER_CSS = BASE_CSS + `.m2-cw{display:flex;flex-wrap:wrap;gap:16px;justify-content:center;align-items:flex-start}.m2-let2{flex:1 1 280px;min-width:0}.m2-paper{background:var(--paper);color:var(--ink);border-radius:6px;padding:14px 16px;box-shadow:0 4px 14px rgba(0,0,0,.4),inset 0 0 40px rgba(160,120,60,.25);position:relative}.m2-paper h4{margin:0 0 8px;font-family:var(--fd);color:#5a1220;font-size:18px;text-align:center}.m2-line{display:flex;flex-wrap:wrap;gap:3px 12px;margin:8px 0}.m2-word{display:flex;gap:1px;direction:rtl}.m2-ch{display:grid;justify-items:center;min-width:19px;line-height:1.05}.m2-ch i{font-style:normal;font-size:19px;color:#6a5a3a;border-bottom:1px solid #b9a173;width:100%;text-align:center}.m2-ch b{font-family:var(--fd);font-size:21px;color:#22140d;font-weight:400;min-height:26px;transition:color .3s}.m2-paper.ok b{color:#1f7a52}.m2-wheel{flex:0 1 330px;width:100%;display:grid;gap:10px;justify-items:center}.m2-wheel svg{width:100%;max-width:330px;height:auto;touch-action:none;cursor:grab}.m2-wheel svg:active{cursor:grabbing}#m2in{transition:transform .28s cubic-bezier(.3,1.3,.5,1)}#m2in.drag{transition:none}.m2-ctl{display:flex;gap:10px;align-items:center;justify-content:center}.m2-ctl .n{min-width:92px;text-align:center;font-size:15px;color:var(--cream2)}.m2-ctl .n b{display:block;font-family:var(--fd);font-size:30px;color:var(--gold);line-height:1}`;

const STAMP_CSS = BASE_CSS + `.m2-page{display:grid;justify-items:center}.m2-page svg.pg{width:min(100%,380px);height:auto;display:block;filter:drop-shadow(0 8px 12px rgba(0,0,0,.5))}.m2-pick{display:flex;gap:12px;flex-wrap:wrap;justify-content:center}.m2-st{width:84px;padding:6px;background:#2a3d33;border:2px solid var(--brass);border-radius:8px;cursor:pointer;transition:transform .18s;font:inherit}.m2-st svg{width:100%;height:auto;display:block}.m2-st:hover{transform:translateY(-4px) rotate(-2deg)}.m2-st.sel{transform:translateY(-8px);box-shadow:0 0 0 3px var(--gold)}.m2-st.bounce{animation:m2b .5s}@keyframes m2q{50%{opacity:.35}}.m2-gap{animation:m2q 1.6s infinite}`;

/* ---------------------------------------------------------------- puzzle 1: sorting */
function mountSort(el, p) {
  const easy = p.easy, st = p.st;
  st.placed = st.placed || [];
  let sel = null, bounce = -1; const timers = [];
  const seen = !!p.ctx.st.chartSeen;
  el.innerHTML = `<style>${SORT_CSS}</style><div class="m2"><p class="m2-tip">הקש על מכתב ואז על התא של העיר שלו. הסמל שעל הבול מגלה לאן המכתב שייך.${easy ? ' (ליד כל שם עיר מצויר הסמל שלה.)' : ''}</p><div class="m2-letters" id="m2l"></div><div class="m2-holes" id="m2h"></div>${seen && !easy ? '<div class="xrowc"><button class="xb ghost sm" id="m2leg" type="button">הצגת לוח הסמלים</button></div>' : ''}<div id="m2lb"></div></div>`;
  const L = el.querySelector('#m2l'), H = el.querySelector('#m2h');
  function draw() {
    L.innerHTML = LETTERS.map((l, i) => st.placed.includes(i) ? '' : `<button type="button" class="m2-let${sel === i ? ' sel' : ''}${bounce === i ? ' bounce' : ''}" data-l="${i}" aria-label="מכתב אל ${esc(l.name)}, על הבול: ${SYMN[l.sym]}">${envSvg(l.sym, l.name)}</button>`).join('') || '<p class="m2-tip">כל המכתבים במקומם!</p>';
    H.innerHTML = CITIES.map((c, i) => {
      const li = st.placed.find(k => LETTERS[k].to === i);
      return `<button type="button" class="m2-hole${li != null ? ' ok' : ''}" data-h="${i}" aria-label="תא ${c}"><span class="plate">${easy ? symSvg(CITY_SYM[i], '#2a1606', '#f3d07a') : ''}${c}</span><span class="cav">${li != null ? envSvg(LETTERS[li].sym, LETTERS[li].name) : ''}</span></button>`;
    }).join('');
  }
  draw();
  el.addEventListener('click', e => {
    if (p.done) return;
    const lb = e.target.closest('[data-l]'), hb = e.target.closest('[data-h]'), lg = e.target.closest('#m2leg');
    if (lg) { const box = el.querySelector('#m2lb'); box.innerHTML = box.innerHTML ? '' : `<div class="m2-leg">${CITY_SYM.map((k, i) => `<div>${symSvg(k)}<b>${SYMN[k]}</b><span>${CITIES[i]}</span></div>`).join('')}</div>`; p.sfx('page'); return; }
    if (lb) { const i = +lb.dataset.l; sel = sel === i ? null : i; p.sfx('click'); draw(); return; }
    if (hb) {
      const h = +hb.dataset.h;
      if (st.placed.some(k => LETTERS[k].to === h)) { p.say('התא הזה כבר מלא.'); return; }
      if (sel == null) { p.say('בחר קודם מכתב מהערימה.'); p.sfx('click'); return; }
      const l = LETTERS[sel];
      if (l.to === h) {
        st.placed.push(sel); sel = null; p.sfx('pick'); draw();
        p.progress('sort', st.placed.length + '/' + LETTERS.length);
        if (st.placed.length === LETTERS.length) p.solve();
        else p.say('המכתב נכנס לתא ' + CITIES[h] + '.');
      } else {
        bounce = sel; sel = null; draw();
        timers.push(setTimeout(() => { bounce = -1; if (!p.done) draw(); }, 520));
        p.wrong('המכתב קפץ בחזרה: הבול שלו לא שייך לתא ' + CITIES[h] + '.');
      }
    }
  });
  return () => timers.forEach(clearTimeout);
}

/* ---------------------------------------------------------------- puzzle 2: telegraph */
function mountMorse(el, p) {
  const easy = p.easy, u = easy ? .3 : .2, FREQ = 720;
  let ans = [], playing = false; const timers = [];
  const lampSvg = `<svg viewBox="0 0 140 150" aria-hidden="true"><defs><radialGradient id="m2mg"><stop offset="0" stop-color="#fff3b8"/><stop offset=".4" stop-color="#ffc545" stop-opacity=".7"/><stop offset="1" stop-color="#ff9a2a" stop-opacity="0"/></radialGradient><linearGradient id="m2mb" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7c5414"/><stop offset=".4" stop-color="#f3d07a"/><stop offset="1" stop-color="#6b4710"/></linearGradient></defs><circle id="m2glow" cx="70" cy="62" r="66" fill="url(#m2mg)" opacity="0" style="transition:opacity .06s"/><rect x="34" y="122" width="72" height="20" rx="5" fill="url(#m2mb)" stroke="#5a3a0c" stroke-width="2"/><path d="M50 122L55 96H85L90 122Z" fill="url(#m2mb)" stroke="#5a3a0c" stroke-width="2"/><circle cx="70" cy="62" r="38" fill="url(#m2mb)" stroke="#5a3a0c" stroke-width="3"/><circle cx="70" cy="62" r="30" fill="#2b2012"/><circle id="m2lens" cx="70" cy="62" r="26" fill="#4a3a1c" style="transition:fill .06s"/><ellipse cx="60" cy="52" rx="9" ry="6" fill="#fff" opacity=".35" transform="rotate(-30 60 52)"/><path d="M48 28L70 8L92 28Z" fill="url(#m2mb)" stroke="#5a3a0c" stroke-width="2"/></svg>`;
  el.innerHTML = `<style>${MORSE_CSS}</style><div class="m2"><p class="m2-tip">הטלגרף מצפצף מילה בת ${WORD.length} אותיות. לחץ על "השמעה", צפה בנורה והאזן, ואז הקש את האותיות לפי לוח הקוד שלמטה.${easy ? ' (במצב משפחתי ההשמעה איטית, ומתחת לכל אות מופיעה האות שפוענחה.)' : ''}</p><div class="screen m2-panel">${lampSvg}<div><div class="m2-tape" id="m2t"><span class="ph">לחץ על "השמעה"</span></div></div></div><div class="xrowc"><button type="button" class="xb gold" id="m2play">השמעה</button></div><div class="m2-ans" id="m2a" aria-live="polite"></div><div class="m2-pad" id="m2p">${MORSE_ORDER.map(ch => `<button type="button" class="m2-key" data-k="${ch}" aria-label="האות ${ch}"><b>${ch}</b><span class="mc">${mk(MORSE[ch])}</span></button>`).join('')}</div><div class="xrowc"><button type="button" class="xb ghost sm" id="m2del">מחיקת אות</button><button type="button" class="xb gold" id="m2send">שליחה</button></div></div>`;
  const glow = el.querySelector('#m2glow'), lens = el.querySelector('#m2lens'), tape = el.querySelector('#m2t'), play = el.querySelector('#m2play'), A = el.querySelector('#m2a');
  const lamp = on => { glow.setAttribute('opacity', on ? 1 : 0); lens.setAttribute('fill', on ? '#fff0a8' : '#4a3a1c'); };
  const drawAns = (pop) => { A.innerHTML = [...Array(WORD.length)].map((_, i) => ans[i] ? `<b${pop && i === ans.length - 1 ? ' class="pop"' : ''}>${ans[i]}</b>` : '<b class="e">?</b>').join(''); };
  drawAns();
  function later(ms, fn) { timers.push(setTimeout(fn, ms)); }
  function playWord() {
    if (playing || p.done) return;
    playing = true; play.disabled = true; play.textContent = 'משמיע...'; p.sfx('click');
    tape.innerHTML = [...WORD].map((ch, i) => `<div class="g" data-g="${i}"><div class="mkr"></div><div class="ch"></div></div>`).join('');
    let t = .45;
    [...WORD].forEach((ch, gi) => {
      const code = MORSE[ch], grp = tape.querySelector(`[data-g="${gi}"]`), mkr = grp.querySelector('.mkr'), chEl = grp.querySelector('.ch');
      [...code].forEach(c => {
        const dur = c === '.' ? u : 3 * u;
        G.tone(FREQ, dur, { type: 'square', vol: .1, at: t });
        const t0 = t;
        later(t0 * 1000, () => { lamp(true); mkr.insertAdjacentHTML('beforeend', c === '.' ? '<i class="d"></i>' : '<i class="l"></i>'); });
        later((t0 + dur) * 1000, () => lamp(false));
        t += dur + u;
      });
      if (easy) { const te = t - u; later(te * 1000 + 120, () => { chEl.textContent = ch; p.sfx('click'); }); }
      t += 2 * u;
    });
    later(t * 1000, () => { playing = false; play.disabled = false; play.textContent = 'השמעה חוזרת'; });
  }
  el.addEventListener('click', e => {
    if (p.done) return;
    const k = e.target.closest('[data-k]');
    if (e.target.closest('#m2play')) return playWord();
    if (k) { if (ans.length >= WORD.length) { p.say('כל המשבצות מלאות. מחק אות או שלח.'); return; } ans.push(k.dataset.k); p.sfx('click'); G.tone(FREQ, .07, { type: 'square', vol: .05 }); drawAns(true); return; }
    if (e.target.closest('#m2del')) { ans.pop(); p.sfx('click'); drawAns(); return; }
    if (e.target.closest('#m2send')) {
      if (ans.length < WORD.length) { p.say('המילה בת ' + WORD.length + ' אותיות. השלם את כל המשבצות.'); p.sfx('click'); return; }
      if (ans.join('') === WORD) { lamp(true); glow.setAttribute('opacity', 1); p.solve(); }
      else { ans = []; drawAns(); p.wrong('הטלגרף שותק: זו לא המילה שהושמעה. האזן שוב והשווה ללוח.'); }
    }
  });
  return () => { timers.forEach(clearTimeout); playing = false; };
}

/* ---------------------------------------------------------------- puzzle 3: scale */
function mountScale(el, p) {
  const easy = p.easy, WS = easy ? [2, 3, 5, 10] : [2, 5, 9, 10], st = p.st;
  st.pl = st.pl || {};
  let sel = null, ang = 0, raf = 0, tmr = 0, done = false;
  const sumSide = s => WS.filter(w => st.pl[w] === s).reduce((a, b) => a + b, 0);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wsvg = (w, x, y, hit) => `<g ${hit ? `data-pw="${w}"` : ''} transform="translate(${x} ${y})">${hit ? '<rect x="-15" y="-32" width="30" height="38" fill="transparent"/>' : ''}<path d="M-12 0H12L9 -20H-9Z" fill="#d4a443" stroke="#5a3a0c" stroke-width="1.3"/><path d="M-12 0H-6L-5 -20H-9Z" fill="#fff" opacity=".35"/><path d="M12 0H6L5 -20H9Z" fill="#000" opacity=".25"/><circle cx="0" cy="-23" r="3.6" fill="#d4a443" stroke="#5a3a0c" stroke-width="1"/><text x="0" y="-6" text-anchor="middle" font-size="13" font-weight="800" fill="#2a1606" style="${FD}">${w}</text></g>`;
  const html = `<style>${SCALE_CSS}</style><div class="m2"><p class="m2-tip">לפי תעודת המשלוח החבילה שוקלת ${PARCEL} ${KG}. בחר משקל מהמגש והנח אותו על אחד הצלחות (הקש על הצלחת). אפשר להניח משקלים בשני הצדדים. כשהמאזניים מאוזנים, החבילה נכונה.</p>
  <svg class="m2-sc" id="m2svg" viewBox="0 0 440 340" role="img" aria-label="מאזניים"><defs><linearGradient id="m2sB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe8a3"/><stop offset=".45" stop-color="#d4a443"/><stop offset="1" stop-color="#7c5414"/></linearGradient><linearGradient id="m2sM" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a6420"/><stop offset=".5" stop-color="#f3d07a"/><stop offset="1" stop-color="#8a6420"/></linearGradient><linearGradient id="m2sK" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9a06a"/><stop offset="1" stop-color="#8e6636"/></linearGradient></defs>
  <ellipse cx="220" cy="322" rx="120" ry="10" fill="#000" opacity=".35"/><path d="M150 322Q150 296 178 292H262Q290 296 290 322Z" fill="url(#m2sM)" stroke="#5a3a0c" stroke-width="2"/><path d="M212 292L216 90H224L228 292Z" fill="url(#m2sM)" stroke="#5a3a0c" stroke-width="2"/><rect x="204" y="262" width="32" height="9" rx="3" fill="url(#m2sB)" stroke="#5a3a0c"/><rect x="204" y="226" width="32" height="9" rx="3" fill="url(#m2sB)" stroke="#5a3a0c"/>
  <g id="m2bm"><path d="M80 70Q220 52 360 70Q220 88 80 70Z" fill="url(#m2sM)" stroke="#5a3a0c" stroke-width="2.4"/><path d="M92 66Q220 54 348 66" stroke="#fff" stroke-opacity=".55" stroke-width="2.4" fill="none"/><circle cx="90" cy="70" r="6" fill="#5a3a0c"/><circle cx="350" cy="70" r="6" fill="#5a3a0c"/></g>
  <circle cx="220" cy="70" r="12" fill="url(#m2sB)" stroke="#5a3a0c" stroke-width="2"/><circle cx="220" cy="70" r="3.6" fill="#2a160a"/><circle cx="220" cy="46" r="7" fill="url(#m2sB)" stroke="#5a3a0c" stroke-width="1.6"/>
  <g id="m2pO" data-pan="O"></g><g id="m2pP" data-pan="P"></g></svg>
  <div class="m2-info"><span>צד החבילה: <b id="m2tp"></b></span><span>הצד השני: <b id="m2to"></b></span></div>
  <div class="m2-tray" id="m2tray"></div><div class="xrowc"><button type="button" class="xb ghost sm" id="m2clr">ניקוי המאזניים</button></div></div>`;
  el.innerHTML = html;
  const pO = el.querySelector('#m2pO'), pP = el.querySelector('#m2pP'), bm = el.querySelector('#m2bm'), tray = el.querySelector('#m2tray');
  function panInner(side) {
    const ws = WS.filter(w => st.pl[w] === side), tot = (side === 'P' ? PARCEL : 0) + ws.reduce((a, b) => a + b, 0);
    let s = '<rect x="-92" y="20" width="184" height="124" fill="transparent"/><path d="M0 0L-66 92M0 0L66 92" stroke="#c9a24a" stroke-width="2.4" fill="none"/><circle r="5" fill="#d9ab4c"/>';
    const wW = 26, gap = 4, pW = side === 'P' ? 54 : 0, total = pW + ws.length * wW + (side === 'P' && ws.length ? gap : 0);
    let x = -total / 2;
    if (side === 'P') {
      s += `<g transform="translate(${x.toFixed(1)} ${92 - 42})"><rect x="2" y="2" width="50" height="40" rx="2" fill="url(#m2sK)" stroke="#5a3b1c" stroke-width="1.5"/><path d="M17 2V42M37 2V42" stroke="#4a2c14" stroke-width="2.2"/><rect x="14" y="10" width="26" height="16" fill="#f3e6c6" stroke="#7a5a2a" stroke-width="1"/><text x="27" y="23" text-anchor="middle" font-size="14" font-weight="800" fill="#a82a2a" style="${FD}">${PARCEL}</text></g>`;
      x += pW + (ws.length ? gap : 0);
    }
    ws.forEach(w => { s += wsvg(w, x + wW / 2, 92, true); x += wW; });
    s += '<path d="M-84 92Q0 134 84 92Z" fill="url(#m2sB)" stroke="#5a3a0c" stroke-width="2"/><ellipse cx="0" cy="92" rx="84" ry="6" fill="#f3d07a" stroke="#8a6420" stroke-width="1.6" opacity=".9"/>';
    const f = side === 'P' ? PARCEL + (tot - PARCEL ? ' + ' + ws.join(' + ') : '') : (ws.length ? ws.join(' + ') : '0');
    s += `<text x="0" y="150" text-anchor="middle" font-size="19" fill="#ffe9a0" style="${FD}">${tot} ${KG}</text><text x="0" y="168" text-anchor="middle" font-size="13" fill="#cdbb98" style="direction:ltr;unicode-bidi:isolate">${f}</text>`;
    return s;
  }
  function drawTray() {
    tray.innerHTML = WS.map(w => `<button type="button" class="m2-w${sel === w ? ' sel' : ''}${st.pl[w] ? ' on' : ''}" data-w="${w}" aria-label="משקל ${w} ${KG}"><svg viewBox="-16 -30 32 36">${wsvg(w, 0, 0, false)}</svg><small>${w} ${KG}</small></button>`).join('');
    el.querySelector('#m2tp').textContent = (PARCEL + sumSide('P')) + ' ' + KG;
    el.querySelector('#m2to').textContent = sumSide('O') + ' ' + KG;
  }
  function drawPans() { pO.innerHTML = panInner('O'); pP.innerHTML = panInner('P'); }
  function place() {
    const L = 130, r = ang * Math.PI / 180, ex = L * Math.cos(r), ey = L * Math.sin(r);
    bm.setAttribute('transform', `rotate(${ang.toFixed(2)} 220 70)`);
    pO.setAttribute('transform', `translate(${(220 - ex).toFixed(1)} ${(70 - ey).toFixed(1)})`);
    pP.setAttribute('transform', `translate(${(220 + ex).toFixed(1)} ${(70 + ey).toFixed(1)})`);
  }
  const target = () => clamp(((PARCEL + sumSide('P')) - sumSide('O')) * 2.6, -18, 18);
  function frame() {
    const t = target(); ang += (t - ang) * .13; if (Math.abs(t - ang) < .04) ang = t;
    place(); raf = ang === t ? 0 : requestAnimationFrame(frame);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  function changed() {
    drawPans(); drawTray(); place(); kick(); clearTimeout(tmr);
    const P = PARCEL + sumSide('P'), O = sumSide('O');
    if (!done && P === O && WS.some(w => st.pl[w])) {
      tmr = setTimeout(() => { if (done || P !== PARCEL + sumSide('P') || O !== sumSide('O')) return; done = true; p.sfx('unlock'); p.solve(); }, 800);
    }
  }
  ang = target(); changed(); ang = target(); place();
  el.addEventListener('click', e => {
    if (done || p.done) return;
    const pw = e.target.closest('[data-pw]'), tw = e.target.closest('[data-w]'), pan = e.target.closest('[data-pan]');
    if (pw && sel == null) { delete st.pl[pw.dataset.pw]; sel = null; p.sfx('click'); changed(); return; }
    if (tw) { const w = +tw.dataset.w; sel = sel === w ? null : w; p.sfx('click'); drawTray(); return; }
    if (pan) {
      if (sel == null) { p.say('בחר קודם משקל מהמגש, ואז הקש על הצלחת.'); p.sfx('click'); return; }
      st.pl[sel] = pan.dataset.pan; sel = null; p.sfx('clank'); changed(); return;
    }
    if (e.target.closest('#m2clr')) { st.pl = {}; sel = null; p.sfx('click'); changed(); }
  });
  return () => { cancelAnimationFrame(raf); clearTimeout(tmr); raf = 0; };
}

/* ---------------------------------------------------------------- bonus: cipher wheel */
function mountCipher(el, p) {
  const easy = p.easy; let rot = 0, done = false, drag = null; const timers = [];
  const outer = [...AL].map((c, i) => `<text transform="rotate(${(i * STEP).toFixed(2)} 160 160)" x="160" y="31" text-anchor="middle" font-size="19" fill="#2a1606" style="${FD}">${c}</text>`).join('');
  const ticksO = [...AL].map((c, i) => `<path transform="rotate(${((i + .5) * STEP).toFixed(2)} 160 160)" d="M160 11V34" stroke="#7c5414" stroke-width="1.4" opacity=".6"/>`).join('');
  const inner = [...AL].map((c, i) => `<text transform="rotate(${(i * STEP).toFixed(2)} 160 160)" x="160" y="66" text-anchor="middle" font-size="18" fill="#f6ead0" style="${FD}">${c}</text>`).join('');
  const ticksI = [...AL].map((c, i) => `<path transform="rotate(${((i + .5) * STEP).toFixed(2)} 160 160)" d="M160 44V70" stroke="#e8b3a0" stroke-width="1.2" opacity=".4"/>`).join('');
  const wheel = `<svg id="m2wh" viewBox="0 0 320 320" role="img" aria-label="גלגל צופן"><defs><radialGradient id="m2wg" cx=".5" cy=".5" r=".5"><stop offset=".55" stop-color="#6b4710"/><stop offset="1" stop-color="#3a2410"/></radialGradient><linearGradient id="m2wb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe8a3"/><stop offset=".5" stop-color="#d4a443"/><stop offset="1" stop-color="#8a6420"/></linearGradient></defs>
  <circle cx="160" cy="160" r="154" fill="#000" opacity=".3" transform="translate(0 5)"/><circle cx="160" cy="160" r="154" fill="url(#m2wb)" stroke="#5a3a0c" stroke-width="3"/><circle cx="160" cy="160" r="148" fill="#f3e6c6" stroke="#8a6420" stroke-width="2"/><circle cx="160" cy="160" r="122" fill="none" stroke="#8a6420" stroke-width="2"/>${outer}${ticksO}
  <g id="m2in"><circle cx="160" cy="160" r="116" fill="#7a1f2a" stroke="#3a0b15" stroke-width="3"/><circle cx="160" cy="160" r="76" fill="#4a0f1b" stroke="#3a0b15" stroke-width="2"/>${ticksI}${inner}<circle cx="160" cy="160" r="116" fill="none" stroke="#f3d07a" stroke-width="1.5" opacity=".6"/></g>
  <circle cx="160" cy="160" r="46" fill="url(#m2wg)" stroke="#d9ab4c" stroke-width="3"/><text id="m2num" x="160" y="174" text-anchor="middle" font-size="42" fill="#ffcf4a" style="${FD}">0</text><text x="160" y="140" text-anchor="middle" font-size="12" fill="#cdbb98" style="${FT}">הזזה</text>
  <path d="M160 6L150 -2H170Z" fill="#a82a2a" transform="translate(0 6)"/></svg>`;
  const lines = CIPHER.map((ln, li) => `<div class="m2-line">${ln.split(' ').map((w, wi) => `<div class="m2-word">${[...w].map((c, ci) => `<span class="m2-ch"><i>${c}</i><b data-l="${li}" data-w="${wi}" data-c="${ci}">${c}</b></span>`).join('')}</div>`).join('')}</div>`).join('');
  el.innerHTML = `<style>${CIPHER_CSS}</style><div class="m2"><p class="m2-tip">מכתב בצופן! כל אות הוזזה כמה צעדים באלף־בית. סובב את הטבעת האדומה (גרור אותה או הקש על הכפתורים) עד שהשורה התחתונה תהיה עברית קריאה.${easy ? ' המספר הנכון חתום על בול התווית של שק הדואר.' : ''}</p><div class="m2-cw"><div class="m2-let2"><div class="m2-paper" id="m2pp"><h4>מכתב בצופן</h4>${lines}</div></div><div class="m2-wheel">${wheel}<div class="m2-ctl"><button type="button" class="xb sm" data-s="-1" aria-label="צעד אחורה">‹ צעד</button><div class="n"><b id="m2k">0</b>צעדים</div><button type="button" class="xb sm" data-s="1" aria-label="צעד קדימה">צעד ›</button></div></div></div></div>`;
  const svg = el.querySelector('#m2wh'), ring = el.querySelector('#m2in'), numEl = el.querySelector('#m2num'), kEl = el.querySelector('#m2k'), paper = el.querySelector('#m2pp');
  const curK = () => ((Math.round(-rot / STEP) % NA) + NA) % NA;
  function show(k) {
    numEl.textContent = k; kEl.textContent = k;
    el.querySelectorAll('b[data-l]').forEach(b => { b.textContent = shiftTxt(CIPHER[b.dataset.l].split(' ')[b.dataset.w][b.dataset.c], -k); });
  }
  function apply(snap) { ring.style.transformOrigin = '160px 160px'; ring.style.transform = `rotate(${rot}deg)`; show(curK()); if (snap) check(); }
  function check() {
    if (done || curK() !== KEY) return;
    done = true;
    el.querySelectorAll('b[data-l]').forEach(b => { b.textContent = CLEAN[b.dataset.l].split(' ')[b.dataset.w][b.dataset.c]; });
    paper.classList.add('ok'); p.sfx('unlock');
    timers.push(setTimeout(() => p.solve(), 500));
  }
  apply(false);
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-s]'); if (!b || done || p.done) return;
    rot -= STEP * (+b.dataset.s); p.sfx('click'); apply(true);
  });
  const ang = ev => { const r = svg.getBoundingClientRect(); return Math.atan2(ev.clientY - (r.top + r.height / 2), ev.clientX - (r.left + r.width / 2)) * 180 / Math.PI; };
  svg.addEventListener('pointerdown', ev => {
    if (done || p.done) return;
    const r = svg.getBoundingClientRect(), d = Math.hypot(ev.clientX - (r.left + r.width / 2), ev.clientY - (r.top + r.height / 2)) / r.width * 320;
    if (d > 124 || d < 46) return;
    drag = { a0: ang(ev), r0: rot, last: curK() }; ring.classList.add('drag');
    try { svg.setPointerCapture(ev.pointerId); } catch (x) {}
    ev.preventDefault();
  });
  svg.addEventListener('pointermove', ev => {
    if (!drag) return;
    let d = ang(ev) - drag.a0; while (d > 180) d -= 360; while (d <= -180) d += 360;
    rot = drag.r0 + d; apply(false);
    const k = curK(); if (k !== drag.last) { drag.last = k; p.sfx('click'); }
  });
  const end = () => { if (!drag) return; drag = null; ring.classList.remove('drag'); rot = Math.round(rot / STEP) * STEP; apply(true); };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  return () => timers.forEach(clearTimeout);
}

/* ---------------------------------------------------------------- bonus: stamp album */
const ROWC = ['#b24a3c', '#2f6fb0', '#3c8f5a'], ROWN = ['אדום', 'כחול', 'ירוק'], COLM = ['sun', 'pine', 'boat'], COLN = ['שמש', 'עץ', 'ספינה'];
const GAP = [1, 2];  // row index 1, column index 2
function mountStamps(el, p) {
  const easy = p.easy; let sel = -1, bounce = -1, done = false; const timers = [];
  const opts = [
    { r: 1, c: 2, n: 2, msg: '' },
    { r: 1, c: 1, n: 2, msg: 'הציור לא מתאים: בעמודה הזו כל הבולים נושאים את אותו ציור, והוא ספינה.' },
    { r: 2, c: 2, n: 3, msg: 'הצבע לא מתאים: בשורה הזו כל הבולים כחולים.' },
    { r: 1, c: 2, n: 3, msg: 'כמעט! הצבע והציור נכונים, אבל המספר על הבול לא מתאים: בשורה השנייה כל המספרים הם 2.' }
  ].filter((o, i) => !(easy && i === 3));
  const order = easy ? [2, 0, 1] : [3, 1, 0, 2];
  const picks = order.map(i => opts[i]).filter(Boolean);
  const bg = '#1a3a2d';
  let grid = '';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const x = c * 118, y = r * 118;
    if (r === GAP[0] && c === GAP[1]) grid += `<g id="m2gap"><rect x="${x}" y="${y}" width="100" height="100" rx="4" fill="${easy ? ROWC[r] : '#fff'}" fill-opacity="${easy ? .18 : .06}" stroke="${easy ? ROWC[r] : '#f3d07a'}" stroke-width="3" stroke-dasharray="9 7" class="m2-gap"/><text x="${x + 50}" y="${y + 66}" text-anchor="middle" font-size="52" fill="#f3d07a" style="${FD}" class="m2-gap">?</text></g>`;
    else grid += `<g transform="translate(${x} ${y})">${stampSvg(ROWC[r], COLM[c], r + 1, bg).replace('<svg viewBox="0 0 100 100" aria-hidden="true">', '<g>').replace(/<\/svg>$/, '</g>')}</g>`;
  }
  el.innerHTML = `<style>${STAMP_CSS}</style><div class="m2"><p class="m2-tip">בעמוד האלבום חסר בול אחד. הבט על הסדר שבין הבולים, ובחר מהבולים הפזורים את זה שמשלים את העמוד.${easy ? ' (המסגרת המקווקוות צבועה בצבע של השורה.)' : ''}</p><div class="m2-page"><svg class="pg" viewBox="0 0 352 352" role="img" aria-label="עמוד אלבום בולים"><rect x="0" y="0" width="352" height="352" rx="16" fill="#17392b" stroke="#d9ab4c" stroke-width="4"/><rect x="0" y="0" width="352" height="352" rx="16" fill="url(#m2sp)"/><defs><pattern id="m2sp" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M0 0L14 14M14 0L0 14" stroke="#000" stroke-opacity=".12" stroke-width="1"/></pattern></defs><g transform="translate(8 8)">${grid}</g></svg></div><p class="m2-tip">הבולים הפזורים:</p><div class="m2-pick" id="m2pk"></div></div>`;
  const pk = el.querySelector('#m2pk');
  function draw() {
    pk.innerHTML = picks.map((o, i) => `<button type="button" class="m2-st${sel === i ? ' sel' : ''}${bounce === i ? ' bounce' : ''}" data-i="${i}" aria-label="בול ${ROWN[o.r]} עם ${COLN[o.c]} ומספר ${o.n}">${stampSvg(ROWC[o.r], COLM[o.c], o.n, '#2a3d33')}</button>`).join('');
  }
  draw();
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-i]'); if (!b || done || p.done) return;
    const i = +b.dataset.i, o = picks[i]; sel = i; p.sfx('click');
    if (o === opts[0]) {
      done = true; draw(); p.sfx('pick');
      const gap = el.querySelector('#m2gap'); if (gap) {
        const x = GAP[1] * 118, y = GAP[0] * 118;
        gap.innerHTML = `<g style="transform-box:fill-box;transform-origin:center;animation:m2pop .45s" transform="translate(${x} ${y})">${stampSvg(ROWC[o.r], COLM[o.c], o.n, bg).replace('<svg viewBox="0 0 100 100" aria-hidden="true">', '<g>').replace(/<\/svg>$/, '</g>')}</g>`;
      }
      timers.push(setTimeout(() => p.solve(), 500));
    } else {
      bounce = i; sel = -1; draw(); timers.push(setTimeout(() => { bounce = -1; if (!p.done) draw(); }, 520));
      p.wrong(o.msg);
    }
  });
  return () => timers.forEach(clearTimeout);
}

/* ---------------------------------------------------------------- the car */
G.car({
  id: 'mail', n: 2, name: 'קרון הדואר', sym: 'env', scenery: 'river',
  enterText: 'קרון הדואר מתנדנד בעדינות. מבעד לחלון הנהר זורח באור הירח, ועל השולחן מחכים מכתבים, בולים ופתק קטן מהכרטיסן.',
  items: {
    mail_slip: {
      name: 'תעודת משלוח', desc: 'כתוב עליה כמה שוקלת החבילה שעל המאזניים.',
      icon: '<g transform="rotate(-6 32 32)"><rect x="12" y="8" width="40" height="48" rx="3" fill="#00000033" transform="translate(2 3)"/><rect x="12" y="8" width="40" height="48" rx="3" fill="#f3e6c6" stroke="#a89160" stroke-width="2"/><path d="M19 18h26M19 25h26M19 32h16" stroke="#7a6841" stroke-width="2.4" stroke-linecap="round"/><rect x="18" y="38" width="28" height="12" rx="2" fill="none" stroke="#b02a2a" stroke-width="2.4"/><path d="M23 44h18" stroke="#b02a2a" stroke-width="2.6" stroke-linecap="round"/></g>',
      view: { html: slipHtml() }
    }
  },
  combos: [],
  puzzles: {
    sort: {
      title: 'מיון המכתבים', kind: 'main',
      hints: [
        'כל מכתב נושא בול עם סמל קטן. חפש בקרון לוח מסגור על הקיר: הוא מסביר איזה סמל שייך לאיזו עיר.',
        'הסתכל על הסמל שעל המכתב, מצא אותו בלוח וקרא איזו עיר כתובה לידו. ואז הנח את המכתב בתא עם אותו שם.',
        'מגדלור: חיפה. חומה ומגדל: ירושלים. גלים: טבריה. דקל: אילת. הר: צפת. שיבולים: באר שבע.'
      ],
      mount: mountSort,
      onSolve(ctx) {
        ctx.st.drawerOpen = true; ctx.sfx('clank');
        ctx.note('תעודת משלוח: החבילה שוקלת ' + PARCEL + ' ' + KG);
        ctx.give('mail_slip', 'כל המכתבים במקומם! המגירה שמתחת לתאים נפתחת, ובתוכה תעודת משלוח. היא נכנסת לתיק.');
      }
    },
    morse: {
      title: 'הטלגרף', kind: 'main',
      hints: [
        'מעל שולחן הטלגרף תלוי לוח קוד: לכל אות יש תבנית של צלילים קצרים וארוכים.',
        'הצץ בנורה ושמע: הבזק קצר הוא נקודה, הבזק ארוך הוא קו. הפסקה ארוכה מפרידה בין אות לאות. מצא כל תבנית בלוח.',
        'האות הראשונה היא נקודה־קו־נקודה (ג), אחריה קו־נקודה (ש), ובסוף שתי נקודות (ר). המילה היא "גשר".'
      ],
      mount: mountMorse,
      onSolve(ctx) { ctx.sfx('beep'); ctx.say('הטלגרף מקיש בחזרה ונורת האות נדלקת בירוק: "גשר". הרכבת חוצה את הנהר בשלום.'); }
    },
    scale: {
      title: 'מאזני החבילות', kind: 'main',
      hints: [
        'תעודת המשלוח (במגירה שמתחת לתאי המיון) אומרת כמה שוקלת החבילה. את המשקל הזה צריך לאזן.',
        'אפשר להניח משקלים בשני הצדדים. נסה להוסיף משקל גם בצד של החבילה, ולהשלים בצד השני כך שהסכומים יהיו שווים.',
        'בצד השני הנח 10 ו־5 (סך הכול 15), ובצד של החבילה הנח את 2 (13 ועוד 2 הם גם 15).'
      ],
      mount: mountScale,
      onSolve(ctx) { ctx.sfx('bell'); ctx.say('המאזניים מאוזנים, והחבילה נחתמה ומוכנה למשלוח.'); }
    },
    cipher: {
      title: 'גלגל הצופן', kind: 'bonus',
      hints: [
        'על התווית של שק הדואר חתום בול עם מספר. זה מספר הצעדים של הצופן.',
        'כל אות במכתב הוזזה באלף־בית כמה צעדים. סובב את הטבעת האדומה בדיוק במספר הצעדים שעל הבול, עד שהשורה התחתונה נהיית קריאה.',
        'סובב את הטבעת ' + KEY + ' צעדים.'
      ],
      mount: mountCipher,
      onSolve(ctx) { ctx.say('המכתב נפתח: "' + CLEAN[0] + ', ' + CLEAN[1] + '."', { long: true }); }
    },
    stamps: {
      title: 'אלבום הבולים', kind: 'bonus',
      hints: [
        'בכל שורה כל הבולים באותו צבע, ובכל עמודה כל הבולים נושאים אותו ציור. גם המספר שעל הבול קשור לשורה.',
        'הבול החסר נמצא בשורה האמצעית, בעמודה השמאלית: חפש את הצבע של השורה ואת הציור של העמודה.',
        'מחפשים בול כחול עם ספינה ועם המספר 2.'
      ],
      mount: mountStamps,
      onSolve(ctx) { ctx.say('העמוד שלם! כל הבולים במקומם.'); }
    }
  },
  
  hs: {
    holes(ctx, item) {
      if (item) return;
      if (ctx.solved('sort')) { ctx.say('כל המכתבים יושבים בתאים שלהם, ובכל תא בול עם הסמל הנכון.'); return; }
      ctx.open('sort');
    },
    drawer(ctx, item) {
      if (item) return;
      if (!ctx.solved('sort')) { ctx.sfx('locked'); ctx.say('המגירה נעולה. מישהו הדביק עליה פתק: "תיפתח רק כשכל הדואר במקומו."'); return; }
      if (!ctx.has('mail_slip')) { ctx.give('mail_slip', 'בקצה המגירה נשארה תעודת משלוח. היא נכנסת לתיק.'); return; }
      ctx.say('המגירה פתוחה וריקה. את תעודת המשלוח כבר לקחת.');
    },
    chart(ctx, item) {
      if (item) return;
      ctx.st.chartSeen = true;
      ctx.view({ title: 'לוח הסמלים', html: chartHtml() });
      ctx.note('לוח הסמלים: מגדלור = חיפה, חומה ומגדל = ירושלים, גלים = טבריה, דקל = אילת, הר = צפת, שיבולים = באר שבע');
    },
    sacks(ctx, item) {
      if (item) return;
      ctx.view({ title: 'שקי הדואר', html: sackHtml() });
      ctx.note('על תווית שק הדואר חתום בול עם המספר ' + KEY + ', "מפתח הלילה"');
    },
    album(ctx, item) {
      if (item) return;
      if (ctx.solved('stamps')) { ctx.say('אלבום הבולים מלא, וכל בול במקומו.'); return; }
      ctx.open('stamps');
    },
    letter(ctx, item) {
      if (item) return;
      if (ctx.solved('cipher')) { ctx.view({ title: 'המכתב שנפתח', html: `${VCSS}<div class="m2v"><div class="pp"><h3>המכתב בצופן</h3><p style="font-size:21px;text-align:center">${CLEAN.join('<br>')}</p></div></div>` }); return; }
      ctx.open('cipher');
    },
    cnote(ctx, item) {
      if (item) return;
      ctx.view({ title: 'פתק מהכרטיסן', html: noteHtml() });
      ctx.note('הכרטיסן: לפעמים מוסיפים משקל דווקא לצד של החבילה');
    },
    code(ctx, item) {
      if (item) return;
      ctx.view({ title: 'לוח הקוד', html: morseHtml() });
      ctx.note('קוד הרכבת (קצר = נקודה, ארוך = קו): ג ' + LTR + '.-.' + POP + ' · ש ' + LTR + '-.' + POP + ' · ר ' + LTR + '..' + POP + ' · א ' + LTR + '-' + POP + ' · ב ' + LTR + '..-' + POP + ' · ל ' + LTR + '-..' + POP + ' · מ ' + LTR + '--' + POP + ' · ת ' + LTR + '.-' + POP);
    },
    telegraph(ctx, item) {
      if (item) return;
      if (ctx.solved('morse')) { ctx.say('נורת האות דולקת בירוק. הטלגרף שקט עכשיו.'); return; }
      ctx.open('morse');
    },
    scale(ctx, item) {
      if (item) { if (item === 'mail_slip') { ctx.open('scale'); return true; } return; }
      if (ctx.solved('scale')) { ctx.say('המאזניים מאוזנים והחבילה חתומה.'); return; }
      if (!ctx.has('mail_slip')) { ctx.say('על החבילה אין תווית ואי אפשר לדעת כמה היא שוקלת. אולי יש איפשהו בקרון תעודת משלוח.'); return; }
      ctx.open('scale');
    }
  }
});
};
