// מרכז הרישוי — מה שרואים על המסך: טופס הבחינה (ציון, תרגילים, הוראה חיה, כוס המים), כרטיס התוצאה, וחגיגת "רישיון חדש".
// DOM קטן משלנו (כמו המונה של המונית). מתעדכן רק כשערך משתנה.
const CSS = `
.tc-lic{position:fixed;left:14px;top:114px;z-index:40;direction:rtl;width:226px;box-sizing:border-box;border-radius:14px;overflow:hidden;pointer-events:none;color:#1c2733;
 background:linear-gradient(#fbfaf4,#f1eee2);box-shadow:0 8px 26px rgba(0,0,0,.42);font:500 13px/1.35 var(--tc-font,"Rubik","Assistant","Arial Hebrew",Arial,sans-serif)}
.tc-lic .hd{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 11px;color:#fff;background:linear-gradient(100deg,#174a86,#2a74c4);border-bottom:3px solid #f5b700}
.tc-lic .hd b{font-size:13.5px}.tc-lic .hd small{display:block;font-size:10.5px;opacity:.85;font-weight:500}
.tc-lic .sc{direction:ltr;min-width:46px;text-align:center;font:800 24px/1 var(--tc-font-num,"Rubik",Arial,sans-serif);background:#fff;color:#1c7a45;border-radius:9px;padding:5px 6px}
.tc-lic .sc.mid{color:#b57700}.tc-lic .sc.low{color:#c8202a}.tc-lic .sc.hit{animation:tcLicHit .5s}
@keyframes tcLicHit{0%{transform:scale(1)}30%{transform:scale(1.28)}100%{transform:scale(1)}}
.tc-lic ol{list-style:none;margin:0;padding:6px 11px 4px}
.tc-lic li{display:flex;align-items:center;gap:7px;padding:2.5px 0;color:#7b8590;font-size:12.5px}
.tc-lic li i{flex:none;width:17px;height:17px;border-radius:50%;border:1.6px solid #b9c0c6;box-sizing:border-box;display:grid;place-items:center;font:700 11px/1 Arial;font-style:normal;color:#7b8590}
.tc-lic li.on{color:#14202c;font-weight:700}.tc-lic li.on i{background:#f5b700;border-color:#f5b700;color:#14202c}
.tc-lic li.ok i{background:#1c9a55;border-color:#1c9a55;color:#fff}.tc-lic li.ok{color:#2b3a47}.tc-lic li u{margin-inline-start:auto;text-decoration:none;color:#c8202a;font-weight:700;direction:ltr;font-size:12px}
.tc-lic .lv{border-top:1px dashed #c8c4b4;padding:6px 11px 8px;font-size:12.5px;min-height:17px;font-weight:600;color:#174a86}
.tc-lic .lv.bad{color:#c8202a}.tc-lic .lv.good{color:#1c8a4b}
.tc-lic .cup{display:none;align-items:center;gap:8px;padding:0 11px 8px;font-size:12px;font-weight:600}.tc-lic .cup.on{display:flex}
.tc-lic .gl{position:relative;width:20px;height:25px;border:2px solid #6f8ea6;border-top:0;border-radius:0 0 5px 5px;overflow:hidden;background:#fff}
.tc-lic .gl span{position:absolute;left:-6px;right:-6px;bottom:0;background:linear-gradient(#7cc8f2,#3f9bd8);transform-origin:50% 0}
.tc-lic .no{padding:0 11px 8px;font-size:12px;color:#c8202a;font-weight:600;min-height:0}.tc-lic .no:empty{display:none}
.tc-licr{position:fixed;left:50%;top:17%;transform:translate(-50%,-14px);z-index:60;direction:rtl;width:min(400px,86vw);opacity:0;transition:opacity .35s,transform .35s;pointer-events:none;color:#15222e;
 background:linear-gradient(#fdfcf6,#efecdf);border-radius:18px;box-shadow:0 18px 60px rgba(0,0,0,.5);overflow:hidden;font:500 15px/1.4 var(--tc-font,"Rubik","Assistant","Arial Hebrew",Arial,sans-serif)}
.tc-licr.on{opacity:1;transform:translate(-50%,0)}.tc-licr .t{padding:11px 18px;color:#fff;background:linear-gradient(100deg,#174a86,#2a74c4);border-bottom:4px solid #f5b700;font-weight:800;font-size:17px;display:flex;justify-content:space-between}
.tc-licr .b{padding:13px 18px 15px;position:relative}.tc-licr .big{font:800 46px/1 var(--tc-font-num,"Rubik",Arial);direction:ltr;text-align:right}
.tc-licr .stamp{position:absolute;left:20px;top:14px;border:4px solid currentColor;border-radius:10px;padding:4px 13px;font-weight:900;font-size:27px;transform:rotate(-11deg);color:#1c8a4b}
.tc-licr.on .stamp{animation:tcLicStamp .5s .25s both}.tc-licr.no .stamp{color:#c8202a}
@keyframes tcLicStamp{0%{opacity:0;transform:rotate(-11deg) scale(2.4)}70%{opacity:1;transform:rotate(-11deg) scale(.94)}100%{opacity:1;transform:rotate(-11deg) scale(1)}}
.tc-licr .r{display:flex;justify-content:space-between;font-size:14px;padding:4px 0;border-bottom:1px solid rgba(0,0,0,.08)}.tc-licr .r b{direction:ltr}.tc-licr .f{margin-top:8px;font-size:13.5px;font-weight:600;color:#174a86}
.tc-licc{position:fixed;inset:0;z-index:61;pointer-events:none;overflow:hidden;direction:rtl;font-family:var(--tc-font,"Rubik","Assistant","Arial Hebrew",Arial,sans-serif)}
.tc-licc .cd{position:absolute;left:50%;top:22%;width:min(380px,84vw);transform:translate(-50%,0);border-radius:17px;color:#14202c;background:linear-gradient(120deg,#dff0fb,#fff7dc 60%,#fbe7ae);box-shadow:0 20px 70px rgba(0,0,0,.55);animation:tcLicCard .7s cubic-bezier(.2,1.3,.4,1) both;padding:0 0 13px;overflow:hidden}
@keyframes tcLicCard{0%{opacity:0;transform:translate(-50%,40px) rotate(-6deg) scale(.6)}100%{opacity:1;transform:translate(-50%,0) rotate(-1.5deg) scale(1)}}
.tc-licc .cd .t{background:#174a86;color:#ffe49a;font-weight:800;padding:8px 16px;font-size:15px;display:flex;justify-content:space-between}.tc-licc .cd h3{margin:11px 16px 0;font-size:29px;line-height:1.1}.tc-licc .cd p{margin:5px 16px 0;font-size:15px;font-weight:600;color:#2c4256}
.tc-licc s{position:absolute;top:-20px;width:9px;height:15px;border-radius:2px;animation:tcLicFall linear both}
@keyframes tcLicFall{to{transform:translateY(108vh) rotate(720deg)}}
.tc-licc.off{opacity:0;transition:opacity .6s}
@media (max-width:640px){.tc-lic{left:8px;top:92px;width:190px}}`;
function css() { if (document.getElementById('tc-lic-css')) return; const s = document.createElement('style'); s.id = 'tc-lic-css'; s.textContent = CSS; document.head.appendChild(s); }
const esc = (t) => String(t).replace(/[<&]/g, (c) => (c === '<' ? '&lt;' : '&amp;'));

