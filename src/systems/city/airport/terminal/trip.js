// הטיול: מסלול נוסע אחד, אמיתי, מהכרטיס ועד המונית הביתה.
//   כרטיס (דלפק החברה) ← מסירת מזוודה ← בידוק ← שער ← טיסה (מבט מהחלון על העיר) ← חזרה: ביקורת גבולות ← המזוודה שלך על הסרט ← מכס ← מוניות
// הטיסה היא מהלוח החי של השדה: אותה חברה, אותו מספר, אותו שער. מטוס עומד בשער 6–9 דקות: מוכרים רק טיסה שמספיקים להגיע אליה
// (ולמטוס שכבר נחת), ואם היא יצאה בלי הנוסע — הכרטיס עובר לטיסה הבאה (follow). index.js קורא לכאן: buy/dropBag/board מהתפריטים, event() מהמעברים,
// update/frame בכל צעד ופריים. כאן נמצאים גם הסימון של היעד הבא, המזוודה של יוסף, השורה שלמעלה, ומבט החלון בטיסה.
import * as THREE from 'three';
import { AIRLINES, ZSEC, pickFlight, hhmm } from './plan.js';
import { lookAtWorld } from '../../../../shared/view_focus.js';

export const TICKET = 240;      // הלוך וחזור
const BAG = '#e0582f';
const STEPS = { bag: 'למסור את המזוודה בדלפק', security: 'לעבור בבידוק', gate: 'ללכת לשער', border: 'לעבור בביקורת הגבולות', claim: 'לקחת את המזוודה מהסרט', customs: 'לעבור במכס', exit: 'לצאת אל המוניות' };
const ORDER = Object.keys(STEPS);
const CSS = `
.tc-trip{position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:21;display:flex;align-items:center;gap:12px;direction:rtl;padding:7px 14px;border-radius:12px;background:rgba(14,24,34,.86);border:1px solid rgba(242,194,48,.45);color:#f3f7fa;font:600 15px "Rubik","Assistant","Heebo",Arial,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.3);pointer-events:none;white-space:nowrap}
.tc-trip b{color:#ffd25a;font-weight:800}.tc-trip i{font-style:normal;color:#9fc3dd;font-size:13px}
.tc-trip .d{display:flex;gap:4px}.tc-trip .d u{width:8px;height:8px;border-radius:4px;background:rgba(255,255,255,.22)}.tc-trip .d u.on{background:#ffd25a}
.tc-fly{position:fixed;inset:0;z-index:30;pointer-events:none;overflow:hidden;direction:rtl;font-family:"Rubik","Assistant","Heebo",Arial,sans-serif;opacity:0;transition:opacity .5s}
.tc-fly.on{opacity:1}
.tc-fly .w{position:absolute;left:50%;top:44%;width:min(118vh,78vw);height:66vh;transform:translate(-50%,-50%);border-radius:30vh/27vh;box-shadow:0 0 0 1.2vh #b9b3a7,0 0 0 3.4vh #ece7dc,0 0 0 4vh #c9c3b7,0 0 0 200vmax #d9d3c7,inset 0 0 0 1vh rgba(60,66,72,.55),inset 0 1.6vh 5vh rgba(0,0,0,.5)}
.tc-fly .w:after{content:"";position:absolute;inset:0;border-radius:inherit;background:linear-gradient(115deg,rgba(255,255,255,.16) 0,rgba(255,255,255,0) 26%,rgba(255,255,255,0) 70%,rgba(255,255,255,.08) 100%)}
.tc-fly .s{position:absolute;left:0;right:0;bottom:0;height:13vh;background:linear-gradient(#8f8a80 0,#cfc9bd 7%,#b9b3a7 100%);box-shadow:0 -4px 16px rgba(0,0,0,.25)}
.tc-fly .p{position:absolute;left:50%;bottom:2.6vh;transform:translateX(-50%);display:flex;gap:26px;align-items:center;padding:12px 24px;border-radius:14px;background:#0f1b27;color:#f3f7fa;font-size:18px;font-weight:600;box-shadow:0 6px 22px rgba(0,0,0,.4)}
.tc-fly .p b{color:#ffd25a;font-size:22px}.tc-fly .p em{font-style:normal;color:#8fd0ff;min-width:128px;text-align:center}.tc-fly .p k{padding:2px 9px;border-radius:7px;background:#ffd25a;color:#14202c;font-weight:800}
`;
let styled = false;
const el = (c, html = '') => { if (!styled) { styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); } const e = document.createElement('div'); e.className = c; e.innerHTML = html; document.body.appendChild(e); return e; };

