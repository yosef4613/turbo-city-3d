// שירות הגרירה בטלפון (r5-careers). מהמשחק הקודם: 074v_econ2_tow (ECON_TOW: 150 ₪ + 1 ₪ לכל 10 מ', 30 קמ"ש, 10 דקות חיבור).
// רואים את הגרר: הוא נעצר לפני הרכב, מרים אותו ונוסע איתו כמה שניות (vehicles.attachTow), ואז המסך מתחלף והרכב ליד המוסך,
// והשעון זז. חסר כסף — משלמים מה שיש, זאב סופג את השאר: תמיד אפשר להמשיך. במוסך מוסיפים דלק עד רבע מיכל. התיקון — במוסך, כרגיל.
const FEE = 150, PER_10M = 1, KMH = 30, HOOK_MIN = 10, NEAR = 140;

export function createTow(ctx, H) {
  const { call, change, money } = H;
  let run = null, count = 0;
  const car = () => call('player', 'vehicle') || call('player', 'lastVehicle') || null;
  function quote() {
    const v = call('vehicles', 'get', car()), g = call('world', 'poi', 'garage_turbo');
    if (!v || !g) return null;
    const meters = Math.round((Math.abs(v.x - g.x) + Math.abs(v.z - g.z)) * 0.9 + Math.hypot(v.x - g.x, v.z - g.z) * 0.1);
    const full = FEE + Math.round(meters / 10) * PER_10M;
    return { meters, full, fee: Math.min(full, money()), minutes: Math.round(HOOK_MIN + (meters / 1000 / KMH) * 60) };
  }
  function reason() {
    if (run) return 'הגרר כבר בדרך';
    if (call('missions', 'active')) return 'אי אפשר להזמין גרירה בזמן משימה';
    if (Number(call('police', 'wanted')) > 0) return 'אי אפשר להזמין גרירה בזמן מרדף';
    const vid = car(), v = vid ? call('vehicles', 'get', vid) : null, p = call('player', 'position');
    if (!v || !p) return 'אין רכב לגרור';
    const sp = call('vehicles', 'spec', v.type) || {};
    if (sp.kind === 'boat') return 'הגרר לא נכנס לים';
    if (Math.hypot(v.x - p.x, v.z - p.z) > NEAR) return 'חזור לרכב שלך — הגרר אוסף את שניכם';
    if (Math.abs(v.kmh || 0) > 4) return 'עצור את הרכב';
    const g = call('world', 'poi', 'garage_turbo');
    if (g && Math.hypot(v.x - g.x, v.z - g.z) < 60) return 'הרכב כבר ליד המוסך';
    return null;
  }
  function order() {
    if (reason()) return false;
    const vid = car(), q = quote();
    run = { vid, q, t: 0, step: 0, truck: null };
    call('ui', 'fade', true, 350);
    ctx.emit('tow:ordered', { vid, ...q });
    return true;
  }
  function hook() {
    const v = call('vehicles', 'get', run.vid);
    if (call('player', 'vehicle')) call('player', 'exit', true);
    call('player', 'setControlEnabled', false);
    // על הכביש הקרוב, כדי שהגרר ייסע ישר על הנתיב
    const r = call('city', 'nearestRoad', v.x, v.z, 80), h = r && Number.isFinite(r.heading) ? r.heading : v.heading;
    if (r && Number.isFinite(r.x)) call('vehicles', 'teleport', run.vid, { x: r.x, z: r.z, heading: h });
    const c = call('vehicles', 'get', run.vid), sp = call('vehicles', 'spec', c.type) || { len: 4.6 }, d = sp.len / 2 + 5.2;
    const pose = { x: c.x + Math.sin(h) * d, z: c.z - Math.cos(h) * d, heading: h };
    run.truck = call('vehicles', 'spawn', 'tow', pose, { driver: 'ai', color: '#E06A1A' }) || null;
    if (run.truck) call('vehicles', 'attachTow', run.truck, run.vid);
    const a = h + 0.95, y = Number(c.y) || call('world', 'heightAt', c.x, c.z) || 0;
    call('player', 'cameraCut', { x: pose.x + Math.sin(a) * 13, y: y + 3.2, z: pose.z - Math.cos(a) * 13, lx: pose.x - Math.sin(h) * 2, ly: y + 1, lz: pose.z + Math.cos(h) * 2, duration: 6, then: 'back' });
  }
  function arrive() {
    if (run.truck) { call('vehicles', 'detachTow', run.truck); call('vehicles', 'despawn', run.truck); }
    const pose = H.parking(run.vid);
    if (pose) {
      call('vehicles', 'teleport', run.vid, pose);
      call('player', 'teleport', pose.x + Math.cos(pose.heading) * 2.4, pose.z + Math.sin(pose.heading) * 2.4, pose.heading);
    }
    call('player', 'cameraCut', null, { jump: true });
    call('player', 'setControlEnabled', true);
    if (run.q.fee > 0) change(-run.q.fee, 'tow:service', 'repair');
    H.topUp(run.vid, 25);
    const C = ctx.clock, h = C.tod + run.q.minutes / 60;
    C.set(h, C.day + (h >= 24 ? 1 : 0));
    count++;
    call('ui', 'toast', `הגרר הביא אתכם למוסך · ₪${run.q.fee} · ${run.q.minutes} דקות. לתיקון — F ליד המוסך`, { kind: 'ok', icon: 'crane', ms: 6000 });
    ctx.emit('tow:done', { vid: run.vid, ...run.q });
  }
  return {
    api: { towQuote: quote, towReason: reason, orderTow: order, towBusy: () => !!run },
    update(dt) {
      if (!run) return;
      run.t += dt;
      const S = run.step;
      if (!call('vehicles', 'get', run.vid)) { finish(); return; }
      if (S === 0 && run.t > 0.45) { hook(); run.step = 1; run.t = 0; }
      else if (S === 1 && run.t > 0.35) { call('ui', 'fade', false, 500); run.step = 2; run.t = 0; }
      else if (S === 2) { if (run.truck) call('vehicles', 'setControls', run.truck, { throttle: run.t > 0.9 ? 0.45 : 0 }); if (run.t > 4) { call('ui', 'fade', true, 450); run.step = 3; run.t = 0; } }
      else if (S === 3 && run.t > 0.55) { arrive(); run.step = 4; run.t = 0; }
      else if (S === 4 && run.t > 0.3) finish();
    },
    reset() { if (run) { if (run.truck) call('vehicles', 'despawn', run.truck); finish(); } },
    count: () => count,
  };
  function finish() { run = null; call('player', 'setControlEnabled', true); call('ui', 'fade', false, 500); }
}
