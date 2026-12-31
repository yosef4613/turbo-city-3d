// אקספרס חצות — כללי החדר: מה נפתר, מה בתיק, רמזים, מטבעות, כרטיסי זהב, פנקס, מפת הקרונות והסיום. בלי תלת־ממד: מי שמצייר נרשם ב-on.
// הקרונות (cargo.js … loco.js) נרשמים ב-G.car. המצב S נשמר בזיכרון של המבנה (R.mem.run), ולכן כל שמירה של המשחק שומרת גם אותו.
import { esc } from './panel.js';
import cargo from './cargo.js';
import mail from './mail.js';
import dining from './dining.js';
import sleeper from './sleeper.js';
import loco from './loco.js';

export const CODE = [5, 3, 8, 2]; // הספרה על כרטיס הנסיעה של קרונות 1–4
const SYM = {
  box: '<rect x="10" y="16" width="44" height="36" rx="3" fill="none" stroke="currentColor" stroke-width="5"/><path d="M10 29h44M24 16v13M40 16v13" stroke="currentColor" stroke-width="5" fill="none"/>',
  env: '<rect x="8" y="15" width="48" height="35" rx="4" fill="none" stroke="currentColor" stroke-width="5"/><path d="M10 19l22 17 22-17" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>',
  cup: '<path d="M13 24h32v12a14 14 0 0 1-14 14h-4a14 14 0 0 1-14-14z" fill="none" stroke="currentColor" stroke-width="5"/><path d="M45 28h4a7 7 0 0 1 0 14h-5" fill="none" stroke="currentColor" stroke-width="5"/><path d="M22 6c-3 4 3 6 0 11M32 6c-3 4 3 6 0 11" stroke="currentColor" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
  moon: '<path d="M38 6a26 26 0 1 0 20 40A21 21 0 0 1 38 6z" fill="currentColor"/>',
};
const SYMNAME = { box: 'ארגז', env: 'מעטפה', cup: 'ספל', moon: 'ירח' };
const ICON = {
  main: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1l6 9-6 9-6-9z" fill="currentColor"/></svg>', mainOff: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.5l5 7.5-5 7.5L5 10z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  star: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.8l-5.2 2.8 1-5.8L1.5 7.7l5.9-.8z" fill="#ffcf4a"/></svg>', starOff: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.5l2.3 4.8 5.2.7-3.8 3.7.9 5.2L10 14.4l-4.6 2.5.9-5.2L2.5 8l5.2-.7z" fill="none" stroke="#ffcf4a" stroke-width="1.5"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>', down: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
};
export { SYM, SYMNAME, ICON };
/** הגדרות הציור שהחידות משתמשות בהן (פליז, עץ, מתכת, זוהר) */
export const DEFS = `<defs><linearGradient id="gBrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe8a3"/><stop offset=".45" stop-color="#d4a443"/><stop offset="1" stop-color="#7c5414"/></linearGradient><linearGradient id="gBrassH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a6420"/><stop offset=".5" stop-color="#f3d07a"/><stop offset="1" stop-color="#8a6420"/></linearGradient>
<linearGradient id="gWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a4424"/><stop offset="1" stop-color="#4a2510"/></linearGradient><linearGradient id="gMetal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9c2cc"/><stop offset=".5" stop-color="#6d7783"/><stop offset="1" stop-color="#3a414a"/></linearGradient><linearGradient id="gGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".62" stop-color="#fff" stop-opacity=".07"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="gGlow"><stop offset="0" stop-color="#ffd890" stop-opacity=".6"/><stop offset=".45" stop-color="#ffb24a" stop-opacity=".18"/><stop offset="1" stop-color="#ff9a2a" stop-opacity="0"/></radialGradient><filter id="fShadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="8" stdDeviation="7" flood-color="#000" flood-opacity=".45"/></filter><filter id="fBlur"><feGaussianBlur stdDeviation="6"/></filter>
<pattern id="pGrain" width="240" height="36" patternUnits="userSpaceOnUse"><path d="M0 8 Q60 4 120 9 T240 7 M0 22 Q70 26 130 20 T240 24 M0 31 Q80 29 160 33 T240 30" stroke="#000" stroke-opacity=".14" stroke-width="2" fill="none"/></pattern></defs>`;
export const fmt = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const freshRun = (mode) => ({ v: 1, mode, car: 1, reach: 1, seen: {}, t: 0, pen: 0, coins: mode === 'family' ? 5 : 3, lens: mode === 'family' ? 2 : 1, gold: [], solved: {}, hint: {}, hints: 0, inv: [], cs: {}, ps: {}, notes: [], prog: {}, done: false, secret: false, brake: false, end: null, inside: true });

