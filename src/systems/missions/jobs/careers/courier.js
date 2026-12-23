// שליחויות (r5-careers) — מהמשחק הקודם: המקצוע 'errand' (074v_econ ECON_PRO, 110 ₪ לדקה), השליחויות והסבבים שב-data/jobs/courier.json.
// לא עבודת המשלוחים (jobs/delivery.js): כאן ברגל, באופניים ובקטנוע, ושלושה מצבים שונים —
//   envelopes — סבב מעטפות בסמטאות: תיק דואר על הגב, אופניים, ובכל עצירה עומדים מול התיבה עם השם שעל המעטפה. F — התיבה נפתחת;
//   signatures — מסמך אחד, שלושה משרדים לפי הסדר: הפקיד חותם ורואים את החתימה נכתבת. אחד שואל על המסמך, אחד יצא להתאוורר. המסמך חוזר חתום;
//   rush — פריט אחד, שעון קצר וקטנוע: לוקחים מהחנות, שמים בארגז, ובאמצע הדרך הכתובת עלולה להשתנות.
import { handlerOf, jobDef, shape, board, txt, sideSpot, wallAt, chain, shopNear, shopDoor, poiSpot, onBack, glide, customerLook, groundY, D, ahead, fx, fz, pick, shuffle, smooth, clamp } from './run.js';
import { parcelMesh } from '../delivery.js';
import { look as taxiLook } from '../taxi.js';

const COL = '#e06a1a';
const MARKET = 'old_town_market';
let DATA = null; // נתוני העבודה (makeJob שומר — ה-handler קורא)

// ---------- הציור ----------
// דוכן קבלה: דלפק עם לוח קדמי, מגשים, ושלט על שני עמודים. החזית: ‎-Z
const deskShape = (col) => shape('crr-desk-' + col, (g) => {
  g.box(0, 0, 0, 1.7, 0.98, 0.62, { col, ao: 0.4 }); g.box(0, 0.98, 0, 1.84, 0.06, 0.76, { col: '#d9c7a2', skip: '' });
  for (const x of [-0.55, 0, 0.55]) g.box(x, 0.16, -0.315, 0.44, 0.66, 0.02, { col: '#ffffff', ao: 0.2 });
  for (const s of [-1, 1]) g.box(s * 0.86, 0, 0.2, 0.06, 2.3, 0.06, { col: '#3b4147' });
  g.box(-0.55, 1.04, 0.08, 0.36, 0.05, 0.28, { col: '#7d8790' }); g.box(-0.55, 1.09, 0.08, 0.3, 0.07, 0.22, { col: '#f3efe2' });
  g.box(0.62, 1.04, 0.12, 0.1, 0.13, 0.1, { col: '#2b3a55' }); g.bar([0.6, 1.1, 0.12], [0.57, 1.3, 0.1], 0.007, { col: '#c8102e' }); g.bar([0.64, 1.1, 0.12], [0.67, 1.28, 0.13], 0.007, { col: '#1d5fa8' });
});
function desk(R, sp, col, lines) {
  const o = deskShape(col);
  const sign = board(1.8, 0.46, 512, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, h - 10, w, 10); txt(g, lines[0], w / 2, h * 0.36, 52, '#fff', 800); txt(g, lines[1], w / 2, h * 0.75, 30, '#ffe9b8', 600); }, { glow: 0.35 });
  sign.position.set(0, 2.06, 0.16); sign.rotation.y = Math.PI; o.add(sign);
  return R.put(o, sp.x, sp.z, sp.h);
}
const satchel = () => shape('crr-satchel', (g) => {
  g.box(0, -0.2, 0, 0.36, 0.3, 0.15, { col: '#c9671f', ao: 0.45, skip: '' }); g.box(0, -0.02, 0.082, 0.37, 0.14, 0.02, { col: '#a84f14', skip: '' }); g.box(0, 0.1, 0, 0.34, 0.03, 0.14, { col: '#e58a3f', skip: '' });
  g.box(-0.08, 0.1, 0, 0.13, 0.07, 0.1, { col: '#f7f2e4', skip: '' }); g.box(0.07, 0.1, 0.01, 0.12, 0.09, 0.09, { col: '#e9eef6', skip: '' });
  for (const s of [-1, 1]) g.bar([s * 0.12, 0.11, -0.04], [s * 0.12, -0.18, -0.24], 0.015, { col: '#5d3312' });
  g.box(0, -0.09, 0.096, 0.07, 0.05, 0.012, { col: '#f2c230', skip: '' });
});
const BX = [-0.87, -0.29, 0.29, 0.87]; // מרכזי ארבע התיבות (מקומי)
const bankShape = () => shape('crr-bank', (g) => {
  const c = '#c9302c', d = '#8f1f1c';
  g.box(0, 0.72, 0.1, 2.46, 0.72, 0.24, { col: d, ao: 0.2, skip: 'f' }); // הגב והדפנות
  for (const x of [-1.2, -0.58, 0, 0.58, 1.2]) g.box(x, 0.72, -0.02, 0.06, 0.72, 0.36, { col: c });
  g.box(0, 0.72, -0.02, 2.46, 0.07, 0.36, { col: c, skip: '' }); g.box(0, 1.22, -0.02, 2.46, 0.24, 0.36, { col: c, skip: '' });
  g.quad([1.2, 0.79, 0.0], [-1.2, 0.79, 0.0], [-1.2, 1.22, 0.0], [1.2, 1.22, 0.0], { col: '#23110f' });
  g.box(0, 1.46, -0.05, 2.62, 0.05, 0.52, { col: '#f0e6d2', skip: '' });
  for (const s of [-1, 1]) { g.box(s * 1.0, 0, 0.05, 0.09, 0.74, 0.09, { col: '#4a4f55' }); g.box(s * 1.0, 0, 0.05, 0.3, 0.04, 0.3, { col: '#3a3f45' }); }
});
const doorShape = () => shape('crr-boxdoor', (g) => { g.box(0.26, 0, 0, 0.52, 0.42, 0.025, { col: '#e2483c', skip: '', ao: 0.15 }); g.box(0.26, 0.27, -0.016, 0.34, 0.035, 0.012, { col: '#3a1310', skip: '' }); g.box(0.46, 0.14, -0.02, 0.035, 0.05, 0.02, { col: '#f2c230', skip: '' }); });
const frameShape = () => shape('crr-boxsel', (g) => { for (const s of [-1, 1]) { g.box(s * 0.3, 0, 0, 0.03, 0.5, 0.03, { col: '#ffd23f', skip: '' }); g.box(0, s > 0 ? 0.47 : 0, 0, 0.6, 0.03, 0.03, { col: '#ffd23f', skip: '' }); } }, true);

