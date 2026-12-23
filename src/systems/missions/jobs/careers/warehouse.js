// מחסן ומלגזה — עבודה בחצר המחסן שליד הנמל (yard.js), על מלגזה שנוהגים בה באמת (forklift.js).
// במשחק הקודם: 040 ACT_JOB_LIST (warehouse) + 039 M-D5-FK-01. ארבעה מצבים:
//   cert  — מבחן המלגזה, רק בפעם הראשונה: סלאלום בין קונוסים והנחה מדויקת על ריבוע. מעניק CERT-FORK (דגל cert_fork);
//   load  — העמסת משאית לפי הזמנה: לפי צבע ולפי מספר, ליד משטחים שדומים להם. בסוף המשאית נוסעת עם המטען;
//   racks — סידור סחורה במדפים: לכל משטח כתובת (אות = עמודה, מספר = קומה), עד 3.2 מ' גובה;
//   pick  — ליקוט ברגל: סורק ביד, למצוא את המספרים שברשימה, לסרוק ולהביא קרטון מכל אחד לשולחן. שלוש טעויות סריקה — נכשל.
// שכר: economy.jobQuote; טעות −30, משמרת נקייה +60 (040 actBonus).
import * as THREE from 'three';
import { expectedPay } from '../common.js';
import { createForklift } from './forklift.js';
import { createYard, GATE, SLOT_NAMES } from './yard.js';
import { depotKit, pallet, crateGeo, panel, mmss } from './depot_kit.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const quiet = (f) => { try { return f(); } catch { return null; } };
const HOME = { x: 1150, z: 2536, h: -Math.PI / 2 };
const DESK = { x: 1142.6, z: 2530.2 };
const VARIANTS = [{ id: 'load', name: 'העמסת משאית' }, { id: 'racks', name: 'סידור מדפים' }, { id: 'pick', name: 'ליקוט וסריקה' }];
const TITLE = { cert: 'מבחן המלגזה', load: 'העמסת משאית', racks: 'סידור מדפים', pick: 'ליקוט וסריקה' };
const ERR = { error: 30, clean: 60, strikes: 3 };
const shuffle = (r, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- בניית העבודה ----------
function makeJob(J) {
  const { E, base } = J, dt = J.data || {}, L = dt.lines || {}, r = E.rng();
  const mode = E.flag('cert_fork') ? J.v.id : 'cert', time = (dt.time && dt.time[mode]) || 300, cl = dt.colors || [{ id: 'blue', name: 'כחול', hex: '#2f7fd1', kind: 'wrap' }];
  const nums = []; while (nums.length < 12) { const n = 11 + Math.floor(r.next() * 88); if (!nums.includes(n)) nums.push(n); }
  const plan = { mode };
  if (mode === 'load') {
    const cs = shuffle(r, cl).slice(0, 5);
    plan.pallets = []; for (let i = 0; i < 10; i++) plan.pallets.push({ n: String(nums[i]), c: cs[i % 5] });
    // שתי שורות לפי מספר (צבעים 0, 1 — יש להם "תאום" עם מספר אחר), ושתיים לפי צבע (2, 3)
    plan.order = shuffle(r, [{ n: plan.pallets[0].n, c: cs[0] }, { n: plan.pallets[6].n, c: cs[1] }, { n: null, c: cs[2] }, { n: null, c: cs[3] }]);
    plan.pallets = shuffle(r, plan.pallets);
  } else if (mode === 'racks') {
    const free = shuffle(r, SLOT_NAMES), hi = free.filter((s) => s[1] !== '1'), lo = free.filter((s) => s[1] === '1');
    const to = [hi[0], hi[1], hi[2], lo[0]], third = to.some((s) => s[1] === '3') ? null : hi.find((s) => s[1] === '3' && !to.includes(s)); if (third) to[2] = third;
    plan.pallets = shuffle(r, to).map((s, i) => ({ n: String(nums[i]), c: cl[i % cl.length], to: s }));
    plan.full = free.filter((s) => !to.includes(s)).slice(0, 8).map((s, i) => ({ s, c: cl[(i * 2 + 1) % cl.length] }));
  } else if (mode === 'pick') {
    // מספרים דומים: לכל מספר ברשימה יש "תאום" עם שתי ספרות הפוכות
    const list = [], all = []; let g = 0;
    while (list.length < 4 && g++ < 200) { const d = [1, 0, 0, 0].map((m) => m + Math.floor(r.next() * (9 - m))), a = d.join(''), b = [d[0], d[2], d[1], d[3]].join(''); if (d[1] === d[2] || all.includes(a) || all.includes(b)) continue; list.push(a); all.push(a, b); }
    while (all.length < 10) { const a = String(1000 + Math.floor(r.next() * 8999)); if (!all.includes(a)) all.push(a); }
    plan.list = list; plan.pallets = shuffle(r, all).map((n, i) => ({ n, c: cl[i % cl.length] }));
  } else plan.pallets = [{ n: '1', c: cl[0] }];
  const lines = L[mode] || {}, quote = { distance: 0, timeLimit: time };
  return {
    ...base, title: `מחסן · ${TITLE[mode]}`, giver: 'yaakov',
    intro: { kind: 'call', lines: lines.intro || [] },
    steps: [{ id: 'job.warehouse.' + mode, type: 'wh_shift', mode, plan, time, cfg: { ...ERR, ...(dt.pay || {}) }, objective: `מחסן · ${TITLE[mode]}` }],
    quote, reward: { money: expectedPay(E, 'warehouse', quote, 700) },
    done: [{ do: 'call', lines: lines.done || [] }], fail: { kind: 'call', lines: L.fail || [] },
  };
}

// ---------- המשמרת ----------
function labelsOf(s) {
  const out = [...SLOT_NAMES, 'רציף 1', 'רציף 2', 'רציף 3'];
  for (const p of s.plan.pallets) out.push(s.mode === 'pick' ? { t: 'PAL-' + p.n, bar: true } : { t: p.n });
  return out;
}
const prompt = (st, E, h) => { const k = h ? h.text + '|' + h.ok : ''; if (k === st.pk) return; st.pk = k; quiet(() => E.api('ui').prompt(h ? { keys: h.ok ? ['F'] : [], text: h.text.replace(/^F — /, ''), small: true } : null)); };
function mistake(M, st, E, s, text) {
  st.err++; E.play('crash'); E.notify(`${text} · טעות ${st.err}${s.mode === 'pick' || s.mode === 'cert' ? `/${s.cfg.strikes}` : ''} · קנס ₪${s.cfg.error}`, { kind: 'warn', now: true }); E.stepChanged(M);
}
const YELLOW = '#ffd23f', GREEN = '#3fd07a';
function padMesh(st, w, l, col) { // מסגרת צבועה על הקרקע (קריאה אחת)
  const g = st.K.geo(), a = w / 2, b = l / 2, t = 0.1, q = (x0, z0, x1, z1) => g.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], { col });
  q(-a, -b, a, -b + t); q(-a, b - t, a, b); q(-a, -b + t, -a + t, b - t); q(a - t, -b + t, a, b - t);
  const m = new THREE.Mesh(g.build(), st.K.mat); m.userData.own = [m.geometry]; m.visible = false; st.Y.root.add(m); return m;
}
const putPad = (st, m, p, h = 0, y = 0.02) => { if (!p) { m.visible = false; return; } m.visible = true; m.position.set(p.x, (p.y != null ? p.y : st.Y.G) + y, p.z); m.rotation.y = -h; };

