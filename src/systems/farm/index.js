// חוות טורבו (farm, r5-farm) — חרישה, זריעה, השקיה, צמיחה ב-4 שלבים וקציר, ביד או בטרקטור שנוהגים בו; תיק, מכירה וחנות.
// הכללים — rules.js (בלי ציור); הצמחים והאדמה — crops_draw.js; המבנים — site.js; הכלים של הטרקטור — implements.js; הפריסה — shared/farm.js.
// מהמשחק הקודם: 074v_farm.js (farmSow / farmStart / farmStep / farmSell), ‏074v_farm_plots.js (20 החלקות, 3 נקודות המכירה).
// F — הפעולה: לחרוש, לזרוע (בוחרים בטלפון), להשקות, לקצור, לקטוף תפוחים, לקנות ולמכור; בטרקטור — להוריד ולהרים את הכלי. P תמיד טלפון.
// רחוק: רק השעון (tick) — בלי ציור, בלי מבנים ובלי טרקטור.
import { FARM, PLOTS, MARKETS, BUILD, PENS, ORCHARD, TRACTOR, farmW, farmL, farmH, plotAt, plotById, inFarm } from '../../shared/farm.js';
import { createRules, OP_NAME, CELL } from './rules.js';
import { createCropsDraw } from './crops_draw.js';
import { createSite, glassMat, poolMat } from './site.js';
import { createFx } from './fx.js';
import { createImplement, createImplementFar, IMPL } from './implements.js';
import { createFarmShop } from './shop.js';
import { createHerd } from './herd.js';
import * as THREE from 'three';

const BUILD_R = 520, TRACTOR_R = 320, TRACTOR_OFF = 650, NEAR = 260;
const TOOL = { plow: 'plow', sow: 'seeder', water: 'sprayer', harvest: 'harvester' };
const TOOL_NAME = { plow: 'המחרשה', sow: 'המזרעה', water: 'המרסס', harvest: 'הקוצר' };
const VERB = { plow: 'לחרוש', sow: 'לזרוע', water: 'להשקות', harvest: 'לקצור' };
const DOING = { plow: 'חורשים', sow: 'זורעים', water: 'משקים', harvest: 'קוצרים' };
const POSE = { plow: 'work', sow: 'give', water: 'fuel', harvest: 'rummage', apple: 'reach' };