function envelope(name, sub) {
  const o = shape('crr-env', (g) => g.box(0, 0, 0, 0.27, 0.012, 0.18, { col: '#efe7d2', skip: '' }));
  const f = board(0.265, 0.175, 256, (g, w, h) => {
    g.fillStyle = '#f7f1e0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d5c9a8'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(w / 2, h * 0.45); g.lineTo(w, 0); g.stroke();
    g.fillStyle = '#c8302c'; g.fillRect(12, 12, 34, 40); g.fillStyle = '#fff'; g.fillRect(18, 18, 22, 28);
    txt(g, name, w / 2, h * 0.58, 38, '#26304a', 800); txt(g, sub, w / 2, h * 0.82, 21, '#555', 600);
  });
  f.rotation.x = -Math.PI / 2; f.position.y = 0.0135; f.castShadow = false; o.add(f);
  return o;
}

// תיבות דואר ברחוב: { x, z, h, names: [4] }
function mailBank(R, sp, names) {
  const o = bankShape();
  const plates = board(2.32, 0.19, 1024, (g, w, h) => {
    g.fillStyle = '#c9302c'; g.fillRect(0, 0, w, h);
    names.forEach((n, i) => { const x = w / 2 - (BX[i] / 2.32) * w; g.fillStyle = '#fbf6e8'; g.fillRect(x - 112, 8, 224, h - 16); txt(g, n, x, h / 2 + 3, 52, '#23242a', 800); });
  });
  plates.position.set(0, 1.34, -0.205); plates.rotation.y = Math.PI; o.add(plates);
  const piv = BX.map((x) => { const d = doorShape(); d.position.set(x - 0.26, 0.79, -0.19); o.add(d); return d; });
  const sel = frameShape(); sel.visible = false; o.add(sel);
  R.put(o, sp.x, sp.z, sp.h);
  const y0 = o.position.y;
  return {
    o, names, sel, open: [0, 0, 0, 0],
    at: (i) => { const q = ahead(sp, sp.h, 0.16, BX[i]); return { x: q.x, y: y0 + 1.0, z: q.z }; },
    near: (p) => { const l = (p.x - sp.x) * Math.cos(sp.h) + (p.z - sp.z) * Math.sin(sp.h); let b = 0; for (let i = 1; i < 4; i++) if (Math.abs(BX[i] - l) < Math.abs(BX[b] - l)) b = i; return b; },
    select(i) { sel.visible = i >= 0; if (i >= 0) sel.position.set(BX[i], 0.755, -0.21); },
    door(i, k) { this.open[i] = k; piv[i].rotation.y = k * 1.9; },
  };
}
function swing(R, bank, i, to, sec, then) {
  const a = bank.open[i]; let t = 0;
  const f = (dt) => { t += dt / sec; bank.door(i, a + (to - a) * smooth(t)); if (t >= 1) { R.frames.delete(f); if (then) then(); } };
  R.frames.add(f);
}
const handPos = (R) => { const p = R.E.pos(), q = ahead(p, p.heading, 0.42, 0.18); return { x: q.x, y: (p.y || 0) + 1.02, z: q.z }; };
const clerkLook = (r, i = 0) => { const l = taxiLook(['suit', 'avrech', 'father'][i % 3], r); return l; };
const behind = (sp, d = 0.75, r = 0) => ({ ...ahead(sp, sp.h, -d, r), h: sp.h });
const front = (sp, d = 0.95, r = 0) => ahead(sp, sp.h, d, r);

