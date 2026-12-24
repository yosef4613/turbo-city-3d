// דגמי היוקרה והעל של אי הדקל (r6-luxury, מכונה 97): עשרה דגמים משלנו — שמות בעברית, בלי יצרנים ובלי סמלים אמיתיים.
// המידות, המשקל, ההספק והמהירות — כמו ברכב אמיתי מאותו סוג (הסוג רשום ליד כל דגם). אותו מבנה כמו שאר הטבלה (specs.js);
// הפרטים שלהם (גריל מקדש, שני גוונים, תריסי מנוע, גבנונים, להב צד, כונס גג) — trim_lux.js, באותם חומרים.
// ds.tone — הגוון השני (מכסה, גג ותא מטען) בדגמים דו־גוניים.
export const luxTypes = (P) => ({
  // קופה ספורט עם מנוע מאחור: חרטום קצר ועגול, פנסים עגולים, גג שיורד ברצף עד הזנב
  rearsport: {
    q: 'VH-LX-01', name: 'קופה ספורט "דרור"', cat: 'sport', kind: 'car', seats: 4, mass: 1520, power: 350, vmax: 85, drive: 'rwd', mu: 1.34, gears: 8, colors: ['#D8DBDD', '#1F4E8C', '#B3202A', '#2E3236', '#E3B21C', '#37614F'],
    d: { L: 4.52, W: 1.88, H: 1.3, wb: 2.45, of: 1.0, hood: 1.24, ws: 0.76, roof: 0.62, rw: 1.4, trunk: 0.5, nose: 0.68, belt: 0.9, tail: 0.9, gc: 0.115, wd: 0.69 },
    ds: { zf: 0.17, pf: 2.3, zr: 0.19, pr: 2.2, fl: 2.4, hl: 'quad', gr: 'intakes', tl: 'line', doors: 2, tumble: 0.25, rim: 'super10', feat: ['louvers', 'ducktail', 'quad'], lamp: { hc: [0.66], hr: 0.112, hy: 0.565, tx0: 0.3, th: 0.075 } }, tyre: 0.29,
  },
  // סלון חשמלי ספורטיבי: ארבע דלתות, נמוך ורחב, גג זכוכית
  evsport: {
    q: 'VH-LX-02', name: 'סלון חשמלי "נחשול"', cat: 'lux', kind: 'car', seats: 5, mass: 2250, power: 460, vmax: 72, drive: 'awd', mu: 1.28, gears: 1, ev: true, colors: ['#C9CED2', '#16324F', '#F1F1EE', '#3A3F45', '#7A1F2B', '#1E6E5C'],
    d: { L: 4.96, W: 1.97, H: 1.38, wb: 2.9, of: 0.94, hood: 1.2, ws: 0.98, roof: 1.08, rw: 1.08, trunk: 0.62, nose: 0.66, belt: 0.93, tail: 0.98, gc: 0.125, wd: 0.73 },
    ds: { zf: 0.19, pf: 2.4, zr: 0.13, pr: 2.7, fl: 1.7, side: 'muscle', hl: 'slim', gr: 'none', tl: 'line', doors: 4, tumble: 0.22, rim: 'aero', feat: ['glassRoof', 'roofBlack', 'diffuser', 'ducktail'], lamp: { hh: 0.085, hx0: 0.5, tx0: 0.16, th: 0.055 } }, tyre: 0.28,
  },
  // שטח ספורט: גבוה כמו רכב שטח, קו גג של קופה וחזית של מכונית־על
  sportsuv: {
    q: 'VH-LX-03', name: 'שטח ספורט "סופה"', cat: 'lux', kind: 'car', seats: 5, mass: 2200, power: 478, vmax: 84, drive: 'awd', mu: 1.24, gears: 8, colors: ['#E3B21C', '#23262A', '#8C9499', '#F1F1EE', '#A32A1E', '#24476B'],
    d: { L: 5.11, W: 2.02, H: 1.64, wb: 3.0, of: 0.98, hood: 1.4, ws: 0.88, roof: 1.42, rw: 1.03, trunk: 0.38, nose: 0.94, belt: 1.13, tail: 1.13, gc: 0.2, wd: 0.83 },
    ds: { zf: 0.13, pf: 2.6, zr: 0.08, pr: 2.8, fl: 1.8, side: 'wedge', hl: 'slim', gr: 'intakes', tl: 'line', doors: 4, tumble: 0.2, rim: 'super10', feat: ['roofBlack', 'ducktail', 'quad', 'diffuser', 'lip'], lamp: { th: 0.07, tx0: 0.2 } }, tyre: 0.3,
  },
  // קופה יוקרה גדולה: שתי דלתות ענק, מכסה מנוע ארוך, גריל מקדש, שני גוונים
  grandcoupe: {
    q: 'VH-LX-04', name: 'קופה יוקרה "אלמוג"', cat: 'lux', kind: 'car', seats: 4, mass: 2360, power: 465, vmax: 72, drive: 'rwd', mu: 1.2, gears: 8, colors: ['#5B1A24', '#1C2A40', '#23262A', '#5C6B5E', '#8A5A3C'],
    d: { L: 5.27, W: 1.96, H: 1.5, wb: 3.11, of: 0.88, hood: 1.8, ws: 0.72, roof: 0.92, rw: 1.18, trunk: 0.65, nose: 0.88, belt: 1.05, tail: 0.98, gc: 0.14, wd: 0.79 },
    ds: { zf: 0.09, pf: 3.6, zr: 0.17, pr: 2.6, fl: 0.9, side: 'straight', hl: 'rect', gr: 'temple', tl: 'vert', doors: 2, tumble: 0.19, rim: 'multi', feat: ['twoTone', 'chromeLine'], tone: '#C3C7CB', lamp: { gw: 0.32, gy0: 0.42, gy1: 0.85, hh: 0.09, ht: 0.8, th: 0.24, tx0: 0.7 } }, tyre: 0.27,
  },
  // שטח יוקרתי גדול: ארוך, זקוף ורחב־כתפיים, גריל מקדש וכרום
  grandsuv: {
    q: 'VH-LX-05', name: 'שטח יוקרתי "חרמון"', cat: 'lux', kind: 'car', seats: 7, mass: 2700, power: 420, vmax: 69, drive: 'awd', mu: 1.12, gears: 8, colors: ['#15181C', '#F1F1EE', '#20364F', '#4C5A4C', '#6E1F2B'],
    d: { L: 5.34, W: 2.03, H: 1.84, wb: 3.29, of: 0.89, hood: 1.52, ws: 0.6, roof: 2.75, rw: 0.27, trunk: 0.2, nose: 1.1, belt: 1.25, tail: 1.22, gc: 0.22, wd: 0.86 },
    ds: { zf: 0.05, pf: 5, zr: 0.05, pr: 5, fl: 0.9, side: 'straight', hl: 'rect', gr: 'temple', tl: 'vert', doors: 4, tumble: 0.1, rim: 'lux20', feat: ['rails', 'chromeLine', 'sun'], lamp: { gw: 0.36, gy0: 0.56, gy1: 1.06, hh: 0.11, ht: 1.03, th: 0.42, tx0: 0.78 } }, tyre: 0.29,
  },
  // סלון יוקרה ארוך: בסיס גלגלים של 3.55 מ', דלתות אחוריות ארוכות, שני גוונים
  flagship: {
    q: 'VH-LX-06', name: 'סלון יוקרה "כתר"', cat: 'lux', kind: 'car', seats: 5, mass: 2650, power: 420, vmax: 69, drive: 'rwd', mu: 1.12, gears: 8, colors: ['#15181C', '#1C2A40', '#4B1720', '#2F4A3E', '#8C9499'],
    d: { L: 5.76, W: 2.02, H: 1.65, wb: 3.55, of: 0.87, hood: 1.72, ws: 0.62, roof: 1.82, rw: 0.56, trunk: 1.04, nose: 0.98, belt: 1.13, tail: 1.05, gc: 0.155, wd: 0.82 },
    ds: { zf: 0.06, pf: 4.4, zr: 0.11, pr: 3.2, fl: 0.6, side: 'flat', hl: 'rect', gr: 'temple', tl: 'vert', doors: 4, tumble: 0.14, rim: 'lux20', feat: ['twoTone', 'chromeLine', 'pano'], tone: '#D9D3C6', lamp: { gw: 0.35, gy0: 0.44, gy1: 0.95, hh: 0.1, ht: 0.92, th: 0.3, tx0: 0.76 } }, tyre: 0.27,
  },
  // מכונית־על V8 עם מנוע במרכז: נמוכה, חטובה, ארבעה פנסים אחוריים עגולים
  superv8: {
    q: 'VH-LX-07', name: 'מכונית־על "להב"', cat: 'sport', kind: 'car', seats: 2, mass: 1480, power: 545, vmax: 94, drive: 'rwd', mu: 1.42, gears: 7, colors: ['#C4161C', '#F1C40F', '#F1F1EE', '#1B1D20', '#2B5FA8'],
    d: { L: 4.61, W: 1.98, H: 1.2, wb: 2.65, of: 1.14, hood: 1.16, ws: 1.0, roof: 0.52, rw: 1.2, trunk: 0.73, nose: 0.5, belt: 0.82, tail: 0.95, gc: 0.11, wd: 0.69 },
    ds: { zf: 0.17, pf: 2.2, zr: 0.13, pr: 2.8, fl: 2.2, side: 'muscle', hl: 'slim', gr: 'intakes', tl: 'round', doors: 2, tumble: 0.29, rim: 'sport', feat: ['sideIntake', 'louvers', 'diffuser', 'centerExhaust', 'ducktail', 'lip'], lamp: { hh: 0.1, hx0: 0.5, tc: [0.74, 0.56], tr: 0.075 } }, tyre: 0.3,
  },
  // רודסטר־על: אותה משפחה בלי גג, שני גבנונים מאחורי המושבים
  superspider: {
    q: 'VH-LX-08', name: 'רודסטר־על "רוח ים"', cat: 'sport', kind: 'car', seats: 2, mass: 1500, power: 515, vmax: 90, drive: 'rwd', mu: 1.4, gears: 7, colors: ['#2AA6B8', '#F1F1EE', '#E06A1A', '#5C1F6E', '#8C9499', '#C4161C'],
    d: { L: 4.57, W: 1.96, H: 1.19, wb: 2.6, of: 1.08, hood: 1.18, ws: 0.72, roof: 0.72, rw: 0.36, trunk: 1.59, nose: 0.52, belt: 0.84, tail: 0.97, gc: 0.11, wd: 0.69 },
    ds: { zf: 0.22, pf: 2.3, zr: 0.1, pr: 3.2, fl: 1.9, side: 'wedge', hl: 'line', gr: 'intakes', tl: 'L', doors: 2, tumble: 0.26, rim: 'super10', feat: ['openTop', 'humps', 'sideIntake', 'diffuser', 'quad', 'lip'], lamp: { ht: 0.5, hh: 0.06 } }, tyre: 0.3,
  },
  // מכונית־על V12: רחבה, ארוכה וזוויתית, כונס אוויר על הגג וכנף אחורית
  superv12: {
    q: 'VH-LX-09', name: 'מכונית־על "רעם"', cat: 'sport', kind: 'car', seats: 2, mass: 1670, power: 610, vmax: 97, drive: 'awd', mu: 1.44, gears: 7, colors: ['#5FA02C', '#5C1F6E', '#E06A1A', '#23262A', '#F1F1EE'],
    d: { L: 4.95, W: 2.08, H: 1.14, wb: 2.78, of: 1.12, hood: 1.02, ws: 1.18, roof: 0.5, rw: 1.45, trunk: 0.8, nose: 0.45, belt: 0.82, tail: 1.0, gc: 0.11, wd: 0.71 },
    ds: { zf: 0.09, pf: 2.4, zr: 0.04, pr: 3.4, fl: 1.4, side: 'wedge', hl: 'slim', gr: 'intakes', tl: 'line', lampD: 0.36, doors: 2, tumble: 0.33, rim: 'super10', feat: ['superFront', 'sideIntake', 'roofScoop', 'louvers', 'wing', 'diffuser', 'centerExhaust', 'blackPillars'], lamp: { th: 0.1, tx0: 0.42, bar: 0 } }, tyre: 0.32,
  },
  // היפר־קאר חשמלית: גוף טיפה, להב כהה בצד, פס אור לכל הרוחב מלפנים ומאחור; ארבעה מנועים
  hyperev: {
    q: 'VH-LX-10', name: 'היפר־קאר חשמלית "ברק"', cat: 'sport', kind: 'car', seats: 2, mass: 2100, power: 900, vmax: 100, drive: 'awd', mu: 1.46, gears: 1, ev: true, colors: ['#1D3F8F', '#DDE2E6', '#14181C', '#1F8A70', '#B4552A'],
    d: { L: 4.75, W: 2.03, H: 1.2, wb: 2.745, of: 1.0, hood: 1.12, ws: 1.12, roof: 0.62, rw: 1.35, trunk: 0.54, nose: 0.55, belt: 0.83, tail: 0.93, gc: 0.105, wd: 0.71 },
    ds: { zf: 0.22, pf: 2.0, zr: 0.2, pr: 2.0, fl: 2.0, side: 'muscle', hl: 'line', gr: 'none', tl: 'line', doors: 2, tumble: 0.3, rim: 'aero', feat: ['blade', 'roofBlack', 'glassRoof', 'diffuser', 'lightLine', 'lip'], lamp: { ht: 0.53, hh: 0.055, tx0: 0.12, th: 0.045, bar: 1 } }, tyre: 0.32,
  },
});