export function createSheet(title, code, names) {
  if (typeof document === 'undefined' || !document.body) return null;
  css();
  const el = document.createElement('div'); el.className = 'tc-lic';
  el.innerHTML = `<div class="hd"><div><b>${esc(title)}</b><small>טופס בחינה · ${esc(code)}</small></div><div class="sc">100</div></div><ol>${names.map((n, i) => `<li><i>${i + 1}</i><span>${esc(n)}</span><u></u></li>`).join('')}</ol><div class="lv"></div><div class="cup"><div class="gl"><span></span></div><em style="font-style:normal"></em></div><div class="no"></div>`;
  document.body.appendChild(el);
  const q = (s) => el.querySelector(s), sc = q('.sc'), li = [...el.querySelectorAll('li')], lv = q('.lv'), cup = q('.cup'), water = q('.gl span'), cupT = q('.cup em'), no = q('.no'), L = {};
  const put = (k, v, f) => { if (L[k] !== v) { L[k] = v; f(v); } };
  return {
    el,
    set(o) {
      const s = Math.max(0, Math.round(o.score));
      put('s', s, () => { sc.textContent = s; sc.className = 'sc' + (s < 70 ? ' low' : s < 85 ? ' mid' : ''); if (L.first) { void sc.offsetWidth; sc.classList.add('hit'); } L.first = 1; });
      for (let i = 0; i < li.length; i++) put('l' + i, i < o.i ? 'ok|' + (o.lost[i] || 0) : i === o.i ? 'on|' + (o.lost[i] || 0) : '', (v) => { const [c, n] = v.split('|'); li[i].className = c || ''; li[i].querySelector('i').textContent = c === 'ok' ? '✓' : i + 1; li[i].querySelector('u').textContent = +n ? '−' + n : ''; });
      put('v', (o.tone || '') + '|' + (o.live || ''), () => { lv.textContent = o.live || ''; lv.className = 'lv ' + (o.tone || ''); });
      put('c', o.cup == null ? '' : Math.round(o.cup), (v) => { cup.classList.toggle('on', v !== ''); if (v !== '') { water.style.height = v * 0.82 + '%'; cupT.textContent = `מים בכוס: ${v}%`; } });
      if (o.cup != null) put('t', Math.round((o.tilt || 0) * 10), (v) => { water.style.transform = `rotate(${v * 1.6}deg)`; });
      put('n', o.note || '', (v) => { no.textContent = v; });
    },
    remove() { el.remove(); },
  };
}

