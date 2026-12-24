// נהיגה בקצב של אדם, לכל הבוטים של ביקורת הסיפור: 85 קמ"ש בכביש פתוח, 50 בעיר, בלימה לפני פנייה, מרחק מהרכב שלפנינו ועקיפה של מי שעומד.
// נכנס לבנייה של story_build.sh (src/core/human69.js); story_human.py מחבר אליו את הבוטים בעותק הזמני.
const KMH = { highway: 85, avenue: 55, street: 50, dirt: 40, lane: 30 };
export function installHuman(api) {
  const S = { vid: null, lat: 0, waitT: 0, tick: 0, lim: 14, limAt: null, lane: 0 };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), hd = (a, b) => Math.atan2(b[0] - a[0], -(b[1] - a[1]));
  const limit = (v) => {
    if (S.limAt && Math.hypot(v.x - S.limAt[0], v.z - S.limAt[1]) < 8) return S.lim;
    const q = api.api('world').nearestRoad(v.x, v.z, 25); S.limAt = [v.x, v.z]; S.lane = q ? Math.min(4.5, (q.width || 8) * 0.22) : 0; return (S.lim = q ? (KMH[q.cls] || 50) / 3.6 : 8);
  };
  // תקוע מחוץ לכביש: שחקן שלא מתקדם 35 שנ' מחזיק R ("תקוע? החזק R") וחוזר לכביש
  const G = { key: '', best: 1e9, t: 0, n: 0 };
  const press = (type) => document.body.dispatchEvent(new KeyboardEvent(type, { code: 'KeyR', key: 'r', bubbles: true, cancelable: true }));
  const progress = (left, dt) => {
    const a = api.api('missions').active(), k = a ? a.stepId + (a.phase || '') : '';
    if (k !== G.key || left > G.best + 400) { G.key = k; G.best = left; G.t = 0; }
    if (left < G.best - 6) { G.best = left; G.t = 0; } else G.t += dt;
    if (G.t > 2100) { G.t = 0; G.best = 1e9; G.n++; console.warn('human69: מחזיק R'); press('keydown'); api.stepOnly(130); press('keyup'); api.stepOnly(60); return true; }
    return false;
  };
  const H = {
    /** המהירות שאדם היה נוסע בה כאן. at(s) — נקודה על המסלול; s — איפה אנחנו; dt — צעדים מאז הקריאה הקודמת */
    cap(vid, at, s, total, err, dt = 5, free = false) {
      const V = api.api('vehicles'), v = V.get(vid); if (!v) return 14;
      if (S.vid !== vid) { S.vid = vid; S.lat = 0; S.waitT = 0; }
      if ((V.spec(v.type) || {}).kind === 'boat') { S.lat = 0; return null; }
      if (!H.wait && progress(total - s, dt)) return 1;
      const spd = Math.abs(v.speed || 0); let m = limit(v);
      for (let q = 4; q <= 88; q += 6) { // פנייה: כמה חדה וכמה רחוקה → מתי מתחילים לבלום
        if (s + q + 10 > total) break;
        const b = Math.abs(wrap(hd(at(s + q), at(s + q + 10)) - hd(at(Math.max(0, s + q - 10)), at(s + q)))), vc = b > 1 ? 7.5 : b > 0.6 ? 10 : b > 0.35 ? 14 : b > 0.2 ? 19 : 99;
        m = Math.min(m, Math.sqrt(vc * vc + 2 * 4 * Math.max(0, q - 5)));
      }
      if (Math.abs(err) > 0.6) m = Math.min(m, 6.5);
      if (free) return m;
      const fx = Math.sin(v.heading), fz = -Math.cos(v.heading), rx = -fz, rz = fx, reach = 11 + spd * 2, side = []; let blk = null;
      if (total - s > 10) for (const q of V.list() || []) {
        if (q.id === vid) continue; const dx = q.x - v.x, dz = q.z - v.z; if (Math.abs(dx) + Math.abs(dz) > 90) continue;
        const f = dx * fx + dz * fz, l = dx * rx + dz * rz, al = (q.speed || 0) * Math.cos(q.heading - v.heading);
        if (f < -6 || f > (al < -1 ? reach * 2 : reach)) continue;
        if (Math.abs(l) < 2.1 && f > 1) { if (!blk || f < blk.f) blk = { f, l, al }; } else if (Math.abs(l) < 6) side.push([f, l, al]);
      }
      const busy = (sg, to) => side.some(([f, l, al]) => l * sg > 0 && f < (al < -1 ? to + 25 : to)); // הצד תפוס עד המקום שאליו עוקפים; מי שבא ממול — רחוק יותר
      let want = 0; H.wait = false;
      if (blk) {
        const slow = blk.al < Math.max(4, m * 0.5); // עומד או זוחל: אחרי שנייה וחצי עוקפים, אם יש לאן
        S.waitT = slow ? S.waitT + dt : Math.max(0, S.waitT - dt);
        if (slow && S.waitT > 90) want = S.lat < -1 ? -3.6 : S.lat > 1 ? 3.6 : !busy(-1, blk.f + 4) ? -3.6 : !busy(1, blk.f + 4) ? 3.6 : 0;
        const room = Math.max(0, blk.f - 9.5), go = Math.max(0, blk.al) + Math.sqrt(2 * 4 * room);
        m = want && Math.abs(S.lat) > 2 && blk.f > 5.5 ? Math.min(m, Math.max(3, Math.min(8, go))) : Math.min(m, Math.max(0.4, go));
        if (spd < 1 && S.waitT < 420) H.wait = true;
      } else { S.waitT = Math.max(0, S.waitT - dt); if (Math.abs(S.lat) > 0.3 && busy(S.lat < 0 ? 1 : -1, 9)) { want = S.lat < 0 ? -3.6 : 3.6; m = Math.min(m, 11); } } // ליד מי שעוקפים: נשארים בצד עד שעברנו
      S.lat += Math.max(-0.35, Math.min(0.35, want - S.lat));
      return m;
    },
    /** רק מהירות (הבוט של human עוקף בעצמו) */
    speed(vid, at, s, total, err) { return H.cap(vid, at, s, total, err, 4, true); },
    /** הנקודה שאליה מכוונים, אחרי ההיסט של העקיפה */
    aim(vid, tp, at, d) { const e = at(d + 14); if (S.vid !== vid || Math.hypot(e[0] - tp[0], e[1] - tp[1]) < 13) return tp; const o = S.lat + S.lane, h = hd(tp, at(d + 4)); return [tp[0] + Math.cos(h) * o, tp[1] + Math.sin(h) * o]; }, // בנתיב הימני; קרוב ליעד — ישר אליו
    wait: false, stuck: G,
  };
  window.__hv = H;
}
