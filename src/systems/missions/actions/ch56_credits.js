// כתוביות הסיום של המשחק — רכיב עצמאי: שכבת DOM מעל העיר, בלי תלות בבמה מסוימת.
//   const c = playCredits(E, { onDone });     // E — עזרי המנוע (engine.js)
//   c.skip() — דילוג · c.close() — סגירה מיידית בלי onDone (יציאה מהשלב, טעינה) · c.done · c.tick() — רשות: מתוך tick של במה
// ההתקדמות לפי שעון הסימולציה (E.clock), ונבדקת בכל צעד/פריים של המשחק — לא לפי טיימר של הדפדפן
// F / Esc / Enter / רווח / לחיצה — דילוג. הזמן לפי שעון המשחק (השהיה עוצרת), ולא יותר מ-LIMIT שניות. מי שקורא חייב close() ביציאה מהשלב.
// בלי שמות של אנשים אמיתיים, חברות או כלים: רק הדמויות של הסיפור.
import { addFx, removeFx } from '../jobs/fx.js';
const CSS = `
.tc-credits{position:fixed;inset:0;z-index:60;direction:rtl;overflow:hidden;color:#fff;font-family:var(--tc-font);opacity:0;transition:opacity .9s ease;cursor:pointer;
 background:linear-gradient(to left,rgba(4,9,22,.86) 0%,rgba(4,9,22,.72) 38%,rgba(4,9,22,.12) 72%,rgba(4,9,22,0) 100%)}
.tc-credits.on{opacity:1}
.tc-credits .roll{position:absolute;top:0;right:0;width:min(46vw,640px);padding:0 5vw 0 0;box-sizing:border-box;text-align:right;will-change:transform;transform:translateY(100vh)}
.tc-credits h1{margin:0;font-size:clamp(34px,6vw,84px);font-weight:900;line-height:1;color:#ffd66b;text-shadow:0 0 40px rgba(255,205,90,.45)}
.tc-credits h2{margin:.35em 0 0;font-size:clamp(15px,2vw,27px);font-weight:500;color:#dfe8f6}
.tc-credits h3{margin:15vh 0 3.2vh;font-size:clamp(14px,1.5vw,20px);font-weight:700;color:#ffd66b;display:flex;align-items:center;gap:.8em}
.tc-credits h3::after{content:'';flex:1;height:1px;background:linear-gradient(to left,rgba(255,214,107,.7),rgba(255,214,107,0))}
.tc-credits .p{display:flex;align-items:baseline;gap:.9em;margin:0 0 2.1vh}
.tc-credits .p i{flex:none;width:.5em;height:.5em;border-radius:50%;background:var(--c);box-shadow:0 0 14px var(--c);align-self:center}
.tc-credits .p b{flex:none;font-size:clamp(18px,2.2vw,30px);font-weight:800;min-width:5.4em}
.tc-credits .p span{font-size:clamp(13px,1.35vw,18px);line-height:1.35;color:#c3cfe2}
.tc-credits .t{margin:0 0 1.6vh;font-size:clamp(16px,1.9vw,26px);line-height:1.55;font-weight:500}
.tc-credits .end{margin-top:40vh}
.tc-credits .end b{display:block;font-size:clamp(30px,5vw,68px);font-weight:900;color:#fff;text-shadow:0 0 36px rgba(255,205,90,.5)}
.tc-credits .key{position:absolute;left:28px;bottom:22px;font-size:14px;color:rgba(255,255,255,.7);text-shadow:0 1px 4px #000}
.tc-credits .key kbd{font:700 13px var(--tc-font-num);border:1px solid rgba(255,255,255,.5);border-radius:5px;padding:2px 8px;margin-inline-end:6px}
@media (max-width:820px){.tc-credits{background:rgba(4,9,22,.72)}.tc-credits .roll{width:100%;padding:0 6vw}}`;
const CAST = [
  ['הצוות', [['יוסף יהודה', 'הנהג הכי טוב בעיר, ומי שהקים את הצוות', '#2f7fe0'], ['ריבי', 'מנהלת המשימות', '#a97bea'], ['שבתאי', 'המהנדס. חישב הכול', '#2bb3a3'], ['שוקי', 'נהג המירוצים מהטיילת', '#ff6a55'], ['שמואל', 'הליצן הרפואי, ואף אדום בכיס', '#ff5a7a'], ['יוני', 'השוליה ששואל שאלות', '#6cc04a'], ['חני', 'המוקד', '#e0609f'], ['זאב', 'המוסך, הסיפורים והלב', '#c78d50']]],
  ['העיר', [['מרדכי', 'קול טורבו, והמקהלה', '#f2a33a'], ['אסתי', 'מהשטח', '#f2c12e'], ['מנשה', 'שומר האגדה', '#9db0be'], ['קפטן נחום', 'המרינה', '#3aa0c4'], ['יעקב', 'הנמל', '#e08a35'], ['מלכי', 'פרחים, ועוגה ביד', '#35b56a'], ['רס"ר אלון', 'משטרת טורבו סיטי', '#6f8fd8'], ['ראש העיר', 'בלי נאום, הפעם', '#d9b14a'], ['גדעון ברק', 'הפסיד בהגינות', '#a7b0c0']]],
];
const HOLD = 4.5; // שניות שהשורה האחרונה עומדת במקום
const LIMIT = 120; // שניות משחק — השכבה לא נשארת לעולם
const PX_VH = 0.098; // מהירות הגלילה: גבהי מסך לשנייה
let open = null;

