// F4 — "קפיצה למקום" לבדיקה: רשימת כל המקומות בעיר (world.pois), חיפוש, ולחיצה מעבירה את השחקן (ואת הרכב, אם הוא נוהג)
// לכביש הקרוב למקום. בלי לייבא קוד של העיר (רק דרך U.api) — כדי לא ליצור מעגל מודולים.
// פנים: "הקניון מבפנים" / "הבית מבפנים" / "הטרמינל מבפנים" — קופצים לדלת ונכנסים.

const PIN = [
  // [id, תווית] — מקומות חדשים ומרכזיים בראש הרשימה (מופיעים רק אם קיימים בעולם)
  ['great_synagogue', 'בית הכנסת הגדול'],
  // אי הדקל והגשר האדום (r4-island) — ראשונים ברשימה
  ['palm_island', 'אי הדקל'],
  ['palm_marina', 'מרינת הדקל'],
  ['palm_hotel', 'מלון הדקל'],
  ['bay_light', 'פנס המפרץ'],
  ['red_bridge', 'הגשר האדום'],
  ['sky_tower', 'מגדל הרקיע ואגם המזרקות'],
  ['twin_towers', 'מגדלי התאומים'],
  ['science_museum', 'מוזיאון המדע'],
  ['beach_wheel', 'גלגל הטיילת'],
  ['sail_hotel', 'מלון המפרש'],
  ['garage_turbo', 'מוסך טורבו'],
  ['turbo_branch', 'טורבו — תחנת החילוץ'],
  ['player_home', 'הבית שלי'],
  ['neighbor_home', 'בית השכן'],
  ['mall', 'הקניון'],
  ['airport_terminal', 'הטרמינל'],
  ['airport', 'שדה התעופה'],
  ['airport_apron', 'רחבת שדה התעופה'],
  ['stadium', 'היכל התערוכות'],
  ['port', 'הנמל'],
  ['lighthouse', 'המגדלור'],
  ['mega_motors', 'מגה־מוטורס'],
  ['city_square', 'כיכר העיר'],
];