let card = null, cardT = 0;
export function resultCard(o) {
  if (typeof document === 'undefined' || !document.body) return;
  css(); clearTimeout(cardT); if (card) card.remove();
  const el = card = document.createElement('div'); el.className = 'tc-licr' + (o.pass ? '' : ' no'); el.setAttribute('role', 'status');
  el.innerHTML = `<div class="t"><span>${esc(o.title)}</span><span>${esc(o.code)}</span></div><div class="b"><div class="stamp">${o.pass ? 'עבר!' : 'לא עבר'}</div><div class="big">${o.score}</div>${o.rows.map((r) => `<div class="r"><span>${esc(r[0])}</span><b>${esc(r[1])}</b></div>`).join('')}<div class="f">${esc(o.foot || '')}</div></div>`;
  document.body.appendChild(el); void el.offsetWidth; el.classList.add('on');
  cardT = setTimeout(() => { el.classList.remove('on'); setTimeout(() => { el.remove(); if (card === el) card = null; }, 450); }, o.ms || 6500);
}
export function closeCard() { clearTimeout(cardT); if (card) { card.remove(); card = null; } }

// "רישיון חדש!" — לכל רישיון, גם מהמרינה ומשדה התעופה
export function celebrate(info, delay = 0) {
  if (typeof document === 'undefined' || !document.body) return;
  css();
  setTimeout(() => {
    const el = document.createElement('div'); el.className = 'tc-licc';
    const C = ['#f5b700', '#2a74c4', '#1c9a55', '#ffffff', '#e8402a'];
    let h = ''; for (let i = 0; i < 34; i++) h += `<s style="left:${(i * 37) % 100}%;background:${C[i % 5]};animation-duration:${(2.2 + ((i * 13) % 17) / 10).toFixed(1)}s;animation-delay:${((i * 7) % 12) / 10}s"></s>`;
    el.innerHTML = h + `<div class="cd"><div class="t"><span>רישיון חדש!</span><span>${esc(info.code || '')}</span></div><h3>${esc(info.name || '')}</h3><p>${esc(info.text || '')}</p></div>`;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('off'), 4600); setTimeout(() => el.remove(), 5300);
  }, delay);
}