/** הסימון והמזוודה — בתוך הקבוצה של הטרמינל (נבנה עם המקום, כדי שיהיה מוכן בכרטיס) */
export function createTripFx(group, bagMesh) {
  const m = new THREE.MeshBasicMaterial({ color: 0xffc93c, transparent: true, opacity: 0.9, depthWrite: false }); m.fog = false;
  const cone = new THREE.ConeGeometry(0.24, 0.46, 4).rotateX(Math.PI), ring = new THREE.RingGeometry(0.62, 0.74, 32).rotateX(-Math.PI / 2);
  const mark = new THREE.Group(), a = new THREE.Mesh(cone, m), b = new THREE.Mesh(ring, m); mark.add(a, b); mark.visible = false; mark.name = 'terminal-trip-mark';
  const bag = new THREE.Group(); bag.name = 'terminal-trip-bag'; bag.add(bagMesh); bag.visible = false; group.add(mark, bag);
  return { mark, arrow: a, ring: b, bag, inner: bagMesh, dispose() { group.remove(mark, bag); cone.dispose(); ring.dispose(); m.dispose(); } };
}

export function createTrip(o) {
  const { ctx, P, A, L, call, toast, nowMin, flights, skip } = o;
  let t = null, bar = null, barKey = '', fly = null, drop = null, spin = 0, tilt = 0;
  const deskX = (id) => { const c = P.checkin.find((q) => q.airline === id); return c ? c.x : 0; }, bags = () => (o.bags ? o.bags() : null);
  // התג: TC ו-5 ספרות, מהטיסה ומהדקה
  const tagOf = (f) => { let h = 0x811c9dc5; for (const c of `${f.code}${f.num}:${Math.floor(nowMin())}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0; return 'TC-' + (10000 + (h % 90000)); };
  // איפה המזוודה: בדרך הלוך מספרת הסימולציה (ground/bags.js); בחזרה, ואם אין סימולציה — מכאן. הטלפון מקשיב לאותו אירוע
  const say = (stage, he) => { if (t && t.tag) ctx.emit('airport:bagtag', { tag: t.tag, stage, he, flight: `${t.code} ${t.num}`, city: t.city }); };
  let minute = -1, warned = 0;
  // כמה דקות משחק צריך עד שער n, בהליכה רגילה, מהמקום שבו עומדים (לפני הבידוק — דרך המעבר), ועוד רגע לדלפק ולמזוודה
  const need = (n) => {
    const g = gateOf(n), q = o.where() || { x: 0, z: 15 }, air = q.z > ZSEC, x = air ? q.x : 0, z = air ? q.z : ZSEC;
    return ((air ? 0 : Math.hypot(q.x, ZSEC - q.z) + 25) / 2.6 + (Math.abs(g.rot.x + 3.6 - x) + Math.abs(48 - z)) / 2.6 + (air ? 12 : 35)) * ((ctx.clock && ctx.clock.scale) || 1);
  };
  // קודם כול טיסה שהמזוודה עוד מספיקה לעלות עליה (הרכבת שלה עוד לא יצאה מאולם המיון)
  const next = (id = null) => {
    const B = bags(), pick = (F) => pickFlight(F, P.gates, nowMin(), need, id);
    return (B && pick(flights().filter((f) => f.plane && B.eta(f.plane, deskX(f.airline)) != null))) || pick(flights());
  };
  const mine = () => (t ? flights().find((f) => f.kind === 'dep' && f.airline === t.airline && f.num === t.num) || null : null);
  const take = (f) => { t.airline = f.airline; t.city = f.city; t.code = f.code; t.num = f.num; t.gate = f.gate; t.plane = f.plane || null; t.at = hhmm(f.t + f.late); t.wait = false; };
  /** פעם בדקת משחק, עד העלייה למטוס: השער והשעה לפי הלוח; הטיסה יצאה — עוברים לבאה של אותה חברה, ואם אין — של חברה אחרת */
  function follow() {
    const m = Math.floor(nowMin()); if (!t || fly || m === minute || ORDER.indexOf(t.step) > 2) return; minute = m;
    const f = mine();
    if (f && f.pos < 3) {
      if (gateOf(f.gate) && f.gate !== t.gate) { take(f); toast(`השער הוחלף: הטיסה ל${t.city} יוצאת משער ${t.gate}`, 'plane', 5200); ctx.emit('terminal:trip', { step: t.step, city: t.city, gate: t.gate }); }
      t.at = hhmm(f.t + f.late); if (f.st === 'final' && warned !== f.num) { warned = f.num; toast(`קריאה אחרונה לטיסה ל${t.city}, שער ${t.gate}`, 'plane', 4200); }
      return;
    }
    const was = t.wait ? null : t.city, n = next(t.airline) || next();
    if (!n) { if (!t.wait) { t.wait = true; toast(`הטיסה ל${was} יצאה. הכרטיס עובר לטיסה הבאה — עוד רגע יהיה שער`, 'plane', 5600); } return; }
    const moved = n.airline !== t.airline, B = bags(); take(n);
    if (B && t.plane) { if (t.step === 'bag') B.reserve(t.plane, 90); else B.drop(t.plane, t.tag, deskX(t.airline)); }   // והמזוודה איתו
    ctx.emit('terminal:trip', { step: t.step, city: t.city, gate: t.gate });
    toast(`${was ? `הטיסה ל${was} יצאה. ` : ''}הכרטיס שלך עבר ${moved ? `ל${n.name}, ` : ''}לטיסה ${t.code} ${t.num} ל${t.city} · ${t.at} · שער ${t.gate}`, 'plane', 7000);
  }
  const gateOf = (n) => P.gates.find((g) => g.gate === n);
  function target() {
    if (!t) return null;
    if (t.step === 'bag') { const c = P.checkin.find((q) => q.airline === t.airline); return { x: c.x, z: 17.7, lv: 0 }; }
    if (t.step === 'security') return { x: P.lanes[2].arch, z: 23.4, lv: 0 };
    if (t.step === 'gate' && t.wait) return { x: 0, z: 42, lv: 0 };   // ליד לוח היציאות
    if (t.step === 'gate') { const g = gateOf(t.gate); return { x: g.rot.x + 3.6, z: 48.3, lv: 0 }; }
    if (t.step === 'border') return { x: A.booths[1].x - 1, z: A.booths[1].z + 1.7, lv: 1 };
    if (t.step === 'claim') { const q = o.belts() && o.belts().ownAt(); if (q) return { x: q.x, z: q.z, lv: 1, up: 0.7, bag: true }; const c = A.carousels[t.belt - 1]; return { x: c.x, z: c.z0 - c.r - 2, lv: 1 }; }
    if (t.step === 'customs') return { x: 157, z: 30, lv: 1 };
    return { x: A.exitTaxi.x, z: A.exitTaxi.z + 1.6, lv: 1 };
  }
  function set(step) { if (!t) return; t.step = step; ctx.emit('terminal:trip', { step, city: t.city, gate: t.gate }); }
  function done() { const c = t.city; t = null; ctx.emit('terminal:trip', { step: 'done', city: c }); toast(`הטיול ל${c} הושלם · ברוך שובך הביתה!`, 'trophy', 5200); }
  // השורה שלמעלה: לאן, מה עכשיו, כמה מטרים
  function paint(st) {
    if (!t || !st) { if (bar) { bar.remove(); bar = null; barKey = ''; } return; }
    const g = target(), far = g.lv !== st.lv, d = far ? null : Math.round(Math.hypot(g.x - st.x, g.z - st.z) / 5) * 5, i = ORDER.indexOf(t.step);
    const fl = i < 3 && !t.wait && t.at ? ' · ' + t.at : '', txt = t.step === 'gate' ? (t.wait ? 'לחכות לשער של הטיסה הבאה' : `ללכת לשער ${t.gate}`) : t.step === 'claim' ? `לקחת את המזוודה מסרט ${t.belt}` : STEPS[t.step], key = t.step + d + t.gate + t.num + t.wait + fl; if (key === barKey) return; barKey = key;
    if (!bar) bar = el('tc-trip'); bar.innerHTML = `<span>${t.wait ? '✈ הטיסה הבאה' : `✈ ${t.city} · ${t.code} ${t.num}${fl}`}</span><b>${txt}</b><i>${far ? (st.lv ? 'במפלס ההמראות' : 'במפלס הנחיתות') : d > 4 ? d + " מ'" : 'כאן'}</i><span class="d">${ORDER.map((_, k) => `<u class="${k <= i ? 'on' : ''}"></u>`).join('')}</span>`;
  }

  // ---------- הטיסה: מבט מחלון המטוס ----------
  const rw = L.runway, cr = (a, b, c, d, u) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
  const Y = (Number.isFinite(rw.y) ? rw.y : L.ground + 0.08) + 3.4, OUT = [[rw.x0 + 260, Y, rw.z], [rw.x0 + 700, Y, rw.z], [rw.x0 + 1050, Y + 46, rw.z], [2720, 170, rw.z - 170], [2920, 215, 2850], [2680, 235, 2050], [2480, 245, 1330], [1850, 250, 960], [1050, 240, 800], [330, 235, 800], [-60, 260, 1150]];
  const BACK = [[380, 250, 2800], [640, 190, 3230], [1000, 110, rw.z - 40], [rw.x0 + 60, 34, rw.z], [rw.x0 + 420, Y, rw.z], [rw.x0 + 760, Y, rw.z], [rw.x0 + 900, Y, rw.z]];
  function path(pts) { const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2])); return { len: S[S.length - 1], at(s) { let i = 0; while (i < pts.length - 2 && s > S[i + 1]) i++; const u = Math.min(1, Math.max(0, (s - S[i]) / (S[i + 1] - S[i]))), q = (k) => pts[Math.max(0, Math.min(pts.length - 1, k))]; return [0, 1, 2].map((c) => cr(q(i - 1)[c], q(i)[c], q(i + 1)[c], q(i + 2)[c], u)); } }; }
  const LEGS = { out: { p: path(OUT), sec: 34, v: (u) => (u < 0.2 ? u * u * 2.6 : 0.104 + (u - 0.2) * 1.12) }, back: { p: path(BACK), sec: 17, v: (u) => 1 - (1 - u) * (1 - u) * 0.62 - (1 - u) * 0.38 } };
  /** טיסה אחת; מסתיימת בעצמה או ב-F */
  function leg(kind, info) {
    return new Promise((resolve) => {
      const q = LEGS[kind]; call('ui', 'cine', true);
      const box = el('tc-fly', `<div class="w"></div><div class="s"></div><div class="p"><span><b>${info.title}</b> · ${info.sub}</span><em></em><span><k>F</k> לדלג</span></div>`); void box.offsetWidth; box.classList.add('on');
      fly = { q, t: 0, kind, box, em: box.querySelector('em'), focusT: 0, out: { fov: 58 }, end() { if (!fly) return; const b = box; fly = null; b.classList.remove('on'); setTimeout(() => b.remove(), 500); lookAtWorld(null); call('city', 'focus'); call('ui', 'cine', false); resolve(); } };
    });
  }
  function flyFrame(dt) {
    const F = fly; F.t += dt; const u = Math.min(1, F.t / F.q.sec), s = Math.min(1, Math.max(0, F.q.v(u))) * F.q.p.len, c = F.q.p.at(s), e = F.q.p.at(Math.min(F.q.p.len, s + 12)), b = F.q.p.at(Math.max(0, s - 12));
    const dx = e[0] - b[0], dz = e[2] - b[2], n = Math.hypot(dx, dz) || 1, fx = dx / n, fz = dz / n, up = Math.max(0, c[1] - Y), k = Math.min(1, up / 120); // שמאל של הכיוון: (fz, ‎-fx); מעט קדימה ומטה
    const lx = fz * 0.94 + fx * 0.34, lz = -fx * 0.94 + fz * 0.34, sh = up < 1 ? Math.sin(F.t * 31) * 0.012 : Math.sin(F.t * 1.7) * 0.05;
    Object.assign(F.out, { x: c[0], y: c[1] + sh, z: c[2], lx: c[0] + lx * 60, ly: c[1] + sh - 2 - 17 * k, lz: c[2] + lz * 60 }); call('render', 'setCameraOverride', F.out);
    if ((F.focusT -= dt) <= 0) { F.focusT = 0.8; const a = F.q.p.at(Math.min(F.q.p.len, s + 160)); call('city', 'focus', a[0] + lx * 160, a[2] + lz * 160); lookAtWorld({ x: c[0] + lx * 160, z: c[2] + lz * 160, h: Math.atan2(lx, -lz) }, null, 0.35); F.em.textContent = up < 1 ? 'על המסלול' : `גובה ${Math.round(up * 12 / 50) * 50} מ'`; }
    if (u >= 1) F.end();
  }

  return {
    TICKET, next, target,
    /** עומדים בשער הנכון, ועוד אי אפשר לעלות: מה אומרים בדלפק (null — לא כאן, או שכבר עולים) */
    waitGate(n) { if (!t || t.step !== 'gate' || t.wait || t.gate !== n || this.atGate(n)) return null; return 'המטוס בדרך לשער. עולים כשהשרוול מחובר, עוד רגע'; },
    active: () => (t ? { ...t } : null),
    flying: () => !!fly,
    /** כרטיס לטיסה הקרובה של החברה */
    buy(airline) {
      const f = next(airline); if (!f) { toast('המכירה לטיסה הזאת נסגרה — אפשר לנסות דלפק אחר', 'plane'); return false; }
      if (!o.pay(`כרטיס ל${f.city} הלוך וחזור`, TICKET)) return false;
      t = { step: 'bag', belt: 1, tag: tagOf(f) }; take(f); o.reset(); set('bag'); { const B = bags(); if (B && t.plane) B.reserve(t.plane, 90); } say('mine', 'אצלך, לפני המסירה');
      toast(`כרטיס ל${f.city} · ${f.code} ${f.num} · ${t.at} · שער ${f.gate}. עכשיו מוסרים את המזוודה`, 'plane', 5200); return true;
    },
    /** מוסרים את המזוודה: על המשקל, אל המסוע, ואל תוך הקיר */
    dropBag() {
      if (!t || t.step !== 'bag') return; const B = bags(), X = deskX(t.airline); let r = B && t.plane ? B.drop(t.plane, t.tag, X) : null;
      if (B && t.plane && !r) { const f = next(t.airline); if (f && f.plane && f.plane !== t.plane && (r = B.drop(f.plane, t.tag, X))) { take(f); toast(`הטיסה הקודמת כבר נסגרה · עברת ל-${f.code} ${f.num} ל${f.city}, שער ${f.gate}`, 'plane', 5200); } }
      say('wall', 'במסוע שמאחורי הדלפקים'); const c = P.checkin.find((q) => q.airline === t.airline), x0 = c.x - c.w / 2; drop = { t: 0, a: [c.x, 0, 18.4], b: [x0 + 0.6 + 3.8 + 0.58, 0.38, 19.75], c: [x0 + 4.98, 0.56, 21.62], d: [x0 + 0.1, 0.56, 21.62] }; set('security'); toast(`המזוודה נשקלה: 14 ק"ג ✓ · תג ${t.tag} · שער ${t.gate}. בטלפון, ב"טיסות", רואים איפה היא`, 'check', 5600);
    },
    /** עברו בבידוק / בגבול / במכס / יצאו */
    event(k) {
      if (!t) return;
      if (k === 'security' && t.step === 'security') { set('gate'); if (!t.wait) toast(`עכשיו לשער ${t.gate} — הולכים אחרי החצים הצהובים`, 'plane', 4200); }
      else if (k === 'border' && t.step === 'border') set('claim');
      else if (k === 'customs' && t.step === 'customs') set('exit');
      else if (k === 'exit' && ORDER.indexOf(t.step) >= 3) done();
    },
    /** המזוודה עלתה על הסרט */
    onBelt() { if (t) say('belt', `על סרט ${t.belt} באולם הכבודה`); },
    /** עומדים בשער של הטיסה, והמטוס בעמדה */
    atGate: (n) => { if (!t || t.step !== 'gate' || t.wait || t.gate !== n) return false; const f = mine(); return !!f && f.pos === 2; },
    /** ליד המזוודה שלי על הסרט? */
    nearBag(st) { if (!t || t.step !== 'claim' || st.lv !== 1 || !o.belts()) return false; const q = o.belts().ownAt(); return !!q && Math.hypot(q.x - st.x, q.z - st.z) < 2.3; },
    takeBag() { o.belts().takeOwn(); t.has = true; say('home', 'אצלך'); set('customs'); toast('המזוודה שלך אצלך · עכשיו למכס, בנתיב הירוק', 'briefcase', 4200); },
    async board(leave, back) {
      if (!t || t.step !== 'gate' || fly) return false;
      const f = mine(), wait = f ? f.est - nowMin() : 0; // הגיעו מוקדם — מחכים לקריאה
      const info = { title: `${t.code} ${t.num}`, sub: `טורבו סיטי ← ${t.city}` };
      await leave(); if (wait > 12) skip(wait - 6); say('fly', `בבטן המטוס, בדרך ל${t.city}`);
      try { await leg('out', info); skip(6 * 60); await leg('back', { title: `${t.code} ${t.num + 1}`, sub: `${t.city} ← טורבו סיטי` }); } catch (e) { if (fly) fly.end(); ctx.warn('הטיול: ' + (e && e.message)); }
      t.belt = t.gate <= 3 ? 1 : t.gate <= 5 ? 2 : 3; t.step = 'border'; await back();
      set('border'); o.belts() && o.belts().addOwn(t.belt, 14); say('back', 'נפרקה מהמטוס, בדרך לסרט'); toast(`נחתנו! ברוך שובך מ${t.city}. ביקורת גבולות, ואז סרט ${t.belt}`, 'plane', 5600); return true;
    },
    skipFly() { if (fly) fly.end(); },
    // בכל פריים בתוך הטרמינל: הסימון, המזוודה והשורה. fx — createTripFx
    frame(dt, fx, st, menu) {
      spin += dt; follow(); paint(st); if (!fx) return;
      const g = t && !menu ? target() : null; fx.mark.visible = !!g && g.lv === st.lv;
      if (fx.mark.visible) { const y = g.lv ? o.lowY : 0; fx.mark.position.set(g.x, y + 0.04, g.z); fx.arrow.position.y = 2.25 + (g.up || 0) * 0 + Math.sin(spin * 3) * 0.12 - (g.bag ? 0.35 : 0); fx.arrow.rotation.y = spin * 1.6; fx.ring.visible = !g.bag; fx.ring.scale.setScalar(1 + 0.12 * Math.sin(spin * 3)); }
      const mine = t && (t.step === 'bag' || t.has); fx.bag.visible = !!(mine || drop);
      if (drop) {
        drop.t += dt; const D = drop, u = D.t, mix = (a, b, k) => { k = Math.max(0, Math.min(1, k)); k = k * k * (3 - 2 * k); return a.map((v, i) => v + (b[i] - v) * k); }, p = u < 0.8 ? mix(D.a, D.b, u / 0.8) : u < 1.8 ? D.b : u < 2.7 ? mix(D.b, D.c, (u - 1.8) / 0.9) : mix(D.c, D.d, (u - 2.7) / 4);
        if (u < 0.8) p[1] += Math.sin(u / 0.8 * 3.14) * 0.35; fx.bag.position.set(p[0], p[1], p[2]); fx.bag.rotation.y = u > 1.8 ? Math.PI / 2 : 0; fx.inner.rotation.x = 0; fx.inner.position.set(0, 0, 0); if (u > 6.7) drop = null;
      } else if (mine) {
        const f = [Math.sin(st.yaw), -Math.cos(st.yaw)]; tilt += ((st.speed > 0.2 ? 0.34 : 0) - tilt) * Math.min(1, dt * 7);
        fx.bag.position.set(st.x - f[1] * 0.36 - f[0] * (0.1 + tilt * 0.9), st.y, st.z + f[0] * 0.36 - f[1] * (0.1 + tilt * 0.9)); fx.bag.rotation.y = -st.yaw; fx.inner.rotation.x = tilt; fx.inner.position.set(0, 0, 0);
      }
    },
    flyStep() { if (fly && fly.t > 0.6 && ctx.input.pressed('action')) { ctx.input.consume('action'); fly.end(); } },
    flyFrame(dt) { if (fly) flyFrame(dt); },
    hide() { paint(null); },
    color: BAG,
    airline: (id) => AIRLINES[id],
    save: () => (t && ORDER.indexOf(t.step) < 3 ? { airline: t.airline, step: t.step } : null),
    // טעינה: הכרטיס נשמר, לטיסה הבאה של אותה חברה
    load(s) { t = null; minute = -1; if (!s || !P.checkin.some((q) => q.airline === s.airline)) return; t = { step: s.step === 'gate' ? 'security' : ORDER.includes(s.step) ? s.step : 'bag', belt: 1, airline: s.airline, wait: true }; const f = next(s.airline) || next(); if (f) { take(f); t.tag = tagOf(f); } },
  };
}
