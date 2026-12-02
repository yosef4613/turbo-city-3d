// [סוכן D — מראה וחוויה, פרק 2] עזרים משותפים: דפדפן SwiftShader, המשחק מ-dist של ה-worktree, צילומים ל-R_OUT.
// שימוש: import { open, CH2_SAVE } from './lib.mjs'
// open('?test&rstill&keys') — מצב בדיקה (צעדים ידניים, __TC3D). open('?nosave'/'' , {save}) — המשחק הרגיל עם שמירה מוזרקת.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../../tools/serve.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
export const OUT = process.env.R_OUT || '/tmp/ch2/D';
fs.mkdirSync(OUT, { recursive: true });

// שמירה של "סוף פרק 1" (m01–m05 גמורים) — בשביל המשחק הרגיל
export function ch1DoneSave({ x = 2050, z = 2050, heading = 0, tod = 10 } = {}) {
  return {
    v: 1, at: Date.now(), clock: { t: tod * 3600 / 60, tod, day: 2, scale: 60 },
    systems: { missions: { v: 1, done: ['m01', 'm02', 'm03', 'm04', 'm05'], flags: { team_named: true, chapter_done: 1 }, chapter: 1, readyIn: { m06: 999 }, resume: {}, announced: ['m01', 'm02', 'm03', 'm04', 'm05'] } },
  };
}

export async function open(q = '?test&rstill&keys', { w = 1280, h = 720, dpr = 1, save = null, timeout = 300000 } = {}) {
  const server = await serve(path.join(ROOT, 'dist'), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  const log = [];
  page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GL Driver|KHR_parallel|GPU stall|swiftshader/i.test(m.text()))) log.push(m.type() + ': ' + m.text().slice(0, 300)); });
  if (save) await page.addInitScript((s) => { try { localStorage.setItem('tc3d.save.auto', JSON.stringify(s)); } catch { /* */ } }, save);
  const t0 = Date.now();
  await page.goto(server.url + q);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout });
  console.log(`עלה ב-${((Date.now() - t0) / 1000).toFixed(1)} שנ' (${q})`);
  const sleep = (ms) => page.waitForTimeout(ms);
  const shots = [];
  const shot = async (name, note = '') => {
    const f = path.join(OUT, name + '.png');
    await page.screenshot({ path: f });
    shots.push({ name, note });
    console.log('📷 ' + name + (note ? ' — ' + note : ''));
    return f;
  };
  const close = async () => { await browser.close(); await server.close?.(); };
  const test = /[?&]test/.test(q);
  if (test) { await page.addScriptTag({ content: OVERLAY_JS }); await page.addScriptTag({ content: PAGE_JS }); }
  else await page.addScriptTag({ content: OVERLAY_JS });
  const report = [];
  // בין הצילומים — חלון קטן (הציור ב-SwiftShader זול פי 7); לצילום — חוזרים לגודל המלא
  const SMALL = { width: 480, height: 270 };
  let small = false;
  const shrink = async () => { if (test && !small && process.env.R_SMALL !== '0') { await page.setViewportSize(SMALL); small = true; } };
  const grow = async () => { if (small) { await page.setViewportSize({ width: w, height: h }); small = false; await sleep(120); } };
  // רגע: צילום + מצב (מטרה, חלונות, חפיפות, טקסטים) → report
  const moment = async (name, note = '', { render = true, keepBig = false } = {}) => {
    await grow();
    if (test && render) await page.evaluate(() => { window.__TC3D.render(); window.__TC3D.render(); });
    await shot(name, note);
    const s = test ? await page.evaluate(() => window.__h.snap()) : { ov: await page.evaluate(() => window.__ov().map((o) => o.k + '[' + o.x + ',' + o.y + ' ' + o.w + 'x' + o.h + ']: ' + o.text.slice(0, 120))), overlaps: await page.evaluate(() => window.__overlaps(window.__ov())) };
    const txt = (s.ov || []).map((x) => x.replace(/^[a-z]+\[[^\]]*\]: /, '')).join(' | ');
    const issues = textIssues(txt);
    report.push({ name, note, ...s, issues });
    console.log('   ' + JSON.stringify({ obj: s.active && s.active.obj, step: s.active && s.active.step, overlaps: s.overlaps, issues, ov: s.ov }).slice(0, 900));
    if (!keepBig) await shrink();
    return s;
  };
  const step = (n, ch) => page.evaluate(([n, ch]) => window.__h.step(n, ch), [n, ch || 30]);
  // רגעים קצרים (הכרזה, הצלחה, כישלון): החלונות של הממשק מתוזמנים בזמן הקיר — מצלמים מיד אחרי הצעד, בגודל המלא
  const burst = async (name, note, n = 6) => {
    await grow();
    await page.evaluate((n) => window.__h.step(n, n), n);
    return moment(name, note, { render: false, keepBig: true });
  };
  await shrink();
  const evs = () => page.evaluate(() => window.__h.take());
  const key = async (code, ms = 60) => { await page.keyboard.down(code); await sleep(ms); if (test) await page.evaluate(() => window.__TC3D.step(1)); await page.keyboard.up(code); };
  const saveReport = (file) => { fs.writeFileSync(path.join(OUT, file), JSON.stringify({ report, log }, null, 1)); console.log('דוח: ' + path.join(OUT, file)); };
  return { page, log, sleep, shot, shots, close, browser, moment, report, step, evs, key, burst, shrink, grow, save: saveReport };
}