const MODES = {
  // ----- מבחן -----
  cert: {
    build(st, s) {
      const Y = st.Y, zc = 2546;
      st.pts = [1144, 1139, 1134, 1129].map((x, i) => ({ x, z: zc + (i % 2 ? 1.9 : -1.9) }));
      st.cones = Y.cones([...[1144, 1139, 1134, 1129].map((x) => [x, zc]), [1144, zc - 4.2], [1139, zc + 4.2], [1134, zc - 4.2], [1129, zc + 4.2]]);
      st.pal = Y.addPallet(pallet(st.K, { label: '1', color: s.plan.pallets[0].c.hex, kind: 'wrap', x: 1121, z: 2541 }));
      st.drop = { x: 1114, z: 2549 }; st.dropPad = padMesh(st, 1.5, 1.5, GREEN); st.gatePad = padMesh(st, 1.6, 3.4, YELLOW); st.i = 0; st.sub = 'cones';
    },
    tick(M, s, st, E) {
      const fk = st.fk, p = fk.pose();
      st.cones.list.forEach((c, i) => {
        if (c.down) return;
        const dx = c.x - p.x, dz = c.z - p.z, lat = dx * Math.cos(p.h) + dz * Math.sin(p.h), ah = dx * Math.sin(p.h) - dz * Math.cos(p.h);
        if (Math.abs(lat) < 0.72 && ah > -1.4 && ah < (Math.abs(lat) < 0.42 ? 2.45 : 1.1)) { st.cones.hit(i, fk.speed < 0 ? p.h + Math.PI : p.h); mistake(M, st, E, s, 'פגעת בקונוס'); }
      });
      if (st.sub === 'cones') {
        const q = st.pts[st.i]; putPad(st, st.gatePad, q);
        if (Math.abs(p.x - q.x) < 1.3 && Math.abs(p.z - q.z) < 1.5) { st.i++; E.play('checkpoint'); if (st.i >= st.pts.length) { st.sub = 'pallet'; putPad(st, st.gatePad, null); } E.stepChanged(M); }
      } else {
        putPad(st, st.dropPad, st.drop);
        const L = fk.load; const sub = L ? 'drop' : 'pallet'; if (st.sub !== sub && !st.passed) { st.sub = sub; E.stepChanged(M); }
        if (st.passed && D(p, st.drop) > 2.9) return 'done';
      }
      return null;
    },
    place(M, s, st, E, e) {
      const d = D(e.pal, st.drop), a = Math.abs(wrap(e.pal.h - Math.round(e.pal.h / (Math.PI / 2)) * (Math.PI / 2)));
      if (d < 0.5 && a < 0.24) { st.passed = true; e.pal.fixed = true; E.flash('הנחה מדויקת!', 1600); E.play('level'); E.stepChanged(M); } else if (d < 4) mistake(M, st, E, s, `לא בתוך הריבוע — ${d.toFixed(1)} מ׳ מהמרכז`);
    },
    goal: (st) => (st.sub === 'cones' ? `מבחן מלגזה: סלאלום — עבור בריבוע הצהוב (${st.i + 1}/${st.pts.length}) בלי לגעת בקונוסים` : st.passed ? 'מצוין! סע אחורה (S) והוצא את השיניים' : st.sub === 'pallet' ? 'הכנס את השיניים לתוך המשטח ולחץ F להרמה' : 'הנח את המשטח בדיוק בתוך הריבוע הירוק (F)'),
    target: (st) => (st.sub === 'cones' ? { ...st.pts[st.i], radius: 1.4, label: 'השער הבא' } : st.sub === 'pallet' ? { x: st.pal.x, z: st.pal.z, radius: 1.2, label: 'המשטח' } : { ...st.drop, radius: 1, label: 'הריבוע' }),
    rows: (st) => [{ text: 'סלאלום בין הקונוסים', right: `${Math.min(st.i, 4)}/4`, ok: st.i >= 4, on: st.sub === 'cones' }, { text: 'להרים את המשטח', ok: st.sub === 'drop' || st.passed, on: st.sub === 'pallet' }, { text: 'להניח בתוך הריבוע', ok: !!st.passed, on: st.sub === 'drop' }],
  },
  // ----- העמסת משאית -----
  load: {
    build(st, s) {
      const Y = st.Y; Y.addTruck(1139, 2552.2, Math.PI / 2);
      s.plan.pallets.forEach((p, i) => Y.addPallet(pallet(st.K, { label: p.n, color: p.c.hex, kind: p.c.kind, x: 1120.5 + (i % 5) * 3, z: i < 5 ? 2537.8 : 2542.2, data: p })));
      st.wrong = 0; st.driver = Y.person(1132.6, 2549.4, -0.6, 'driver', 11); st.sub = 'load';
    },
    // איזה שורות מולאו עכשיו, ומי מיותר על המשאית
    check(st, s) {
      const on = st.Y.truck.slots.filter((q) => q.pal).map((q) => q.pal), used = new Set();
      const rows = s.plan.order.map((o) => ({ ...o, ok: false }));
      for (const pass of [0, 1]) for (const o of rows) { if (o.ok || !!o.n !== !pass) continue; const p = on.find((q) => !used.has(q) && (o.n ? q.data.n === o.n : q.data.c.id === o.c.id)); if (p) { used.add(p); o.ok = true; } }
      return { rows, bad: on.filter((p) => !used.has(p)) };
    },
    tick(M, s, st, E) {
      if (st.sub === 'leave') { st.lt += 1 / 60; return st.lt > 5 ? 'done' : null; }
      const r = MODES.load.check(st, s), t = st.Y.truck; st.rows = r.rows; st.bad = r.bad.length;
      if (!r.bad.length && r.rows.every((o) => o.ok)) {
        const p = st.fk.pose(), dx = p.x - t.x, dz = p.z - t.z, clear = !st.fk.load && !st.fk.busy && (Math.abs(dz) > 4.3 || Math.abs(dx) > 8);
        if (st.full !== true) { st.full = true; E.stepChanged(M); E.play('level'); }
        if (clear) { st.sub = 'leave'; st.lt = 0; t.leave(); E.play('horn'); E.notify('המשאית מלאה — יוצאת לדרך!', { kind: 'ok' }); E.stepChanged(M); }
      } else if (st.full) { st.full = false; E.stepChanged(M); }
      return null;
    },
    place(M, s, st, E, e) {
      if (!e.slot || e.slot.kind !== 'deck') return;
      if (MODES.load.check(st, s).bad.includes(e.pal)) { mistake(M, st, E, s, `משטח ${e.pal.data.n} (${e.pal.data.c.name}) לא בהזמנה — הורד אותו`); if (st.driver) st.driver.set('wave'); } else { E.notify(`משטח ${e.pal.data.n} על המשאית ✓`, { kind: 'ok', now: true }); E.play('ding'); }
    },
    goal: (st) => (st.sub === 'leave' ? 'המשאית יוצאת לדרך…' : st.full ? 'ההזמנה מלאה — סע אחורה (S) והתרחק מהמשאית' : st.bad ? 'יש על המשאית משטח שלא בהזמנה — הורד אותו' : st.fk.load ? 'הבא את המשטח לצד המשאית, הרם (F), היכנס והנח' : 'מצא משטח מההזמנה, הכנס את השיניים והרם (F)'),
    target: (st) => (st.sub === 'leave' ? null : st.fk.load || st.bad ? { x: 1140, z: 2551, radius: 5, label: 'המשאית' } : st.full ? null : { x: 1126.5, z: 2540, radius: 7, label: 'המשטחים' }),
    rows: (st, s) => (st.rows || s.plan.order).map((o) => ({ text: o.n ? `משטח ${o.n} · ${o.c.name}` : `משטח ${o.c.name}`, right: o.n ? '' : 'כל מספר', color: o.c.hex, ok: o.ok })),
  },
  // ----- סידור במדפים -----
  racks: {
    build(st, s) {
      const Y = st.Y;
      s.plan.full.forEach((f, i) => Y.addPallet(pallet(st.K, { color: f.c.hex, kind: i % 3 === 1 ? 'carton' : f.c.kind, slotId: f.s, h: f.s[1] === '3' ? 0.85 : 1.0, id: 'full' + i, h0: 0 }))).fixed = true;
      for (const p of Y.site.pallets) p.fixed = true;
      s.plan.pallets.forEach((p, i) => Y.addPallet(pallet(st.K, { label: p.n, color: p.c.hex, kind: p.c.kind, x: 1121.5 + i * 4, z: 2541, data: p })));
      st.mine = Y.site.pallets.filter((p) => p.data); st.goalPad = padMesh(st, 1.5, 1.2, GREEN);
    },
    tick(M, s, st, E) {
      const L = st.fk.load, q = L && L.data ? st.Y.slot(L.data.to) : null;
      if (L !== st.was) { st.was = L; E.stepChanged(M); }
      putPad(st, st.goalPad, q ? { x: q.x, y: q.y, z: q.z + 0.02 } : null, 0, 0.03);
      if (!L && st.mine.every((p) => p.slot && p.slot.id === p.data.to) && !st.fk.busy) { if (!st.end) { st.end = true; E.stepChanged(M); } if (st.fk.pose().z > 2530.6) return 'done'; }
      return null;
    },
    place(M, s, st, E, e) {
      if (!e.slot || !e.pal.data) return;
      if (e.slot.id === e.pal.data.to) { E.notify(`משטח ${e.pal.data.n} במדף ${e.slot.id} ✓`, { kind: 'ok', now: true }); E.play('ding'); } else mistake(M, st, E, s, `משטח ${e.pal.data.n} שייך למדף ${e.pal.data.to}, לא ל־${e.slot.id}`);
    },
    goal: (st) => { const L = st.fk.load; return st.end ? 'הכול במקום — סע אחורה (S) מהמדף' : L && L.data ? `משטח ${L.data.n} ← מדף ${L.data.to}: עמודה ${L.data.to[0]}, קומה ${L.data.to[1]}. F מרים קומה, ואז היכנס והנח` : 'הרם משטח מהשורה (F) — הכתובת שלו ברשימה'; },
    target: (st) => { const L = st.fk.load, q = L && L.data ? st.Y.slot(L.data.to) : null; if (q) return { x: q.x, z: q.z + 1.6, radius: 1.5, label: 'מדף ' + q.id }; const p = st.mine.find((x) => !(x.slot && x.slot.id === x.data.to)); return p && !st.end ? { x: p.x, z: p.z, radius: 1.5, label: 'משטח ' + p.data.n } : null; },
    rows: (st) => st.mine.map((p) => ({ text: `משטח ${p.data.n}`, right: '← ' + p.data.to, color: p.data.c.hex, ok: !!(p.slot && p.slot.id === p.data.to), on: st.fk.load === p })),
  },
  // ----- ליקוט ברגל -----
  pick: {
    foot: true,
    build(st, s) {
      const Y = st.Y;
      s.plan.pallets.forEach((p, i) => Y.addPallet(pallet(st.K, { label: 'PAL-' + p.n, color: p.c.hex, kind: p.c.kind === 'drums' ? 'wrap' : p.c.kind, x: 1120.5 + (i % 5) * 3, z: i < 5 ? 2537.8 : 2542.2, data: p })));
      for (const p of Y.site.pallets) Y.solid(p.x - 0.55, p.x + 0.55, p.z - 0.55, p.z + 0.55, 1.2);
      st.worker = Y.person(1144.6, 2528.7, Math.PI * 0.92, 'worker', 4);
      const g = st.K.geo(); g.box(0, 0, 0, 0.07, 0.17, 0.06, { col: '#23262b', skip: '' }); g.box(0, 0.15, -0.05, 0.085, 0.07, 0.17, { col: '#f2b81e', ao: 0, skip: '' }); g.box(0, 0.16, -0.14, 0.07, 0.045, 0.012, { col: '#d5201f', ao: 0, skip: '' }); g.box(0, 0.222, -0.02, 0.06, 0.012, 0.09, { col: '#5fd38a', ao: 0, skip: '' });
      st.gun = new THREE.Mesh(g.build(), st.K.mat); st.box = new THREE.Mesh(crateGeo(st.K, 0.44, 0.3, 0.34, {}), st.K.mat);
      st.gunTable = st.gun.clone(); st.gunTable.position.set(1142.2, Y.G + 0.95, 2528.65); st.gunTable.rotation.set(-1.5, 0.6, 0); Y.root.add(st.gunTable);
      st.stack = []; st.got = []; st.sub = 'gun'; st.own = [st.gun.geometry, st.box.geometry];
    },
    hold(st, E, what) { quiet(() => E.api('player').setAction(what === 'box' ? 'carry' : what === 'gun' ? 'carrySmall' : null, { prop: what === 'box' ? st.box : what === 'gun' ? st.gun : null })); st.hand = what; },
    near(st, E) { const p = E.pos(); let b = null, bd = 1.75; for (const q of st.Y.site.pallets) { const d = D(q, p); if (d < bd) { bd = d; b = q; } } return b; },
    hint(st, s, E) {
      const p = E.pos(); if (p.mode !== 'foot') return null;
      if (st.sub === 'gun') return D(p, DESK) < 2.6 ? { ok: true, text: 'F — קח סורק' } : null;
      if (st.sub === 'box') return D(p, DESK) < 2.6 ? { ok: true, text: 'F — הנח את הקרטון על השולחן' } : null;
      if (st.sub === 'end') return D(p, DESK) < 2.8 ? { ok: true, text: 'F — החזר את הסורק וסיים' } : null;
      const q = MODES.pick.near(st, E); return q ? (st.got.includes(q.data.n) ? { text: 'כבר נסרק ✓' } : { ok: true, text: 'F — סרוק את המשטח שלפניך' }) : null;
    },
    press(M, s, st, E) {
      const h = MODES.pick.hint(st, s, E); if (!h || !h.ok) return false;
      if (st.sub === 'gun') { st.sub = 'scan'; st.gunTable.visible = false; MODES.pick.hold(st, E, 'gun'); E.play('pickup'); } else if (st.sub === 'box') {
        const m = new THREE.Mesh(st.box.geometry, st.K.mat), i = st.stack.length; m.position.set(1141.75 + (i % 3) * 0.5, st.Y.G + 0.93 + Math.floor(i / 3) * 0.3, 2528.3); m.rotation.y = (i % 2 ? 0.08 : -0.06); m.castShadow = true; st.Y.root.add(m); st.stack.push(m);
        E.play('place'); st.sub = st.got.length >= s.plan.list.length ? 'end' : 'scan'; MODES.pick.hold(st, E, 'gun');
      } else if (st.sub === 'end') { MODES.pick.hold(st, E, null); st.gunTable.visible = true; st.sub = 'fin'; } else {
        const q = MODES.pick.near(st, E);
        if (s.plan.list.includes(q.data.n)) { st.got.push(q.data.n); E.play('ding'); E.notify(`✓ נסרק PAL-${q.data.n} — קח את הקרטון לשולחן`, { kind: 'ok', now: true }); st.sub = 'box'; MODES.pick.hold(st, E, 'box'); } else { mistake(M, st, E, s, `PAL-${q.data.n} לא ברשימה`); }
      }
      E.stepChanged(M); return true;
    },
    tick(M, s, st) { return st.sub === 'fin' ? 'done' : st.err >= s.cfg.strikes ? { fail: 'fail', why: 'המשמרת נכשלה — שלוש טעויות סריקה' } : null; },
    goal: (st, s) => (st.sub === 'gun' ? 'גש לשולחן האריזה וקח סורק (F)' : st.sub === 'box' ? 'הבא את הקרטון לשולחן האריזה (F)' : st.sub === 'end' ? 'ההזמנה מוכנה — חזור לשולחן והחזר את הסורק (F)' : `מצא משטח מהרשימה, קרא את המספר וסרוק (F) · ${st.got.length}/${s.plan.list.length}`),
    target: (st) => (st.sub === 'scan' ? { x: 1126.5, z: 2540, radius: 7, label: 'המשטחים' } : { ...DESK, radius: 1.6, label: 'שולחן האריזה' }),
    rows: (st, s) => s.plan.list.map((n) => ({ text: `PAL-${n}`, ok: st.got.includes(n) })),
  },
};

