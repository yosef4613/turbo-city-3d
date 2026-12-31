// "שומר האור" · האי בסערה: בית הסירות, הבאר, הדלת הנעולה · בונוס: פעמון הערפל, האוצר שבחוף. החידות מהמשחק המקורי של הבעלים.
// כאן רק ההיגיון והטקסטים; מה שרואים — l1_build.js (c.h). המקומות (AT) אמיתיים, על הצוק שסביב המגדלור.
export const COLORS = [{ n: 'אדום', hex: '#c9372c' }, { n: 'צהוב', hex: '#e8b923' }, { n: 'ירוק', hex: '#3d8a3d' }, { n: 'כחול', hex: '#2f62b5' }, { n: 'לבן', hex: '#eeeeee' }];
export const BUOYS = { // הצפים על הקיר (מספר + צבע)
  easy: [{ n: 3, c: 'ירוק' }, { n: 1, c: 'כחול' }, { n: 2, c: 'אדום' }],
  medium: [{ n: 3, c: 'ירוק' }, { n: 1, c: 'כחול' }, { n: 4, c: 'צהוב' }, { n: 2, c: 'אדום' }],
  hard: [{ n: 3, c: 'ירוק' }, { n: 5, c: 'לבן' }, { n: 1, c: 'כחול' }, { n: 4, c: 'צהוב' }, { n: 2, c: 'אדום' }],
};
export const buoyOrder = (m) => BUOYS[m].slice().sort((a, b) => a.n - b.n).map((b) => COLORS.findIndex((c) => c.n === b.c));
export const DEPTH = 7, SHOE = 3, MAXD = 10;
const WELL_NOTE = { easy: 'נתי, הקופסה שלנו נחה בעומק 7 חבלים. קשרתי סמרטוט אדום בסימן 7 שעל הסרגל.', medium: 'נתי, הקופסה שלנו נחה בעומק 7 חבלים.', hard: 'נתי, הקופסה שלנו נחה בעומק שבין 6 ל־8 חבלים.' };
export const SYMS = ['דג', 'כוכב ים', 'צדף', 'עוגן', 'ספינה'];
export const SIGNS = { easy: ['צדף', 'דג'], medium: ['צדף', 'דג', 'עוגן'], hard: ['צדף', 'דג', 'עוגן', 'ספינה'] }; // שלטי הגינה, משמאל לימין
const KEYS = {
  easy: [{ b: 'דג', t: 2 }, { b: 'מגדלור', t: 3 }, { b: 'עוגן', t: 2 }],
  medium: [{ b: 'עוגן', t: 2 }, { b: 'פעמון', t: 3 }, { b: 'מגדלור', t: 3 }, { b: 'דג', t: 2 }],
  hard: [{ b: 'מגדלור', t: 2 }, { b: 'עוגן', t: 2 }, { b: 'פעמון', t: 3 }, { b: 'מגדלור', t: 3 }, { b: 'דג', t: 2 }, { b: 'צדף', t: 4 }],
};
export const keyOk = (m, k) => k.b === 'מגדלור' && (m !== 'hard' || k.t === 3);
export const keyIndex = (m) => KEYS[m].findIndex((k) => keyOk(m, k));
export const SCOPE = { easy: { n: 8, ship: 5 }, medium: { n: 8, ship: 5 }, hard: { n: 12, ship: 9 } };
export const SHIP_NO = '418', LOCK = [4, 1, 8], DIAL0 = { easy: [4, 1, 0], medium: [0, 0, 0], hard: [0, 0, 0] };
export const BELL = { easy: ['s', 'l', 's'], medium: ['s', 'l', 's', 's', 'l'], hard: ['s', 'l', 's', 's', 'l', 'l', 's'] };
const T0 = 0.28; // ה־X על הקו שבין הסלע לאורן, קרוב לסלע
export const MOUNDS = {
  easy: [{ t: T0, off: 0, ok: 1 }, { t: 0.56, off: 2.4 }, { t: 0.82, off: -2.2 }],
  medium: [{ t: T0, off: 0, ok: 1 }, { t: 0.56, off: 2.4 }, { t: 0.82, off: -2.2 }],
  hard: [{ t: 0.74, off: 0 }, { t: T0, off: 0, ok: 1 }, { t: 0.52, off: 2.5 }, { t: 0.5, off: -2.5 }],
};
// ---------- איפה הכול עומד (עולם): מערבה — הים ----------
export const AT = {
  start: [216, 2050.6], nati: [205.6, 2053.2], door: [204.2, 2050], shed: [180, 2043, Math.PI / 2], boat: [171.5, 2047.5], well: [199, 2033, 0], garden: [185.5, 2031, 0], wood: [215, 2061, 0],
  scope: [178.5, 2021], bell: [177.5, 2057], rock: [171.5, 2003], pine: [171.5, 1979], cave: [176, 2070],
};
export const mound = (q) => { const [x0, z0] = AT.rock, [x1, z1] = AT.pine; return [x0 + (x1 - x0) * q.t + q.off, z0 + (z1 - z0) * q.t]; };
const DARK = '#2b1c10';
const star = (cx, cy, R, r) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r : R; return (cx + Math.cos(a) * q).toFixed(1) + ',' + (cy + Math.sin(a) * q).toFixed(1); }).join(' ');
export function glyph(name, c = DARK) { // תיבה 60×60
  return { 'דג': `<ellipse cx="25" cy="30" rx="18" ry="11" fill="${c}"/><polygon points="40,30 57,16 57,44" fill="${c}"/><circle cx="16" cy="27" r="2.6" fill="#f1e4c8"/>`, 'כוכב ים': `<polygon points="${star(30, 32, 27, 11)}" fill="${c}"/>`,
    'צדף': `<path d="M30 54L6 30A26 26 0 0 1 54 30Z" fill="${c}"/><path d="M30 54L16 22M30 54V12M30 54L44 22" stroke="#f1e4c8" stroke-width="2" fill="none"/>`,
    'עוגן': `<circle cx="30" cy="9" r="5" fill="none" stroke="${c}" stroke-width="3"/><path d="M30 14V50M19 22H41M8 36Q30 66 52 36" stroke="${c}" stroke-width="4" fill="none"/>`,
    'ספינה': `<path d="M6 38H54L45 52H15Z" fill="${c}"/><path d="M30 10V38" stroke="${c}" stroke-width="3"/><path d="M33 12L52 34H33ZM27 16L10 34H27Z" fill="${c}"/>`,
    'מגדלור': `<path d="M21 56H39L35 22H25Z" fill="${c}"/><rect x="23" y="13" width="14" height="9" fill="${c}"/><path d="M30 3L40 13H20Z" fill="${c}"/><path d="M16 17H8M52 17H44M18 9L11 4M42 9L49 4" stroke="${c}" stroke-width="2.5"/>`,
    'פעמון': `<path d="M30 6C14 10 14 30 10 44H50C46 30 46 10 30 6Z" fill="${c}"/><circle cx="30" cy="50" r="5" fill="${c}"/>` }[name] || '';
}
const glyphSvg = (n, s, c) => `<svg viewBox="0 0 60 60" width="${s}" height="${s}" aria-hidden="true">${glyph(n, c)}</svg>`;
function keySvg(k, label) {
  let t = ''; for (let i = 0; i < k.t; i++) t += `<rect x="64" y="${136 + i * 13}" width="${i % 2 ? 16 : 22}" height="8" fill="#d9a74a"/>`;
  return `<svg viewBox="0 0 120 ${label ? 200 : 180}" width="86" height="${label ? 143 : 129}" aria-hidden="true"><rect x="22" y="4" width="76" height="66" rx="10" fill="#3a2a18"/><g transform="translate(30 6)">${glyph(k.b, '#e8c870')}</g><rect x="56" y="70" width="8" height="106" fill="#d9a74a"/>${t}${label ? `<text x="60" y="196" text-anchor="middle" font-size="17" fill="#f1e4c8">${k.b}</text>` : ''}</svg>`;
}
const mapSvg = () => { const a = 80, b = 320, x = a + (b - a) * T0; return `<rect width="400" height="260" rx="8" fill="#ecd9a8"/><path d="M0 0H400V70Q320 92 240 78T0 84Z" fill="#8fb4c8"/><path d="M0 84Q120 96 240 78T400 70" stroke="#6a98ae" stroke-width="3" fill="none"/><path d="M46 156Q40 140 54 134L74 136 88 128 110 138Q122 148 114 160 80 172 46 156Z" fill="#7a7468"/><path d="M76 136V116M77 116L96 130H77Z" stroke="#5a3a1c" stroke-width="3" fill="#d8cdb0"/><path d="M${b} 172V136" stroke="#4a3020" stroke-width="6"/><path d="M${b} 100L${b - 20} 136H${b + 20}ZM${b} 114L${b - 26} 154H${b + 26}Z" fill="#2f5a34"/><path d="M${a + 40} 150H${b - 22}" stroke="#7a4a2a" stroke-width="2.5" stroke-dasharray="7 6"/><path d="M${x - 12} 138L${x + 12} 162M${x + 12} 138L${x - 12} 162" stroke="#b02a22" stroke-width="7" stroke-linecap="round"/><g font-size="17" fill="#3a2410" text-anchor="middle"><text x="${a}" y="198">הסלע שדומה לסירה</text><text x="${b}" y="198">האורן הבודד</text><text x="200" y="238" font-size="15" fill="#6a4a2a">עומדים עם הפנים אל הים: הסלע משמאל, האורן מימין</text></g>`; };
export const bellSvg = (pat, w) => { let x = 14, s = ''; for (const k of pat) { if (k === 's') { s += `<circle cx="${x + 9}" cy="22" r="9" fill="#ffe58a"/>`; x += 34; } else { s += `<rect x="${x}" y="13" width="46" height="18" rx="9" fill="#ffe58a"/>`; x += 62; } } return `<svg viewBox="0 0 ${x} 44" width="${w || x}" style="direction:ltr" aria-hidden="true">${s}</svg>`; };
const num = (n) => ['', '', 'שתי', 'שלוש', 'ארבע', 'חמש'][n];
const sign = (t) => `<p style="font-size:22px">${t}</p><p class="muted">סבא זלמן</p>`;