// מה רואים על המסך: כל חלון גלוי של הממשק (מלבן + טקסט). בשביל בדיקת התנגשויות וטקסטים
export const OVERLAY_JS = `
window.__ov = () => {
  const SEL = {
    subtitle: '.sub, #sub, .subtitle',
    banner: '.banner',
    toast: '.toast',
    notif: '.notif',
    handsfree: '.handsfree',
    objective: '.objective, .obj',
    phone: '.phone',
    choice: '.choice',
    speedo: '.speedo',
    minimap: '.minimap',
    radio: '.radio',
    money: '.hud-tr',
    clock: '.clockbox',
  };
  const out = [];
  const seen = new Set();
  for (const [k, sel] of Object.entries(SEL)) {
    for (const e of document.querySelectorAll(sel)) {
      if (seen.has(e)) continue;
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) continue;
      const r = e.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) continue;
      // רק מה שמוצג בפועל (on / גלוי)
      seen.add(e);
      out.push({ k, cls: e.className && e.className.baseVal === undefined ? String(e.className) : '', x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), op: +(+cs.opacity).toFixed(2), text: (e.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 220) });
    }
  }
  return out;
};
// חפיפות בין חלונות גלויים (שטח > 4% מהקטן)
window.__overlaps = (list) => {
  const res = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    if (a.op < 0.3 || b.op < 0.3) continue;
    const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
    const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    const ar = ix * iy, mn = Math.min(a.w * a.h, b.w * b.h);
    if (ar > 0.04 * mn) res.push(a.k + '×' + b.k + ' ' + Math.round((100 * ar) / mn) + '%');
  }
  return res;
};
`;

