// הטרמינל — מסך המעבר הקצר בכניסה וביציאה: רקע כחול לילה, שם נמל התעופה, מטוס קטן שחוצה פס התקדמות.
// DOM בלבד (בלי תמונות), מעל הקנבס. showOverlay(title, sub, ms?, opts?) → { progress(0..1), close(delay) }
// opts (משותף לקניון): row — המילים בשורה התחתונה, icon — הסמל שחוצה את הפס, bg — רקע
const CSS = `
.tc-term-ov{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;
  background:radial-gradient(ellipse at 50% 40%,#16405a 0%,#0b2233 55%,#061521 100%);color:#f3f7fa;direction:rtl;
  font-family:"Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif;opacity:0;transition:opacity .28s ease;pointer-events:none}
.tc-term-ov.on{opacity:1}
.tc-term-ov .t{font-size:44px;font-weight:800;letter-spacing:.5px;text-shadow:0 2px 18px rgba(0,0,0,.4)}
.tc-term-ov .s{font-size:20px;color:#d4b376;font-weight:600}
.tc-term-ov .bar{position:relative;width:min(520px,80vw);height:6px;border-radius:3px;background:rgba(255,255,255,.14);margin-top:18px}
.tc-term-ov .fill{position:absolute;inset:0 0 0 auto;width:0;border-radius:3px;background:linear-gradient(270deg,#f2c230,#ffe08a);transition:width .25s ease}
.tc-term-ov .pl{position:absolute;top:-17px;right:0;font-size:26px;transform:scaleX(-1);transition:right .25s ease}
.tc-term-ov .row{display:flex;gap:26px;font-size:15px;color:#9fc3dd;margin-top:6px}
`;
let styled = false;
export function showOverlay(title, sub, start = 0.1, opts = {}) {
  if (typeof document === 'undefined') return { progress() {}, close() {} };
  if (!styled) { const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); styled = true; }
  const el = document.createElement('div');
  el.className = 'tc-term-ov';
  el.dataset.terminalOverlay = '1';
  const row = opts.row || ["צ'ק-אין", 'בידוק', 'דיוטי פרי', 'שערים 1–8'];
  el.innerHTML = `<div class="t"></div><div class="s"></div><div class="bar"><div class="fill"></div><div class="pl"></div></div><div class="row"></div>`;
  el.querySelector('.pl').textContent = opts.icon || '✈';
  if (opts.bg) el.style.background = opts.bg;
  const rowEl = el.querySelector('.row');
  row.forEach((w, i) => { if (i) { const d = document.createElement('span'); d.textContent = '·'; rowEl.appendChild(d); } const s = document.createElement('span'); s.textContent = w; rowEl.appendChild(s); });
  el.querySelector('.t').textContent = title;
  el.querySelector('.s').textContent = sub;
  document.body.appendChild(el);
  const fill = el.querySelector('.fill'), pl = el.querySelector('.pl');
  const set = (v) => { const p = Math.max(0, Math.min(1, v)) * 100; fill.style.width = p + '%'; pl.style.right = `calc(${p}% - 14px)`; };
  set(start);
  requestAnimationFrame(() => el.classList.add('on'));
  el.classList.add('on');
  let closed = false;
  return {
    progress: set,
    close(delay = 0) {
      if (closed) return; closed = true;
      set(1);
      setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.remove(), 320); }, Math.max(0, delay));
    },
  };
}
