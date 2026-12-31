// חדר העבודה (r9-myhome): המחשב שעל השולחן. כל העסקים, הקופות, ההכנסות של השבוע והמפה במסך אחד, ומנהלים משם:
// גובים (מהבית — בלי עמלה), משדרגים, קונים עסק חדש ומסמנים נסיעה. גם המסך שרואים מהחדר מראה את אותם נתונים.
import * as THREE from 'three';
import './office.css';

const YAW = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 }, h = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids.flat()) if (k != null && k !== '') e.append(k); return e; };
const b0 = (q) => q.b && q.b.locked, mny = (n) => '₪' + Math.round(n || 0).toLocaleString('he-IL'), DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי'];

export function createOffice({ ctx, call, say, hint, sfx, hist, day }) {
  let I = null, W = null, env = null, screens = [], el = null, sel = 0, act = 0, armed = '', rows = [], cam = null, T = 0, fresh = 0, dirty = 0;
  // ---------- הנתונים ----------
  function data() {
    const H = call('economy', 'holdings') || { list: [], extra: [], rate: 0, waiting: 0, n: 0 }, mine = H.list.slice().sort((a, b) => b.till / (b.cap || 1) - a.till / (a.cap || 1) || b.income - a.income);
    const free = (call('economy', 'businesses', 'biz') || []).filter((b) => !b.owned), open1 = free.filter((b) => !b.locked), sale = (open1.length ? open1 : free).sort((a, b) => a.price - b.price), money = call('economy', 'money') || 0, can = sale.filter((b) => b.price <= money), offer = (can.length ? can.slice(-3).reverse() : sale.slice(0, 3));
    return { H, mine, offer, money, st: call('economy', 'standing') || {} };
  }
  const main = (b) => { const L = call('economy', 'branches', b.id) || []; return L.find((q) => q.mine) || null; };
  function build() { const D = data(); rows = [...(D.mine.length ? [{ all: 1, sum: D.H.list.reduce((a, b) => a + b.till, 0) }] : []), ...D.mine.map((b) => ({ b })), ...D.offer.map((b) => ({ b, sale: 1 }))]; return D; }
  function actions(r) {
    if (!r) return []; if (r.all) return [{ id: 'all', text: `לגבות הכול ${mny(r.sum)}`, no: r.sum < 1 ? 'כל הקופות ריקות' : '' }]; const b = r.b;
    if (r.sale) return [{ id: 'buy', text: armed === 'buy' + b.id ? 'בטוח? עוד פעם F' : `לקנות ${mny(b.price)}`, no: b.reason || '' }, { id: 'go', text: 'לראות במקום' }];
    const u = call('economy', 'nextUpgrade', b.id); return [{ id: 'take', text: `לגבות ${mny(b.till)}`, no: b.till < 1 ? 'הקופה עוד ריקה' : '' }, { id: 'up', text: u ? (armed === 'up' + b.id ? 'בטוח? עוד פעם F' : `לשדרג ${mny(u.price)}`) : 'ברמה הגבוהה', no: u ? u.reason || '' : 'כבר ברמה הגבוהה ביותר' }, { id: 'go', text: 'לנסוע לשם' }];
  }
  function run(r, a) {
    if (!r || !a) return; if (a.no) { sfx('error', 0.4); say(a.no, 'info', 2200); return; } const b = r.b;
    if ((a.id === 'buy' || a.id === 'up') && armed !== a.id + b.id) { armed = a.id + b.id; sfx('click', 0.4); paint(); return; } armed = '';
    if (a.id === 'all' || a.id === 'take') { let n = 0; for (const q of a.id === 'all' ? rows.filter((e) => e.b && !e.sale).map((e) => e.b) : [b]) { const m = main(q); n += call('economy', 'collect', q.id, m ? { at: m.bid } : { remote: true }) || 0; } sfx('cash', 0.6); say(`${mny(n)} נכנסו. מהבית, בלי עמלה`, 'home', 2600); ctx.emit('home:office', { act: 'collect', sum: n }); }
    else if (a.id === 'up') { if (call('economy', 'upgradeBusiness', b.id)) { sfx('level', 0.5); say(`${b.name} שודרג`, 'home', 2600); ctx.emit('home:office', { act: 'up', id: b.id }); } }
    else if (a.id === 'buy') { const q = call('economy', 'buy', b.id) || {}; if (q.ok) { sfx('cash', 0.6); say(`${b.name} שלך!`, 'home', 3000); ctx.emit('home:office', { act: 'buy', id: b.id }); } else say(q.reason || 'אי אפשר לקנות עכשיו', 'info', 2400); }
    else if (a.id === 'go') { call('ui', 'setGps', { x: b.x, z: b.z, kind: 'user', label: b.name }); say(`${b.name} מסומן במפה`, 'home', 2600); shut(); return; }
    build(); sel = Math.min(sel, rows.length - 1); act = Math.min(act, Math.max(0, actions(rows[sel]).length - 1)); paint(); dirty = 1;
  }

  // ---------- המפה: אותה מפה של המשחק, והעסקים עליה ----------
  function map(cv, w, hh, dpr, D, small = false) {
    const g = cv.getContext('2d'), all = [...D.mine, ...D.offer], on = rows[sel] && rows[sel].b, P = call('home', 'info'), home = P && P.door; let x0 = 0, x1 = 4000, z0 = 0, z1 = 4000; const L = all.map((b) => [b.x, b.z]); if (home) L.push([home.x, home.z]);
    if (L.length > 1) { x0 = Math.min(...L.map((q) => q[0])) - 330; x1 = Math.max(...L.map((q) => q[0])) + 330; z0 = Math.min(...L.map((q) => q[1])) - 330; z1 = Math.max(...L.map((q) => q[1])) + 330; } const s = Math.max(0.0625, Math.min(0.5, w / (x1 - x0), hh / (z1 - z0))), c = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, s, rot: 0, cx: w / 2, cy: hh / 2, w, h: hh };
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#a3c862'; g.fillRect(0, 0, w, hh); call('ui', 'paintMap', g, c, dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0); const at = (x, z) => [w / 2 + (x - c.x) * s, hh / 2 + (z - c.z) * s], k = small ? 0.62 : 1;
    const pin = (x, y, r, col, ring) => { g.beginPath(); g.arc(x, y, r + 3 * k, 0, 7); g.fillStyle = ring; g.fill(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = col; g.fill(); };
    if (home) { const [x, y] = at(home.x, home.z); pin(x, y, 12 * k, '#2f6fae', '#fff'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - 7 * k, y); g.lineTo(x, y - 7 * k); g.lineTo(x + 7 * k, y); g.lineTo(x + 5 * k, y); g.lineTo(x + 5 * k, y + 6 * k); g.lineTo(x - 5 * k, y + 6 * k); g.lineTo(x - 5 * k, y); g.fill(); }
    for (const b of all.slice().sort((p, q) => (p === on ? 1 : 0) - (q === on ? 1 : 0))) { const own = b.owned, [x, y] = at(b.x, b.z), hot = on && b.id === on.id; pin(x, y, (hot ? 13 : own ? 9 : 6) * k, own ? (b.till >= b.cap * 0.95 ? '#ffd24a' : '#63d99a') : '#dfe6ea', hot ? '#ffe08a' : 'rgba(8,18,26,.85)'); if (own) { g.fillStyle = '#10202a'; g.font = `800 ${(hot ? 15 : 11) * k}px Rubik, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('₪', x, y + 0.5); }
      if (hot && !small) { g.font = '700 16px Rubik, Assistant, Arial'; g.direction = 'rtl'; const t = b.name, tw = g.measureText(t).width + 22, X = Math.max(tw / 2 + 6, Math.min(w - tw / 2 - 6, x)), Y = y > 60 ? y - 34 : y + 34; g.fillStyle = 'rgba(8,18,26,.92)'; g.beginPath(); g.roundRect(X - tw / 2, Y - 15, tw, 30, 9); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, X, Y + 1); } }
  }
  const week = () => { const d = day(), out = []; for (let i = 6; i >= 0; i--) { const q = hist()[d - i] || [0, 0]; if (d - i > 0) out.push([d - i, q[0], q[1]]); } return out; };

  // ---------- המסך הגדול ----------
  function paint() {
    if (!el) return; const D = build(), r = rows[sel], A = actions(r), scr = h('div', 'scr'), kpi = (t, v, g) => h('div', 'kpi', h('span', '', t), h('b', g ? 'g' : '', v)), nx = D.st.next;
    const ofBar = nx ? Math.min(100, Math.round((100 * (D.st.owned - (D.st.from || 0))) / Math.max(1, nx.n - (D.st.from || 0)))) : 100, bar = h('u'); bar.style.width = ofBar + '%';
    scr.append(h('header', '', h('h2', '', 'המשרד שלי', h('small', '', D.st.title || (D.mine.length ? 'בעל עסק' : 'עוד בלי עסקים'))), kpi('הכנסה לשעה', mny(D.H.rate), 1), kpi('מחכה בקופות', mny(D.mine.reduce((a, b) => a + b.till, 0))), kpi('עסקים', String(D.H.n)), kpi('כסף', mny(D.money)), nx ? h('div', 'next', `עוד ${nx.n - D.st.owned} ואתה ״${nx.title}״, ומענק של ${mny(nx.bonus)}`, h('i', '', bar)) : null));
    const mp = h('div', 'map'), cv = document.createElement('canvas'); mp.append(cv); scr.append(mp); const list = h('div', 'list'), N = rows.length, vis = Math.max(4, Math.floor((Math.min(innerHeight * 0.9, 860) - 300) / 66)), a0 = Math.max(0, Math.min(sel - Math.floor(vis / 2), N - vis));
    if (!D.mine.length) list.append(h('div', 'sep', rows[0] && rows[0].b && rows[0].b.locked ? 'עוד אין לך עסקים. אלה הראשונים שייפתחו:' : 'עוד אין לך עסקים. אלה מתאימים להתחלה:'));
    rows.forEach((q, i) => { if (i < a0 || i >= a0 + vis) return; if (q.sale && D.mine.length && (i === a0 || !rows[i - 1].sale)) list.append(h('div', 'sep', b0(q) ? 'ייפתחו בהמשך' : 'למכירה עכשיו'));
      const b = q.b, dot = h('i'); dot.style.background = q.all ? '#ffe08a' : (b.colors && (b.colors.main || b.colors[0] || b.colors.accent)) || (q.sale ? '#7f98a3' : '#63d99a'); const e = q.all ? h('button', 'row', dot, h('span', '', h('b', '', 'כל הקופות'), h('small', '', 'מהמשרד גובים בלי עמלה')), h('em', '', mny(q.sum))) : h('button', 'row', dot, h('span', '', h('b', '', b.name), h('small', '', q.sale ? b.note || b.slogan || 'עסק למכירה' : `${mny(b.income)} לשעה · רמה ${b.level || 1}${b.total > 1 ? b.have === 1 ? ` · סניף אחד מתוך ${b.total}` : ` · ${b.have} סניפים מתוך ${b.total}` : ''}`), q.sale ? null : (() => { const u = h('u'); u.style.width = Math.min(100, (100 * b.till) / (b.cap || 1)) + '%'; return h('div', 'till' + (b.till >= b.cap * 0.95 ? ' full' : ''), u); })()), h('em', '', q.sale ? mny(b.price) : mny(b.till), h('small', '', q.sale ? `+${mny(b.income || b.base)} לשעה` : 'בקופה')));
      if (i === sel) e.classList.add('on'); e.onclick = () => { if (sel !== i) { sel = i; act = 0; armed = ''; sfx('click', 0.3); paint(); } }; list.append(e); }); scr.append(list);
    const Wk = week(), top = Math.max(1, ...Wk.map((q) => q[1] + q[2])), ch = h('div', 'chart', h('b', '', 'ההכנסות של השבוע', h('small', 'w', 'עבודה'), h('small', 'z', 'עסקים'))); for (const [d, wk, bz] of Wk) { const i = h('i'), sum = wk + bz; for (const [v, c] of [[wk, ''], [bz, 'b']]) { const u = h('u', c); u.style.height = Math.round((62 * v) / top) + 'px'; i.append(u); } ch.append(h('div', 'bar' + (d === day() ? ' now' : ''), sum ? mny(sum) : '', i, h('small', '', d === day() ? 'היום' : DAYS[(d - 1) % 5]))); } scr.append(ch);
    const why = A[act] && A[act].no, ac = h('div', 'act' + (A.length > 2 ? ' three' : ''), h('p', '', why || (r && r.sale ? r.b.slogan || r.b.note || '' : r && r.b ? `הרוויח לך עד היום ${mny(r.b.earned)}` : 'גבייה אחת, מכל העיר'))); A.forEach((q, i) => { const e = h('button', 'btn' + (i === act ? ' on' : '') + (q.no ? ' dis' : ''), i === act ? h('kbd', '', 'F') : '', q.text); e.onclick = () => { act = i; run(rows[sel], q); }; ac.append(e); }); scr.append(ac);
    scr.append(h('footer', '', ...[['▲▼', 'עסק'], ['◀▶', 'מה עושים'], ['F', 'לבצע'], ['E', 'לקום מהשולחן']].map(([k, t]) => h('span', '', h('kbd', '', k), t)))); el.replaceChildren(scr);
    const R = mp.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(R.width * dpr); cv.height = Math.round(R.height * dpr); map(cv, R.width, R.height, dpr, D);
  }
  function open(a) {
    const s = screens.filter((q) => q.f === a.f).sort((p, q) => Math.hypot(p.x - a.cx, p.z - a.cz) - Math.hypot(q.x - a.cx, q.z - a.cz))[0]; if (el) return true; T = 0; fresh = 2; sel = act = 0; armed = ''; cam = s || null; W.st.speed = 0; if (env.hide) env.hide(true); hint(null); sfx('uiClick', 0.4);
    el = h('div', 'hof tc-interactive'); el.style.display = 'none'; (ctx.el && ctx.el.hud ? ctx.el.hud : document.body).append(el); try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* */ } ctx.emit('home:office', { act: 'open' }); return true;
  }
  function shut() { if (!el) return; el.remove(); el = null; cam = null; if (env && env.hide) env.hide(false); call('render', 'setCameraOverride', null); }

  // ---------- המסך שעל השולחן ----------
  function clear() { for (const s of screens) { s.m.removeFromParent(); s.m.geometry.dispose(); s.m.material.dispose(); s.tex.dispose(); } screens = []; }
  function find() {
    clear(); I.plan.forEach((G, f) => { for (const it of G.items) { if (it.k !== 'desk') continue; const d = it.face === 'E' || it.face === 'W' ? it.x1 - it.x0 : it.y1 - it.y0, yaw = YAW[it.face], x = I.site.x0 + (it.x0 + it.x1) / 2, z = I.site.z0 + (it.y0 + it.y1) / 2, y = I.hb + f * I.fh + 0.012 + 1.035, o = -d / 2 + 0.1755, cv = document.createElement('canvas'); cv.width = 512; cv.height = 306; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.31), new THREE.MeshBasicMaterial({ map: tex })); m.name = 'home-screen'; m.material.fog = false; m.userData.shadow = false; m.position.set(x + Math.sin(yaw) * o, y, z + Math.cos(yaw) * o); m.rotation.y = yaw; env.group.add(m); screens.push({ m, tex, cv, f, x: m.position.x, y, z: m.position.z, yaw }); } }); dirty = 1;
  }
  function draw() { // מפה קטנה, הכנסה לשעה ועמודות השבוע
    dirty = 0; if (!screens.length) return; const D = build(), c0 = screens[0].cv, g = c0.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0c212d'; g.fillRect(0, 0, 512, 306); const mc = document.createElement('canvas'); mc.width = 290; mc.height = 214; map(mc, 290, 214, 1, D, true); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(mc, 12, 58); g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = '800 27px Rubik, Assistant, Arial'; g.fillText('המשרד שלי', 498, 31); g.fillStyle = '#ffe08a'; g.font = '800 32px Rubik, Arial'; g.fillText(mny(D.H.rate), 498, 84); g.fillStyle = '#9fc4d2'; g.font = '500 18px Rubik, Arial'; g.fillText('לשעה', 498, 112); g.fillStyle = '#63d99a'; g.font = '800 25px Rubik, Arial'; g.fillText(mny(D.mine.reduce((a, b) => a + b.till, 0)), 498, 148); g.fillStyle = '#9fc4d2'; g.font = '500 18px Rubik, Arial'; g.fillText('בקופות', 498, 174);
    const Wk = week(), top = Math.max(1, ...Wk.map((q) => q[1] + q[2])); Wk.forEach((q, i) => { const k = (76 * (q[1] + q[2])) / top, x = 498 - (i + 1) * 26; g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x, 196, 19, 76); g.fillStyle = '#62c8f4'; g.fillRect(x, 272 - k, 19, k); }); g.fillStyle = '#9fc4d2'; g.font = '500 16px Rubik, Arial'; g.fillText(D.H.n ? `${D.H.n} עסקים` : 'F — למצוא עסק ראשון', 300, 288);
    for (const s of screens) { if (s.cv !== c0) s.cv.getContext('2d').drawImage(c0, 0, 0); s.tex.needsUpdate = true; }
  }

  return {
    enter(i, w, e) { I = i; W = w; env = e; find(); }, leave() { shut(); clear(); I = W = env = null; }, get on() { return !!el; }, open, shut,
    step(dt, input) {
      if (!el) return; W.st.speed = 0; for (const a of ['up', 'down', 'left', 'right']) input.hush && input.hush(a); if (call('ui', 'isOpen')) return; if (fresh > 0) { fresh--; return; } if (input.pressed('use') || input.pressed('pause')) { input.consume && input.consume('use'); sfx('uiClick', 0.3); shut(); return; } if (el.style.display === 'none') return;
      const dy = (input.pressed('down') ? 1 : 0) - (input.pressed('up') ? 1 : 0), dx = (input.pressed('left') ? 1 : 0) - (input.pressed('right') ? 1 : 0), A = actions(rows[sel]);
      if (dy && rows.length) { sel = (sel + dy + rows.length) % rows.length; act = 0; armed = ''; sfx('click', 0.3); paint(); } else if (dx && A.length > 1) { act = (act + dx + A.length) % A.length; armed = ''; sfx('click', 0.3); paint(); } else if (input.pressed('action')) run(rows[sel], A[act]);
    },
    frame(dt) {
      if (!I) return; for (const s of screens) s.m.visible = s.f === W.st.f; if (dirty) draw(); if (!el) return; T += dt;
      if (cam) { const u = Math.min(1, T / 0.45), k = 1 - (1 - u) ** 3, d = 1.25 - 0.8 * k, x = cam.x + Math.sin(cam.yaw) * d, z = cam.z + Math.cos(cam.yaw) * d, a = env.toW(x, z), b = env.toW(cam.x, cam.z); call('render', 'setCameraOverride', { x: a.x, y: env.Y0 + cam.y + 0.35 * (1 - k), z: a.z, lx: b.x, ly: env.Y0 + cam.y, lz: b.z, fov: 46 }); } if (el.style.display === 'none' && T > (cam ? 0.4 : 0)) { el.style.display = ''; paint(); }
    },
    refresh() { dirty = 1; }, info: () => ({ on: !!el, sel, act, rows: rows.map((r) => (r.all ? 'all' : (r.sale ? 'sale:' : 'own:') + r.b.id)), acts: el ? actions(rows[sel]).map((a) => a.id + (a.no ? '!' : '')) : [], screens: screens.length, armed }),
  };
}
