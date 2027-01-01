// אפליקציה: "גלריה" (r8-goals) — כל מה שצולם במצלמת הטלפון: כל התמונות, המועדפות, ואלבומים שמתמלאים לבד (עמוד ריק — צללית ורמז).
// תמונה אחת: חצים קודם/הבא, מועדפת, שמירה למחשב, תלייה בבית, מחיקה ומצגת. במסך הגדול (B) — רשת גדולה ותמונה על מסך מלא.
// הנתונים: goals.album() (systems/goals/album); התמונות עצמן ב-IndexedDB, ונטענות רק כשרואים אותן.
import './gallery.css';
import { silhouette } from './album_art.js';

const PAGE = 48, SHOW_MS = 4600;
export default function create(K) {
  const { U, h, num, nf, empty, iconEl, btn, pic } = K, S = { tab: 'all', album: '', id: '', row: false, play: 0, more: PAGE, ask: false, el: null }, Al = () => U.api('goals', 'album');
  const on = (...a) => { const v = K.view(); return K.isOpen() && !!v && a.includes(v.app); }, clock = (t) => { const m = Math.floor(t * 60) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const stars = (g) => h('span', { class: 'ga-stars', dir: 'ltr' }, ...[1, 2, 3].map((i) => h('i', { class: i <= g ? 'on' : '' })));
  const img = (id, store, cls) => { const e = h('span', { class: 'ga-img ' + cls }), P = Al().pics, put = (u) => { if (u) e.style.backgroundImage = `url(${u})`; else e.classList.add('gone'); }, now = P.peek(id, store); if (now) put(now); else P.url(id, store).then(put); return e; };
  const real = (t) => new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit' });
  const list = () => { const L = Al().photos(); return S.tab === 'fav' ? L.filter((p) => p.fav) : L; };

  // ---------- לשוניות ----------
  function tabs(cur) {
    const L = [['all', 'כל התמונות'], ['fav', 'מועדפות'], ['albums', 'אלבומים']], pick = (q) => { if (!q) return; S.tab = q[0]; S.album = ''; S.more = PAGE; K.rerender('gt_' + q[0]); };
    return h('div', { class: 'nw-tabs ga-tabs' }, ...L.map(([k, n], i) => { const b = h('button', { class: 'nw-tab tc-interactive' + (cur === k ? ' on' : ''), data: { nav: '1', id: 'gt_' + k }, on: { click: () => pick([k]) } }, h('span', { text: n })); b._adj = (d) => pick(L[i - d]); return b; }));
  }
  const openPic = (id) => { S.id = id; S.row = false; S.ask = false; K.openApp('gphoto', { title: 'תמונה' }); };
  const cell = (p) => h('button', { class: 'ga-cell tc-interactive', data: { nav: '1', id: 'gp_' + p.id }, on: { click: () => openPic(p.id) } }, img(p.id, K.big() ? 'full' : 'thumb', ''), p.fav ? h('i', { class: 'ga-fav' }) : null, h('span', { class: 'ga-cap' }, h('b', { text: p.subj && p.subj[0] ? p.subj[0].name : p.place }), p.g ? stars(p.g) : null));
  function photos() {
    const L = list(); if (!L.length) return [S.tab === 'fav' ? empty('image', 'אין עדיין מועדפות. פותחים תמונה, ולוחצים על הכוכב.') : empty('camera', 'עוד לא צילמת. מרימים את הטלפון במצלמה, ומצלמים את מה שרואים.'), S.tab === 'fav' ? null : h('div', { class: 'ga-mid' }, btn('למצלמה', () => K.openApp('camera'), 'primary', 'camera'))].filter(Boolean);
    const out = [h('div', { class: 'ga-grid' }, ...L.slice(0, S.more).map(cell))]; if (L.length > S.more) out.push(h('div', { class: 'ga-mid' }, btn(`עוד ${Math.min(PAGE, L.length - S.more)} תמונות`, () => { const f = L[S.more]; S.more += PAGE; K.rerender('gp_' + f.id); }))); return out;
  }
  // ---------- אלבומים ----------
  function albums() {
    const L = Al().list(); return [h('div', { class: 'ga-albums' }, ...L.map((a) => {
      const shown = a.areas.flatMap((q) => q.pages), P = shown.filter((p) => p.pic).slice(0, 1), four = P.length ? P : shown.filter((p) => !p.on).slice(0, 1);
      return h('button', { class: 'ga-album tc-interactive' + (a.have >= a.n ? ' full' : ''), data: { nav: '1', id: 'gb_' + a.id }, on: { click: () => K.openApp('galbum', { id: a.id, title: a.name }) } }, h('span', { class: 'ga-cover' }, ...four.map((p) => (p.pic ? img(p.pic, 'thumb', '') : silhouette(p, U, 'ga-sil')))), h('b', { text: a.name }), h('div', { class: 'meter' + (a.have >= a.n ? ' ok' : '') }, h('i', { style: { width: Math.round((a.have / a.n) * 100) + '%' } })), h('small', {}, num(a.have), ' מתוך ', num(a.n), a.best ? ` · ${a.best === 1 ? 'אחד מושלם' : a.best + ' מושלמים'}` : ''));
    }))];
  }
  function album(v) {
    const a = Al().list().find((q) => q.id === v.id); if (!a) return [empty('image', 'האלבום לא נמצא')];
    const out = [h('div', { class: 'gl-hero ga-head' }, h('div', { class: 'gl-big' }, num(a.have), h('small', {}, 'מתוך ', num(a.n))), h('div', { class: 'gl-hero-m' }, h('div', { class: 'meter ok' }, h('i', { style: { width: Math.round((a.have / a.n) * 100) + '%' } })), h('p', { text: a.done ? 'האלבום הושלם, והפרס אצלך' : `פרס על האלבום כולו: ₪${nf.format(a.prize)}${a.id === 'fish' ? '. גם דג שתפסת בחכה נכנס' : ''}` })))];
    for (const q of a.areas) {
      const must = q.pages.filter((p) => !p.bonus), have = must.filter((p) => p.on).length; out.push(h('div', { class: 'ga-sec' }, h('b', { text: q.name }), h('span', {}, num(have + '/' + must.length)), q.prize ? h('span', { class: 'pill ' + (q.done ? 'ok' : 'gold'), text: q.done ? 'הושלם' : `פרס ₪${nf.format(q.prize)}` }) : null));
      out.push(h('div', { class: 'ga-pages' }, ...q.pages.map((p) => h('button', { class: 'ga-page tc-interactive' + (p.on ? ' on g' + p.g : ''), data: { nav: '1', id: 'gg_' + p.id }, on: { click: () => (p.pic && Al().pics.get(p.pic) ? openPic(p.pic) : U.toast(p.on ? (p.caught ? p.name + ': תפסת אותו בדיג. אפשר גם לצלם' : 'התמונה נמחקה. אפשר לצלם שוב') : `${p.name}: ${p.hint}`, { kind: 'info', icon: 'camera', ms: 5200 })) } }, p.pic && Al().pics.get(p.pic) ? img(p.pic, 'thumb', '') : silhouette(p, U, 'ga-sil' + (p.on ? ' on' : '')), h('b', { text: p.name + (p.bonus ? ' · בונוס' : '') }), p.on ? (p.g ? stars(p.g) : h('small', { text: 'נתפס בדיג' })) : h('small', { class: 'hint', text: p.hint })))));
    }
    return out;
  }
  // ---------- תמונה אחת ----------
  const order = () => (S.back === 'album' ? Al().photos() : list());
  function step(d) { const L = order(), i = L.findIndex((p) => p.id === S.id), n = L[(i + d + L.length) % L.length]; if (!n || L.length < 2) return; S.id = n.id; S.ask = false; S.dir = d; K.rerender(S.row ? null : 'gx_pic'); }
  function photo() {
    const p = Al().pics.get(S.id); if (!p) return [empty('image', 'התמונה נמחקה')]; const L = order(), i = L.findIndex((q) => q.id === p.id), hung = Al().hung(), at = hung.indexOf(p.id);
    const act = (id, icon, text, fn, cls = '') => { const b = btn(text, fn, cls, icon); b.dataset.id = 'gx_' + id; return b; };
    const wrap = h('div', { class: 'ga-one' + (S.play ? ' play' : '') }, h('button', { class: 'ga-pic tc-interactive', data: { nav: '1', id: 'gx_pic', first: '1' }, on: { click: () => { if (S.play) stop(); else if (!K.big()) K.setBig(true); } } }, img(p.id, 'full', 'full'), p.fav ? h('i', { class: 'ga-fav' }) : null),
      h('button', { class: 'ga-arrow r tc-interactive', text: '›', on: { click: () => step(-1) } }), h('button', { class: 'ga-arrow l tc-interactive', text: '‹', on: { click: () => step(1) } }),
      h('div', { class: 'ga-info' }, h('b', { text: p.subj && p.subj.length ? p.subj.map((s) => s.name).slice(0, 3).join(', ') : p.place }), p.g ? stars(p.g) : null, h('span', {}, p.place + ' · יום ', num(p.day), ' · ', num(clock(p.tod)), ' · צולם ב-', num(real(p.t))), h('span', { class: 'ga-n' }, num(i + 1 + ' / ' + L.length))),
      h('div', { class: 'ga-acts' }, act('fav', 'star', p.fav ? 'מועדפת' : 'למועדפות', async () => { await Al().fav(p.id, !p.fav); K.rerender('gx_fav'); }, p.fav ? 'primary' : ''), act('save', 'save', 'למחשב', () => toFile(p)), act('hang', 'home', at >= 0 ? 'תלויה בבית' : 'לתלות בבית', () => K.openApp('ghang', { title: 'לתלות בבית' }), at >= 0 ? 'primary' : ''), L.length > 1 ? act('show', 'play', S.play ? 'לעצור' : 'מצגת', () => (S.play ? stop() : show())) : null, act('del', 'close', S.ask ? 'בטוח? למחוק' : 'למחוק', () => del(p), S.ask ? 'ga-red' : '')));
    return [wrap];
  }
  async function del(p) { if (!S.ask) { S.ask = true; K.rerender('gx_del'); return; } const L = order(), i = L.findIndex((q) => q.id === p.id), n = L[i + 1] || L[i - 1]; S.ask = false; await Al().del(p.id); U.toast('התמונה נמחקה', { kind: 'info', icon: 'image' }); if (n) { S.id = n.id; K.rerender('gx_pic'); } else K.back(); }
  async function toFile(p) { const b = await Al().pics.blob(p.id, 'full'); if (!b) return; const u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = `turbo-city-${(p.subj && p.subj[0] ? p.subj[0].id : 'photo').replace(/[^\w-]/g, '')}-day${p.day}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 20000); U.toast('התמונה נשמרה בתיקיית ההורדות', { kind: 'ok', icon: 'save' }); }
  function show() { K.setBig(true); S.play = setInterval(() => { if (!on('gphoto')) stop(); else step(1); }, SHOW_MS); K.rerender('gx_pic'); }
  function stop() { if (!S.play) return false; clearInterval(S.play); S.play = 0; if (on('gphoto')) K.rerender('gx_pic'); return true; }
  // ---------- לתלות בבית ----------
  function hang() {
    const H = Al().hung(), names = U.api('goals', 'frames') || [], p = Al().pics.get(S.id); if (!p || !names.length) return [empty('home', 'כל מסגרת על הקיר בבית יכולה להציג צילום שלך. נכנסים הביתה פעם אחת, ואז היא תופיע כאן.')];
    return [h('p', { class: 'gl-note', text: 'בוחרים מסגרת על הקיר בבית. אפשר גם בבית עצמו: מסתכלים על תמונה ולוחצים F. בכל מעבר דירה התמונות עוברות איתך.' }), h('div', { class: 'ga-pages' }, ...names.map((n, i) => { const id = H[i], has = id && Al().pics.get(id); return h('button', { class: 'ga-page ga-frame tc-interactive' + (has ? ' on' : ''), data: { nav: '1', id: 'gh_' + i }, on: { click: () => { const off = id === S.id; Al().hang(i, off ? '' : S.id); U.toast(off ? 'התמונה ירדה מהקיר' : 'התמונה תלויה בבית', { kind: 'ok', icon: 'home' }); K.back(); } } }, has ? img(id, 'thumb', '') : h('span', { class: 'ga-img none' }), h('b', { text: n }), h('small', { text: id === S.id ? 'התמונה הזאת. לחיצה מורידה' : has ? 'להחליף' : 'פנוי' })); }))];
  }

  // המאגר נפתח בפעם הראשונה שנכנסים לגלריה
  let ready = false; const need = (f) => (v) => { const A = Al(); if (!A) return [empty('image', 'הגלריה לא זמינה כרגע.')]; if (!ready) { A.pics.load().then(() => { ready = true; if (on('gallery', 'galbum', 'gphoto', 'ghang')) K.rerender(); }); return [empty('image', 'פותחים את הגלריה…')]; } return f(v); };
  return {
    views: {
      camera: () => { setTimeout(() => { if (on('camera')) { const no = U.camera.why(); if (no) { U.toast(no, { kind: 'warn', icon: 'camera' }); K.back(); } else { K.close(); U.camera.open(); } } }, 0); return [empty('camera', 'מרימים את הטלפון…')]; },
      gallery: need(() => { S.back = ''; return [tabs(S.tab), ...(S.tab === 'albums' ? albums() : photos())]; }), galbum: need((v) => { S.back = 'album'; return album(v); }), gphoto: need(photo), ghang: need(hang),
    },
    key(code) {
      if (!on('gphoto')) return false; if (S.play && code !== 'ArrowLeft' && code !== 'ArrowRight') { stop(); return true; }
      if (code === 'ArrowDown' && !S.row) { S.row = true; K.focus('gx_fav'); return true; } if (code === 'ArrowUp' && S.row) { S.row = false; K.focus('gx_pic'); return true; }
      if (!S.row && (code === 'ArrowLeft' || code === 'ArrowRight')) { step(code === 'ArrowLeft' ? 1 : -1); return true; } return false;
    },
    cancel: () => (S.play ? stop() : false), onClose() { stop(); S.tab = 'all'; S.more = PAGE; S.row = false; const A = Al(); if (A) A.pics.free(); }, onEvent(t) { if (/^album:/.test(t) && on('gallery', 'galbum')) K.refresh(); },
    /** מהמצלמה: ישר לתמונה האחרונה */
    tab: (t) => { S.tab = t; },
  };
}