// ---------- מצב 1: סבב מעטפות ----------
function envelopes(R) {
  const { E, r, s } = R, d = DATA;
  R.run = false;
  const base = shopDoor(E, 'דואר', E.api('world').poi(MARKET)) || shopNear(E, ['דואר'], E.api('world').poi(MARKET), 0, 420) || poiSpot(E, MARKET);
  const n = 5;
  const banks = chain(E, r, base.road, n, 55, 130, { cls: ['lane', 'street'], extra: 2.1, home: 420, end: 8 });
  const names = shuffle(r, d.names), list = [];
  let ni = 0;
  banks.forEach((sp, i) => {
    const alike = r() < 0.6 ? pick(r, d.alike) : null;
    const four = shuffle(r, alike ? [alike[0], alike[1], names[ni++ % names.length], names[ni++ % names.length]] : [0, 1, 2, 3].map(() => names[ni++ % names.length]));
    const uniq = [...new Set(four)]; while (uniq.length < 4) { const x = names[ni++ % names.length]; if (!uniq.includes(x)) uniq.push(x); }
    const k = i % 2 ? 2 : 1, to = shuffle(r, [0, 1, 2, 3]).slice(0, k);
    if (alike && !to.some((q) => alike.includes(uniq[q]))) to[0] = uniq.indexOf(alike[0]);
    list.push({ sp: wallNudge(E, sp), names: uniq, to });
  });
  const total = list.reduce((a, q) => a + q.to.length, 0);
  let sent = 0, cur = null, bank = null, env = null;
  desk(R, base, '#c9302c', ['דואר טורבו', 'מרכז השליחויות']);
  const clerk = R.man('crr-clerk', behind(base), clerkLook(r, 1));
  const bag = satchel(), top = front(base, 0.02, 0.1);
  R.put(bag, top.x, top.z, base.h, 1.27);
  R.car('courier_bike', { ...ahead(base.road, base.road.heading, 5), heading: base.road.heading, cls: base.road.cls });
  R.keep(() => bag.removeFromParent());
  R.hud(() => ({
    title: R.run ? 'סבב מעטפות' : 'תיק הדואר מחכה', left: R.run ? undefined : null,
    rows: [{ name: 'מעטפות שנמסרו', text: `${sent}/${total}`, k: sent / total, col: '#e06a1a' }, ...(cur ? [{ name: 'על המעטפה', text: 'משפחת ' + cur.name, on: true }] : [])],
    note: cur && R.near && bank ? `מולך: התיבה של ${bank.names[bank.pick]}` : R.run ? 'האופניים שלך ליד הדואר' : '',
  }));
  R.add({
    id: 'bag', at: () => front(base), label: 'דואר טורבו', r: 2, go: 'לך לדלפק של הדואר וקח את תיק השליחים', f: 'קח את תיק הדואר לגב', req: { foot: true },
    act() {
      R.gesture(clerk, 'give', 1.6);
      R.say(clerk, 'חמש כתובות בסמטאות. השם על המעטפה — השם על התיבה. בהצלחה!');
      R.P.gesture && R.P.gesture('take', 0.9);
      onBack(E, bag); R.bag = bag; bag.rotation.set(0, 0, 0);
      R.run = true;
    },
  });
  // השם על המעטפה מול השם על התיבה
  const post = (q, i, b) => ({
    id: 'post', at: () => front(q.sp, 0.95), label: 'תיבות דואר', r: 1.9, req: null, wait: true,
    go: () => `רכב לתיבות הדואר ${i + 1} מתוך ${list.length} — מעטפה למשפחת ${q.names[q.to[b]]}`,
    f: () => `הכנס לתיבה של ${bank ? q.names[bank.pick] : ''} (המעטפה: משפחת ${q.names[q.to[b]]})`,
    can: () => (E.pos().mode === 'foot' ? true : 'צא מהאופניים (E)'),
    enter(Q) {
      if (!q.bank) { if (R.lastBank) { const o = R.lastBank; R.after(12, () => { R.drop(o.o); }); } q.bank = R.lastBank = mailBank(R, q.sp, q.names); q.bank.pick = 0; }
      bank = q.bank; cur = { name: q.names[q.to[b]] }; env = null; Q.busy = false; Q.ok = false;
    },
    tick() {
      const p = E.pos(), t = R.cur, dd = D(p, q.sp);
      if (dd < 14 && p.mode === 'foot' && !env && !t.busy) { env = envelope('משפחת ' + cur.name, 'טורבו סיטי'); R.hand('carrySmall', env); }
      if (env && dd > 22 && !t.busy) { R.hand(null, null); R.drop(env); env = null; }
      const k = R.near && p.mode === 'foot' && !t.busy ? bank.near(p) : -1;
      if (k >= 0 && k !== bank.pick) { bank.pick = k; E.stepChanged(R.M); }
      bank.select(k);
      return t.ok;
    },
    act() {
      const t = R.cur, k = bank.pick, good = k === q.to[b];
      if (t.busy) return false;
      t.busy = true;
      bank.select(-1);
      if (!env) { env = envelope('משפחת ' + cur.name, 'טורבו סיטי'); }
      const from = handPos(R), to = bank.at(k);
      E.play('click');
      swing(R, bank, k, 1, 0.3, () => {
        R.hand(null, null); R.root.add(env); env.rotation.set(0.2, -q.sp.h, 0);
        R.P.gesture && R.P.gesture('give', 0.8);
        glide(R, env, from, to, 0.45, () => {
          if (good) { R.drop(env); env = null; sent++; if (R.bag) R.bag.scale.setScalar(1 - 0.35 * (sent / total)); swing(R, bank, k, 0, 0.35); R.after(0.3, () => { E.notify(`✓ משפחת ${cur.name}`, { kind: 'ok', ms: 1400 }); t.ok = true; }); } else {
            glide(R, env, to, from, 0.45, () => { R.drop(env); env = null; swing(R, bank, k, 0, 0.3); t.busy = false; });
            R.slip(`זו התיבה של ${q.names[k]}, והמעטפה של ${cur.name}`, 10);
          }
        });
      });
      return true;
    },
  });
  list.forEach((q, i) => q.to.forEach((_, b) => R.add(post(q, i, b))));
  R.onDone = () => { E.notify(R.errs ? 'כל המעטפות נמסרו' : 'כל המעטפות נמסרו — בלי אף טעות!', { kind: 'ok', ms: 3000 }); };
}
// הבנק צמוד לקיר, אם יש קיר ממש מאחורי המדרכה — אחרת על המדרכה
function wallNudge(E, sp) {
  const w = wallAt(E, sp);
  if (!w || D(w, sp) > 5.5) return sp;
  const q = { x: w.x + fx(w.h) * 0.28, z: w.z + fz(w.h) * 0.28, h: w.h, road: sp.road };
  return Math.abs(groundY(E, q.x, q.z) - groundY(E, sp.x, sp.z)) < 0.25 ? q : sp;
}