const shift = {
  enter(M, s, st, E) {
    st.phase = 'go'; st.t0 = null; st.err = 0; st.mode = s.mode; st.req = null; st.pk = '';
    st.K = depotKit(labelsOf(s)); st.Y = createYard(E, st.K);
    st.Y.root.userData.st = st; // לבדיקות (tests/jobs/warehouse.mjs)
  },
  // הבנייה — חלק אחד בכל צעד; ואז המשטחים והמלגזה
  setup(M, s, st, E) {
    if (st.built) return true;
    if (!st.Y.build()) return false;
    st.built = true;
    const H = MODES[s.mode];
    if (!H.foot) st.fk = createForklift(E, { K: st.K, x: HOME.x, z: HOME.z, heading: HOME.h, site: st.Y.site, bounds: st.Y.bounds, onEvent: (t, e) => { if (t === 'place' && H.place) H.place(M, s, st, E, e); else if (t === 'bump') { st.bumps = (st.bumps || 0) + 1; } else if (t === 'refuse') E.notify(e.why, { kind: 'warn', now: true }); st.dirty = true; } });
    H.build(st, s, E);
    if (st.fk) st.worker = st.worker || (s.mode === 'pick' ? null : st.Y.person(1144.9, 2529.2, Math.PI, 'worker', 4));
    return true;
  },
  tick(M, s, st, E, dt) {
    if (!shift.setup(M, s, st, E)) return null;
    const p = E.pos(), H = MODES[s.mode], c = { x: 1130, z: 2543 };
    if (st.fk) st.fk.step(dt);
    if (st.phase === 'go') {
      const inYard = D(p, c) < 42;
      if (inYard !== st.near) { st.near = inYard; E.stepChanged(M); }
      if (H.foot ? inYard && p.mode === 'foot' : st.fk.mounted()) { st.phase = 'work'; st.t0 = M.t; st.req = H.foot ? { foot: true } : null; E.stepChanged(M); }
      return null;
    }
    const left = s.time - (M.t - st.t0);
    if (!H.foot && !st.fk.mounted() && st.sub !== 'leave') { if (!st.off) { st.off = true; prompt(st, E, null); E.stepChanged(M); } } else if (st.off) { st.off = false; E.stepChanged(M); }
    const h = st.off ? null : H.foot ? H.hint(st, s, E) : st.fk.hint(); prompt(st, E, h);
    const o = H.goal(st, s); if (o !== st.goalT) { st.goalT = o; M.dirty = true; }
    const r = H.tick(M, s, st, E, dt);
    if ((st.pt = (st.pt || 0) - dt) <= 0) {
      st.pt = 0.2;
      panel({ title: TITLE[s.mode], time: mmss(left), rows: H.rows(st, s), max: s.cfg.strikes, err: Math.min(st.err, s.cfg.strikes), meters: st.fk ? [{ name: 'גובה השיניים', text: `${st.fk.forkY.toFixed(1)} מ׳`, k: st.fk.forkY / 3.5, color: st.fk.forkY > 0.7 ? '#f2b81e' : '#4cd17b' }] : [] });
    }
    if (r === 'done') {
      const dmg = Math.min(100, st.err * 14 + (st.bumps || 0) * 5); st.result = { timeLeft: Math.max(0, left), time: s.time, dmg };
      const EC = E.api('economy');
      if (st.err) EC.spend(s.cfg.error * st.err, 'job:warehouse:errors'); else if (!st.bumps) { EC.add(s.cfg.clean, 'job:warehouse:clean'); E.notify(`משמרת נקייה · ‎+₪${s.cfg.clean}`, { kind: 'ok' }); }
      if (s.mode === 'cert') { E.setFlag('cert_fork', true); E.flash('רישיון מלגזן ✓', 2600); E.notify('קיבלת רישיון מלגזן — כל המשמרות במחסן פתוחות', { kind: 'ok' }); }
      return 'done';
    }
    if (r && r.fail) { if (r.why) E.notify(r.why, { kind: 'warn', now: true }); return { fail: r.fail }; }
    if (s.mode === 'cert' && st.err >= s.cfg.strikes) { E.notify('שלוש טעויות במבחן — מתחילים מחדש', { kind: 'warn', now: true }); return { fail: 'fail' }; }
    if (left <= 0 && st.sub !== 'leave') return { fail: 'time' };
    return null;
  },
  wantsInteract: (M, s, st) => st.phase === 'work',
  interact(M, s, st, E) { if (st.phase !== 'work' || st.off) return false; const H = MODES[s.mode]; return H.foot ? H.press(M, s, st, E) : st.fk.press(); },
  target(M, s, st) {
    if (st.phase === 'go' || !st.built) return st.near ? (st.fk ? { x: HOME.x, z: HOME.z, radius: 3, label: 'המלגזה' } : { ...DESK, radius: 3, label: 'שולחן האריזה' }) : { x: GATE.x, z: GATE.z, radius: 12, label: 'חצר המחסן' };
    if (st.off) { const q = st.fk.pose(); return { x: q.x, z: q.z, radius: 3, label: 'המלגזה' }; }
    return MODES[s.mode].target(st, s);
  },
  objective(M, s, st, E) {
    if (st.phase === 'go' || !st.built) return !st.near ? 'סע לחצר המחסן ליד הנמל — הכניסה בין שני המחסנים' : MODES[s.mode].foot ? 'חנה בחצר וצא מהרכב (E)' : E.pos().mode === 'foot' ? 'עלה על המלגזה (E)' : 'חנה, צא מהרכב (E) ועלה על המלגזה';
    if (st.off) return 'חזור למלגזה (E)';
    return MODES[s.mode].goal(st, s);
  },
  timeLeft: (M, s, st) => (st.t0 != null ? Math.max(0, s.time - (M.t - st.t0)) : null),
  exit(M, s, st, E) {
    if (st.gone) return;
    st.gone = true; panel(null); st.pk = 'x'; prompt(st, E, null);
    if (st.hand) quiet(() => E.api('player').setAction(null, { prop: null }));
    if (st.fk) st.fk.dispose();
    for (const g of st.own || []) g.dispose();
    if (st.Y) st.Y.dispose();
    if (st.K) st.K.dispose();
  },
  debug: (st) => ({ phase: st.phase, mode: st.mode, sub: st.sub || null, err: st.err, load: st.fk && st.fk.load ? st.fk.load.id : null, st }),
};

export default {
  id: 'warehouse', name: 'מחסן ומלגזה', after: 'm08', lic: null, giver: 'yaakov', data: 'jobs/warehouse.json',
  depot: { x: 1197.5, z: 2510, r: 9, name: 'מחסן ומלגזה', sub: 'להתחיל משמרת במחסן' },
  desc: 'מלגזה אמיתית: העמסת משאיות, סידור מדפים בגובה וליקוט הזמנות עם סורק', icon: 'box', color: '#e0a43a',
  quote: [{ distance: 0, timeLimit: 260 }, { distance: 0, timeLimit: 320 }],
  variants: VARIANTS, makeJob, handlers: { wh_shift: shift },
};