// עזרים בתוך הדף (מצב ?test): הכנה, טלפורט, אירועים, תמונת מצב
export const PAGE_JS = `
(() => {
  const T = window.__TC3D;
  const A = (id) => T.api(id);
  let lastSeq = 0;
  const evlog = [];
  const KEEP = /^(audio:voice|npc:|mission:|race:|ui:phone|ui:choice|story:|economy:unlocked|ui:gps|core:saved)/;
  function pull() {
    for (const e of T.events(300)) {
      if (e.seq <= lastSeq) continue;
      lastSeq = e.seq;
      if (!KEEP.test(e.type)) continue;
      const p = e.payload || {};
      evlog.push({ seq: e.seq, tick: T.state().tick, wall: Math.round(performance.now()), type: e.type,
        p: { id: p.id, who: p.who, char: p.char, lineId: p.lineId, text: p.text && String(p.text).slice(0, 90), duration: p.duration, recorded: p.recorded, reason: p.reason, code: p.code, index: p.index, title: p.title, place: p.place, time: p.time, cancelled: p.cancelled, feature: p.feature, objective: p.objective && String(p.objective).slice(0, 120) } });
    }
  }
  const H = {
    step(n, ch) { let left = n; while (left > 0) { const k = Math.min(left, ch || 30); T.step(k); pull(); left -= k; } return T.state().tick; },
    pull, evlog, take() { pull(); return evlog.splice(0); },
    poi: (id) => { const p = A('world').poi(id); return p ? { x: p.x, z: p.z, heading: p.heading, id: p.id } : null; },
    pos() { const P = A('player'); const p = P.position(); const vid = P.vehicle(); const v = vid && A('vehicles').get(vid); return { x: v ? v.x : p.x, z: v ? v.z : p.z, y: v ? v.y : p.y, h: v ? v.heading : p.heading, vid, mode: vid ? 'car' : 'foot', dmg: v ? v.damage : null, kmh: v ? Math.round(Math.abs(v.speed) * 3.6) : 0 }; },
    // רכב לשחקן (אם אין) — לפי סוג; ומשאירים אותו עומד
    car(type) {
      const P = A('player'), V = A('vehicles');
      if (P.vehicle()) return P.vehicle();
      const p = P.position();
      let vid = null;
      for (const t of [type, 'pickup_old', 'VH-GV-01', 'sedan']) { if (!t) continue; try { vid = V.spawn(t, { x: p.x + 3, z: p.z, heading: p.heading || 0 }, { driver: 'none' }); } catch { vid = null; } if (vid) break; }
      T.step(3); P.teleport(p.x + 1.2, p.z, 0); T.step(2); P.enter(vid); T.step(40);
      return P.vehicle();
    },
    tp(x, z, h) { const P = A('player'); const vid = P.vehicle(); if (vid) A('vehicles').teleport(vid, { x, z, heading: h || 0 }); else P.teleport(x, z, h || 0); T.step(2); },
    // מול נקודה: d מטרים לפני, פונים אליה
    facing(x, z, d, ang) { const a = ang || 0; const sx = x - Math.sin(a) * d, sz = z + Math.cos(a) * d; H.tp(sx, sz, a); },
    // השלמת פרק 1 (m01–m05) בלי לשחק — כדי שהפרק והסדר יהיו כמו אצל שחקן אמיתי
    prepCh1(upto) {
      const M = A('missions');
      const ids = ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09'];
      for (const id of ids) { if (upto && id === upto) break; if (!upto && id === 'm06') break; if (M.active()) M.abort(); M.start(id, { force: true }); T.step(2); M.complete(); T.step(5); }
      H.step(60 * 20, 300);
      // התור של הדיבור (שיחות/רדיו של המשימות שהושלמו) — מדלגים ב-E כמו שחקן, עד שהוא ריק
      for (let i = 0; i < 800; i++) {
        const st = T.state();
        if (st.missions.comms === 0 && !A('audio').speaking()) break;
        T.input.tap('action');
        T.step(10);
      }
      H.step(60 * 5, 300);
      H.take();
      return M.list().filter((m) => m.chapter <= 2).map((m) => m.id + ':' + m.status).join(' ');
    },
    snap() {
      const s = T.state();
      const M = A('missions');
      const a = M.active();
      const ov = window.__ov ? window.__ov() : [];
      return {
        tick: s.tick, tod: Math.round(s.tod * 100) / 100,
        active: a && { id: a.id, step: a.stepId, type: a.type, phase: a.phase, obj: a.objective, need: a.need, timeLeft: a.timeLeft, intro: a.intro, target: a.target && { x: Math.round(a.target.x), z: Math.round(a.target.z), r: a.target.radius } },
        ui: { objective: s.ui.objective, call: s.ui.call, open: s.ui.open, gps: !!s.ui.gps },
        retry: s.missions.retry, pos: H.pos(), npc: s.npc && { conv: s.npc.conversing, convo: s.npc.convo, npcs: s.npc.npcs },
        ov: ov.map((o) => o.k + '[' + o.x + ',' + o.y + ' ' + o.w + 'x' + o.h + (o.op < 1 ? ' a' + o.op : '') + ']: ' + o.text.slice(0, 120)),
        overlaps: window.__overlaps ? window.__overlaps(ov) : [],
      };
    },
    // מה שעל המסך: כל הטקסטים הגלויים (לבדיקת עברית)
    texts() { return (window.__ov ? window.__ov() : []).map((o) => o.text).filter(Boolean); },
    ground(x, z) { const w = A('world'); let g = w.raycastGround ? w.raycastGround(x, z) : NaN; if (!Number.isFinite(g)) g = w.heightAt(x, z); return g; },
    // הדמות מול יוסף: גובה מעל הקרקע, על כביש?, בתוך בניין?, זווית אל יוסף
    npcCheck(id) {
      const N = A('npc'), g = N.get(id);
      if (!g) return null;
      const p = H.pos();
      const gy = H.ground(g.x, g.z);
      const want = Math.atan2(p.x - g.x, -(p.z - g.z));
      let rel = want - g.heading; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      return { id, x: g.x, z: g.z, dy: Math.round((g.y - gy) * 100) / 100, onRoad: !!A('city').onRoad(g.x, g.z), dist: Math.round(Math.hypot(p.x - g.x, p.z - g.z) * 10) / 10, faceErrDeg: Math.round((rel * 180) / Math.PI), talking: g.talking, visible: g.visible, lod: g.lod, prop: g.prop, poi: g.poi, state: g.state };
    },
  };
  window.__h = H;
})();
`;