// ---------- מצב 2: שלוש חתימות ----------
const PW = 0.3, PH = 0.42;
function paper(doc, list) {
  const b = board(PW, PH, 384, () => {}, {});
  b.userData.sig = list.map(() => 0); // 0..1 — כמה מהחתימה כבר נכתבה; 2 — עם חותמת
  const draw = (g, w, h) => {
    g.fillStyle = '#fbfaf4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d3557'; g.fillRect(0, 0, w, 58); txt(g, 'עיריית טורבו סיטי', w / 2, 30, 30, '#fff', 800);
    txt(g, doc.title, w / 2, 92, 30, '#1c1e24', 800);
    [['על שם', doc.who], ['תאריך', doc.date], ['אגרה', doc.fee]].forEach(([a, v], i) => { txt(g, a + ':', w - 22, 136 + i * 34, 21, '#666', 600, 'right'); txt(g, v, w - 104, 136 + i * 34, 23, '#23242a', 700, 'right'); });
    list.forEach((o, i) => {
      const y = 262 + i * 88, k = b.userData.sig[i];
      g.strokeStyle = '#b9b4a6'; g.lineWidth = 2; g.beginPath(); g.moveTo(24, y + 36); g.lineTo(w - 24, y + 36); g.stroke();
      txt(g, `${i + 1}. ${o.role}`, w - 24, y - 16, 21, '#444', 700, 'right');
      if (k > 0) {
        g.save(); g.beginPath(); g.rect(w - 40 - 190 * Math.min(1, k), y - 12, 260, 60); g.clip();
        g.strokeStyle = '#1743a6'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath();
        for (let q = 0; q <= 44; q++) { const x = w - 44 - q * 4, yy = y + 14 + Math.sin(q * (0.9 + i * 0.17)) * (13 - q * 0.17) + Math.sin(q * 0.31 + i) * 7; if (q) g.lineTo(x, yy); else g.moveTo(x, yy); }
        g.stroke(); g.restore();
      }
      if (k >= 2) { g.save(); g.translate(82, y + 4); g.rotate(-0.22); g.strokeStyle = g.fillStyle = '#c8302c'; g.lineWidth = 5; g.strokeRect(-56, -26, 112, 52); txt(g, 'אושר', 0, 2, 32, '#c8302c', 800); g.restore(); }
    });
  };
  b.userData.redraw(draw);
  b.userData.sign = (i, k) => { b.userData.sig[i] = k; b.userData.redraw(draw); };
  const o = shape('crr-clip', (g) => { g.box(0, -0.008, 0, PW + 0.03, 0.012, PH + 0.04, { col: '#7a5230', skip: '' }); g.box(0, 0.004, -PH / 2 + 0.01, 0.12, 0.014, 0.05, { col: '#aeb4ba', skip: '' }); });
  b.rotation.x = -Math.PI / 2; b.position.y = 0.0055; o.add(b);
  o.userData.paper = b;
  return o;
}
function signatures(R) {
  const { E, r } = R, d = DATA, hall = E.api('world').poi('city_hall');
  R.run = false;
  const base = poiSpot(E, 'city_hall') || sideSpot(E, hall.x, hall.z, { maxDist: 150, end: 4 });
  const doc = pick(r, d.docs);
  const offs = shuffle(r, d.offices).map((o) => ({ ...o, sp: poiSpot(E, o.poi) })).filter((o) => o.sp && D(o.sp, base) > 60 && D(o.sp, base) < 900);
  const list = offs.slice(0, 3); R._doc = doc;
  const twist = shuffle(r, ['quiz', 'break', 'plain']);
  desk(R, base, '#1d3557', ['עיריית טורבו סיטי', 'מזכירות']);
  const clerk = R.man('crr-clerk', behind(base), clerkLook(r, 0));
  const pap = paper(doc, list), P0 = pap.userData.paper;
  const dt0 = front(base, 0.08, 0.02);
  R.put(pap, dt0.x, dt0.z, base.h, 1.055);
  R.car('courier_scooter', { ...ahead(base.road, base.road.heading, 5), heading: base.road.heading, cls: base.road.cls });
  let done = 0, have = false;
  R.extra = () => list.slice(done + 1).map((o) => ({ x: o.sp.x, z: o.sp.z, label: o.role }));
  R.hud(() => ({
    title: 'סבב חתימות', left: R.run ? undefined : null,
    rows: list.map((o, i) => ({ name: `${i + 1}. ${o.role}`, text: i < done ? '✓ חתום' : o.name, ok: i < done, on: i === done && have })),
    note: have ? `${doc.title} · ${doc.who} · ${doc.date}` : '',
  }));
  const take = () => { pap.rotation.set(0, 0, 0); R.hand('carrySmall', pap, { ry: 0 }); have = true; };
  // ברכב — המסמך בתיק; ברגל — ביד
  R.every = () => {
    if (!have || R.signing) return null;
    const foot = E.pos().mode === 'foot';
    if (foot !== R.inHand) { R.inHand = foot; R.hand(foot ? 'carrySmall' : null, foot ? pap : null); }
    return null;
  };
  R.add({
    id: 'take', at: () => front(base), label: 'העירייה', r: 2, go: 'סע למזכירות העירייה וקח את המסמך', f: `קח את המסמך: ${doc.title}`, req: { foot: true },
    act() { R.gesture(clerk, 'give', 1.6); R.say(clerk, `שלוש חתימות, לפי הסדר שעל המסמך: ${list.map((o) => o.role).join(', ')}. ואז בחזרה אליי.`); take(); R.inHand = true; R.run = true; },
  });
  list.forEach((o, i) => {
    const kind = twist[i % 3], id = 'crr-off' + i;
    let out = null;
    const setup = () => {
      if (o.desk) return;
      o.desk = desk(R, o.sp, ['#2f6b57', '#5b3a7a', '#7a4a1e'][i], [o.name, o.role]);
      out = kind === 'break' ? ahead(o.sp, o.sp.h + Math.PI / 2, 7.5, 0) : null;
      if (out && (E.api('city').onRoad(out.x, out.z) || Math.abs(groundY(E, out.x, out.z) - groundY(E, o.sp.x, o.sp.z)) > 0.4)) out = ahead(o.sp, o.sp.h - Math.PI / 2, 7.5, 0);
      o.man = R.man(id, out ? { ...out, h: o.sp.h } : behind(o.sp), clerkLook(r, i));
      if (out && R.N) R.N.gesture(id, 'watch', 3);
    };
    R.add({ id: 'ride', at: () => o.sp, label: `${o.role} · ${o.name}`, r: 30, go: `סע אל ${o.role} — ${o.name} (חתימה ${i + 1} מתוך 3)`, req: null, tick: () => { if (D(E.pos(), o.sp) < 130) setup(); return D(E.pos(), o.sp) < 30; }, done: setup });
    if (kind === 'break') R.add({
      id: 'call', at: () => out || o.sp, label: o.role, r: 2.6, req: { foot: true }, go: `${o.role} יצא רגע החוצה — גש אליו`, f: `קרא ל${o.role.replace(/^ה/, '')}`, enter: setup,
      act() { R.say(id, 'כן, כן, אני חוזר לדלפק. רגע אחד של אוויר…'); const b = behind(o.sp); if (R.N && o.man) { R.N.walkTo(id, b.x, b.z, 1.6); R.after(5.5, () => R.move(id, b)); } },
    });
    if (kind === 'quiz') R.add({
      id: 'quiz', at: () => front(o.sp), label: o.role, r: 2, req: { foot: true }, go: `גש לדלפק של ${o.role}`, f: 'הצג את המסמך', wait: true, enter(Q) { setup(); Q.done1 = false; },
      act() {
        const t = R.cur, f = pick(r, ['who', 'date', 'fee']);
        const q = { who: 'על שם מי המסמך?', date: 'מה התאריך שעל המסמך?', fee: 'כמה האגרה?' }[f];
        const opt = shuffle(r, [doc[f], ...shuffle(r, d.docs.filter((x) => x[f] !== doc[f])).slice(0, 2).map((x) => x[f])]);
        R.say(id, 'לפני שאני חותם — ' + q);
        R.ask(`${o.role}: ${q}`, opt, (k) => { if (opt[k] === doc[f]) { R.say(id, 'נכון מאוד. נחתום.'); t.done1 = true; } else { R.slip('לא מה שכתוב במסמך', 8); R.say(id, 'לא… תסתכל שוב במסמך.'); } });
        return true;
      },
      tick: () => R.cur.done1,
    });
    R.add({
      id: 'sign', at: () => front(o.sp), label: o.role, r: 2, req: { foot: true }, go: `גש לדלפק של ${o.role}`, f: `תן ל${o.role.replace(/^ה/, '')} לחתום`, wait: true,
      enter(Q) { setup(); Q.k = -1; },
      act() {
        const t = R.cur; if (t.k >= 0) return false;
        t.k = 0; R.signing = true; R.hand(null, null); R.inHand = null;
        const top = front(o.sp, 0.06);
        R.put(pap, top.x, top.z, o.sp.h + Math.PI, 1.055);
        R.gesture(id, 'work', 3); R.lock(true);
        const y = pap.position.y, a = front(o.sp, 0.75, 1.0);
        R.cam({ x: a.x, y: y + 0.85, z: a.z }, { x: top.x, y: y + 0.03, z: top.z }, { sec: 4.2, fov: 40, blend: 0.5 });
        E.play('click');
        return true;
      },
      tick(dt) {
        const t = R.cur; if (t.k < 0) return false;
        const was = t.k; t.k += dt; E.lockMark(true);
        const p = clamp((t.k - 0.7) / 1.6, 0, 1);
        if (p > 0 && t.k < 2.5 && Math.floor(was * 14) !== Math.floor(t.k * 14)) P0.userData.sign(i, Math.max(0.02, p));
        if (was < 2.8 && t.k >= 2.8) { P0.userData.sign(i, 2); E.play('click'); }
        return t.k > 4.1;
      },
      done() { done++; R.signing = false; R.lock(false); take(); R.inHand = true; R.P.cameraCut(null); R.gesture(id, 'nod', 1.4); E.notify(`${o.role} חתם · ${done} מתוך 3`, { kind: 'ok' }); R.after(8, () => { if (done < 4 && R.N) R.bye(id, o.sp.road.heading); }); },
    });
  });
  R.add({
    id: 'back', at: () => front(base), label: 'מזכירות העירייה', r: 2, req: null, go: 'החזר את המסמך החתום למזכירות העירייה', f: 'מסור את המסמך החתום',
    can: () => (E.pos().mode === 'foot' ? true : 'צא מהקטנוע (E)'), wait: true, enter(Q) { Q.k = -1; },
    act() { const t = R.cur; if (t.k >= 0) return false; t.k = 0; have = false; R.tEnd = R.M.t; R.hand(null, null); const q = front(base, 0.08); R.put(pap, q.x, q.z, base.h, 1.055); R.gesture(clerk, 'thanks', 2); R.say(clerk, R.left() > 0 ? 'שלוש חתימות, והכול לפי הסדר. עבודה נקייה!' : 'הכול חתום. קצת מאוחר, אבל תודה.'); return true; },
    tick(dt) { const t = R.cur; if (t.k >= 0) t.k += dt; return t.k > 2.2; },
  });
}