export default {
  n: 1, id: 'island', name: 'האי בסערה',
  enterText: 'המגדלור חשוך, וספינת הדואר מתקרבת לסלעים. הדלת נעולה, אבל זלמן תמיד משאיר לנתי פתקים.',
  next(c) {
    const s = c.st;
    if (!c.solved('boathouse')) return !c.has('matches') && !s.lamp ? 'לבדוק את סירת המשוטים שעל החוף, ליד בית הסירות' : !s.lamp ? 'להדליק את פנס השמן שליד הפתח של בית הסירות' : 'לאור הפנס רואים צפים צבעוניים. לכוון את גלגלי הצבעים בתיבת הציוד';
    if (!c.solved('well')) return !c.has('tinBox') ? 'ללכת לבאר עם החכה והמגנט. הפתק שעליה אומר באיזה עומק לחפש' : 'לפתוח את קופסת הפח על אדן האבן שליד הבאר. הסמלים חרוטים על שלטי הגינה';
    if (!c.solved('door')) return !s.pad ? 'לגשת לדלת המגדלור ולקרוא את הפתק שעל המנעול' : !s.ship ? 'לחפש את ספינת הדואר בטלסקופ שבמצפה, ולחכות לברק' : !s.chain ? 'לכוון את המנעול שעל הדלת למספר הספינה' : 'לבחור את המפתח הנכון לדלת';
    const left = []; if (!c.solved('bell')) left.push('פעמון הערפל'); if (!c.solved('dig')) left.push('האוצר שבחוף');
    return 'להיכנס למגדלור' + (left.length ? '. נשאר גם בונוס: ' + left.join(' ו') : '');
  },
  items: {
    matches: { name: 'קופסת גפרורים', desc: 'עטופה בשעווה, יבשה', icon: '<rect x="10" y="20" width="44" height="26" rx="3" fill="#b8402a"/><rect x="14" y="25" width="36" height="16" fill="#f1e4c8"/><path d="M21 29v8M28 29v8M35 29v8" stroke="#7a2a1a" stroke-width="3"/>' },
    magnetRod: { name: 'חכה עם מגנט', desc: 'מושכת מתכת מהמים', icon: '<path d="M10 54L46 12" stroke="#c99a5a" stroke-width="4"/><path d="M46 12Q60 20 52 40" stroke="#ddd" stroke-width="1.5" fill="none"/><path d="M44 42v10a5 5 0 0 0 10 0V42h-4v10h-2V42z" fill="#e04a3a"/>' },
    tinBox: { name: 'קופסת פח', desc: 'חלודה, ועליה טבעות עם סמלים. פותחים על אדן האבן שליד הבאר', icon: '<rect x="8" y="20" width="48" height="30" rx="4" fill="#8a8f96"/><rect x="8" y="20" width="48" height="9" rx="3" fill="#b9bfc5"/><circle cx="20" cy="39" r="5" fill="#4a4f56"/><circle cx="32" cy="39" r="5" fill="#4a4f56"/><circle cx="44" cy="39" r="5" fill="#4a4f56"/>' },
    keyRing: { name: 'צרור מפתחות', desc: 'המפתח לדלת הוא זה שראשו בצורת מגדלור', icon: '<circle cx="20" cy="22" r="10" fill="none" stroke="#ccc" stroke-width="3"/><circle cx="26" cy="38" r="9" fill="none" stroke="#e0ae4e" stroke-width="4"/><path d="M34 38h22M42 38v8M51 38v8" stroke="#e0ae4e" stroke-width="5"/>' },
    mapPiece: { name: 'פיסת מפה', desc: 'חלק ממפת החוף, ועליה X', icon: '<path d="M8 14L56 10 52 52 12 56Z" fill="#e6d3a0" stroke="#8a6a3a" stroke-width="2"/><path d="M24 28L40 40M40 28L24 40" stroke="#b02a22" stroke-width="4"/>', view: () => ({ title: 'פיסת מפה', svg: mapSvg(), viewBox: '0 0 400 260' }) },
    shovel: { name: 'את חפירה', desc: 'עם קצת חול על הלהב', icon: '<path d="M44 6L28 38" stroke="#b98a4e" stroke-width="5"/><path d="M20 36L36 30 42 44Q30 58 18 50Z" fill="#a5abb2"/>' },
  },

  spots(c) {
    const s = c.st, m = c.mode, L = [], add = (id, at, r, text, run, o) => L.push({ id, at, r, text, run, ...o });
    add('boat', [AT.boat[0] + 1.4, AT.boat[1]], 2.4, 'לחפש בסירת המשוטים', () => {
      if (c.has('matches') || s.lamp) return c.say('בסירה נשארו חבלים ומשוטים.');
      c.give('matches', 'מתחת לספסל בסירה: קופסת גפרורים עטופה בשעווה.'); c.note('בסירה, מתחת לספסל, היו גפרורים עטופים בשעווה. הם יעזרו להדליק פנס.'); c.progress('boathouse', 'שלב 2 מתוך 3: להדליק את הפנס');
    }, { when: () => !s.lamp && !c.has('matches') });
    { const [x, z] = AT.shed;
      add('lamp', [x + 2.9, z + 2.2], 1.5, () => (c.has('matches') ? 'להדליק את פנס השמן' : 'פנס שמן כבוי'), () => {
        if (!c.has('matches')) { c.sfx('locked'); return c.say('הפתיל יבש, אבל אין במה להדליק. אולי בסירה שעל החוף נשארו גפרורים.'); }
        s.lamp = true; c.take('matches'); c.sfx('ignite'); c.progress('boathouse', 'שלב 3 מתוך 3: גלגלי הצבעים שבתיבה'); c.note('בבית הסירות, על הקיר האחורי, תלויים צפים (מספר וצבע): ' + BUOYS[m].map((b) => `${b.n} ${b.c}`).join(' · ')); c.say('הפנס נדלק. על הקיר האחורי של בית הסירות תלויים צפים צבעוניים, ועל כל אחד מספר.');
      }, { when: () => !s.lamp });
      add('buoys', [x - 0.4, z - 1.0], 1.35, 'להסתכל על הצפים', () => {
        if (!s.lamp) return c.say('חשוך כאן. ליד הפתח תלוי פנס שמן.');
        c.view({ title: 'הצפים שעל הקיר', html: `<div class="row" style="justify-content:center;gap:18px;direction:ltr">${BUOYS[m].map((b) => `<div style="text-align:center"><svg viewBox="0 0 60 60" width="84"><circle cx="30" cy="30" r="27" fill="${COLORS.find((q) => q.n === b.c).hex}" stroke="#2a1c10" stroke-width="3"/><circle cx="30" cy="30" r="14" fill="#faf4e2"/><text x="30" y="38" text-anchor="middle" font-size="24" font-weight="900" fill="#15110c">${b.n}</text></svg><div>${b.c}</div></div>`).join('')}</div>`, note: 'הצפים בבית הסירות (מספר וצבע): ' + BUOYS[m].map((b) => `${b.n} ${b.c}`).join(' · ') });
      });
      add('chest', [x - 0.3, z + 1.1], 1.2, () => (c.solved('boathouse') ? 'תיבת הציוד (פתוחה)' : 'לפתוח את תיבת הציוד'), () => { if (!s.lamp) { c.sfx('locked'); return c.say('חשוך מדי. צריך אור כדי לראות מה כתוב על התיבה.'); } if (c.solved('boathouse')) return c.say('התיבה פתוחה וריקה.'); c.open('boathouse'); }); }
    { const [x, z] = AT.well;
      add('wellNote', [x - 1.4, z + 1.2], 1.1, 'לקרוא את הפתק שעל הבאר', () => { s.note = true; c.view({ title: 'פתק על הבאר', html: sign(WELL_NOTE[m]), note: 'פתק על הבאר: ' + WELL_NOTE[m] }); if (!c.solved('well')) c.progress('well', 'שלב 2 מתוך 3: להוריד את המגנט לעומק הנכון'); });
      add('well', [x + 1.2, z + 1.5], 1.4, () => (c.has('magnetRod') ? 'להוריד את המגנט לבאר' : 'להציץ אל תוך הבאר'), () => {
        if (c.solved('well') || c.has('tinBox')) return c.say('נשארו שם רק מים ובוץ.');
        if (!c.has('magnetRod')) { c.sfx('locked'); return c.say('החבל של הדלי נקרע, ובתחתית משהו מנצנץ. צריך משהו שמושך מתכת. אולי בבית הסירות?'); }
        well(c);
      });
      add('ledge', [x - 2.6, z + 0.9], 1.1, () => (c.has('tinBox') ? 'לפתוח את קופסת הפח' : 'אדן אבן'), () => { if (!c.has('tinBox')) return c.say(c.solved('well') ? 'הקופסה כבר פתוחה.' : 'אדן אבן שטוח. מקום טוב לפתוח עליו קופסה.'); c.open('well'); }); }
    { const [x, z] = AT.garden, k = SIGNS[m];
      add('signs', [x, z + 2.1], 2.3, 'לקרוא את שלטי הגינה', () => c.view({ title: 'שלטי הגינה', html: `<p>ליד כל ערוגה שלט עץ, ועליו סמל חרוט. משמאל לימין:</p><div class="row" style="justify-content:center;gap:22px;direction:ltr">${k.map((n) => `<div style="text-align:center">${glyphSvg(n, 84, '#ffe58a')}<div>${n}</div></div>`).join('')}</div>`, note: 'שלטי הגינה, משמאל לימין: ' + k.join(', ') }));
      add('shovel', [x + 4.2, z + 0.8], 1.2, 'לקחת את האת', () => c.give('shovel', 'את חפירה, עם קצת חול על הלהב.'), { when: () => !c.has('shovel') && !c.solved('dig') }); }
    add('logs', [AT.wood[0], AT.wood[1] - 2], 1.8, 'לחפש בין בולי העץ', () => { c.give('mapPiece', 'בין הבולים נתקעה פיסת מפה ישנה, ועליה X. אפשר להסתכל עליה בפנקס (T).'); c.progress('dig', 'שלב 2 מתוך 3: למצוא את בגינה'); c.note('מפת החוף: X על הקו שבין הסלע שדומה לסירה לאורן הבודד, קרוב יותר לסלע. עומדים עם הפנים אל הים: הסלע משמאל, האורן מימין.'); }, { when: () => !c.has('mapPiece') && !c.solved('dig') });
    add('scope', [AT.scope[0] + 1.1, AT.scope[1]], 1.6, 'להסתכל בטלסקופ', () => { s.ui = 'scope'; if (c.solved('door')) return c.say('ספינת הדואר עוד שם, קרובה לסלעים.'); c.open('door'); });
    add('bellBoard', [AT.bell[0] + 1.5, AT.bell[1] - 1.3], 1.1, 'לקרוא את הלוח שליד הפעמון', () => { s.board = true; c.view({ title: 'כך אומרים שלום לספינה', html: `<p style="text-align:center">${bellSvg(BELL[m], 420)}</p><p>נקודה היא צליל קצר, וקו הוא צליל ארוך. החבל הדק נותן צליל קצר, והעבה צליל ארוך.</p>`, note: 'הצלצול שעל לוח הפעמון: ' + BELL[m].map((k) => (k === 's' ? 'קצר' : 'ארוך')).join(', ') + '. דק = קצר, עבה = ארוך.' }); });
    add('bell', [AT.bell[0] + 1.4, AT.bell[1] + 0.6], 1.3, 'לצלצל בפעמון הערפל', () => bell(c));
    add('padlock', AT.door, 1.6, () => (s.chain ? 'לפתוח את הדלת במפתח' : 'המנעול שעל הדלת'), () => {
      if (!s.pad) { s.pad = true; const t = 'נתי, הקוד של המנעול הוא המספר של ספינת הדואר. בלילה רואים אותו רק בטלסקופ, כשיש ברק.'; c.progress('door', 'שלב 2 מתוך 4: לראות את מספר הספינה בטלסקופ'); return c.view({ title: 'פתק על המנעול', html: sign(t), note: 'פתק על המנעול: ' + t }); }
      if (!s.ship) { c.sfx('locked'); return c.say('הקוד הוא המספר של ספינת הדואר. הטלסקופ נמצא במצפה, בין הבאר לים.'); }
      if (!s.chain) return dials(c);
      if (!c.has('keyRing')) { c.sfx('locked'); return c.say('נשאר חור מנעול, ואין מפתח. זלמן שומר צרור בקופסת הפח שבבאר.'); }
      s.ui = 'keys'; c.open('door');
    }, { when: () => !c.solved('door') });
    MOUNDS[m].forEach((q, i) => { const p = mound(q); add('mound' + i, [p[0] + 0.9, p[1]], 1.5, () => (c.has('shovel') ? 'לחפור כאן' : 'תלולית חול'), () => dig(c, i), { when: () => !c.solved('dig') && !(s.dug || {})[i] }); });
    return L;
  },

  puzzles: {
    boathouse: { kind: 'main', title: 'אור בבית הסירות',
      hints(c) {
        const s = c.st, m = c.mode;
        if (!c.has('matches') && !s.lamp) return ['בית הסירות חשוך. מה אפשר למצוא על החוף לידו?', 'בסירת המשוטים, מתחת לספסל, זלמן שומר דברים יבשים.', 'גש לסירה שעל החול, ליד בית הסירות, ולחץ F.'];
        if (!s.lamp) return ['ליד הפתח של בית הסירות תלוי פנס שמן כבוי.', 'יש לך גפרורים. גש לפנס שמימין לפתח.', 'עמוד ליד הפנס שמימין לפתח ולחץ F.'];
        return ['לאור הפנס רואים על הקיר האחורי צפים צבעוניים, ועל כל אחד מספר. התיבה מחכה לצבעים.', 'הגלגל הראשון מימין מקבל את הצבע של צף 1, אחריו צף 2, וכן הלאה. הצפים רשומים גם בפנקס.', `סדר הצבעים מימין לשמאל: ${buoyOrder(m).map((i) => COLORS[i].n).join(', ')}. ואז "לפתוח".`];
      },
      mount(el, c) {
        const m = c.mode, n = BUOYS[m].length, want = buoyOrder(m); c.st.w ||= Array(n).fill(0);
        const draw = () => { el.innerHTML = `<p>בתיבה ${num(n) === 'שלוש' ? 'שלושה' : num(n) === 'ארבע' ? 'ארבעה' : 'חמישה'} גלגלי צבע. לחיצה מחליפה את הצבע. על המכסה חרוט: "הצבעים לפי המספרים".</p><div class="row" style="justify-content:center">${c.st.w.map((v, i) => `<button type="button" data-w="${i}" style="width:106px"><small>${i + 1}</small><svg viewBox="0 0 60 60" width="66" style="display:block;margin:4px auto"><circle cx="30" cy="30" r="26" fill="${COLORS[v].hex}" stroke="#0b1a24" stroke-width="4"/><circle cx="30" cy="30" r="9" fill="#0b1a24" opacity=".35"/></svg>${COLORS[v].n}</button>`).join('')}</div><div class="row" style="justify-content:center"><button type="button" class="gold" data-try>לפתוח</button></div>`; };
        const on = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.w != null) { const i = +b.dataset.w; c.st.w[i] = (c.st.w[i] + 1) % COLORS.length; c.sfx('click'); c.tone(300 + c.st.w[i] * 60, 0.06, { type: 'triangle', vol: 0.06 }); draw(); } else if (b.dataset.try != null) { if (c.st.w.every((v, i) => v === want[i])) { c.sfx('unlock'); c.give('magnetRod', 'בתיבה: חכה עם מגנט בקצה.'); c.note('בתיבה שבבית הסירות הייתה חכה עם מגנט. היא יכולה לעזור בבאר.'); c.progress('well', 'שלב 1 מתוך 3: לקרוא את הפתק שעל הבאר'); c.solve(); } else c.wrong('התיבה לא נפתחת. הצפים מסודרים לפי מספרים, מהקטן לגדול.'); } };
        draw(); el.addEventListener('click', on); return () => el.removeEventListener('click', on);
      } },
    well: { kind: 'main', title: 'הבאר העמוקה',
      hints(c) {
        if (!c.has('magnetRod') && !c.has('tinBox')) return ['החבל של הדלי נקרע. מה מושך מתכת מהמים?', 'בבית הסירות, בתיבת הציוד, יש חכה עם מגנט.', 'פתור קודם את תיבת הציוד שבבית הסירות.'];
        if (!c.has('tinBox')) return ['על הבאר יש פתק של זלמן. קרא אותו לפני שמורידים את המגנט.', c.hard ? 'הקופסה בין 6 ל־8 חבלים, כלומר 7. כל סיבוב של הידית הוא חבל אחד.' : 'בפתק כתוב באיזה עומק הקופסה. כל סיבוב של הידית הוא חבל אחד, והסרגל מראה כמה ירדת.', `סובב את הידית ${DEPTH} פעמים, ואז הרם בבלם. בעומק ${SHOE} יש רק פרסה.`];
        return ['על הקופסה טבעות עם סמלים. פותחים אותה על אדן האבן שליד הבאר.', 'הסמלים חרוטים על שלטי הגינה, משמאל לימין. הם נרשמים בפנקס כשקוראים אותם.', `הטבעות, משמאל לימין: ${SIGNS[c.mode].join(', ')}.`];
      },
      mount(el, c) {
        const want = SIGNS[c.mode].map((n) => SYMS.indexOf(n)), n = want.length; c.st.r ||= Array(n).fill(1);
        const draw = () => { el.innerHTML = `<p>על הקופסה ${num(n)} טבעות. לחיצה מחליפה את הסמל.</p><div class="row" style="justify-content:center;direction:ltr">${c.st.r.map((v, i) => `<button type="button" data-r="${i}" style="width:120px;background:#8a8f96;color:#14151a">${glyphSvg(SYMS[v], 74, '#1c1c20')}<br>${SYMS[v]}</button>`).join('')}</div><div class="row" style="justify-content:center"><button type="button" class="gold" data-try>לפתוח</button></div>`; };
        const on = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.r != null) { const i = +b.dataset.r; c.st.r[i] = (c.st.r[i] + 1) % SYMS.length; c.sfx('gear'); draw(); } else if (b.dataset.try != null) { if (c.st.r.every((v, i) => v === want[i])) { c.sfx('unlock'); c.take('tinBox'); c.give('keyRing', 'בקופסה: צרור מפתחות ישנים.'); c.note('בקופסת הפח היה צרור מפתחות. נתי: "המפתח לדלת הוא זה שראשו בצורת מגדלור' + (c.hard ? ', ויש לו שלוש שיניים' : '') + '".'); c.solve(); } else c.wrong('הקופסה לא נפתחת. הסמלים חרוטים על שלטי הגינה, משמאל לימין.'); } };
        draw(); el.addEventListener('click', on); return () => el.removeEventListener('click', on);
      } },
    door: { kind: 'main', title: 'הדלת של המגדלור',
      hints(c) {
        const s = c.st, q = SCOPE[c.mode];
        if (!s.pad) return ['על דלת המגדלור תלויה שרשרת עם מנעול.', 'על המנעול קשור פתק של זלמן.', 'גש לדלת ולחץ F.'];
        if (!s.ship) return ['הקוד הוא המספר של ספינת הדואר. מאיפה רואים ספינה רחוקה?', 'במצפה, בין הבאר לים, יש טלסקופ. סובב עד שצורה כהה של ספינה במרכז, ואז "לחכות לברק".', `הספינה בכיוון ${q.ship} מתוך ${q.n}.`];
        if (!s.chain) return ['חזור למנעול שעל הדלת. יש בו שלוש גלגלות עם ספרות.', `המספר על הספינה הוא ${SHIP_NO}. כל לחיצה מקדמת גלגלת בספרה אחת.`, `כוון משמאל לימין: ${LOCK.join(', ')}.`];
        if (!c.has('keyRing')) return ['מתחת לשרשרת יש חור מנעול. צרור המפתחות בקופסת הפח שבבאר.', 'את הקופסה מוציאים מעומק 7 חבלים, ופותחים על אדן האבן.', 'פתור את חידת הבאר, והמפתחות יהיו אצלך.'];
        return ['נתי יודע איך נראה המפתח.', 'ראש המפתח בצורת מגדלור.' + (c.hard ? ' יש שניים כאלה, אז ספור שיניים: צריך שלוש.' : ''), `המפתח הנכון הוא מספר ${keyIndex(c.mode) + 1} משמאל.`];
      },
      mount(el, c) { return c.ctx.st.ui === 'keys' ? keys(el, c) : scope(el, c); } },
    bell: { kind: 'bonus', title: 'פעמון הערפל',
      hints(c) { const p = BELL[c.mode]; return [c.st.board ? 'צלצל בשני החבלים לפי הסדר שעל הלוח.' : 'ליד החוף עומד עמוד עם פעמון, שני חבלים ולוח. התחל מהלוח.', 'נקודה היא החבל הדק, וקו הוא החבל העבה. טעות מחזירה להתחלה.', `הסדר: ${p.map((k) => (k === 's' ? 'דק' : 'עבה')).join(', ')}.`]; } },
    dig: { kind: 'bonus', title: 'האוצר שבחוף',
      hints(c) {
        if (!c.has('mapPiece')) return ['איפה יכולה להיתקע פיסת נייר ישנה? חפש ליד בולי עץ.', 'מדרום לשביל, מול דלת המגדלור, יש סככת עצים.', 'גש לערימת הבולים שבסככה ולחץ F.'];
        if (!c.has('shovel')) return ['יש מפה, אבל אין במה לחפור. בגינה יש כלים.', 'בקצה הערוגות נשענת את.', 'קח את האת שבצד המזרחי של הגינה.'];
        return ['בחוף שמצפון למצפה: סלע שדומה לסירה, אורן בודד ותלוליות חול. השווה למפה שבתיק.', 'ה־X על הקו הישר בין הסלע לאורן, קרוב יותר לסלע.' + (c.hard ? ' יש שתי תלוליות על הקו: בחר את הקרובה לסלע.' : ''), 'עמוד ליד הסלע ולך אל האורן. התלולית הראשונה שעל הקו היא הנכונה.'];
      } },
  },
};