// בדיקת טקסט עברי: אנגלית/מזהים/undefined/null/NaN/מרכאות שבורות
export function textIssues(s) {
  const out = [];
  if (!s) return out;
  if (/undefined|null|NaN|\[object/.test(s)) out.push('undefined/null/NaN');
  const eng = s.match(/[A-Za-z_]{3,}/g);
  if (eng) {
    const ok = new Set(['GPS', 'HUD', 'FPS', 'km', 'Esc', 'Enter', 'Shift', 'Space']);
    const bad = eng.filter((w) => !ok.has(w));
    if (bad.length) out.push('אנגלית: ' + [...new Set(bad)].join(','));
  }
  if (/\\"|&quot;|�/.test(s)) out.push('מרכאות/תו שבור');
  return out;
}

// מסלול על רשת הכבישים (כמו ה-GPS) — [[x,z], …], ונקודה על קטע ישר בו (לנסיעה קצרה במקלדת)
let _net = null;
export async function roadPath(a, b) {
  if (!_net) {
    const { loadWorld } = await import('../../../missions/world_node.mjs');
    const { createRoadNet } = await import('../../../../src/systems/missions/roadnet.js');
    _net = createRoadNet(loadWorld().roads);
  }
  const r = _net.route(a, b);
  return r && r.length ? r.map((p) => (Array.isArray(p) ? p : [p.x, p.z])) : [[a.x, a.z], [b.x, b.z]];
}
// הקטע הישר הארוך ביותר במסלול אחרי skip מטרים: {x, z, heading, len}
export function straightOn(pts, skip = 0) {
  // קטעים רצופים עם כמעט אותו כיוון — קטע ישר אחד
  let acc = 0, best = null, cur = null;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const L = Math.hypot(bx - ax, bz - az);
    acc += L;
    if (acc < skip || L < 0.5) { cur = null; continue; }
    const h = Math.atan2(bx - ax, -(bz - az));
    if (cur && Math.abs(Math.atan2(Math.sin(h - cur.h0), Math.cos(h - cur.h0))) < 0.12) cur.len += L;
    else cur = { x: ax, z: az, heading: h, h0: h, len: L };
    if (!best || cur.len > best.len) best = cur;
    if (best.len > 160) break;
  }
  return best && { x: best.x, z: best.z, heading: best.heading, len: Math.round(best.len) };
}

// שיחה פנים אל פנים: צילום בכל שורה חדשה (npc:line) + בדיקת הדמות (קרקע, כביש, מרחק, פנים אל יוסף, מדברת)
export async function talkShots(g, prefix, npcId, { maxIter = 80, every = 30, after = 40, all } = {}) {
  const { page, step, evs, moment } = g;
  const rows = [];
  let n = 0;
  for (let i = 0; i < maxIter; i++) {
    await step(every);
    const e = await evs();
    if (all) all.push(...e);
    for (const l of e.filter((x) => /^(npc:|audio:voice)/.test(x.type))) console.log('   ev', l.tick, l.type, JSON.stringify(l.p));
    const nl = e.filter((x) => x.type === 'npc:line').pop();
    if (nl) {
      await step(after);
      const e2 = await evs();
      if (all) all.push(...e2);
      const chk = await page.evaluate((id) => window.__h.npcCheck(id), npcId);
      const st = await page.evaluate(() => window.__TC3D.state().npc.convo);
      const sub = await page.evaluate(() => { const s = document.querySelector('.sub'); return s && s.classList.contains('on') ? s.innerText.replace(/\s+/g, ' ') : null; });
      rows.push({ line: nl.p.lineId, char: nl.p.char, chk, shot: st && st.shot, sub });
      console.log('   ' + npcId + ':', JSON.stringify(chk), 'shot=' + (st && st.shot), 'sub=' + sub);
      n++;
      await moment(prefix + String(n).padStart(2, '0') + '_' + (nl.p.lineId || ''), `${npcId} פנים אל פנים — שורה ${nl.p.lineId} (${nl.p.char}), שוט ${st && st.shot}`, { render: true });
      if (e2.some((x) => x.type === 'npc:converse-end')) break;
    }
    if (e.some((x) => x.type === 'npc:converse-end')) break;
  }
  return rows;
}

// נקודה על הכביש d מטרים לפני היעד (לאורך המסלול מ-from), פונה אל היעד — לטלפורט "כמו שמגיעים"
export async function approachPose(from, to, d) {
  const pts = await roadPath(from, to);
  // היעד עצמו (POI יכול להיות מחוץ לכביש) — הקטע האחרון מהכביש אל היעד
  const lp = pts[pts.length - 1];
  if (!lp || Math.hypot(lp[0] - to.x, lp[1] - to.z) > 0.5) pts.push([to.x, to.z]);
  let left = d;
  for (let i = pts.length - 1; i > 0; i--) {
    const [bx, bz] = pts[i], [ax, az] = pts[i - 1];
    const L = Math.hypot(bx - ax, bz - az);
    if (L >= left && L > 0.01) {
      const t = 1 - left / L;
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, heading: Math.atan2(bx - ax, -(bz - az)) };
    }
    left -= L;
  }
  const [ax, az] = pts[0], [bx, bz] = pts[Math.min(1, pts.length - 1)];
  return { x: ax, z: az, heading: Math.atan2(bx - ax, -(bz - az)) };
}
// טלפורט למקום על הכביש d מ' לפני המטרה של המשימה (from — המיקום הנוכחי)
export async function approach(g, d, target = null) {
  const t = target || (await g.page.evaluate(() => { const a = window.__TC3D.api('missions').active(); return a && a.target; }));
  if (!t) return null;
  const p = await g.page.evaluate(() => window.__h.pos());
  const pose = await approachPose({ x: p.x, z: p.z }, { x: t.x, z: t.z }, d);
  await g.page.evaluate((s) => window.__h.tp(s.x, s.z, s.heading), pose);
  return pose;
}