// ---------- מצב 3: שליחות דחופה ----------
function rush(R) {
  const { E, r } = R, d = DATA, near = E.pos();
  R.run = false;
  const J = R.s.item || d.rush[0];
  let from = shopNear(E, J.from, near, 30, 900, r) || shopNear(E, J.from, E.api('world').poi(MARKET), 0, 900, r) || poiSpot(E, MARKET);
  const to = chain(E, r, from, 1, 420, 760, { extra: 1.7 })[0] || poiSpot(E, 'city_square');
  const moved = r() < 0.6 ? chain(E, r, to, 1, 110, 210, { extra: 1.7 })[0] : null;
  let dest = to, item = null, state = 'shop', cond = 100, hit = 0;
  const frag = J.spec.fragile || 0;
  desk(R, from, '#e06a1a', [from.name || 'איסוף', 'איסוף שליחויות']);
  const seller = R.man('crr-clerk', behind(from), clerkLook(r, 2));
  item = parcelMesh({ ...J.spec, name: J.item }, null).group || null;
  const M0 = R.M;
  if (item) { const q = front(from, 0.05, 0.1); R.put(item, q.x, q.z, from.h, 1.04); }
  R.car('courier_moto', { ...ahead(from.road, from.road.heading, 5), heading: from.road.heading, cls: from.road.cls });
  const vid = () => R.vid('courier_moto');
  const tail = () => { const v = E.vehicle(vid()); return v ? ahead(v, v.heading, -1.35) : null; };
  const who = pick(r, ['man', 'man', 'bachur']);
  let man = null;
  const place = () => { if (man) R.N.despawn(man); man = R.man('crr-cust', { x: dest.x, z: dest.z, h: dest.h }, customerLook(who, 1 + Math.floor(r() * 9999))); };
  const mins = () => (state === 'ride' ? { rows: frag ? [{ name: J.item, text: Math.round(cond) + '%', k: cond / 100 }] : [{ name: J.item, text: 'בארגז' }] } : { rows: [{ name: J.item, text: state === 'shop' ? 'בחנות' : 'אצלך', on: true }] });
  R.hud(() => ({ title: 'שליחות דחופה', left: R.run ? undefined : null, ...mins(), note: state === 'shop' ? J.ask : frag ? 'שביר — בלי מכות ובלי החלקות' : 'השעון רץ!' }));
  R.onEvent = (type, e) => {
    if (type !== 'vehicle:collision' || state !== 'ride' || !e || e.vid !== E.pos().vid) return;
    const k = Number(e.impulse) || 4;
    if (k < 3 || (e.other === 'terrain' && k < 6) || M0.t - hit < 1.2) return;
    hit = M0.t;
    const h = clamp(5 + (k - 3) * 2.2, 5, 30) * (0.35 + frag);
    cond = clamp(cond - h, 0, 100); R.dmg = clamp(100 - cond, 0, 100);
    if (frag) E.notify(cond > 40 ? 'אוי! זה שביר — לאט' : `${J.item}: המצב גרוע. עוד מכה וזהו`, { kind: 'warn', ms: 2200 });
    if (cond <= 0 && frag) R.failed = 'damage';
  };
  R.every = (dt) => {
    if (R.run && R.left() < -70) return { fail: 'time' };
    if (man && R.N && D(E.pos(), dest) < 60) { if (!R.waving) { R.waving = true; R.N.wave(man, true); } } else if (man && (R.wT = (R.wT || 0) - dt) <= 0) { R.wT = 6; R.gesture(man, 'watch', 2); }
    return null;
  };
  R.add({
    id: 'shop', at: () => front(from), label: from.name || 'איסוף', r: 2, req: { foot: true }, go: `סע ל${from.name || 'חנות'} וקח ${J.item}`, f: `קח: ${J.item}`,
    act() { R.gesture(seller, 'give', 1.4); R.say(seller, J.ask); state = 'hand'; if (item) R.hand(Math.max(...J.spec.size) < 0.25 ? 'carrySmall' : 'carry', item); R.run = true; place(); },
  }, {
    id: 'load', at: tail, label: 'הקטנוע', r: 1.7, req: { foot: true }, go: 'לך לקטנוע ושים בארגז האחורי', f: 'שים בארגז של הקטנוע',
    enter() { if (!E.vehicle(vid())) R.car('courier_moto', { ...from.road }); },
    act() {
      const v = E.vehicle(vid()), a = handPos(R);
      R.hand(null, null);
      if (item && v) { R.root.add(item); item.rotation.set(0, -v.heading, 0); const q = ahead(v, v.heading, -0.72); glide(R, item, a, { x: q.x, y: (v.y || 0) + 1.0, z: q.z }, 0.45, () => { item.visible = false; }); }
      state = 'ride'; E.play('click');
    },
  }, {
    id: 'ride', at: () => dest, label: 'הלקוח', r: 16, req: { role: 'courier_moto' }, go: () => `סע ללקוח עם ${J.item} — מהר!`,
    enter(Q) { Q.d0 = 0; },
    tick() {
      const t = R.cur, p = E.pos(), dd = D(p, dest);
      if (!t.d0) t.d0 = dd;
      if (moved && !R.movedDone && dd < t.d0 * 0.45 && dd > 60) {
        R.movedDone = true; dest = moved; place(); R.waving = false;
        R.t0 += 15; // הכתובת התרחקה — עוד קצת זמן
        E.play('phoneRing'); E.say(R.M, { kind: 'msg', lines: [{ id: 'crr.moved', char: 'client', text: pick(r, d.moved) }] });
        E.flash('הכתובת השתנתה!', 2000, 'warn'); E.stepChanged(R.M);
      }
      return dd < 16 && p.kmh < 8;
    },
  }, {
    id: 'unload', at: tail, label: 'הארגז', r: 1.8, req: { foot: true }, go: 'גש לארגז האחורי', f: `הוצא: ${J.item}`,
    act() { state = 'hand'; if (item) { item.visible = true; R.hand(Math.max(...J.spec.size) < 0.25 ? 'carrySmall' : 'carry', item); } E.play('click'); },
  }, {
    id: 'give', at: () => (man && R.N && R.N.get(man)) || dest, label: 'הלקוח', r: 2.1, req: { foot: true }, go: 'תן ללקוח', f: `מסור: ${J.item}`, wait: true, enter(Q) { Q.k = -1; },
    act() {
      const t = R.cur; if (t.k >= 0) return false;
      t.k = 0; R.tEnd = R.M.t; if (R.N && man) R.N.wave(man, false);
      R.hand('give', item); R.gesture(man, 'take', 1.4);
      R.after(0.7, () => { R.hand(null, null); if (item) { item.scale.setScalar(0.85); if (!(R.N && man && R.N.hold(man, item))) R.drop(item); } });
      const late = R.left() <= 0;
      R.say(man, cond < 45 && frag ? 'הגיע… אבל קיבל מכות בדרך. בפעם הבאה לאט יותר.' : late ? 'הגעת, תודה. חבל שלא קצת קודם.' : J.thanks);
      return true;
    },
    tick(dt) { const t = R.cur; if (t.k >= 0) t.k += dt; return t.k > 2.4; },
  });
  R.keep(() => { try { if (R.N && man && R.N.get(man)) R.N.hold(man, null); } catch { /* */ } R.drop(item); });
  R.onDone = () => { if (R.N && man) R.N.hold(man, null); R.drop(item); R.bye(man, dest.road.heading); };
}