/** S — המצב · panel — החלון (panel.js) · snd — הצלילים (sound.js) · on: { line(text, long), changed(), solved(p), carDone(car), item(id), lens(), go(n), finale() } */
export function createGame({ S, panel, snd, on }) {
  const CARS = [], PUZ = {}, ITEMS = {}, COMBOS = []; let mp = null, busy = false, alive = true;
  const rng = (seed) => { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  const G = {
    CARS, PUZ, ITEMS, CODE, SYM, SYMNAME, ICON, esc, sleep, REDUCE: false, audio: { init: () => snd.init(), sfx: snd.sfx }, sfx: snd.sfx, tone: snd.tone, hiss: snd.hiss, midi: snd.midi,
    art: { rng, shadow: (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#000" opacity=".35" pointer-events="none"/>`, lamp: (x, y, r = 140, op = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gGlow)" opacity="${op}" pointer-events="none"/>` },
    car(def) { def.puzzles ||= {}; def.items ||= {}; def.hs ||= {}; def.combos ||= []; CARS[def.n] = def; for (const [k, it] of Object.entries(def.items)) ITEMS[k] = Object.assign(it, { id: k, car: def.id }); for (const [k, p] of Object.entries(def.puzzles)) { p.key = k; p.id = def.id + '.' + k; p.car = def; p.hints = p.hints || []; PUZ[p.id] = p; } COMBOS.push(...def.combos); },
    ui: { lock },
  };
  for (const f of [cargo, mail, dining, sleeper, loco]) f(G);
  const plist = (car) => Object.values(car.puzzles), mains = (car) => plist(car).filter((p) => p.kind === 'main'), carDone = (n) => mains(CARS[n]).every((p) => S.solved[p.id]), total = () => Math.max(0, S.t + S.pen), cur = () => CARS[S.car] || CARS[1];

  // ---------- מה שהקרונות מקבלים ----------
  const cache = new Map();
  function C(car) {
    if (cache.has(car)) return cache.get(car); const full = (k) => car.id + '.' + k;
    const ctx = {
      car, get st() { return S.cs[car.id] || (S.cs[car.id] = {}); }, get easy() { return S.mode === 'family'; }, get mode() { return S.mode; }, has: (id) => S.inv.includes(id),
      give(id, text) { if (!S.inv.includes(id)) S.inv.push(id); snd.sfx('pick'); on.item(id); if (text !== false) say(text || `נכנס לתיק: ${ITEMS[id] ? ITEMS[id].name : id}`); changed(); }, take(id) { S.inv = S.inv.filter((x) => x !== id); changed(); }, selected: () => null,
      say: (t, o) => say(t, o), note(text) { if (!S.notes.some((n) => n.text === text)) { S.notes.push({ car: car.n, text }); if (panel.on) panel.say('נרשם בפנקס: ' + text, 'note'); else on.noted(text); } },
      open: (k) => openPuzzle(PUZ[full(k)]), solved: (k) => !!S.solved[full(k)], solve: (k) => solve(PUZ[full(k)]), progress(k, txt) { S.prog[full(k)] = txt; changed(); }, done: () => carDone(car.n), view, sfx: snd.sfx, tone: snd.tone, sleep, refresh: () => changed(), save() {}, flash() {}, gold: () => S.gold.length, get secret() { return !!S.secret; },
    };
    cache.set(car, ctx); return ctx;
  }
  function PC(p) {
    const ctx = C(p.car), pc = Object.create(ctx); Object.defineProperty(pc, 'st', { get: () => S.ps[p.id] || (S.ps[p.id] = {}) }); Object.defineProperty(pc, 'done', { get: () => !!S.solved[p.id] });
    return Object.assign(pc, { ctx, puzzle: p, solve: () => solve(p), wrong(msg) { snd.sfx('error'); panel.shake(); if (msg) panel.say(msg, 'bad'); }, close: () => panel.close('x') });
  }
  const changed = () => { if (alive) on.changed(); };
  function say(text, o = {}) { if (!text) return; if (panel.on && mp !== null) panel.say(text); else on.line(text, !!o.long); }

  // ---------- חידות ומסמכים ----------
  function openPuzzle(p) {
    if (!p || !p.mount) return; if (S.solved[p.id]) { say(`"${p.title}" כבר נפתר.`); return; }
    snd.sfx('page'); mp = p; const w = panel.open({ title: p.title, kind: p.kind, foot: () => hintBlock(p), hint: () => takeHint(p), onClose: () => { if (mp === p) mp = null; changed(); } }); mp = p;
    try { w.clean = p.mount(w.body, PC(p)) || null; } catch (e) { console.error(e); w.body.innerHTML = '<p>אירעה תקלה בחידה. סוגרים ומנסים שוב.</p>'; }
  }
  function view(o) { snd.sfx('paper'); mp = null; const w = panel.open({ title: o.title || '', cls: 'doc', onClose: () => changed() }); mp = o; w.body.innerHTML = o.html || ''; if (o.note) C(cur()).note(o.note); }
  const hintCost = (p) => { const n = S.hint[p.id] || 0; if (n >= p.hints.length) return null; return n === 0 || S.mode === 'family' ? 'free' : S.coins > 0 ? 'coin' : 'time'; };
  function hintBlock(p) {
    const n = S.hint[p.id] || 0, cost = hintCost(p), list = p.hints.slice(0, n).map((h, i) => `<li><b>רמז ${i + 1}:</b> ${esc(h)}</li>`).join('');
    const label = cost === 'free' ? 'רמז, חינם' : cost === 'coin' ? `רמז תמורת מטבע (יש ${S.coins})` : 'רמז, ועוד 2 דקות לזמן';
    return `${list ? `<ol class="hintlist">${list}</ol>` : ''}<div class="hintrow">${cost ? `<button type="button" class="xb sm ghost" data-hint="${esc(p.id)}"><kbd>H</kbd>${label}</button>` : '<span class="muted">כל הרמזים כבר כאן.</span>'}</div>`;
  }
  function takeHint(p) { const cost = hintCost(p); if (!cost) return; if (cost === 'coin') { S.coins--; snd.sfx('coin'); } else if (cost === 'time') { S.pen += 120; snd.sfx('click'); } else snd.sfx('page'); S.hint[p.id] = (S.hint[p.id] || 0) + 1; S.hints++; on.hinted(p); }
  /** החידה הבאה שכדאי לעבוד עליה בקרון */
  const nextUp = (car = cur()) => mains(car).find((p) => !S.solved[p.id] && ready(p)) || mains(car).find((p) => !S.solved[p.id]) || plist(car).find((p) => !S.solved[p.id]) || null;
  const ready = (p) => { const st = S.cs[p.car.id] || {}; return !((p.id === 'cargo.suitcase' || p.id === 'cargo.fuses') && !st.lamp) && !(p.id === 'cargo.fuses' && !S.solved['cargo.suitcase']) && !(p.id === 'mail.scale' && !S.solved['mail.sort']) && !(p.id === 'dining.jugs' && !S.solved['dining.register']) && !(p.id === 'sleeper.musicbox' && !S.solved['sleeper.cabins']) && !(p.id === 'loco.brake' && !(S.solved['loco.gauges'] && S.solved['loco.track'])); };
  function hintNow() { const p = nextUp(); if (!p) return; mp = p; snd.sfx('page'); panel.open({ title: 'רמז: ' + p.title, kind: p.kind, cls: 'doc', foot: () => hintBlock(p), hint: () => takeHint(p), onClose: () => { if (mp === p) mp = null; } }); mp = p; if (!(S.hint[p.id] > 0)) takeHint(p); panel.win.setFoot(); panel.body.innerHTML = `<p class="big">${esc(WHAT[p.id] || 'זו החידה הבאה בקרון הזה.')}</p>`; }

  // ---------- פתרון ופרסים ----------
  let dq = Promise.resolve(); const queue = (fn) => (dq = dq.then(() => (alive ? fn() : null)).catch((e) => console.error(e)));
  async function solve(p) {
    if (!p || S.solved[p.id]) return; S.solved[p.id] = 1; snd.sfx('solve');
    if (mp === p && panel.on) { panel.stamp(); busy = true; await sleep(1150); busy = false; if (panel.on) panel.close('solved'); mp = null; }
    if (!alive) return; try { if (p.onSolve) p.onSolve(C(p.car)); } catch (e) { console.error(e); }
    changed(); on.solved(p); if (p.kind === 'bonus') queue(() => goldReward(p)); if (p.kind === 'main' && carDone(p.car.n)) queue(() => carComplete(p.car));
  }
  const settle = async () => { while (alive && panel.on) await sleep(120); }; // המסמך שנפתח עם הפתרון נקרא עד הסוף לפני הפרס
  const REW = {
    coin: { t: 'מטבע רמז', s: 'רמז נוסף כשנתקעים', i: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="19" fill="#f2c444" stroke="#8f6721" stroke-width="3"/><circle cx="24" cy="24" r="13" fill="none" stroke="#8f6721" stroke-width="2"/><path d="M20 30h8M21 33h6M24 14a7 7 0 0 0-4 12.7V28h8v-1.3A7 7 0 0 0 24 14z" fill="none" stroke="#5a3300" stroke-width="2"/></svg>' },
    time: { t: '3 דקות מתנה', s: 'יורדות מזמן המסע', i: '<svg viewBox="0 0 48 48"><circle cx="24" cy="26" r="17" fill="#f6ead0" stroke="#8f6721" stroke-width="3"/><path d="M24 15v11l7 5M19 5h10" fill="none" stroke="#5a1220" stroke-width="3" stroke-linecap="round"/></svg>' },
    lens: { t: 'זכוכית מגדלת', s: 'מאירה כל מה שאפשר לבדוק בקרון', i: '<svg viewBox="0 0 48 48"><circle cx="20" cy="20" r="13" fill="rgba(160,220,255,.35)" stroke="#d9ab4c" stroke-width="4"/><path d="M30 30l12 12" stroke="#8f6721" stroke-width="6" stroke-linecap="round"/></svg>' },
  };
  function ticketSvg(n, gold) {
    const sym = CARS[n] && CARS[n].sym, d = CODE[n - 1], bg = gold ? 'url(#tgG)' : '#f3e6c6', ink = gold ? '#5a3300' : '#5a1220';
    return `<svg class="tix" viewBox="0 0 340 150" aria-hidden="true"><defs><linearGradient id="tgG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1b0"/><stop offset=".5" stop-color="#f2c444"/><stop offset="1" stop-color="#c98d1b"/></linearGradient></defs><path d="M8 4h324a4 4 0 0 1 4 4v44a14 14 0 0 0 0 28v62a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V80a14 14 0 0 0 0-28V8a4 4 0 0 1 4-4z" fill="${bg}" stroke="${ink}" stroke-width="2"/><path d="M236 10v130" stroke="${ink}" stroke-width="2" stroke-dasharray="5 6" opacity=".6"/><text x="222" y="40" fill="${ink}" font-size="20" font-weight="800" text-anchor="start">${gold ? 'כרטיס זהב' : 'אקספרס חצות'}</text><text x="222" y="66" fill="${ink}" font-size="15" text-anchor="start">${gold ? 'פרס על אתגר בונוס' : 'כרטיס נסיעה · קרון ' + n}</text>${gold ? `<path d="M120 84l9 18 20 3-14 14 3 20-18-9-18 9 3-20-14-14 20-3z" fill="${ink}"/>` : `<g transform="translate(26 74)" color="${ink}"><svg width="58" height="58" viewBox="0 0 64 64">${SYM[sym] || ''}</svg></g><text x="222" y="124" fill="${ink}" font-size="15" text-anchor="start">סמל: ${SYMNAME[sym] || ''}</text>`}<text x="286" y="${gold ? 98 : 104}" fill="${ink}" font-size="${gold ? 40 : 64}" text-anchor="middle" font-weight="800">${gold ? S.gold.length : d}</text></svg>`;
  }
  async function goldReward(p) {
    await settle(); if (!alive) return; S.gold.push(p.id); snd.sfx('gold'); changed(); const k = S.gold.length;
    const bar = Array.from({ length: 10 }, (_, i) => `<i class="${i < k ? 'on' : ''}"></i>`).join(''), mile = k === 10 ? 'כל העשרה אצלך! הדלת האחורית של קרון המטען נפתחה, ומאחוריה מחכה קרון התצפית הסודי.' : k === 5 ? 'חצי אלבום! דגם הקטר שיחכה בבית יהיה מוזהב.' : k < 5 ? `עוד ${5 - k} לדגם קטר מוזהב` : `עוד ${10 - k} לקרון הסודי`;
    const v = await panel.dialog(`${ticketSvg(0, true)}<h2>כרטיס זהב!</h2><p>אתגר הבונוס "${esc(p.title)}" נפתר. בוחרים פרס:</p><div class="rew">${Object.entries(REW).map(([k2, r]) => `<button type="button" data-v="${k2}">${r.i}<b>${r.t}</b><span>${r.s}</span></button>`).join('')}</div><div class="abar" aria-label="${k} מתוך 10">${bar}</div><p class="muted">${mile}</p>`);
    if (v === 'time') S.pen -= 180; else if (v === 'lens') S.lens++; else S.coins++; snd.sfx(v === 'time' || v === 'lens' ? 'spark' : 'coin'); changed();
  }
  async function carComplete(car) {
    await settle(); if (!alive) return;
    if (car.n > 4) return finalePrompt();
    snd.sfx('ticket'); const d = CODE[car.n - 1], text = `כרטיס נסיעה מקרון ${car.n}: סמל ${SYMNAME[car.sym]}, ספרה ${d}`; if (!S.notes.some((n) => n.text === text)) S.notes.push({ car: car.n, text }); changed();
    await panel.dialog(`${ticketSvg(car.n)}<h2>כרטיס נסיעה!</h2><p>בין החפצים בקרון הסתתר כרטיס ישן. מודפסים עליו סמל ${SYMNAME[car.sym]} והספרה <b>${d}</b>. הוא נשמר בפנקס, ובקטר יהיה בו צורך.</p><p>הנורה מעל הדלת לקרון הבא נדלקה בירוק.</p><div class="xrow mid"><button type="button" class="xb gold" data-v="ok">ממשיכים</button></div>`);
    snd.sfx('unlock'); on.carDone(car);
  }
  async function finalePrompt() {
    const k = S.gold.length, v = await panel.dialog(k < 10 ? `<h2>הבלם משוחרר</h2><p>הידית מוכנה. יש אצלך ${k} מתוך 10 כרטיסי זהב. אחרי שהרכבת נעצרת המסע נגמר.</p><div class="xrow mid"><button type="button" class="xb gold" data-v="go">למשוך בבלם</button><button type="button" class="xb ghost" data-v="wait">עוד לא, מחפשים עוד כרטיסים</button></div>` : '<h2>הבלם משוחרר</h2><p>כל עשרת כרטיסי הזהב אצלך. הגיע הזמן לעצור את הרכבת.</p><div class="xrow mid"><button type="button" class="xb gold" data-v="go">למשוך בבלם</button><button type="button" class="xb ghost" data-v="wait">עוד רגע</button></div>');
    if (!alive) return; S.brake = true; if (v !== 'go') { changed(); say('הבלם מחכה בקטר. בינתיים אפשר לחזור לכל קרון, ברגל או דרך המפה שבפנקס.'); return; } finale();
  }
  function finale() { if (S.done) return; S.brake = false; S.done = true; const m = total() / 60; S.end = { t: total(), hints: S.hints, gold: S.gold.length, stars: m <= 35 ? 3 : m <= 60 ? 2 : 1, secret: S.secret }; changed(); on.finale(); }
  function endDialog(prizes) {
    const e = S.end, ach = [['מהיר כקיטור', 'הרכבת נעצרה תוך 30 דקות', e.t <= 1800], ['בלי עזרה', 'לא נלקח אף רמז', e.hints === 0], ['אספן הזהב', 'כל 10 כרטיסי הזהב', e.gold >= 10], ['נוסע הזהב', 'תיבת האוצר בקרון התצפית נפתחה', S.secret]], medal = '<svg viewBox="0 0 26 26"><circle cx="13" cy="15" r="9" fill="#f2c444" stroke="#8f6721" stroke-width="2"/><path d="M8 2l5 6 5-6" fill="none" stroke="#d9ab4c" stroke-width="3"/></svg>';
    return panel.dialog(`<h2>הרכבת עצרה!</h2><p>אקספרס חצות נעצר ליד הרציף, רגע לפני הזריחה. כל הנוסעים יורדים בשלום.</p><div class="stars">${[0, 1, 2].map((i) => (i < e.stars ? ICON.star : ICON.starOff)).join('')}</div><div class="stats"><div><b>${fmt(e.t)}</b>זמן המסע</div><div><b>${e.gold}/10</b>כרטיסי זהב</div><div><b>${e.hints}</b>רמזים</div></div><div class="ach">${ach.map((a) => `<div class="${a[2] ? 'on' : ''}">${medal}<span><b>${a[0]}</b><small>${a[1]}</small></span></div>`).join('')}</div><ul class="prizes">${prizes.map((t) => `<li>${esc(t)}</li>`).join('')}</ul><div class="xrow mid"><button type="button" class="xb gold" data-v="off">לרדת לרציף</button></div>`, 'wide');
  }

  // ---------- הפנקס: תיק, רמזים, מפה וכרטיסים ----------
  const TABS = [['bag', 'התיק והפנקס'], ['map', 'מפת הרכבת'], ['gold', 'כרטיסי הזהב']];
  function book(tab = 'bag') {
    snd.sfx('page'); mp = null; const w = panel.open({ title: 'הפנקס של אקספרס חצות', cls: 'book', onClose: () => changed() }); mp = w;
    const draw = (t) => {
      const car = cur(); let h = `<div class="tabs">${TABS.map(([k, n]) => `<button type="button" data-tab="${k}" class="${k === t ? 'on' : ''}">${n}</button>`).join('')}</div>`;
      if (t === 'bag') {
        const tix = [1, 2, 3, 4].map((n) => { const got = carDone(n); return `<div class="tk${got ? '' : ' no'}"><svg viewBox="0 0 64 64">${SYM[CARS[n].sym]}</svg><b>${got ? CODE[n - 1] : '?'}</b><small>קרון ${n}</small></div>`; }).join('');
        const groups = [1, 2, 3, 4, 5, 0].filter((n) => S.notes.some((x) => x.car === n)).map((n) => `<div><h3>${esc(n ? CARS[n].name : 'קרון התצפית')}</h3><ul>${S.notes.filter((x) => x.car === n).map((x) => `<li>${esc(x.text)}</li>`).join('')}</ul></div>`).join('');
        h += `<div class="items">${S.inv.map((id) => { const it = ITEMS[id]; return it ? `<button type="button" class="slot" data-item="${id}"><svg viewBox="0 0 64 64">${it.icon || ''}</svg><b>${esc(it.name)}</b><small>${esc(it.desc || '')}</small></button>` : ''; }).join('') || '<p class="muted">התיק ריק. מה שמוצאים בקרונות נכנס לכאן.</p>'}</div><h3>כרטיסי נסיעה</h3><div class="tickets">${tix}</div>${groups || '<p class="muted">עוד לא נרשם כלום. כל רמז שמוצאים נרשם כאן לבד.</p>'}<div class="xrow"><span class="muted">זמן ${fmt(total())} · ${S.mode === 'family' ? 'משפחתי' : 'רגיל'} · מטבעות רמז: ${S.mode === 'family' ? 'חינם' : S.coins}</span>${S.lens ? `<button type="button" class="xb sm ghost" data-lens>זכוכית מגדלת (${S.lens}): להאיר את מה שאפשר לבדוק</button>` : ''}</div>`;
      } else if (t === 'map') h += `<p class="muted">לוחצים על קרון כדי לעבור אליו. אפשר גם ברגל, דרך הדלתות.</p><div class="train">${[0, 1, 2, 3, 4, 5].map((n) => { const c = CARS[n], here = n === S.car, op = n === 0 ? S.gold.length >= 10 : n <= S.reach, b = c ? plist(c).filter((p) => p.kind === 'bonus') : [], q = b.filter((p) => S.solved[p.id]).length; return `<button type="button" class="tcar${here ? ' here' : ''}" data-go="${n}" ${op && !here ? '' : 'disabled'}><i class="${n === 5 ? 'loco' : ''}"></i><b>${n === 0 && !op ? 'קרון נעול' : esc(c ? c.name : 'קרון התצפית')}</b><small>${here ? 'כאן עכשיו' : !op ? (n ? 'עוד לא הגענו' : '10 כרטיסי זהב') : n && carDone(n) ? 'הושלם' : n ? 'באמצע' : 'פתוח'}${b.length ? ` · בונוס ${q}/${b.length}` : ''}</small></button>`; }).join('')}</div><div class="xrow mid"><button type="button" class="xb ghost" data-off>לרדת בתחנה (ההתקדמות נשמרת)</button></div>`;
      else h += `<p class="muted">כל אתגר בונוס נותן כרטיס זהב ופרס לבחירה. ${S.gold.length} מתוך 10.</p><div class="album">${[1, 2, 3, 4, 5].flatMap((n) => plist(CARS[n]).filter((p) => p.kind === 'bonus').map((p) => (S.solved[p.id] ? `<div class="gslot on"><b>${esc(p.title)}</b>${esc(CARS[n].name)}</div>` : `<div class="gslot"><b>?</b>${esc(CARS[n].name)}</div>`))).join('')}</div><p class="${S.gold.length >= 5 ? 'got' : ''}">5 כרטיסים: דגם הקטר שבבית יהיה מוזהב.</p><p class="${S.gold.length >= 10 ? 'got' : ''}">10 כרטיסים: נפתח קרון התצפית הסודי, מאחורי קרון המטען.</p>`;
      w.body.innerHTML = h; void car;
    };
    draw(tab); w.body.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.tab) { snd.sfx('page'); draw(b.dataset.tab); } else if (b.dataset.item) { const it = ITEMS[b.dataset.item]; if (it.view) view({ title: it.name, ...it.view, html: it.view.html }); else panel.say(it.desc); } else if (b.dataset.go) { const n = +b.dataset.go; panel.close('go'); on.go(n); } else if ('lens' in b.dataset) { panel.close('lens'); lens(); } else if ('off' in b.dataset) { panel.close('off'); on.leave(); } });
  }
  function lens() { if (S.lens <= 0) { say('אין זכוכית מגדלת. מקבלים אותה כפרס על כרטיס זהב.'); return; } S.lens--; snd.sfx('spark'); on.lens(); changed(); }

  // ---------- נגיעה בדבר בקרון ----------
  const AUTO = { fusebox: ['cargo_fuse'], torch: ['cargo_batt'] };
  function hs(id) {
    if (busy || S.done) return; const car = cur(), ctx = C(car), fn = car.hs[id]; if (!fn) return; const item = (AUTO[id] || []).find((q) => S.inv.includes(q)) || null;
    try { if (fn(ctx, item) !== true && item) fn(ctx, null); } catch (e) { console.error(e); } changed();
  }
  function combine() { const c = COMBOS.find((q) => S.inv.includes(q.a) && S.inv.includes(q.b)); if (!c) return false; S.inv = S.inv.filter((x) => x !== c.a && x !== c.b); const car = Object.values(CARS).find((k) => k.combos.includes(c)); C(car).give(c.out, c.text); if (c.then) c.then(C(car)); changed(); return true; }
  const canCombine = () => COMBOS.some((q) => S.inv.includes(q.a) && S.inv.includes(q.b));

  /** מנעול ספרות של הבלם */
  function lock(el, o = {}) {
    const sym = o.symbols || ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'], len = o.len || 3, val = (o.value || []).slice(); while (val.length < len) val.push(0); const box = document.createElement('div'); box.className = 'center';
    box.innerHTML = `<div class="lock">${val.map((v, i) => `<div class="wheel"><button type="button" data-d="${i}" data-s="1" aria-label="הגדלת ספרה ${i + 1}">${ICON.up}</button><output aria-live="polite">${esc(sym[v])}</output><button type="button" data-d="${i}" data-s="-1" aria-label="הקטנת ספרה ${i + 1}">${ICON.down}</button></div>`).join('')}</div><button type="button" class="xb gold" data-try>${esc(o.label || 'לנסות לפתוח')}</button>`; el.appendChild(box);
    const outs = [...box.querySelectorAll('output')], lk = box.querySelector('.lock'), draw = () => outs.forEach((x, i) => { x.textContent = sym[val[i]]; });
    box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.d != null) { const i = +b.dataset.d; val[i] = (val[i] + +b.dataset.s + sym.length) % sym.length; snd.sfx('click'); draw(); if (o.onChange) o.onChange(val.slice()); } else if ('try' in b.dataset) { if (o.onTry ? o.onTry(val.map((v) => sym[v]).join(''), val.slice()) : false) { lk.classList.add('good'); snd.sfx('unlock'); } } });
    return { get value() { return val.map((v) => sym[v]).join(''); }, set(i, v) { val[i] = v; draw(); } };
  }
  return { G, S, CARS, PUZ, ITEMS, hs, combine, canCombine, carDone, plist, mains, total, cur, book, hintNow, lens, finale, finalePrompt, endDialog, view, nextUp, C, get busy() { return busy; }, idle: () => !busy && !panel.on, dispose() { alive = false; if (panel.on) panel.close('leave'); } };
}
// משפט אחד לכל חידה, למי שלוחץ "רמז" בלי לעמוד לידה
const WHAT = {
  'cargo.lamp': 'חשוך כאן. קודם כול צריך אור.', 'cargo.suitcase': 'המזוודה הגדולה שעל הרצפה נעולה בקוד של שלוש ספרות.', 'cargo.fuses': 'אפשר להחזיר את החשמל בלוח הנתיכים שעל הקיר.',
  'mail.sort': 'על תאי המיון מחכים שישה מכתבים. כל אחד הולך לעיר אחרת.', 'mail.morse': 'הטלגרף מצפצף מילה אחת, שוב ושוב.', 'mail.scale': 'צריך לאזן את החבילה שעל המאזניים.', 'dining.register': 'הקופה הרושמת נפתחת בסכום ההזמנה של שולחן 7.', 'dining.jugs': 'הקומקום צריך 4 ליטר מים בדיוק, ובארון יש כדים של 3 ו-5.', 'dining.memory': 'מתחת למכסי הכסף מסתתרים זוגות של מנות.',
  'sleeper.cabins': 'צריך לגלות איזו משפחה ישנה בכל תא.', 'sleeper.musicbox': 'לתיבת הנגינה חסר מפתח, ואחר כך ניגון.', 'sleeper.lamps': 'את כל מנורות הקריאה צריך לכבות.', 'loco.gauges': 'מדי הלחץ משתוללים. צריך להביא את שלושתם לירוק.', 'loco.track': 'במפת המסילה חסר קו רצוף עד תחנת הבוקר.', 'loco.brake': 'הבלם מוכן. חסר רק הקוד בן ארבע הספרות.',
};
