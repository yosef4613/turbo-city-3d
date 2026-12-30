// החבר לדרך (r3-companion-riders): יוני, השוליה הצעיר של המוסך — "שומעים אותו לפעמים ולא רואים אותו" (דיווח הבעלים
// 13.12). מעכשיו הוא נראה: יושב במושב שליד יוסף (חגורה, מסתכל על הדרך, מעיף מבט ביוסף ומצביע כשהוא מדבר), יוצא ונכנס
// יחד עם יוסף (הדלת נפתחת), הולך אחריו ברגל, ומחכה ליד הרכב כשאין לו מקום. נוסע אחר צריך את המושב הקדמי — יוני עובר
// אחורה; אין מושב אחורי — הוא יוצא ומחכה, וכשיוסף מתרחק — חוזר למוסך (ומצטרף שוב כשיוסף נוסע מהמוסך).
// מתי הוא עם יוסף (data/story/companion.json): אחרי המשימה joinAfter (m02), חוץ מהמשימות שבהן הוא במקום אחר ומתקשר
// בטלפון (awayIn). ‏api: npc.companion() — המצב · npc.companion({with:false|true}) — לשלוח למוסך / להחזיר.
// הוא דמות 'yoni' של מערכת הדמויות — אותה דמות שמופיעה בשיחות הסיפור; בשיחה (converse) ההנחיה עוברת לבמאי.
// מהמשחק הקודם: אין — במשחק הקודם הצוות נשמע רק ברדיו (crew chatter). נבנה כאן מחדש.

const ID = 'yoni';
const JOIN_R = 60; // יוסף נכנס לרכב עד 60 מ' מהמוסך — יוני יוצא ומצטרף
const LOST_R = 150; // מחכה ויוסף רחוק מזה — חוזר למוסך
const FOLLOW_GAP = 1.7;
const TELE_R = 42; // ברגל ורחוק מזה (יוסף רץ/קפץ) — מופיע לידו מאחור