// ---------- מקרוב ----------
function well(c) {
  const s = c.st, h = c.h, p = c.h.pose.well;
  c.say('כל סיבוב של הידית מוריד חבל אחד. הבלם מרים.');
  c.focus({ title: 'הבאר', puzzle: 'well', cam: p.cam, look: p.look, status: () => `עומק: ${s.depth || 0} חבלים`, buttons: () => [{ id: 'down', label: 'ידית: להוריד', off: !!h.hoist }, { id: 'up', label: 'בלם: להרים', off: !!h.hoist }],
    press(id) {
      const d = s.depth || 0; if (h.hoist) return;
      if (id === 'down') { if (d >= MAXD) { c.sfx('locked'); return c.say('החבל נגמר. הרם בבלם ונסה עומק אחר.'); } s.depth = d + 1; c.sfx('gear'); c.tone(150 + s.depth * 28, 0.07, { type: 'square', vol: 0.05 }); return; }
      if (!d) { c.sfx('locked'); return c.say('המגנט עוד למעלה.'); }
      s.depth = 0; c.sfx('lever'); h.hoist = d === DEPTH ? 'box' : d === SHOE ? 'shoe' : 'none';
      c.sleep(1100).then(() => {
        const k = h.hoist; h.hoist = null; c.sfx('splash');
        if (k === 'box') { c.give('tinBox', 'על המגנט: קופסת פח חלודה! היא נעולה בטבעות עם סמלים.'); c.note(`בעומק ${DEPTH} בבאר הייתה קופסת פח. פותחים אותה על אדן האבן, בסמלים שעל שלטי הגינה.`); c.progress('well', 'שלב 3 מתוך 3: לפתוח את קופסת הפח'); c.sleep(1200).then(() => c.unfocus()); }
        else if (k === 'shoe') { c.sfx('glass'); c.say('רק פרסה ישנה. היא נופלת בחזרה למים.'); c.note(`בבאר, בעומק ${SHOE}, יש רק פרסה ישנה.`); } else c.say('רק מים ובוץ. מה היה כתוב בפתק?');
      });
    } });
}
function dials(c) {
  const s = c.st, p = c.h.pose.lock; s.dials ||= DIAL0[c.mode].slice();
  c.focus({ title: 'מנעול המספרים', puzzle: 'door', cam: p.cam, look: p.look, status: () => 'המספר של ספינת הדואר', buttons: () => s.dials.map((v, i) => ({ id: String(i), label: `${['שמאל', 'אמצע', 'ימין'][i]}: ${v}` })).reverse(),
    press(id) {
      if (s.chain) return; s.dials[+id] = (s.dials[+id] + 1) % 10; c.sfx('click');
      if (LOCK.every((v, k) => s.dials[k] === v)) { s.chain = true; c.sfx('unlock'); c.sleep(500).then(() => c.sfx('gear')); c.progress('door', 'שלב 4 מתוך 4: לפתוח במפתח הנכון'); c.note(`מנעול השרשרת נפתח (${SHIP_NO}). מתחתיו חור מנעול.`); c.say('נקישה, והשרשרת נופלת. מתחתיה יש חור מנעול.'); c.sleep(1700).then(() => c.unfocus()); }
    } });
}
function bell(c) {
  const s = c.st, p = c.h.pose.bell, want = BELL[c.mode];
  if (c.solved('bell')) { c.sfx('bell'); c.h.ring = 1; return c.say('הפעמון מצלצל אל תוך הסערה.'); }
  s.seq = [];
  c.focus({ title: 'פעמון הערפל', puzzle: 'bell', cam: p.cam, look: p.look, status: () => (s.seq.length ? `${s.seq.length} מתוך ${want.length}` : 'צלצל לפי הלוח שליד הפעמון'), buttons: () => [{ id: 's', label: 'חבל דק' }, { id: 'l', label: 'חבל עבה' }],
    press(k) {
      if (c.solved('bell')) return; c.h.ring = k === 's' ? 0.5 : 1; const f = k === 's' ? 1318 : 392; c.tone(f, k === 's' ? 0.35 : 1.3, { vol: 0.13 }); c.tone(f * 2.4, k === 's' ? 0.2 : 0.7, { vol: 0.05 }); s.seq.push(k);
      if (k !== want[s.seq.length - 1]) { s.seq = []; c.sleep(450).then(() => c.sfx('click')); return c.say('זה לא האות. מתחילים שוב.'); }
      if (s.seq.length === want.length) { s.shell = true; c.sfx('chime'); c.say('זה האות! משהו נוצץ נופל מתוך הפעמון.'); c.sleep(1300).then(() => c.solve('bell')); }
    } });
}
function dig(c, i) {
  if (!c.has('shovel')) { c.sfx('locked'); return c.say(c.has('mapPiece') ? 'בלי כלי חפירה זה לא ילך. בגינה נשענת את.' : 'תלולית חול. קודם כדאי לדעת איפה לחפש, ובמה.'); }
  const s = c.st; s.dug = { ...(s.dug || {}), [i]: 1 }; c.sfx('slide'); c.sleep(250).then(() => c.sfx('slide'));
  if (MOUNDS[c.mode][i].ok) { c.say('בתוך החול: בקבוק זכוכית, ובתוכו צדף זהב!'); c.sleep(1300).then(() => c.solve('dig')); } else c.say('רק חול ואצות.');
}
function keys(el, c) {
  const L = KEYS[c.mode]; el.innerHTML = `<p>נתי: "המפתח לדלת הוא זה שראשו בצורת מגדלור${c.hard ? ', ויש לו שלוש שיניים' : ''}".</p><div class="row" style="justify-content:center;direction:ltr">${L.map((k, i) => `<button type="button" data-key="${i}" style="padding:6px">${keySvg(k, c.easy)}</button>`).join('')}</div>`;
  const on = (e) => { const b = e.target.closest('[data-key]'); if (!b) return; const k = L[+b.dataset.key]; if (keyOk(c.mode, k)) { c.sfx('unlock'); c.solve(); } else { c.sfx('click'); c.wrong(k.b === 'מגדלור' ? 'מגדלור, אבל לא המפתח הנכון. ספור את השיניים.' : 'המפתח נכנס, אבל לא מסתובב.'); } };
  el.addEventListener('click', on); return () => el.removeEventListener('click', on);
}
function scope(el, c) {
  const q = SCOPE[c.mode], s = c.ctx.st; let p = 1, busy = false, T = 0; const objs = [{ q: q.ship, ship: 1 }, ...(c.hard ? [2, 6, 11] : [2, 7]).map((n) => ({ q: n }))];
  const scene = (lit) => {
    const foam = lit ? '#f4f8ff' : '#18283a'; let g = `<rect width="300" height="300" fill="${lit ? '#cfe0f4' : '#0e1622'}"/><rect y="160" width="300" height="140" fill="${lit ? '#6f93b3' : '#0a121b'}"/>`;
    for (let i = 0; i < 7; i++) { const y = 172 + i * 17; let d = `M-40 ${y}`; for (let x = -40; x < 340; x += 30) d += `q15 ${i % 2 ? -6 : 6} 30 0`; g += `<path d="${d}" stroke="${foam}" fill="none" stroke-width="${lit ? 2 : 1.2}" opacity=".7" transform="translate(${-(p * 110) % 30})"/>`; }
    for (const o of objs) { const x = 150 + (o.q - p) * 110; if (x < -70 || x > 370) continue; const a = lit ? '#1f2a36' : '#05070b';
      if (!o.ship) g += `<path d="M${x - 32} 164L${x - 20} 132 ${x - 5} 142 ${x + 10} 124 ${x + 32} 164Z" fill="${lit ? '#3c4a58' : '#06090d'}"/><ellipse cx="${x}" cy="165" rx="38" ry="5" fill="${foam}" opacity="${lit ? 0.9 : 0.35}"/>`;
      else { g += `<path d="M${x - 50} 150H${x + 46}L${x + 34} 168H${x - 34}ZM${x - 14} 130h26v20h-26zM${x + 22} 124h9v26h-9z" fill="${a}"/><path d="M${x - 2} 130V100M${x - 24} 150V112" stroke="${a}" stroke-width="3"/>`; if (!lit && c.easy) g += [[-6, 140], [6, 140], [-30, 158]].map(([u, v]) => `<circle cx="${x + u}" cy="${v}" r="3" fill="#ffd36a"/>`).join(''); if (lit && p === q.ship) g += `<rect x="${x - 48}" y="151" width="38" height="14" rx="2" fill="#efe2b8"/><text x="${x - 29}" y="162.5" text-anchor="middle" font-size="13" font-weight="bold" fill="#14110a">${SHIP_NO}</text>`; } }
    return g;
  };
  const draw = (lit, out) => { el.innerHTML = `<div class="row" style="justify-content:center;flex-wrap:nowrap"><div style="flex:1"><p>סובב עד שהספינה במרכז, ואז חכה לברק.</p><p style="color:#ffe58a;font-weight:700;min-height:60px">${out || (s.ship ? `המספר על הספינה: ${SHIP_NO}` : '')}</p><div class="row" style="direction:ltr"><button type="button" data-pan="-1">◄</button><span>כיוון ${p} מתוך ${q.n}</span><button type="button" data-pan="1">►</button></div><button type="button" class="gold" data-flash>לחכות לברק</button></div><svg viewBox="0 0 300 300" width="340" style="max-width:46vw"><defs><clipPath id="kpsc"><circle cx="150" cy="150" r="140"/></clipPath></defs><g clip-path="url(#kpsc)">${scene(lit)}</g><circle cx="150" cy="150" r="143" fill="none" stroke="#3a2a18" stroke-width="12"/><circle cx="150" cy="150" r="137" fill="none" stroke="#c8a050" stroke-width="2"/></svg></div>`; };
  const on = (e) => { const b = e.target.closest('button'); if (!b || busy) return;
    if (b.dataset.pan) { p = Math.max(1, Math.min(q.n, p + +b.dataset.pan)); c.sfx('click'); draw(false); }
    else if (b.dataset.flash != null) { busy = true; c.sfx('thunder'); let out; if (p === q.ship) { out = `ברק! על החרטום כתוב ${SHIP_NO}.`; if (!s.ship) { s.ship = true; c.note('המספר של ספינת הדואר: ' + SHIP_NO); c.progress('door', 'שלב 3 מתוך 4: לכוון את מנעול המספרים'); } } else out = Math.abs(p - q.ship) <= 1 ? 'צורה כהה בקצה. הספינה לא במרכז.' : 'רק גלים וסלעים.'; draw(true, out); T = setTimeout(() => { busy = false; draw(false, out); }, 1300); } };
  draw(false); el.addEventListener('click', on); return () => { clearTimeout(T); el.removeEventListener('click', on); };
}