export function attachWarp(U) {
  let root = null, list = null, input = null, open = false;
  const css = (el, s) => { Object.assign(el.style, s); return el; };
  const mk = (tag, s, text) => { const el = document.createElement(tag); if (s) css(el, s); if (text != null) el.textContent = text; return el; };

  function pois() {
    const all = U.api('world', 'pois') || [];
    const seen = new Set(), out = [];
    for (const p of all) {
      if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z) || seen.has(p.id)) continue;
      seen.add(p.id);
      out.push({ id: p.id, name: p.name || p.id, x: p.x, z: p.z, heading: p.heading });
    }
    const home = U.api('home', 'poi');
    if (home && !seen.has(home.id)) out.push({ id: home.id, name: home.name || 'הבית שלי', x: home.x, z: home.z, heading: home.heading });
    return out;
  }

  function entries() {
    const P = pois(), byId = new Map(P.map((p) => [p.id, p]));
    const top = [];
    const T = U.api('city', 'terminal'), M = U.api('city', 'mall');
    if (M && M.door) top.push({ id: '@mall_in', name: 'הקניון מבפנים', sub: 'קופצים לדלת ונכנסים', go: () => goInside('mall') });
    if (U.api('home', 'info')) top.push({ id: '@home_in', name: 'הבית מבפנים', sub: 'קופצים לדלת ונכנסים', go: () => goInside('home') });
    if (T && T.door) top.push({ id: '@terminal_in', name: 'הטרמינל מבפנים', sub: 'קופצים לדלת ונכנסים', go: () => goInside('terminal') });
    // בית הכנסת הגדול מבפנים (r4-synagogue)
    const SY = U.api('city', 'synagogue');
    if (SY && SY.enter) top.push({ id: '@synagogue_in', name: 'בית הכנסת הגדול מבפנים', sub: 'קופצים לדלת ונכנסים', go: () => goInside('synagogue') });
    // מגדל הרקיע מבפנים (r3-skytower-in): הלובי, וקומת התצפית (148)
    const SK = U.api('city', 'skytower');
    if (SK && SK.enter) {
      top.push({ id: '@skytower_lobby', name: 'מגדל הרקיע — הלובי', sub: 'קופצים לדלת ונכנסים', go: () => { leaveInteriors(); setTimeout(() => { try { SK.enter('lobby'); } catch { /* */ } }, 300); } });
      top.push({ id: '@skytower_deck', name: 'מגדל הרקיע — קומת התצפית', sub: '272 מטר · עם כרטיס', go: () => { leaveInteriors(); setTimeout(() => { try { SK.enter('deck'); } catch { /* */ } }, 300); } });
    }
    // מוסך טורבו גדל (growth): הפנים של כל מקום לפי השלב (המוסך הישן / הסניף / המתחם)
    try { const GI = U.api('growth', 'interior'); for (const pl of (GI && GI.places ? GI.places() : [])) top.push({ id: '@garage_in_' + pl.id, name: pl.name + ' מבפנים', sub: 'שלב ' + pl.stage + ' · קופצים לדלת ונכנסים', go: () => goInside('garage:' + pl.id) }); } catch { /* */ }
    // פנים המבנים של ערכת החדרים (city/rooms): קופצים אל מול הדלת, ונכנסים בהליכה
    try { const RM = U.api('city', 'rooms'); for (const p of (RM && RM.places ? RM.places() : [])) { const d = p.doors.find((q) => !q.hidden); if (d) top.push({ id: '@room_' + p.id, name: p.name + ' — הכניסה', sub: 'מול הדלת, נכנסים בהליכה', go: () => goStation(RM.door(p.id, d.id)) }); } } catch { /* */ }
    // הרכבל מההר לעיר (r3-cablecar): שתי התחנות — קופצים אל הכניסה ברגל (בלי להצמיד לכביש)
    const CC = U.api('city', 'cablecar');
    if (CC && CC.stations) {
      const S = CC.stations();
      for (const [k, label] of [['top', 'הרכבל — התחנה העליונה (התצפית)'], ['bottom', 'הרכבל — התחנה התחתונה (פארק העיר)']]) {
        const st = S[k]; if (!st) continue;
        top.push({ id: '@cable_' + k, name: label, sub: 'קופצים לכניסה ברגל', go: () => goStation(st.door) });
      }
    }
    // מגדל השעון (r4-fortress): הכניסה, וחדר המנגנון שלמעלה
    const CT = U.api('city', 'clocktower');
    if (CT && CT.info) {
      const i = CT.info(), p = CT.local(1.9, 0);
      top.push({ id: '@clock_door', name: 'מגדל השעון', sub: 'קופצים לכניסה ברגל', go: () => goStation(i.door) });
      top.push({ id: '@clock_mech', name: 'מגדל השעון — חדר המנגנון', sub: 'גלגלי השיניים והמרפסת', go: () => { CT.load(); goStation({ ...p, y: i.mech, heading: i.door.heading }); } });
    }
    // מבצר הצוק (r4-fortress): תחתית השביל, הארמון ובור המים
    const FT = U.api('city', 'fortress');
    if (FT && FT.spot) for (const [k, label, sub] of [['foot', 'מבצר הצוק — שביל הנחש', 'תחתית השביל, ליד הרכבל'], ['view', 'מבצר הצוק — מרפסת הארמון', 'הנוף על כל העיר'], ['stairs', 'מבצר הצוק — בור המים', 'ראש המדרגות'], ['dig', 'מבצר הצוק — החפירה', 'ד"ר אלקנה · משימת צד']]) top.push({ id: '@fort_' + k, name: label, sub, go: () => { FT.load(); goStation({ ...FT.spot(k), heading: FT.heading(1, 0) }); } });
    for (const [id, label] of PIN) { const p = byId.get(id); if (p) top.push({ ...p, name: label, sub: p.name !== label ? p.name : '' }); }
    // אי הדקל לפני הכול — גם לפני "מבפנים" והרכבל
    const palm = top.filter((e) => /^(palm_|bay_light$|red_bridge$)/.test(e.id));
    if (palm.length) top.splice(0, top.length, ...palm, ...top.filter((e) => !palm.includes(e)));
    const rest = P.filter((p) => !PIN.some(([id]) => id === p.id) && !/^(cablecar_|clock_tower|fortress)/.test(p.id)).sort((a, b) => String(a.name).localeCompare(String(b.name), 'he'));
    return { top, rest };
  }

  function leaveInteriors() {
    try { if (U.api('home', 'inside')) U.api('home', 'exit'); } catch { /* */ }
    try { const T = U.api('city', 'terminal'); if (T && T.inside && T.inside()) T.exit(); } catch { /* */ }
    try { const M = U.api('city', 'mall'); if (M && M.inside && M.inside()) M.exit(); } catch { /* */ }
    try { const SK = U.api('city', 'skytower'); if (SK && SK.inside && SK.inside()) SK.exit(); } catch { /* */ }
    try { const GI = U.api('growth', 'interior'); if (GI && GI.inside && GI.inside()) GI.exit(); } catch { /* */ }
    try { const SY = U.api('city', 'synagogue'); if (SY && SY.inside && SY.inside()) SY.exit(); } catch { /* */ }
    try { const RM = U.api('city', 'rooms'); if (RM && RM.inside && RM.inside()) RM.exit(); } catch { /* */ } // פנים המבנים (city/rooms)
  }

  function jump(x, z, heading) {
    leaveInteriors();
    const r = U.api('city', 'nearestRoad', x, z, 300);
    const tx = r && Number.isFinite(r.x) ? r.x : x, tz = r && Number.isFinite(r.z) ? r.z : z;
    const h = r && Number.isFinite(r.heading) ? r.heading : heading || 0;
    U.api('player', 'teleport', tx, tz, h);
    U.emit('debug:warp', { x: tx, z: tz });
  }

  function goStation(d) {
    leaveInteriors();
    if (U.api('player', 'mode') === 'drive') U.api('player', 'exit');
    U.api('player', 'teleport', d.x, d.z, Number.isFinite(d.heading) ? d.heading : 0, d.y);
    U.emit('debug:warp', { x: d.x, z: d.z });
  }

  function goInside(kind) {
    leaveInteriors();
    if (kind === 'home') {
      const inf = U.api('home', 'info');
      if (!inf) return;
      if (U.api('player', 'mode') === 'drive') U.api('player', 'exit');
      U.api('player', 'teleport', inf.door.x, inf.door.z, inf.door.heading || 0);
      setTimeout(() => { try { U.api('home', 'enter'); } catch { /* */ } }, 400);
    } else if (kind.startsWith('garage:')) {
      const GI = U.api('growth', 'interior');
      if (GI && GI.enter) setTimeout(() => { try { GI.enter(kind.slice(7)); } catch { /* */ } }, 300);
    } else if (kind === 'synagogue') {
      const SY = U.api('city', 'synagogue');
      if (!SY || !SY.door) return;
      if (U.api('player', 'mode') === 'drive') U.api('player', 'exit');
      const d = SY.door();
      U.api('player', 'teleport', d.x, d.z, d.heading);
      setTimeout(() => { try { SY.enter(); } catch { /* */ } }, 500);
    } else if (kind === 'mall') {
      const M = U.api('city', 'mall');
      if (!M || !M.door) return;
      if (U.api('player', 'mode') === 'drive') U.api('player', 'exit');
      const d = M.door();
      U.api('player', 'teleport', d.x, d.z, 0);
      setTimeout(() => { try { M.enter(); } catch { /* */ } }, 600);
    } else {
      const T = U.api('city', 'terminal');
      if (!T || !T.door) return;
      const d = T.door();
      U.api('player', 'teleport', d.x, d.z + 3, 0);
      setTimeout(() => { try { T.enter(); } catch { /* */ } }, 600);
    }
  }

  function row(e) {
    const b = mk('button', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', textAlign: 'right', gap: '10px',
      background: 'rgba(255,255,255,.06)', color: '#eaf2fb', border: '1px solid rgba(255,255,255,.12)', borderRadius: '8px', padding: '7px 10px', margin: '3px 0', cursor: 'pointer', font: '600 14px Rubik, Heebo, Arial, sans-serif' });
    const name = mk('span', null, e.name);
    const sub = mk('span', { color: '#8fa6bd', fontSize: '12px', fontWeight: '400' }, e.sub != null ? e.sub : e.id);
    b.append(name, sub);
    b.onmouseenter = () => { b.style.background = 'rgba(255,210,122,.18)'; };
    b.onmouseleave = () => { b.style.background = 'rgba(255,255,255,.06)'; };
    b.onclick = () => { close(); if (e.go) e.go(); else jump(e.x, e.z, e.heading); U.toast && U.toast('קפיצה: ' + e.name, { kind: 'info', icon: 'nav' }); };
    return b;
  }

  function render() {
    const q = (input.value || '').trim();
    const { top, rest } = entries();
    const match = (e) => !q || String(e.name).includes(q) || String(e.id).includes(q) || (e.sub && String(e.sub).includes(q));
    list.textContent = '';
    const t = top.filter(match), r = rest.filter(match);
    if (t.length) { list.append(mk('div', { color: '#ffd27a', font: '700 13px Rubik, Arial', margin: '6px 2px 2px' }, 'חדשים ומרכזיים')); for (const e of t) list.append(row(e)); }
    if (r.length) { list.append(mk('div', { color: '#ffd27a', font: '700 13px Rubik, Arial', margin: '10px 2px 2px' }, `כל המקומות (${r.length})`)); for (const e of r) list.append(row(e)); }
    if (!t.length && !r.length) list.append(mk('div', { color: '#8fa6bd', padding: '12px' }, 'לא נמצא מקום'));
  }

  function build() {
    root = mk('div', { position: 'fixed', inset: '0', zIndex: '9000', background: 'rgba(4,10,18,.55)', display: 'none', alignItems: 'center', justifyContent: 'center' });
    root.dir = 'rtl';
    const box = mk('div', { width: 'min(560px, 92vw)', maxHeight: '82vh', display: 'flex', flexDirection: 'column', background: '#0e1b2b', border: '1px solid #2c4560', borderRadius: '14px', padding: '14px', boxShadow: '0 20px 60px rgba(0,0,0,.5)' });
    const head = mk('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' });
    head.append(mk('b', { color: '#fff', font: '800 18px Rubik, Heebo, Arial' }, 'F4 · קפיצה למקום (לבדיקה)'), mk('span', { color: '#8fa6bd', fontSize: '12px' }, 'Esc / F4 — סגירה'));
    input = mk('input', { width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: '8px', border: '1px solid #2c4560', background: '#13263b', color: '#fff', font: '500 15px Rubik, Arial', marginBottom: '8px' });
    input.placeholder = 'חיפוש מקום…';
    input.oninput = render;
    input.onkeydown = (e) => {
      if (e.code === 'Escape' || e.code === 'F4') { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.code === 'Enter') { const b = list.querySelector('button'); if (b) b.click(); }
      e.stopPropagation();
    };
    list = mk('div', { overflowY: 'auto', flex: '1', paddingLeft: '4px' });
    box.append(head, input, list);
    root.append(box);
    root.onclick = (e) => { if (e.target === root) close(); };
    document.body.append(root);
  }

  function show() {
    if (!root) build();
    try { U.ctx.input.clearKeys(); } catch { /* */ } // מקש גז שהיה לחוץ: השחרור שלו יגיע לשדה החיפוש ולא למשחק — והרכב היה ממשיך לבד
    open = true; root.style.display = 'flex';
    input.value = ''; render();
    setTimeout(() => input.focus(), 0);
  }
  function close() {
    if (!open) return;
    open = false; root.style.display = 'none';
    if (document.activeElement === input) input.blur();
  }

  window.addEventListener('keydown', (e) => {
    // הרשימה פתוחה: שום מקש לא מגיע למשחק. לחצו בתוך החלון (לא בשדה) — ההקלדה חוזרת לשדה החיפוש
    if (open && e.code !== 'F4') {
      if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
      if (/^F\d+$/.test(e.code) || e.code === 'Tab') e.preventDefault();
      if (e.target !== input) { e.stopImmediatePropagation(); input.focus(); }
      return;
    }
    if (e.code !== 'F4') return;
    const mode = U.api('core', 'mode');
    if (!open && mode && mode !== 'play') return; // לא בתפריט הפתיחה / בסרט
    e.preventDefault(); e.stopPropagation();
    if (open) close(); else show();
  }, true);

  return { show, close, isOpen: () => open, entries, jump };
}
