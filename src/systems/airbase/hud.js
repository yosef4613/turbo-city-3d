// לוח קטן לפעילויות של הבסיס: כותרת, שעון, התקדמות. וגם הכוונת של הטנק. אלמנטים רגילים מעל הציור.
const css = `.abh{position:absolute;top:84px;left:50%;transform:translateX(-50%);min-width:230px;padding:10px 20px 11px;border-radius:14px;background:rgba(18,24,16,.84);color:#f4efdd;text-align:center;direction:rtl;font-family:Rubik,Heebo,'Segoe UI',Arial,sans-serif;border:1px solid rgba(227,192,106,.5);box-shadow:0 6px 22px rgba(0,0,0,.35);opacity:0;transition:opacity .2s;pointer-events:none;z-index:6}.abh.on{opacity:1}.abh b{display:block;font-size:14px;font-weight:700;opacity:.86}.abh i{display:block;font-style:normal;font-size:31px;font-weight:800;line-height:1.12;font-variant-numeric:tabular-nums}.abh span{font-size:14px;opacity:.9}
.abx{position:absolute;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;pointer-events:none;opacity:0;z-index:5}.abx.on{opacity:1}.abx:before{content:'';position:absolute;inset:7px;border:2px solid rgba(255,240,190,.95);border-radius:50%;box-shadow:0 0 3px #000}.abx:after{content:'';position:absolute;left:20px;top:20px;width:4px;height:4px;border-radius:50%;background:#ffdf7a;box-shadow:0 0 3px #000}.abx.wait:before{border-color:rgba(255,120,90,.9)}`;
export function createHud() {
  let box = null, t1, t2, t3, cross = null, last = '', on = false, cOn = false; const host = () => document.querySelector('.tcui') || document.body;
  function build() { const h = host(), s = document.createElement('style'); s.textContent = css; document.head.append(s); box = document.createElement('div'); box.className = 'abh'; t1 = document.createElement('b'); t2 = document.createElement('i'); t3 = document.createElement('span'); box.append(t1, t2, t3); cross = document.createElement('div'); cross.className = 'abx'; h.append(box, cross); }
  return {
    show(a, b, c) { if (typeof document === 'undefined') return; if (!box) build(); const k = a + '|' + b + '|' + c; if (k !== last) { last = k; t1.textContent = a; t2.textContent = b; t3.textContent = c; } if (!on) { on = true; box.classList.add('on'); } },
    hide() { if (on) { on = false; box.classList.remove('on'); } },
    cross(x, y, wait) { if (typeof document === 'undefined') return; if (x == null) { if (cOn) { cOn = false; cross.classList.remove('on'); } return; } if (!box) build(); if (!cOn) { cOn = true; cross.classList.add('on'); } cross.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; cross.classList.toggle('wait', !!wait); },
    dispose() { if (box) { box.remove(); cross.remove(); } },
  };
}
export const clockOf = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor((s * 10) % 10)}`;