const MODES = { envelopes, signatures, rush };
const H = handlerOf((R) => (MODES[R.s.mode] || envelopes)(R), COL);

export default {
  id: 'courier', name: 'שליחויות', after: 'm05', lic: null, color: COL, icon: 'parcel', data: 'jobs/courier.json', giver: 'rivi',
  desc: 'ברגל, באופניים ובקטנוע: מעטפות בסמטאות, מסמכים לחתימה ושליחויות דחופות',
  depot: (ctx) => {
    const w = ctx.api('world').poi(MARKET);
    let b = null;
    try { for (const s of ctx.api('city').shops()) if (s.kind === 'דואר' && s.sign && (!b || D(s.sign, w) < D(b, w))) b = s.sign; } catch { b = null; }
    return b ? { x: b.x + b.nx * 3, z: b.z + b.nz * 3, r: 9, name: 'דואר טורבו — מרכז השליחויות', sub: 'להתחיל שליחות' } : { x: w.x, z: w.z, r: 14, name: 'מרכז השליחויות', sub: 'להתחיל שליחות' };
  },
  quote: [{ distance: 450, timeLimit: 230 }, { distance: 1500, timeLimit: 330 }],
  roles: {
    courier_bike: { types: ['bicycle', 'scooter'], name: 'האופניים', color: 0xe06a1a },
    courier_scooter: { types: ['scooter', 'courier'], name: 'הקטנוע', color: 0xc8312b },
    courier_moto: { types: ['courier', 'scooter'], name: 'קטנוע השליחים', color: 0xe06a1a },
  },
  variants: [{ id: 'envelopes', name: 'סבב מעטפות' }, { id: 'signatures', name: 'שלוש חתימות' }, { id: 'rush', name: 'שליחות דחופה' }],
  makeJob(J) {
    DATA = J.data || DATA;
    if (!DATA) return null;
    const r = () => J.E.rng().next();
    if (J.v.id === 'signatures') return jobDef(J, 'courier_run', { time: 330, distance: 1500, objective: 'מסמך אחד, שלוש חתימות', summary: 'לוקחים מסמך מהעירייה, מחתימים שלושה בעלי תפקיד לפי הסדר ומחזירים אותו חתום.', intro: [{ id: 'crr.i2', char: 'rivi', text: 'יוסף, בעירייה מחכה מסמך שצריך שלוש חתימות עוד היום. קטנוע יש, זמן — פחות.' }], done: [{ id: 'crr.d2', char: 'rivi', text: 'התקשרו מהעירייה: המסמך חתום ובתיק. כל הכבוד!' }], fail: [{ id: 'crr.f2', char: 'rivi', text: 'המסמך לא חזר חתום. ננסה שוב מחר בבוקר.' }], step: { padW: 1.4, padL: 2.4 } });
    if (J.v.id === 'rush') {
      const item = pick(r, DATA.rush);
      const t = { cake: 185, glasses: 175, meds: 165 }[item.id] || 160;
      return jobDef(J, 'courier_run', { time: t, distance: 700, objective: `שליחות דחופה: ${item.item}`, summary: `פריט אחד, שעון קצר: ${item.item}. ${item.ask}`, intro: [{ id: 'crr.i3', char: 'rivi', text: `דחוף! ${item.item} — מהחנות ישר ללקוח. קטנוע השליחים מחכה ליד.` }], done: [{ id: 'crr.d3', char: 'rivi', text: 'הלקוח כבר התקשר להודות. מהיר ומסודר, בדיוק כמו שצריך.' }], fail: [{ id: 'crr.f3', char: 'rivi', text: 'הלקוח לא יכול היה לחכות יותר. לא נורא — יש עוד שליחויות.' }], step: { item } });
    }
    return jobDef(J, 'courier_run', { time: 270, distance: 500, objective: 'סבב מעטפות בסמטאות', summary: 'תיק דואר על הגב ואופניים: מתאימים את השם שעל המעטפה לשם שעל התיבה.', intro: [{ id: 'crr.i1', char: 'rivi', text: 'יוסף, בדואר ליד השוק יש תיק מלא מעטפות לסמטאות. אופניים מחכים לך שם. שים לב לשמות על התיבות!' }], done: [{ id: 'crr.d1', char: 'rivi', text: 'כל המעטפות בתיבות. השכונה אומרת תודה!' }], fail: [{ id: 'crr.f1', char: 'rivi', text: 'יותר מדי מעטפות בתיבות הלא נכונות… נתחיל סבב חדש.' }] });
  },
  handlers: { courier_run: H },
};