export function playCredits(E, { onDone } = {}) {
  if (open) open.close();
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const root = el('div', 'tc-credits'), style = el('style', '', CSS), roll = el('div', 'roll');
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'כתוביות הסיום');
  roll.append(el('h1', '', 'טורבו סיטי'), el('h2', '', 'צוות טורבו וסוד המגדלור'));
  for (const [title, list] of CAST) {
    roll.append(el('h3', '', title));
    for (const [name, role, color] of list) { const p = el('div', 'p'), dot = el('i'); dot.style.setProperty('--c', color); p.append(dot, el('b', '', name), el('span', '', role)); roll.append(p); }
  }
  roll.append(el('h3', '', 'ואתה'), el('p', 't', 'נהגת בלילה, בגשם ובגלים. הבאת כל חבילה, כל מטופל וכל רמז.'), el('p', 't', 'תודה ששיחקת.'));
  const end = el('div', 'end'); end.append(el('b', '', 'העיר ממשיכה.')); roll.append(end);
  const key = el('div', 'key'); key.append(el('kbd', '', 'F'), document.createTextNode('דילוג'));
  root.append(style, roll, key);
  document.body.append(root);
  const cine = (on) => { try { const U = E.api('ui'); if (U.cine) U.cine(on); } catch { /* */ } }; // לוח המחוונים יורד, המשחק ממשיך לרוץ
  cine(true);

  const clock = () => (E && E.clock ? E.clock() : performance.now() / 1000);
  const t0 = clock(), r0 = performance.now();
  let raf = 0, timer = 0, held = !!(E && E.actionDown && E.actionDown()), out = 0;
  const h = {
    done: false,
    skip() { finish(); },
    close() { h.done = true; clean(); },
  };
  open = h;
  function clean() {
    cancelAnimationFrame(raf); clearInterval(timer); clearTimeout(out); removeFx(fx);
    window.removeEventListener('keydown', onKey, true);
    root.remove(); cine(false);
    if (open === h) open = null;
  }
  // סיום: onDone מיד (הבמה ממשיכה), והשכבה נמוגה ונמחקת
  function finish() {
    if (h.done) return;
    h.done = true;
    clearInterval(timer); removeFx(fx); // לוח המחוונים חוזר רק ב-clean: לא מופיע לרגע מעל צילום העיר
    window.removeEventListener('keydown', onKey, true);
    root.classList.remove('on'); root.style.pointerEvents = 'none';
    out = setTimeout(clean, 1000);
    if (onDone) onDone();
  }
  function onKey(e) {
    if (e.code !== 'KeyF' && e.code !== 'Escape' && e.code !== 'Enter' && e.code !== 'Space') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat && performance.now() - r0 > 500) finish();
  }
  // הגלילה נעצרת כשהשורה האחרונה במרכז המסך; מחזיר כמה שניות היא כבר עומדת שם (שלילי — עוד לא)
  const place = () => {
    const vh = window.innerHeight || 720, t = clock() - t0;
    const stop = (vh * 0.62 + end.offsetTop - vh * 0.42) / (PX_VH * vh);
    roll.style.transform = `translate3d(0,${(vh * 0.62 - Math.min(t, stop) * PX_VH * vh).toFixed(1)}px,0)`;
    return t - stop;
  };
  // סוף הגלילה ומקש הדילוג: בכל פריים של המשחק (frameJobs), בכל צעד של הבמה שקוראת ל-tick, וטיימר גיבוי כשאין אף אחד מהם
  function advance() {
    if (h.done) return;
    const now = !!(E && E.actionDown && E.actionDown());
    if (now && !held && clock() - t0 > 0.5) return finish();
    held = now;
    if (place() > HOLD || clock() - t0 > LIMIT) finish();
  }
  h.tick = advance;
  const fx = addFx({ frame: advance });
  timer = setInterval(advance, 250);
  const tick = () => { if (h.done) return; place(); raf = requestAnimationFrame(tick); };
  window.addEventListener('keydown', onKey, true);
  root.addEventListener('pointerdown', () => { if (performance.now() - r0 > 500) finish(); });
  place(); raf = requestAnimationFrame(tick);
  requestAnimationFrame(() => root.classList.add('on'));
  return h;
}