export default function create() {
  let ctx = null, R = null, cfg = null, draw = null, site = null, siteOn = false, statics = [];
  let fx = null, fxT = 0, fxHold = 0, shop = null, herd = null;
  let pend = 0; // זמן שעבר מאז רענון הצמחים האחרון
  let tick = 0, away = 0, dist = 1e9, lastAbs = null;
  const cp = { x: 0, z: 0, dx: 0, dz: 0 };
  const P = { x: 0, y: 0, z: 0, heading: 0, u: 0, v: 0, foot: true, vid: null, kmh: 0, speed: 0 };
  let W = null;       // עבודה ביד: { id, kind, t, dur, k0, x, z } (id 'A6-APPLE' — קטיף תפוחים)
  let T = null;       // הטרקטור של החווה: { vid, own }
  let tool = { down: false, kind: 'plow', mesh: null, spin: null, on: null, vid: null, y: 0, name: '' };
  let promptOn = false, lastPrompt = '', target = null;

  const A = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = A(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; };
  const money = () => call('economy', 'money') || 0;
  const toast = (t, kind = 'ok', icon = 'flower') => call('ui', 'toast', t, { kind, icon });
  const sound = (id, o) => { try { call('audio', 'play', id, o); } catch { /* */ } };
  const absMin = () => (ctx.clock.day - 1) * 1440 + ctx.clock.tod * 60;
  const quality = () => call('render', 'quality') || 'high';
  const biz = () => (call('economy', 'businesses') || []).find((b) => b.id === 'farmshop') || null;
  const owned = () => { const b = biz(); return !!(b && b.owned); };
  const bonus = () => (owned() ? cfg.shop.ownerBonus : 0);
  const nameOf = (id) => (R.item(id) || { name: id }).name;
  const reapVerb = (s) => (s.crop && R.byId[s.crop].machine ? 'לקצור' : 'לקטוף');

  // ---------- הנחיה על המסך ----------
  function prompt(p) {
    const k = p ? [(p.keys || []).join(), p.text, p.sub, p.small].join('|') : '';
    if (k === lastPrompt) return;
    lastPrompt = k;
    if (p || promptOn) call('ui', 'prompt', p || null);
    promptOn = !!p;
  }
  // F שייך עכשיו למישהו אחר? (משימה, תפריט, טלפון, סרט)
  function busyUi() {
    if (call('core', 'mode') !== undefined && call('core', 'mode') !== 'play') return true;
    if (call('ui', 'isOpen')) return true;
    if (call('player', 'controlEnabled') === false) return true;
    const a = call('missions', 'active');
    if (a && call('ui', 'talking')) return true; // באמצע דיבור של משימה F הוא "המשפט הבא" — לא שני F על המסך
    return !!(a && (a.type === 'talk' || a.intro || (typeof a.objective === 'string' && /^F — /.test(a.objective))));
  }

  // ---------- עבודה ביד ----------
  function startHand(id, kind, crop) {
    if (W) return false;
    if (id === ORCHARD.id) { if (!R.applesRipe()) return false; W = { id, kind: 'apple', t: 0, dur: 2.4, k0: 0, x: P.x, z: P.z }; } else {
      const s = R.get(id), c = s && R.can(s, kind, 'hand', crop);
      if (c !== true) { toast(c || 'אי אפשר עכשיו', 'warn'); return false; }
      const from = s.op ? s.op.by : 'hand', k0 = R.done01(s);
      if (!s.op) R.begin(s, kind, 'hand', crop);
      else if (from === 'tractor' && kind !== 'harvest') s.op.by = 'hand';
      W = { id, kind, t: 0, dur: Math.max(1.2, R.handSec(s, kind) * (1 - k0)), k0, x: P.x, z: P.z };
    }
    call('player', 'setAction', POSE[W.kind] || 'work', { prop: null });
    sound(W.kind === 'water' ? 'whoosh' : 'land', { volume: 0.4 });
    ctx.emit('farm:work', { plot: id, kind: W.kind, by: 'hand' });
    return true;
  }
  function stopHand(msg) { if (!W) return; W = null; call('player', 'setAction', null); if (msg) toast(msg, 'info'); }
  // פונים אל השדה ולא עובדים בגב אליו: הנקודה הקרובה בתוך השדה, חצי שנייה של פנייה
  function faceField(w, dt) {
    const p = plotById(w.id); if (!p || w.t > 0.8) return;
    const u = Math.max(p.u0 + 1.5, Math.min(p.u1 - 1.5, P.u)), v = Math.max(p.v0 + 1.5, Math.min(p.v1 - 1.5, P.v)), q = farmW(u, v), dx = q[0] - P.x, dz = q[1] - P.z; if (dx * dx + dz * dz < 0.25) return;
    const d = Math.atan2(Math.sin(Math.atan2(dx, -dz) - P.heading), Math.cos(Math.atan2(dx, -dz) - P.heading)); if (Math.abs(d) > 0.05) call('player', 'turn', P.heading + Math.max(-6 * dt, Math.min(6 * dt, d)));
  }
  function stepHand(dt) {
    const w = W, inp = ctx.input; faceField(w, dt);
    if (!P.foot || Math.hypot(P.x - w.x, P.z - w.z) > 2 || (w.t > 0.25 && (inp.pressed('up') || inp.pressed('down') || inp.pressed('left') || inp.pressed('right')))) {
      const s = R.get(w.id); stopHand(s && s.op ? `${OP_NAME[w.kind]} הופסקה — אפשר להמשיך מאותו מקום` : null); return;
    }
    w.t += dt;
    const k = Math.min(1, w.t / w.dur);
    if (w.kind === 'apple') {
      prompt({ keys: [], text: 'קוטפים תפוחים…', sub: Math.round(k * 100) + '%', small: true });
      if (k >= 1) { const n = R.pickApples(); stopHand(); toast(`קטפת ${n} × ${cfg.apple.unit}`); sound('pop'); ctx.emit('farm:harvested', { plot: ORCHARD.id, crop: 'apple', units: n }); }
      return;
    }
    const s = R.get(w.id);
    R.coverTo(s, w.k0 + (1 - w.k0) * k);
    if ((fxT += dt) > 0.05) { // ליד הידיים של יוסף, ובחזית העבודה — השורה שמתקדמת על פני החלקה
      fxT = 0; const y = P.y, X = P.x + Math.sin(P.heading) * 0.7, Z = P.z - Math.cos(P.heading) * 0.7, n = Math.min(R.total(s) - 1, s.op ? s.op.n : 0), j = Math.floor(n / s.nu), i = j & 1 ? s.nu - 1 - (n % s.nu) : n % s.nu;
      const [fxX, fxZ] = farmW(s.p.u0 + ((i + 0.5) * s.p.w) / s.nu, s.p.v0 + ((j + 0.5) * s.p.d) / s.nv);
      fx.emit(w.kind, X, y + (w.kind === 'plow' ? 0.1 : 0.8), Z, 0.25, 0.25, 2, y); fx.emit(w.kind, fxX, y + 0.15, fxZ, 1, 0.8, 5, y);
    }
    prompt({ keys: [], text: `${w.kind === 'harvest' && !R.byId[s.crop].machine ? 'קוטפים' : DOING[w.kind]}: ${s.p.name}`, sub: Math.round(R.done01(s) * 100) + '%', small: true });
    if (k >= 1) { stopHand(); finish(s); }
  }
  function finish(s) {
    R.coverTo(s, 1);
    const o = R.finish(s); if (!o) return;
    const c = R.byId[o.crop];
    if (o.kind === 'plow') toast(`${s.p.name} חרוש — אפשר לזרוע`);
    else if (o.kind === 'sow') toast(s.p.gh ? `נזרעו ${c.name} · הטפטוף משקה לבד · מוכן בעוד ${c.grow} שנ׳` : `נזרעו ${c.name} · עכשיו להשקות`);
    else if (o.kind === 'water') toast(`הושקה · ${c.name} יהיו מוכנים בעוד ${c.grow} שנ׳`);
    else if (o.kind === 'harvest') { toast(`נקטפו ${o.units} × ${c.unit} · מוכרים בחנות החווה, בבית האריזה או בחנות הכפר`); sound('tuning', { volume: 0.5 }); }
    if (o.kind !== 'harvest') sound('pop', { volume: 0.7 });
    ctx.emit(o.kind === 'harvest' ? 'farm:harvested' : 'farm:done', { plot: s.p.id, ...o });
  }

  // ---------- מה יש כאן (ברגל) ----------
  function findTarget() {
    if (herd && herd.bird.near()) return { bird: true };
    for (const m of MARKETS) if (Math.hypot(P.u - m.st[0], P.v - m.st[1]) < m.r) return { market: m };
    const p = plotAt(P.u, P.v, 2.4);
    if (p) return { plot: p };
    if (P.u > ORCHARD.u0 - 2 && P.u < ORCHARD.u1 + 2 && P.v > ORCHARD.v0 - 2 && P.v < ORCHARD.v1 + 2) return { apples: true };
    const st = herd && herd.steeds.near(); if (st) return { steed: st };
    const h = herd && herd.target(); return h ? { herd: h } : null;
  }
  function describe(t) {
    if (t.steed) return { keys: ['F'], text: `לשלוח את ${t.steed.name} לאורווה`, sub: 'E — לעלות לרכיבה', act: () => herd.steeds.home(t.steed.rec, `${t.steed.name} בדרך הביתה, לאורווה`) };
    if (t.bird) return herd.bird.describe();
    if (t.herd) return herd.describe(t.herd);
    if (t.market) return { keys: ['F'], text: t.market.name, sub: 'זרעים, חיות ועגלה, מכירת תוצרת' + (t.market.b === 'shop' ? (owned() ? ' · החנות שלך' : ' · החנות למכירה') : ''), act: () => shop.open(t.market.id) };
    if (t.apples) return R.applesRipe() ? { keys: ['F'], text: 'לקטוף תפוחים', sub: `${cfg.apple.yield} × ${cfg.apple.unit}`, act: () => startHand(ORCHARD.id) } : { keys: [], text: 'התפוחים עוד גדלים', sub: `עוד ${Math.ceil(R.S.apples.ripeAt - R.S.clock)} שנ׳` };
    const s = R.get(t.plot.id), need = R.need(s), n = s.p.name, c = s.crop && R.byId[s.crop];
    if (s.op) return { keys: ['F'], text: `להמשיך: ${OP_NAME[s.op.kind]}`, sub: `${n} · ${Math.round(R.done01(s) * 100)}%`, act: () => startHand(s.p.id, s.op.kind) };
    if (need === 'plow') return { keys: ['F'], text: 'לחרוש: ' + n, sub: s.p.gh ? 'ביד' : 'ביד, או בטרקטור', act: () => startHand(s.p.id, 'plow') };
    if (need === 'sow') return { keys: ['F'], text: 'לזרוע: ' + n, sub: 'בוחרים מה לגדל', act: () => call('ui', 'openPhone', 'farm') };
    if (need === 'water') return { keys: ['F'], text: 'להשקות: ' + c.name, sub: n, act: () => startHand(s.p.id, 'water') };
    if (need === 'harvest') return { keys: ['F'], text: `${reapVerb(s)}: ${c.name}`, sub: `${c.yield} × ${c.unit}${c.machine ? ` · בטרקטור עוד ${cfg.machine.bonus}` : ''}`, act: () => startHand(s.p.id, 'harvest') };
    return { keys: [], text: `${c.name} · ${['', 'נבטים', 'צמח צעיר', 'פריחה', 'מוכן'][R.stage(s)]}`, sub: `${n} · מוכן בעוד ${R.left(s)} שנ׳` };
  }

  // סוס שעומד מחוץ לחווה: F לידו שולח אותו הביתה
  function steedPrompt() { const st = P.foot && herd.steeds.near(); if (!st || busyUi()) return false; const d = describe({ steed: st }); prompt({ keys: d.keys, text: d.text, sub: d.sub, small: true }); if (ctx.input.pressed('action')) { ctx.input.consume('action'); prompt(null); d.act(); } return true; }

  // ---------- הטרקטור ----------
  function keepTractor() {
    const V = A('vehicles'); if (!V || !V.spawn) return;
    const g = T && V.get(T.vid);
    if (T && !g) { T = null; if (tool.vid) dropTool(); }
    if (T) {
      const d = Math.hypot(g.x - P.x, g.z - P.z), mine = P.vid === T.vid;
      if (!mine && d > TRACTOR_OFF) { V.despawn(T.vid); T = null; }
      return;
    }
    if (dist > TRACTOR_R || !(V.types() || []).includes('tractor')) return;
    // טרקטור שהשחקן כבר יושב בו (שמירה) — הוא של החווה
    if (P.vid) { const v = V.get(P.vid); if (v && v.type === 'tractor') { T = { vid: P.vid }; return; } }
    const [x, z] = farmW(TRACTOR.u, TRACTOR.v);
    const vid = V.spawn('tractor', { x, z, heading: farmH(TRACTOR.h) }, { driver: 'none', color: '#1c5a2b' }); // ירוק וצהוב, הצבעים של החווה
    if (vid) T = { vid };
  }
  const implGeo = new Map(); let implMat = null;
  function setTool(vid, kind) {
    const o = call('vehicles', 'object3d', vid); if (!o) return;
    if (tool.on !== o || tool.name !== kind) {
      dropTool();
      let g = implGeo.get(kind); if (!g) implGeo.set(kind, (g = createImplement(TOOL[kind])));
      const body = g.body || g, m = new THREE.Mesh(body, implMat);
      m.name = 'farm-implement'; m.castShadow = true; m.receiveShadow = true; m.userData.shadowMaxDist = 60;
      if (g.spin) { const q = new THREE.Mesh(g.spin, implMat); q.name = 'farm-implement-spin'; q.position.set(...g.pivot); q.castShadow = false; q.userData.shadow = false; m.add(q); tool.spin = q; tool.r = g.r || 0.4; } else tool.spin = null;
      m.position.set(0, tool.y, 0); o.add(m);
      if (!g.far) { g.far = createImplementFar(TOOL[kind]); body.computeBoundingBox(); }
      tool.mesh = m; tool.on = o; tool.name = kind; tool.vid = vid; tool.near = body; tool.farGeo = g.far; tool.lod = 0;
      const b = body.boundingBox; call('vehicles', 'setTool', vid, { hw: (b.max.x - b.min.x) / 2, z0: b.min.z + 0.1, z1: b.max.z - 0.05 }); // הכלי נתקע בגדרות, בקירות וברכבים
    }
  }
  function dropTool() { if (tool.vid) call('vehicles', 'setTool', tool.vid, null); if (tool.mesh && tool.mesh.parent) tool.mesh.parent.remove(tool.mesh); tool.mesh = tool.spin = tool.on = null; tool.vid = null; tool.name = ''; }
  function seedFor(s) {
    const ok = (c) => c && R.fits(s, c) && R.S.seeds[c] > 0;
    if (ok(R.S.pref)) return R.S.pref;
    if (ok(s.last)) return s.last;
    return (R.cropsFor(s).find((c) => ok(c.id)) || {}).id || null;
  }
  function stepTractor(dt) {
    const v = P, back = (IMPL[TOOL[tool.kind]] || { back: 2.6 }).back, fx0 = Math.sin(v.heading), fz = -Math.cos(v.heading);
    const [iu, iv] = farmL(v.x - fx0 * back, v.z - fz * back), [au, av0] = farmL(v.x, v.z), du = au - iu, dv = av0 - iv, L = Math.hypot(du, dv) || 1, hu = du / L, hv = dv / L;
    // החלקה שמתחת לכלי (או הקרובה לפניו)
    const p = plotAt(iu, iv, 0.5) || plotAt(au + hu * 3, av0 + hv * 3, 1.5), s = p && R.get(p.id), need = s && R.need(s);
    if (need && need !== tool.kind && (!tool.down || plotAt(iu, iv, 0.5) === p)) { tool.kind = need; }
    setTool(P.vid, tool.kind);
    const reach = cfg.work.reach; let msg = '', sub = '', worked = null;
    if (tool.down && v.speed > 0.4) {
      for (const q of PLOTS) {
        if (iu < q.u0 - reach || iu > q.u1 + reach || iv < q.v0 - reach || iv > q.v1 + reach) continue;
        const e = R.get(q.id), kind = R.need(e);
        if (!kind || kind !== tool.kind) continue;
        const crop = kind === 'sow' && !e.op ? seedFor(e) : null, can = R.can(e, kind, 'tractor', crop, money());
        if (can !== true) { msg = can === 'בוחרים מה לזרוע' ? 'אין זרעים שמתאימים לשדה הזה' : can; continue; }
        // המשבצות שמתחת לכלי: לרוחב ±reach, לאורך ±1.3 מ'
        for (let j = Math.max(0, Math.floor((iv - reach - q.v0) / CELL)); j <= Math.min(e.nv - 1, Math.floor((iv + reach - q.v0) / CELL)); j++) for (let i = Math.max(0, Math.floor((iu - reach - q.u0) / (q.w / e.nu))); i <= Math.min(e.nu - 1, Math.floor((iu + reach - q.u0) / (q.w / e.nu))); i++) {
          const cu = q.u0 + ((i + 0.5) * q.w) / e.nu - iu, cv = q.v0 + ((j + 0.5) * q.d) / e.nv - iv, al = cu * hu + cv * hv, la = -cu * hv + cv * hu;
          if (Math.abs(al) > 1.3 || Math.abs(la) > reach) continue;
          if (!e.op) {
            if (kind === 'harvest') { if (call('economy', 'spend', cfg.machine.fee, 'farm:machine') === false) { msg = 'אין מספיק כסף לקציר בטרקטור'; break; } toast(`קציר בטרקטור · ${cfg.machine.fee} ₪ דלק`, 'info'); }
            R.begin(e, kind, 'tractor', crop); ctx.emit('farm:work', { plot: q.id, kind, by: 'tractor' });
          }
          if (R.cover(e, j * e.nu + i)) worked = kind;
        }
        if (e.op && R.done01(e) >= cfg.work.cover) finish(e);
      }
    }
    if (worked) fxHold = 0.35; else fxHold -= dt;
    if (fxHold > 0 && (fxT += dt) > 0.04) { fxT = 0; const y = P.y, bx = v.x - fx0 * (back + 0.4), bz = v.z - fz * (back + 0.4); fx.emit(worked || tool.kind, bx, y + (tool.kind === 'plow' ? 0.15 : 0.5), bz, 0.5 + Math.abs(fz) * 1.8, 0.5 + Math.abs(fx0) * 1.8, 8, y); }
    if (s) {
      const k = R.need(s), c = s.crop && R.byId[s.crop];
      sub = !k ? `${s.p.name} · ${c.name} · מוכן בעוד ${R.left(s)} שנ׳` : `${s.p.name} · ${OP_NAME[k]} ${Math.round(R.done01(s) * 100)}%`;
      if (k === 'sow' && !s.op) { const q = seedFor(s); sub = q ? `${s.p.name} · זורעים ${R.byId[q].name}` : `${s.p.name} · אין זרעים מתאימים — קונים בחנות`; }
      if (k === 'harvest' && !c.machine) sub = `${s.p.name} · את ${c.name} קוטפים ביד`;
      if (s.p.gh) sub = 'בחממה עובדים ביד';
    } else sub = tool.down ? 'נוסעים על השדה, הלוך וחזור' : 'נוסעים לשדה ומורידים את הכלי';
    if (inFarm(P.x, P.z, 12)) prompt({ keys: ['F'], text: (tool.down ? 'להרים את ' : 'להוריד את ') + TOOL_NAME[tool.kind], sub: msg || sub, small: true }); else prompt(null);
    if (ctx.input.pressed('action') && inFarm(P.x, P.z, 12) && !busyUi()) { tool.down = !tool.down; ctx.input.consume('action'); sound(tool.down ? 'land' : 'whoosh', { volume: 0.5 }); }
  }
  function frameTool(dt) {
    if (!tool.mesh) return;
    { // רמת פירוט: עד 45 מ' מלא, אחר כך תיבות, ומעבר ל-240 מ' לא מצויר
      const g = tool.on.position, d = Math.hypot(cp.x - g.x, cp.z - g.z), l = d > (tool.lod === 2 ? 230 : 240) ? 2 : d > (tool.lod ? 42 : 45) ? 1 : 0;
      if (l !== tool.lod) { tool.lod = l; tool.mesh.visible = l < 2; tool.mesh.geometry = l ? tool.farGeo : tool.near; if (tool.spin) tool.spin.visible = !l; }
    }
    const to = tool.down ? 0 : (IMPL[TOOL[tool.name]] || {}).lift || 0.3; tool.y += (to - tool.y) * Math.min(1, dt * 6); tool.mesh.position.y = tool.y;
    if (tool.spin && tool.down) tool.spin.rotation.x -= Math.max(-12, Math.min(12, P.speed / tool.r)) * dt;
  }

  // ---------- המבנים ----------
  function mountSite() {
    const V = A('vehicles');
    statics = site.statics || [];
    if (V && V.addStatic) for (const s of statics) V.addStatic(s.pts, s.h, s.id, s.base || 0);
    // הולך הרגל, המצלמה, המדרגות והתקרות — site.js רושם לבד (shared/volumes.js, 'farm')
    siteOn = true;
    call('render', 'add', site.group);
    applySite();
  }
  function unmountSite() {
    const V = A('vehicles'); if (V && V.removeStatic) for (const s of statics) V.removeStatic(s.id);
    statics = [];
    if (siteOn) call('render', 'remove', site.group); siteOn = false;
  }
  let sApple = null, sOwn = null;
  function applySite() {
    if (!siteOn) return;
    const a = R.applesRipe(), o = owned();
    if (a !== sApple && site.setApples) { sApple = a; site.setApples(a); }
    if (o !== sOwn && site.setOwned) { sOwn = o; site.setOwned(o); }
  }
  const DOORS = Object.entries(BUILD).filter(([, b]) => b.door && b.dw).map(([id, b]) => ({ id, a: 0, u: b.u + (b.du || 0) + (b.door === 'e' ? b.w / 2 : b.door === 'w' ? -b.w / 2 : 0), v: b.v + (b.dv || 0) + (b.door === 's' ? b.d / 2 : b.door === 'n' ? -b.d / 2 : 0), r: 3.2 + b.dw / 2 }));
  function doors(dt) {
    if (!siteOn || !site.setDoor) return;
    for (const d of DOORS) { const to = Math.hypot(P.u - d.u, P.v - d.v) < d.r + (P.foot ? 0 : 5) ? 1 : 0; if (d.a === to) continue; d.a = to > d.a ? Math.min(1, d.a + dt / 0.45) : Math.max(0, d.a - dt / 0.6); site.setDoor(d.id, d.a); }
  }

  // ---------- כל שנייה: מה הבשיל ----------
  function tellReady() {
    const L = [];
    for (const s of R.plots.values()) if (s.mine && !s.told && R.isReady(s)) { s.told = true; L.push(s); }
    if (!L.length) return;
    toast(L.length === 1 ? `${R.byId[L[0].crop].name} מוכנים לקציר — ${L[0].p.name}` : `${L.length} חלקות בחווה מוכנות לקציר`, 'ok');
    ctx.emit('farm:ready', { plots: L.map((s) => s.p.id) });
  }

  function readPose() {
    const pl = A('player'), p = pl && (pl.positionInto ? pl.positionInto(P) : pl.position()); if (!p) return false;
    if (p !== P) Object.assign(P, p);
    P.foot = pl.mode() === 'foot'; P.vid = P.foot ? null : pl.vehicle();
    const q = farmL(P.x, P.z); P.u = q[0]; P.v = q[1];
    dist = Math.hypot(Math.max(0, Math.abs(P.u) - 150), Math.max(0, Math.abs(P.v - 108) - 98));
    return true;
  }

  const plotInfo = (s) => ({ id: s.p.id, name: s.p.name, kind: s.p.kind, gh: !!s.p.gh, low: s.p.low, phase: R.phase(s), stage: R.stage(s), crop: s.crop, cropName: s.crop ? R.byId[s.crop].name : null, left: R.left(s), progress: Math.round(R.progress(s) * 100) / 100, need: R.need(s), op: s.op ? { kind: s.op.kind, by: s.op.by, done: Math.round(R.done01(s) * 100) / 100 } : null, x: 0, z: 0 });
  const withPos = (o, p) => { const [x, z] = farmW(p.st[0], p.st[1]); o.x = Math.round(x * 10) / 10; o.z = Math.round(z * 10) / 10; return o; };

  // המצלמה לא נכנסת לקירות של מבני החווה (הם לא ברשת של העיר) — כמו home.camHit. [u0, v0, u1, v1, גובה]; מי שבפנים — הקופסה שלו לא חוסמת
  let camBoxes = null;
  function camHit(o, d, far) {
    if (dist > 40) return null;
    if (!camBoxes) camBoxes = [BUILD.barn, BUILD.shop, BUILD.pack, BUILD.village].map((b) => [b.u - b.w / 2, b.v - b.d / 2, b.u + b.w / 2, b.v + b.d / 2, b.top - 0.4]).concat([PENS.sheep, PENS.horses, PENS.cows].map((p) => [...p.shed, 4.4]));
    const a = farmL(o.x, o.z), b = farmL(o.x + d.x, o.z + d.z), du = b[0] - a[0], dv = b[1] - a[1], g = call('world', 'heightAt', o.x, o.z) || 0; let best = null;
    for (const q of camBoxes) {
      if (a[0] > q[0] && a[0] < q[2] && a[1] > q[1] && a[1] < q[3]) continue;
      let t0 = 0, t1 = best ?? far;
      for (const [p, v, lo, hi] of [[a[0], du, q[0] - 0.15, q[2] + 0.15], [a[1], dv, q[1] - 0.15, q[3] + 0.15], [o.y - g, d.y, -3, q[4]]]) {
        if (Math.abs(v) < 1e-6) { if (p < lo || p > hi) t1 = -1; continue; }
        const x = (lo - p) / v, y = (hi - p) / v; t0 = Math.max(t0, Math.min(x, y)); t1 = Math.min(t1, Math.max(x, y));
      }
      if (t0 <= t1 && t0 > 0) best = t0;
    }
    return best;
  }

  const api = {
    camHit,
    // חנות החווה במסך הקנייה הגדול — רק כשעומדים בנקודת מכירה
    openShop() { const t = R && findTarget(); if (!P.foot || !t || !t.market) return false; call('ui', 'closePhone'); return shop.open(t.market.id); },
    info: () => ({ crops: cfg ? cfg.crops : [], apple: cfg && cfg.apple, goods: cfg ? cfg.goods : [], clock: R ? R.S.clock : 0, seeds: R ? { ...R.S.seeds } : {}, bag: R ? { ...R.S.bag } : {}, n: R ? { ...R.S.n } : {}, pref: R && R.S.pref, visited: !!(R && R.S.visited), bonus: cfg ? bonus() : 0, applesIn: R ? Math.max(0, Math.ceil(R.S.apples.ripeAt - R.S.clock)) : 0, fee: cfg ? cfg.machine.fee : 0 }),
    plots: () => (R ? [...R.plots.values()].map((s) => withPos(plotInfo(s), s.p)) : []),
    plot: (id) => { const s = R && R.get(id); return s ? { ...withPos(plotInfo(s), s.p), choices: R.cropsFor(s).map((c) => c.id) } : null; },
    markets: () => MARKETS.map((m) => { const [x, z] = farmW(m.st[0], m.st[1]); return { id: m.id, name: m.name, x, z }; }),
    // מה ליד השחקן: { market } / { plot } / { tractor } / { apples } / null
    near: () => { if (!R || dist > 40) return null; if (!P.foot) return P.vid && T && P.vid === T.vid ? { tractor: true } : null; const t = findTarget(); return t ? { market: t.market ? t.market.id : null, plot: t.plot ? t.plot.id : null, apples: !!t.apples, herd: t.herd ? t.herd.what || (t.herd.animal && t.herd.animal.id) : null } : null; },
    sow(id, crop) { const t = findTarget(); if (!P.foot || !t || !t.plot || t.plot.id !== id) { toast('צריך לעמוד ברגל ליד החלקה', 'warn'); return false; } return startHand(id, 'sow', crop); },
    work: (id, kind) => startHand(id, kind),
    // כמו במשחק הקודם: קונים ומוכרים רק בנקודת מכירה
    buySeed(crop, n = 1) {
      const c = R.byId[crop], t = findTarget(); n = Math.max(1, Math.round(n) || 1);
      if (!c) return false;
      if (!P.foot || !t || !t.market) { toast('זרעים קונים בחנות החווה, בבית האריזה או בחנות הכפר', 'warn'); return false; }
      if (money() < c.seed * n || call('economy', 'spend', c.seed * n, 'farm:seeds') === false) { toast('אין מספיק כסף', 'warn', 'coin'); return false; }
      R.addSeeds(crop, n); ctx.emit('farm:seeds', { crop, n }); return true;
    },
    sell(id, all = true) {
      const t = findTarget(); if (!P.foot || !t || !t.market) { toast('מוכרים בחנות החווה, בבית האריזה או בחנות הכפר', 'warn'); return 0; }
      const { n: k, sum } = R.sell(id, all, bonus()); if (!k) return 0;
      R.S.n.earned += sum; call('economy', 'add', sum, 'farm:sell'); ctx.emit('farm:sold', { item: id, n: k, sum }); return sum;
    },
    // לקחת n יחידות מהתיק הביתה, למטבח (home/life) — בלי כסף. מחזיר כמה נלקחו
    useAtHome(id, n = 1) { if (!R) return 0; const k = R.takeHome(id, n); if (k) ctx.emit('farm:home', { item: id, n: k }); return k; },
    price: (id) => R.priceOf(id, bonus()),
    value: (id, n = R.S.bag[id] || 0) => R.sellValue(id, n, bonus()), // כמה ישלמו עכשיו על n יחידות (הביקוש יורד תוך כדי מכירה)
    fullPrice: (id) => Math.round(R.item(id).price * (1 + bonus())),
    // לסיפורי הצד (missions/sidestories/act_harvest.js): זרעים במתנה · ripen — חלקות ריקות (לא של השחקן) מתמלאות בגידול בשל
    giveSeeds(crop, n = 1) { if (!R || !R.byId[crop]) return false; R.addSeeds(crop, n); return true; },
    ripen(list) { if (!R) return 0; let n = 0; for (const [id, crop] of list) { const s = R.get(id); if (s && R.ripen(s, crop)) n++; } return n; },
    setPref(crop) { R.S.pref = R.byId[crop] ? crop : null; ctx.emit('farm:pref', { crop: R.S.pref }); return R.S.pref; },
    tractor: () => (T ? { vid: T.vid, down: tool.down, kind: tool.kind } : null),
    // לבדיקות: קידום הזמן של החווה, והמצב הפנימי
    site: () => (site && !site.dead ? site : null),
    herd: () => herd,
    // אלבום החיות של מצלמת הטלפון (r8-goals): מי שמצויר עכשיו, עם הרגליים בעולם וגודל במטרים · photoShape(kind) — עותק של הדגם לצללית
    photoList(x, z, r = 120) { if (!herd || !herd.sim.group.visible) return []; const S = { cow: [1.5, 2.4], sheep: [0.9, 1.1], goat: [0.85, 1], horse: [1.9, 2.2], draft: [2.1, 2.4], donkey: [1.5, 1.7], hen: [0.42, 0.4], rooster: [0.55, 0.5], duck: [0.4, 0.45] }; return herd.sim.list.filter((a) => !a.hide).map((a) => { const [wx, wz] = farmW(a.u, a.v); return { kind: a.k, x: wx, y: a.y, z: wz, h: S[a.k][0], w: S[a.k][1] }; }).filter((q) => Math.hypot(q.x - x, q.z - z) < r); },
    photoShape: (kind) => { const g = herd && herd.sim.geo(kind), o = g && new THREE.BufferGeometry(); if (o) { o.setAttribute('position', g.attributes.position.clone()); o.setIndex(g.index.clone()); } return o; },
    riding: () => !!(herd && herd.cart.riding()), // נוסעים עכשיו בעגלה
    herdTodo: () => (herd ? herd.todo() : []), // לאפליקציה: מה מחכה לטיפול
    grow(sec = 600) { R.tick(sec); herd.tick(sec); return R.S.clock; },
    // לצילומים ולבדיקות: כל החלקות בשלב k (1–4), כל חלקה עם הגידול שלה
    debugStage(k) { const g = [0, 0.1, 0.4, 0.8, 1.01][k] || 0; for (const s of R.plots.values()) { const c = R.byId[s.crop || s.p.def]; s.op = null; s.crop = c.id; s.phase = 'growing'; s.planted = R.S.clock - c.grow * g; s.ready = s.planted + c.grow; s.rev++; } R.bump(); return k; },
    debugSeeds(crop, n = 1) { if (R.byId[crop]) R.addSeeds(crop, n); return { ...R.S.seeds }; },
    draw: () => ({ ...(draw ? draw.info : {}), visible: !!(draw && draw.group.visible), site: siteOn, dist: Math.round(dist) }),
  };

  return {
    id: 'farm', needs: ['world', 'economy'],
    async init(c) {
      ctx = c;
      cfg = await ctx.data.json('farm/farm.json');
      if (!cfg || !Array.isArray(cfg.crops)) throw new Error('farm.json חסר');
      R = createRules(cfg);
      draw = createCropsDraw(R);
      fx = createFx(); draw.group.add(fx.mesh);
      // הרענון — מתוך renderer.render (כמו world): לפי המצלמה שמצוירת באמת, גם כשסצנה מזיזה אותה אחרי השחקן
      const base = draw.group.updateMatrixWorld.bind(draw.group);
      draw.group.updateMatrixWorld = (force) => {
        const cam = call('render', 'camera');
        if (cam) { const w = call('render', 'weather'); const q = cam.quaternion, dx = -2 * (q.x * q.z + q.w * q.y), dz = -(1 - 2 * (q.x * q.x + q.y * q.y)), dl = Math.sqrt(dx * dx + dz * dz); cp.x = cam.position.x; cp.z = cam.position.z; cp.dx = dl > 0.75 ? dx / dl : 0; cp.dz = dl > 0.75 ? dz / dl : 0; // כיוון המבט; מבט תלול מלמעלה — בלי סינון לפי כיוון
          draw.frame(pend, cp, quality(), w === 'storm' ? 0.2 : w === 'rain' ? 0.12 : 0.07); pend = 0; }
        base(force);
      };
      { // החומר של הכלים מתקמפל גם הוא במסך הטעינה — ולא כשעולים על הטרקטור
        implMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); implMat.name = 'farm-implement';
        const g = createImplement('plow').body; implGeo.set('warm', { body: g });
        const m = new THREE.Mesh(g, implMat); m.name = 'farm-implement-warm'; m.visible = false; m.receiveShadow = true; m.castShadow = true; m.userData.shadowMaxDist = 60; draw.group.add(m);
        for (const mt of [glassMat(), poolMat()]) { const gl = new THREE.Mesh(g, mt); gl.name = mt.name + '-warm'; gl.visible = false; gl.castShadow = false; gl.userData.shadow = false; gl.userData.tcShadowSet = true; draw.group.add(gl); }
      }
      herd = createHerd({ ctx, call, P, site: () => site, quality, fx, propMat: implMat, toast, sound, prompt, good: (id) => R.item(id) || { name: id, unit: id }, bag: (id, n) => R.addBag(id, n) }); call('render', 'add', herd.sim.group); draw.group.add(herd.cart.mesh); call('render', 'add', herd.steeds.mesh); call('render', 'add', herd.bird.mesh);
      call('render', 'add', draw.group); // מוסתר עד שמתקרבים — אבל כבר בסצנה, כדי שהשיידרים יתקמפלו במסך הטעינה
      ctx.on('core:system-fallback', (e) => { if (e && e.id === 'render') { call('render', 'add', draw.group); call('render', 'add', herd.sim.group); call('render', 'add', herd.steeds.mesh); call('render', 'add', herd.bird.mesh); if (siteOn) call('render', 'add', site.group); } });
      ctx.on('business:bought', () => applySite()); ctx.on('business:sold', () => applySite());
      ctx.on('player:enter-vehicle', () => { if (W) stopHand(); if (herd.busy()) herd.stop(); });
      ctx.on('player:exit-vehicle', () => { tool.down = false; });
      shop = createFarmShop({ ctx, call, api, toast, markets: MARKETS, herdCards: () => herd.cards((sum, why) => { if (money() < sum || call('economy', 'spend', sum, why) === false) { toast('אין מספיק כסף', 'warn', 'coin'); return false; } return true; }), tractorAt: () => { const g = T && call('vehicles', 'get', T.vid); if (g) return { x: g.x, z: g.z }; const [x, z] = farmW(TRACTOR.u, TRACTOR.v); return { x, z }; } });
      lastAbs = absMin();
    },
    update(dt) {
      if (!R) return;
      tick++;
      // הזמן: שניות משחק; שינה וקפיצת שעון — דקה בשעון = שנייה של גידול (שעת משחק = 60), עד יממה
      const abs = absMin(), jump = abs - (lastAbs == null ? abs : lastAbs); lastAbs = abs;
      const run = dt * (ctx.clock.scale || 1);
      { const sec = jump > run + 3 ? Math.min(1440, jump) : dt; R.tick(sec); herd.tick(sec); }
      if (tick % 60 === 0) { tellReady(); applySite(); }
      if (!readPose()) return;
      herd.steeds.step(dt); // סוס שיצא מהחווה — גם רחוק ממנה
      if (tick % 30 === 0) keepTractor();
      if (tick % 30 === 0 && site == null && dist < BUILD_R) { try { site = createSite(ctx); site.build(!!(ctx.sync ?? ctx.test)); } catch (e) { ctx.warn('חווה: המבנים — ' + (e && e.message)); site = { ready: false, dead: true }; } }
      if (site && site.ready && !siteOn && !site.dead) mountSite();
      if (dist > 6 && steedPrompt()) return;
      if (dist > NEAR) { if (promptOn) prompt(null); if (W) stopHand(); if (herd.busy()) herd.stop(); if (herd.cart.riding()) herd.cart.off(true); return; }
      if (dist < 3 && !R.S.visited) { R.S.visited = true; toast('חוות טורבו: שדות, חיות וסוסים לרכיבה. הסוסים בהמשך השביל, מאחורי החצר', 'info'); ctx.emit('farm:visited', {}); }
      doors(dt);
      herd.cart.step(dt); if (herd.cart.riding()) return;
      const tr = P.vid && T && P.vid === T.vid;
      if (tr) {
        // הכלי נשאר בחווה: רחב מהנתיב (4.4 מ'), ובכביש הטבעת הכנף שלו נתפסה במעקה. מתחבר שוב כשחוזרים
        if (dist > (tool.vid ? 14 : 8)) { if (tool.vid) { dropTool(); tool.down = false; } if (promptOn) prompt(null); return; }
        stepTractor(dt); return;
      }
      if (tool.vid && !tool.down) { /* הכלי נשאר על הטרקטור */ }
      if (W) { stepHand(dt); return; }
      if (herd.busy()) { herd.step(dt); return; }
      if (!P.foot && dist <= 6 && Math.abs(P.kmh || 0) < 4 && !busyUi() && plotAt(P.u, P.v, 3)) { prompt({ keys: ['E'], text: 'לרדת מהרכב כדי לעבוד בשדה', sub: 'או עם הטרקטור שבחצר', small: true }); return; }
      if (!P.foot || dist > 6) { if (promptOn) prompt(null); return; }
      if (tick % 6 === 0 || ctx.input.pressed('action') || ctx.input.pressed('use')) {
        const b = busyUi(); target = b ? null : findTarget();
        const d = target && describe(target); prompt(d ? { keys: d.keys, text: d.text, sub: d.sub, small: true } : null);
        const hs = target && target.herd && target.herd.animal; if (hs && hs.kind === 'horse' && ctx.input.pressed('use') && P.foot && herd.steeds.mount(hs)) { ctx.input.consume('use'); prompt(null); return; }
        if (d && d.act && ctx.input.pressed('action')) { ctx.input.consume('action'); d.act(); }
      }
    },
    frame(alpha, real) {
      if (!draw) return;
      const cam = call('render', 'camera'), dt = Math.min(0.1, real || 0.016); if (!cam) return;
      if (dist > 900 && Math.hypot(cam.position.x - FARM.x, cam.position.z - FARM.z) > 1200) { if (++away > 6) return; } else away = 0; // רחוק: אחרי שהכול כבה — כלום
      pend += dt;
      if (dist < 700) draw.warm();
      frameTool(dt);
      fx.frame(dt);
      herd.frame(dt, cam);
      if (site && site.frame) site.frame(dt, cam);
    },
    save: () => (R ? { ...R.save(), herd: herd.save() } : {}),
    load(s) { stopHand(); tool.down = false; R.load(s); herd.load(s && s.herd); lastAbs = absMin(); prompt(null); },
    snapshot: () => (R ? { clock: Math.round(R.S.clock), visited: R.S.visited, seeds: R.S.seeds, bag: R.S.bag, working: W ? W.id + ':' + W.kind : null, target: target ? (target.market ? target.market.id : target.plot ? target.plot.id : target.herd ? 'herd' : 'apples') : null, tractor: api.tractor(), draw: api.draw(), herd: herd && herd.snapshot() } : {}),
    dispose() { stopHand(); prompt(null); dropTool(); if (herd) { call('render', 'remove', herd.sim.group); herd.dispose(); } if (site && !site.dead) { unmountSite(); site.dispose(); } if (draw) { call('render', 'remove', draw.group); draw.dispose(); } },
    api,
  };
}
export const FARM_ID = FARM.id;
