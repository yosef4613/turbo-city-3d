// מסך המעבר המשותף לכל הכניסות והיציאות (r4-stall-doors; במקום overlay.js של הטרמינל והעותק של המוסך).
// שום דבר כאן לא תלוי בחוט הראשי בזמן שהמסך פתוח: ההנפשות (הברק על הפס, הנקודות, האייקון) הן CSS של transform/opacity
// בלבד — הדפדפן מריץ אותן בחוט הציור שלו, אז הן חלקות גם כשהמשחק בונה. ההתקדמות — transform עם transition.
// ‏engine.covered: כשהמסך אטום לגמרי, render לא מצייר את העולם מאחוריו והסימולציה בצעד אחד לפריים — כל הזמן הולך לבנייה.
// showOverlay(title, sub, start?, opts?) → { progress(0..1), note(text), uncover(), close(delay), shown }
//   shown — הבטחה: המסך אטום, אפשר להחליף מקום בלי שיראו. opts.quick — המקום כבר מוכן: מעבר של ~0.3 שנ' בלי טקסט ובלי פס
//   opts: row — המילים בשורה התחתונה, icon — הסמל שחוצה את הפס, bg — רקע, engine — ctx.engine (בלי — בלי covered)
const CSS = `
.tc-term-ov{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;
  background:radial-gradient(ellipse at 50% 40%,#16405a 0%,#0b2233 55%,#061521 100%);color:#f3f7fa;direction:rtl;
  font-family:"Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif;opacity:0;transition:opacity .24s ease;pointer-events:none;will-change:opacity}
.tc-term-ov.on{opacity:1}
.tc-term-ov.q{transition-duration:.1s}
.tc-term-ov.q>*{visibility:hidden}
.tc-term-ov .t{font-size:44px;font-weight:800;letter-spacing:.5px;text-shadow:0 2px 18px rgba(0,0,0,.4)}
.tc-term-ov .s{font-size:20px;color:#d4b376;font-weight:600}
.tc-term-ov .bar{position:relative;width:min(520px,80vw);height:6px;margin-top:18px}
.tc-term-ov .trk{position:absolute;inset:0;border-radius:3px;background:rgba(255,255,255,.14);overflow:hidden}
.tc-term-ov .fill{position:absolute;inset:0;border-radius:3px;background:linear-gradient(270deg,#f2c230,#ffe08a);transform-origin:100% 50%;transform:scaleX(0);transition:transform .45s cubic-bezier(.2,.7,.3,1);will-change:transform}
.tc-term-ov .shine{position:absolute;inset:0 auto 0 0;width:30%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);animation:tcOvShine 1.25s linear infinite;will-change:transform}
.tc-term-ov .plw{position:absolute;inset:0;transform:translateX(0);transition:transform .45s cubic-bezier(.2,.7,.3,1);will-change:transform}
.tc-term-ov .pl{position:absolute;top:-19px;right:-14px;font-size:26px;animation:tcOvBob .9s ease-in-out infinite alternate;will-change:transform}
.tc-term-ov .row{display:flex;gap:26px;font-size:15px;color:#9fc3dd;margin-top:6px}
@keyframes tcOvShine{from{transform:translateX(340%)}to{transform:translateX(-110%)}}
@keyframes tcOvBob{from{transform:scaleX(-1) translateY(1.5px)}to{transform:scaleX(-1) translateY(-2.5px)}}
`;
let styled = false;
let covers = 0; // כמה מסכים אטומים פתוחים עכשיו (כניסה מיד אחרי יציאה — שניים לרגע)
export function showOverlay(title, sub, start = 0.1, opts = {}) {
  if (typeof document === 'undefined') return { progress() {}, note() {}, uncover() {}, close() {}, shown: Promise.resolve() };
  if (!styled) { const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); styled = true; }
  const el = document.createElement('div');
  const quick = !!opts.quick;
  el.className = quick ? 'tc-term-ov q' : 'tc-term-ov';
  el.dataset.terminalOverlay = '1';
  el.dataset.interiorOverlay = '1';
  const row = opts.row || ["צ'ק-אין", 'בידוק', 'דיוטי פרי', 'שערים 1–8'];
  el.innerHTML = '<div class="t"></div><div class="s"></div><div class="bar"><div class="trk"><div class="fill"></div><div class="shine"></div></div><div class="plw"><div class="pl"></div></div></div><div class="row"></div>';
  el.querySelector('.pl').textContent = opts.icon || '✈';
  if (opts.bg) el.style.background = opts.bg;
  const rowEl = el.querySelector('.row');
  row.forEach((w, i) => { if (i) { const d = document.createElement('span'); d.textContent = '·'; rowEl.appendChild(d); } const s = document.createElement('span'); s.textContent = w; rowEl.appendChild(s); });
  const subEl = el.querySelector('.s');
  el.querySelector('.t').textContent = title;
  subEl.textContent = sub;
  document.body.appendChild(el);
  const fill = el.querySelector('.fill'), pl = el.querySelector('.plw');
  let shown = 0;
  const set = (v) => { const p = Math.max(shown, Math.min(1, v || 0)); shown = p; fill.style.transform = `scaleX(${p.toFixed(3)})`; pl.style.transform = `translateX(${(-p * 100).toFixed(1)}%)`; };
  set(start);
  void el.offsetWidth; // כדי שהדהייה תתחיל מ-0 גם בלי לחכות לפריים
  el.classList.add('on');
  const eng = opts.engine || null;
  let covered = false, closed = false;
  // מיד, ולא אחרי הדהייה: העולם עומד על הפריים האחרון (הקנבס נשאר כמו שהוא) בזמן ש-0.24 השניות של הדהייה עוברות. קודם הוא המשיך
  // לרוץ ולצייר עד שהטיימר הגיע — ובמחשב איטי, עם הבנייה במקביל, זה נמשך יותר משנייה
  if (eng) { covered = true; covers++; eng.covered = true; }
  const uncover = () => { if (covered) { covered = false; covers--; if (eng) eng.covered = covers > 0; } };
  return {
    shown: new Promise((r) => setTimeout(r, quick ? 105 : 250)),
    progress: set,
    note(t) { subEl.textContent = t; },
    // לפני הפריים הראשון של המקום החדש: מציירים שוב (המסך עוד סוגר)
    uncover,
    close(delay = 0) {
      if (closed) return; closed = true;
      set(1); uncover();
      setTimeout(() => { if (quick) el.style.transitionDuration = '.18s'; el.classList.remove('on'); setTimeout(() => el.remove(), 300); }, quick ? 0 : Math.max(0, delay));
    },
  };
}