export function createCompanion(sys) {
  // sys: { V, P, W, M (missions api), A (audio), N (פנימי: spawn/get/board/alight/swap/info/despawn/talk/point/look/rider), data, ground, conversing }
  let cfg = { who: ID, joinAfter: 'm02', awayIn: [], cooldown: 55, lines: {} };
  let mode = 'garage'; // 'garage' — במוסך · 'with' — עם יוסף · 'off' — כבוי (api)
  let want = true; // companion({with:false}) — לא מצטרף עד שמבקשים
  let joined = false, joinForce = false; // m02 הושלמה
  let checkT = 0, away = false, missionId = null;
  let pvPrev = null; // הרכב של יוסף בצעד הקודם
  let state = 'idle'; // idle · board · ride · exit · foot · wait · home
  let waitAt = null, exitDelay = 0, stuckT = 0, homeT = 0;
  let lookT = 0, lookKind = 0, talkId = null, pointT = 0, lastLineT = -1e9, simT = 0, rideT = 0, lastKmh = 0, airT = 0;
  let lineIx = 0, telT = 0, tel = null;

  async function init() {
    try { const d = await sys.data('story/companion.json'); if (d && d.lines) cfg = { ...cfg, ...d }; } catch { /* בלי שורות — רק תנועה */ }
  }

  const PP = {};
  const player = () => { const P = sys.P(); const p = P.positionInto ? P.positionInto(PP) : P.position(); return p && Number.isFinite(p.x) ? p : null; };
  // מצב הרכב בלי הקצאה (getInto)
  const VV = {};
  const car = (vid) => { const V = sys.V(); return V.getInto ? V.getInto(vid, VV) : V.get(vid); };
  function garagePoi() { try { return sys.W().poi('garage_turbo'); } catch { return null; } }
  // m02 הושלמה? (list() — קריאה בלבד). המשימה הפעילה — מהאירועים mission:started/completed/failed, לא מ-active():
  // active() מחשב את שער הדרישה (gate), שעלול ליצור רכב שמחכה לשחקן — אסור לקרוא לו מבחוץ (שינה את m14)
  function storyCheck() {
    if (joined) return;
    let list = [];
    try { list = sys.M().list() || []; } catch { list = []; }
    joined = joinForce || list.some((m) => m.id === cfg.joinAfter && m.status === 'done');
  }
  function onMission(type, e) {
    const id = e && e.id;
    if (type === 'started') missionId = id || null;
    else if (id && id === missionId) missionId = null;
    if (type === 'completed' && id === cfg.joinAfter) joined = true;
    away = !!(missionId && (cfg.awayIn || []).includes(missionId));
  }
  const story = () => /^[mgh]\d/.test(missionId || ''); // במשימת סיפור הוא אומר את מה שנכתב לה
  const allowed = () => want && mode !== 'off' && joined && !away;

  // ---------- שורות ----------
  const heard = new Set();
  function say(kind, force) {
    const arr = cfg.lines && cfg.lines[kind];
    if (!arr || !arr.length) return false;
    if (!force && simT - lastLineT < (cfg.cooldown || 55)) return false;
    const A = sys.A();
    try { if (A.speaking && A.speaking()) return false; } catch { /* */ }
    if (sys.conversing()) return false;
    // שורה שכבר נשמעה (גם מתוך משימה) לא חוזרת לפני שכל השאר נשמעו
    let ln = null;
    for (let k = 0; k < arr.length && !ln; k++) { const q = arr[(lineIx + k) % arr.length]; if (!heard.has(q.id)) ln = q; }
    if (!ln) { for (const q of arr) heard.delete(q.id); ln = arr[lineIx % arr.length]; }
    lineIx++; heard.add(ln.id);
    lastLineT = simT;
    try { A.say(ID, ln.text, { lineId: ln.id, kind: 'scene' }); } catch { return false; }
    if (ln.point) pointT = 1.6;
    return true;
  }
  // יוני מדבר (גם שורות הסיפור שלו): פה, תנועות ידיים, ופנייה ליוסף
  function onVoiceStart(e) {
    if (!e || e.who !== ID) return;
    if (e.lineId && /^comp\./.test(e.lineId)) heard.add(e.lineId);
    talkId = e.id;
    if (!sys.N.get(ID) || sys.conversing() === ID) return;
    sys.N.talk(ID, true);
    lookT = Math.max(lookT, (e.duration || 3) + 0.5); lookKind = 1;
    // שורה עם הצבעה (או אחת מכל שלוש של הסיפור) — מצביע קדימה
    if (pointT <= 0 && e.lineId && /comp\./.test(e.lineId) === false && hashOf(e.lineId) % 3 === 0) pointT = 1.4;
  }
  function onVoiceEnd(e) {
    if (!e || e.id !== talkId) return;
    talkId = null;
    if (sys.conversing() !== ID) sys.N.talk(ID, false);
  }

  // ---------- הופעה ----------
  function spawnAt(x, z, h) {
    return sys.N.spawn(ID, { x, z, heading: h, state: 'stand' });
  }
  function spawnNear(p, behind = 2.2) {
    const h = p.heading || 0;
    return spawnAt(p.x - Math.sin(h) * behind + Math.cos(h) * 0.9, p.z + Math.cos(h) * behind + Math.sin(h) * 0.9, h);
  }
  function goHome(say1) {
    if (say1) say('home', true);
    const n = sys.N.get(ID);
    if (n && sys.conversing() !== ID) {
      // הולך משם ברגל ונעלם כשרחוק (לא נעלם מול העיניים)
      state = 'home'; homeT = 0;
      sys.N.rider(ID, null);
      sys.N.follow(ID, null);
    } else state = 'idle';
    mode = 'garage';
  }

  // ---------- הצעד ----------
  function update(dt) {
    simT += dt;
    if ((checkT -= dt) <= 0) { checkT = 5; storyCheck(); }
    const p = player();
    if (!p) return;
    const pv = sys.P().vehicle ? sys.P().vehicle() : null;
    const conv = sys.conversing();
    const n = sys.N.get(ID);
    // בשיחת סיפור עם יוני — הבמאי מוביל; אחרי השיחה ממשיכים מהמקום
    if (conv === ID) { if (n) { sys.N.rider(ID, null); sys.N.follow(ID, null); } state = 'idle'; pvPrev = pv; return; }
    // סצנה שהוא לא בה (missions/scenes.js): לא נכנס באמצע (ברכב — ממשיך לשבת)
    if (conv === 'scene' && !sys.N.riding(ID)) { pvPrev = pv; return; }

    if (state === 'home') {
      // חוזר למוסך: הולך הלאה ונעלם רחוק מיוסף
      homeT += dt;
      if (!n) { state = 'idle'; }
      else {
        const h = n.h;
        sys.N.follow(ID, null);
        sys.N.walkDir(ID, h, 1.3, dt);
        if (homeT > 20 || (homeT > 3 && Math.hypot(n.x - p.x, n.z - p.z) > 50)) { sys.N.despawn(ID); state = 'idle'; }
      }
      pvPrev = pv; return;
    }

    if (mode !== 'with') {
      // מצטרף: יוסף נכנס לרכב ליד המוסך (או נמצא ברגל לידו)
      if (allowed()) {
        const g = garagePoi();
        const near = g && Math.hypot(g.x - p.x, g.z - p.z) < JOIN_R;
        if (near) {
          mode = 'with';
          if (!n) {
            spawnNear(p, 5);
          }
          state = 'idle';
        }
      }
      pvPrev = pv;
      if (mode !== 'with') return;
    }
    // יוני נשלח הביתה / המשימה — הוא במקום אחר
    if (!allowed()) {
      const r = n && sys.N.riding(ID);
      if (r && (r.phase === 'in' || r.phase === 'swap')) {
        // יושב ברכב — יוצא כשהרכב עומד
        const v = car(r.vid);
        if (v && Math.abs(v.speed || 0) < 1) { sys.N.alight(ID, { despawn: true }); state = 'exit'; mode = 'garage'; say('home', true); }
        else updateRide(n, p, pv, dt);
      } else goHome(!!n && Math.hypot(n.x - p.x, n.z - p.z) < 30);
      pvPrev = pv; return;
    }
    if (!n) {
      // נעלם (despawn של משימה / טעינה) — חוזר ליד יוסף; יוסף ברכב — יושב בו
      if (pv) { spawnNear(p, 6); sys.N.board(ID, { vid: pv, priority: 0, instant: true }); state = 'ride'; }
      else { spawnNear(p, 3); state = 'foot'; }
      pvPrev = pv; return;
    }
    const r = sys.N.riding(ID);
    if (pv) {
      if (r && r.vid === pv && r.phase !== 'exit' && r.phase !== 'out' && r.phase !== 'leave' && r.phase !== 'stood') {
        state = r.phase === 'walk' || r.phase === 'enter' ? 'board' : 'ride';
        if (state === 'ride') updateRide(n, p, pv, dt);
      } else if (state === 'wait' && waitAt) {
        // מחכה בצד: עולה כשהתפנה מקום והרכב עומד לידו
        const v = car(pv);
        const d = v ? Math.hypot(v.x - n.x, v.z - n.z) : 1e9;
        if (v && d < 20 && Math.abs(v.speed || 0) < 0.8 && sys.N.freeSeat(pv)) { if (sys.N.board(ID, { vid: pv, priority: 0, speed: d > 8 ? 2.6 : 1.5 })) state = 'board'; }
        else if (d > LOST_R) goHome(false);
      } else if (!r || r.vid !== pv || r.phase === 'stood') {
        // יוסף נכנס לרכב: הולך אליו ונכנס; רחוק (קפיצה/משימה) — כבר בפנים
        const v = car(pv);
        const d = v ? Math.hypot(v.x - n.x, v.z - n.z) : 1e9;
        // סירה — עולים ישר (אין דלת, ומסביב יש מים); רכב בתנועה — כבר בפנים
        const sp = v ? sys.V().spec(v.type) : null;
        const moving = (v && Math.abs(v.speed || 0) > 3) || !!(sp && sp.kind === 'boat');
        let ok = null;
        if (d < 35 && !moving) ok = sys.N.board(ID, { vid: pv, priority: 0, speed: d > 9 ? 2.8 : d > 4 ? 1.8 : 1.4, onAbort: () => { state = 'idle'; } });
        if (!ok && (d >= 35 || moving)) ok = sys.N.board(ID, { vid: pv, priority: 0, instant: true });
        if (ok) { state = ok && sys.N.riding(ID) && sys.N.riding(ID).phase === 'in' ? 'ride' : 'board'; rideT = 0; }
        else { // אין מקום ברכב — מחכה ליד המקום
          if (state !== 'wait') { say('wait', true); waitAt = { x: n.x, z: n.z }; }
          state = 'wait';
        }
      }
    } else {
      // יוסף ברגל
      if (r && (r.phase === 'in' || r.phase === 'swap')) {
        // יוסף יצא — יוני יוצא אחריו (רגע אחרי)
        exitDelay += dt;
        if (exitDelay > 0.35) {
          exitDelay = 0;
          sys.N.alight(ID, { despawn: false, onOut: () => { sys.N.rider(ID, null); state = 'foot'; } });
          state = 'exit';
          if (Math.hypot(n.x - p.x, n.z - p.z) < 6) say('exit');
        }
      } else if (r && (r.phase === 'walk' || r.phase === 'enter')) {
        // יוסף יצא לפני שיוני הספיק להיכנס
        sys.N.rider(ID, null); state = 'foot';
      } else if (!r || r.phase === 'stood' || r.phase === 'leave') {
        if (r) sys.N.rider(ID, null);
        if (state === 'wait' && waitAt && Math.hypot(waitAt.x - p.x, waitAt.z - p.z) > LOST_R) goHome(false);
        else { state = 'foot'; follow(n, p, dt); }
      }
    }
    pvPrev = pv;
  }

  // ---------- ברכב: מבטים, דיבור, תגובות ----------
  const LK = { x: 0, y: 0, z: 0 };
  function updateRide(n, p, pv, dt) {
    rideT += dt;
    const v = car(pv);
    if (!v) return;
    // הטלמטריה (מקצה אובייקט) — פעם ב-6 צעדים מספיקה לתגובות
    let fresh = false;
    if ((telT -= 1) <= 0) { telT = 6; fresh = true; try { tel = sys.V().telemetry(pv); } catch { tel = null; } }
    const kmh = tel ? Math.abs(tel.kmh || 0) : 0;
    // תגובות לנהיגה
    if (rideT > 2.5 && rideT < 3 + dt && rideT - dt <= 2.5 && (hashOf(String(Math.floor(simT))) % 3 === 0) && !story()) say('start');
    if (kmh > 115 && lastKmh <= 115) say('fast');
    if (fresh) { if (tel && tel.airborne) airT += dt * 6; else { if (airT > 0.6) say('air'); airT = 0; } }
    lastKmh = kmh;
    if (rideT > 40 && kmh > 25 && simT - lastLineT > 150 && !story()) say('idle'); // במשימת סיפור — השיחות של הדרך (missions/actions/ch1_road.js), לא שורות כלליות
    // מבט: הדרך קדימה (רוב הזמן), מבט ביוסף, החלון בצד; כשמדבר — ליוסף
    lookT -= dt;
    if (lookT <= 0) {
      const r = hashOf(String(Math.floor(simT * 10))) % 10;
      lookKind = r < 6 ? 0 : r < 8 ? 1 : 2;
      lookT = lookKind === 0 ? 3 + (r % 3) : 1.4 + (r % 2);
    }
    if (talkId || lookKind === 1) sys.N.lookPlayer(ID);
    else {
      const s = Math.sin(v.heading), c = Math.cos(v.heading);
      const fx = s, fz = -c, rx = c, rz = s;
      const ahead = lookKind === 0 ? 25 : 6, side = lookKind === 0 ? 0 : 9;
      LK.x = v.x + fx * ahead + rx * side; LK.z = v.z + fz * ahead + rz * side;
      LK.y = (Number.isFinite(v.y) ? v.y : 0) + 1.2;
      sys.N.look(ID, LK.x, LK.y, LK.z);
    }
    if (pointT > 0) { pointT -= dt; sys.N.point(ID, pointT > 0.15); } else sys.N.point(ID, false);
  }

  // הנקודה בתוך רכב? → נקודה בצד הרכב, לא על יוסף (m13: יוני עמד בתוך הרכב האפור בזמן השיחה עם אלון)
  function besideCar(x, z, p) {
    try {
      const V = sys.V(), id = V.nearest && V.spec && V.nearest(x, z, 4.5), v = id && V.get(id);
      if (!v) return null;
      const sp = V.spec(v.type) || {}, c = Math.cos(v.heading), s = Math.sin(v.heading), dx = x - v.x, dz = z - v.z, a = dx * c + dz * s, l = dx * s - dz * c, hw = (sp.w || 1.9) / 2 + 0.25, hl = (sp.len || 4.6) / 2 + 0.25;
      if (Math.abs(a) >= hw || Math.abs(l) >= hl) return null;
      const at = (sd) => ({ x: v.x + c * sd * (hw + 0.35) + s * l, z: v.z + s * sd * (hw + 0.35) - c * l }), q = at(a < 0 ? -1 : 1);
      return Math.hypot(q.x - p.x, q.z - p.z) > 0.9 ? q : at(a < 0 ? 1 : -1);
    } catch { return null; }
  }

  // ---------- ברגל: הולך אחרי יוסף ----------
  function follow(n, p, dt) {
    const h = p.heading || 0;
    let tx = p.x - Math.sin(h) * FOLLOW_GAP + Math.cos(h) * 0.85, tz = p.z + Math.cos(h) * FOLLOW_GAP + Math.sin(h) * 0.85;
    const out = besideCar(tx, tz, p); if (out) { tx = out.x; tz = out.z; }
    const d = Math.hypot(tx - n.x, tz - n.z), dp = Math.hypot(p.x - n.x, p.z - n.z);
    if (dp > TELE_R) { spawnNear(p, 3); stuckT = 0; return; }
    if (d < 0.6 || dp < 1.4) {
      const q = besideCar(n.x, n.z, p); if (q) { sys.N.follow(ID, null); spawnAt(q.x, q.z, n.heading ?? n.h ?? h); return; } // נעצר בתוך רכב — יוצא לצידו
      sys.N.follow(ID, null);
      sys.N.stand(ID);
      sys.N.lookPlayer(ID);
      stuckT = 0;
      return;
    }
    const sp = d > 6 ? 3.8 : d > 2.5 ? 2.3 : 1.4;
    const moved = sys.N.walkToward(ID, tx, tz, sp, dt);
    if (!moved) { stuckT += dt; if (stuckT > 2.5 && dp > 6) { spawnNear(p, 2.5); stuckT = 0; } } else stuckT = 0;
  }

  // ---------- api ----------
  function api(cmd) {
    if (cmd && typeof cmd === 'object') {
      if (cmd.joined === true) { joined = true; joinForce = true; } // בדיקות / קיצורי דרך
      if (cmd.with === false) { want = false; if (mode === 'with') goHome(false); }
      if (cmd.with === true) { want = true; if (mode !== 'with' && joined && !away) { mode = 'with'; state = 'idle'; } }
    }
    const r0 = sys.N.riding(ID);
    const r = r0 ? { vid: r0.vid, seat: r0.seat ? r0.seat.id : null, phase: r0.phase } : null;
    const n = sys.N.get(ID);
    return { who: ID, mode, state, want, joined, away, mission: missionId, visible: !!(n && n.visible), riding: r, x: n ? Math.round(n.x * 100) / 100 : null, z: n ? Math.round(n.z * 100) / 100 : null, talking: !!(n && n.talking) };
  }
  function save() { return { want, mode: mode === 'with' ? 'with' : 'garage', heard: [...heard] }; }
  function load(s) {
    if (!s || typeof s !== 'object') return;
    want = s.want !== false;
    heard.clear(); for (const id of Array.isArray(s.heard) ? s.heard : []) heard.add(id);
    if (s.mode === 'with') { mode = 'with'; state = 'idle'; }
  }

  return { init, update, api, save, load, onVoiceStart, onVoiceEnd, onMission, note: (kind) => say(kind, true) };
}

function hashOf(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
