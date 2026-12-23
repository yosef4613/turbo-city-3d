// בדיקת הפעולות האמיתיות במשימות (docs/v2/MISSIONS_REAL.md): כל פעולה שמשימה מזכירה — קורית ונראית.
// לכל משימה: הפעולות (mission:action) בסדר הנכון, ובנקודות עצירה — מה רואים: החפץ ביד של יוסף, ברכב, במקום, התנוחה, פס ההתקנה.
// צילומים (960×540) בכל נקודת עצירה → $TC3D_SHOTS או ‎/tmp/tc3d_shots/real_actions.
// שימוש: node tests/missions/real_actions.mjs [--no-build] [--only=m01,m03] [--headed]
import { chromium } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'real_actions'));
const argv = process.argv.slice(2);
const only = (argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);

// המקרים: הפעולות הצפויות (בסדר), ונקודות עצירה: {step?, phase?, wait (צעדים), hold (לחיצה על F), check(state) → '' או הסבר}
const has = (arr, kind) => arr.some((x) => (Array.isArray(x) ? x[0] : x.kind || x) === kind);
const CASES = [
  {
    id: 'm01', title: 'זאב נותן את המפתחות',
    actions: [['receive', 'keys']],
    stops: [
      { step: 'm01.s2', wait: 90, shot: 'm01_keys_in_zeev_hand', check: (r) => (has(r.held, 'keys') ? '' : 'המפתחות לא בידיים של זאב: ' + JSON.stringify(r.held)) },
    ],
  },
  {
    id: 'm02', title: 'התריס של המוסך והג\'ריקן', // הפעולות עצמן ב-ch1_m02.js (לא ברישום של real.js)
    actions: [],
    stops: [
      { step: 'm02.s2', phase: 'stuck', wait: 5, shot: 'm02_shutter', check: (r) => (r.pose !== 'pull' ? 'התנוחה לא "משיכה": ' + r.pose : '') },
      { step: 'm02.s4', phase: 'carry', wait: 20, shot: 'm02_jerrycan', check: (r) => (r.pose !== 'carrySmall' ? 'הג\'ריקן לא ביד: ' + r.pose : '') },
    ],
  },
  {
    id: 'm03', title: 'השלט: הרמה, העמסה, פריקה ותלייה',
    actions: [['pick', 'sign'], ['load', 'sign'], ['unload', 'sign'], ['place', 'sign'], ['install', 'sign']],
    stops: [
      { phase: 'pick', wait: 20, shot: 'm03_sign_waiting', check: (r) => (r.props.some((p) => p.kind === 'sign' && p.where === 'world') ? '' : 'השלט לא מחכה בשוק') },
      { phase: 'load', wait: 90, shot: 'm03_carrying_sign', check: (r) => (r.hand !== 'sign' ? 'השלט לא ביד' : !/^carry/.test(r.pose || '') ? 'התנוחה לא סחיבה: ' + r.pose : r.props.find((p) => p.kind === 'sign').where !== 'hand' ? 'השלט לא מחובר ליוסף' : '') },
      { phase: 'drop', wait: 30, shot: 'm03_sign_in_truck', check: (r) => (r.props.find((p) => p.kind === 'sign').where !== 'car' ? 'השלט לא ברכב' : '') },
      { phase: 'place', wait: 90, shot: 'm03_sign_to_wall', check: (r) => (r.hand !== 'sign' ? 'השלט לא ביד ביעד' : '') },
      { phase: 'install', hold: 120, shot: 'm03_hanging_sign', check: (r) => (r.pose !== 'work' ? 'התנוחה לא עבודה: ' + r.pose : !r.bar ? 'אין פס' : '') },
    ],
    after: (r) => (r.left && r.left.some((p) => p.kind === 'sign' && p.y > 1.5) ? '' : 'השלט לא תלוי על הקיר אחרי המשימה: ' + JSON.stringify(r.left)),
  },
  {
    id: 'm05', title: 'עוגה, ומשקפיים לידיים של אלון',
    actions: [['pick', 'parcel'], ['load', 'parcel'], ['unload', 'parcel'], ['give', 'parcel'], ['pick', 'parcel'], ['load', 'parcel'], ['unload', 'parcel'], ['give', 'parcel']],
    stops: [
      { step: 'm05.s5', phase: 'load', wait: 90, shot: 'm05_cake_in_hands', check: (r) => (r.hand !== 'parcel' ? 'העוגה לא ביד' : '') },
      { step: 'm05.s6', phase: 'place', wait: 90, shot: 'm05_glasses_to_alon', check: (r) => (r.hand !== 'parcel' ? 'המשקפיים לא ביד' : '') },
    ],
  },
  // ---------- פרק 2 ----------
  {
    id: 'm08', title: 'ערכת המנוע והבלמים, וההתקנה עם שבתאי ויוני',
    actions: [['pick', 'parcel'], ['load', 'parcel'], ['unload', 'parcel'], ['place', 'parcel']],
    stops: [
      { step: 'm08.s1', phase: 'load', wait: 90, shot: 'm08_engine_kit_heavy', check: (r) => (r.pose !== 'carryHeavy' ? 'לא סחיבה כבדה: ' + r.pose : '') },
      { step: 'm08.s4', phase: 'work', wait: 130, shot: 'm08_install_with_shabtai', check: (r) => (!/^(pull|work|inspect|give)$/.test(r.pose || '') ? 'התנוחה לא עבודה: ' + r.pose : '') },
    ],
  },
  {
    id: 'm09', title: 'גדעון מנופף במעטפה עם ההצעה',
    actions: [['show', 'parcel']],
    stops: [{ step: 'm09.s2', wait: 120, shot: 'm09_gideon_offer', check: (r) => (has(r.held, 'parcel') ? '' : 'המעטפה לא ביד של גדעון') }],
  },
  // ---------- פרק 3 ----------
  {
    // שני מהלכים, ושניהם תקינים. בפנים (יש חדר): הפעולות הן של החדר, ומאיתנו — חידת המפה. נכנסים לפני ההתחלה
    id: 'm11', title: 'החיפוש בארכיון: בתוך החדר, וחידת המפה', from: 1,
    pre: async () => { const T = window.__TC3D, RM = T.api('city').rooms(), P = T.api('player'), d = RM.door('archive'); if (P.vehicle()) P.exit(); T.step(60); P.teleport(d.x, d.z, 0); T.step(30); await RM.enter('archive', { force: true }); T.step(60); },
    post: () => { const T = window.__TC3D; T.api('city').rooms().exit('main'); T.step(30); },
    actions: [['mark', 'map'], ['mark', 'map'], ['mark', 'map']],
    stops: [{ step: 'm11.s2', phase: 'mini_match', wait: 90, shot: 'm11_map_riddle', check: () => '' }],
  },
  {
    // הגיבוי שבחוץ (כשאין חדר): מדמים עיר בלי דלת לארכיון
    id: 'm11', title: 'החיפוש בארכיון: הגיבוי שבחוץ',
    pre: () => { const RM = window.__TC3D.api('city').rooms(); window.__door = RM.door; RM.door = () => null; },
    post: () => { window.__TC3D.api('city').rooms().door = window.__door; },
    actions: [['inspect', 'drawer'], ['inspect', 'drawer'], ['inspect', 'drawer'], ['take', 'paper'], ['inspect', 'paper'], ['mark', 'map'], ['mark', 'map'], ['mark', 'map'], ['inspect', 'visitors_book']],
    stops: [
      { step: 'm11.s2', phase: 'open', wait: 100, shot: 'm11_drawer', check: () => '' },
      { step: 'm11.s2', phase: 'carry', wait: 30, shot: 'm11_carry_logbook', check: (r) => (/^carry/.test(r.pose || '') ? '' : 'היומן לא ביד: ' + r.pose) },
    ],
  },
  {
    id: 'm12', title: 'טבעת האבן מול השבשבת, הסלע, נחום, והחלודה במזח',
    actions: [['inspect', 'stone_rose'], ['inspect', 'iron_plate']],
    stops: [
      { step: 'm12.s2', phase: 'mini_look', wait: 20, shot: 'm12_ring', check: (r) => (r.pose === 'work' ? '' : 'הידיים לא על הטבעת: ' + r.pose) },
      { step: 'm12.s3', phase: 'fall', wait: 80, shot: 'm12_boulder', check: () => '' },
      { step: 'm12.s5', phase: 'talk', wait: 260, shot: 'm12_nahum', check: () => '' },
      { step: 'm12.s6', phase: 'mini_posts', wait: 20, shot: 'm12_old_pier', check: () => '' },
    ],
  },
  { id: 'm13', title: 'המרדף, ואז הכרטיס והפתק ביד', actions: [['inspect', 'card_note']], stops: [{ step: 'm13.s2', phase: 'look', wait: 110, shot: 'm13_abandoned_car', check: () => '' }] },
  { id: 'm14', title: 'עמוד המדידה והלוח החרוט', actions: [['inspect', 'survey_post'], ['take', 'metal_plate']], stops: [{ step: 'm14.s3', phase: 'mini_scope', wait: 20, shot: 'm14_scope', check: (r) => (r.pose === 'look' ? '' : 'לא מסתכל בקנה: ' + r.pose) }] },
  {
    id: 'm15', title: 'שלושה רמזים, השרטוט, ומפת הנמל',
    actions: [['place', 'rose'], ['place', 'note'], ['place', 'plate'], ['inspect', 'blueprint'], ['mark', 'map'], ['mark', 'map'], ['mark', 'map']],
    stops: [
      { step: 'm15.s2', phase: 'seq', wait: 150, shot: 'm15_decode', check: () => '' },
      { step: 'm15.s2', phase: 'mini_map', wait: 90, shot: 'm15_port_map', check: () => '' },
    ],
  },
  // ---------- פרק 4 ----------
  {
    id: 'm16', title: 'קסדה, השומר עם הפנס, המנוף, החותמת, החריץ והשומר שחזר',
    actions: [['wear', 'helmet'], ['hide', 'guard'], ['lower', 'container'], ['scrape', 'container'], ['peek', 'container'], ['hide', 'guard']],
    phases: ['m16.s3|hide', 'm16.s3b|mini', 'm16.s4|hide'],
    stops: [
      { step: 'm16.s2', phase: 'talk', wait: 90, shot: 'm16_helmet', check: () => '' },
      { step: 'm16.s3', phase: 'hide', wait: 120, shot: 'm16_guard_light', check: () => '' },
      { step: 'm16.s3b', phase: 'mini:show', wait: 60, shot: 'm16_crane', check: (r) => (r.pose === 'work' ? '' : 'לא מפעיל את המנוף: ' + r.pose) },
      { step: 'm16.s4', phase: 'mini:scrape', wait: 40, shot: 'm16_scrape', check: (r) => (r.pose === 'look' ? '' : 'לא מגרד: ' + r.pose) },
    ],
  },
  {
    id: 'm17', title: 'המשאית, העצירה בצד, והחתול במרינה',
    actions: [['cat', 'can']],
    phases: ['m17.s2|tail', 'm17.s2|stop', 'm17.s2b|sneak', 'm17.s3|mini'],
    stops: [{ step: 'm17.s3', wait: 60, shot: 'm17_listen', check: (r) => (r.pose === 'inspect' ? '' : 'לא מתכופף מאחורי הארגזים: ' + r.pose) }],
  },
  {
    id: 'm18', title: 'ההוכחות מיעקב, לרכב, ולידיים של אלון',
    actions: [['receive', 'briefcase'], ['load', 'briefcase'], ['unload', 'briefcase'], ['give', 'briefcase']],
    stops: [
      { step: 'm18.s3', wait: 120, shot: 'm18_yaakov_evidence', check: (r) => (has(r.held, 'briefcase') || r.phase === 'port' ? '' : 'התיק לא ביד של יעקב') }, // עם חדרים: ההוכחות במשרד, לא בשער
      { step: 'm18.s4', phase: 'place', wait: 90, shot: 'm18_evidence_to_alon', check: (r) => (r.hand === 'briefcase' ? '' : 'התיק לא ביד') },
    ],
  },
  { id: 'm19', title: 'נחום מוסר את המפתח של הדולפין', actions: [['receive', 'keys'], ['pull', null], ['pull', null]], stops: [{ step: 'm19.s2', wait: 120, shot: 'm19_boat_key', check: (r) => (has(r.held, 'keys') ? '' : 'המפתח לא ביד של נחום') }] },
  { id: 'm20', title: 'צוללים אל האונייה, הכננת מעלה את התיבה, הרודפים נרתעים, ופותחים אותה על המזח', actions: [['jump', null], ['hook', 'chest'], ['winch', 'chest'], ['rocks', null], ['unload', 'chest'], ['place', 'chest'], ['inspect', 'chest'], ['take', 'paper']], stops: [{ step: 'm20.s4', phase: 'look', wait: 150, shot: 'm20_open_chest', check: () => '' }] },
  // ---------- פרק 5 ----------
  {
    id: 'm21', title: 'שקי חול לשוק, וגנרטור שמחברים בבית החולים',
    actions: [['pick', 'sack'], ['load', 'sack'], ['pick', 'sack'], ['load', 'sack'], ['pick', 'sack'], ['load', 'sack'], ['unload', 'sack'], ['place', 'sack'], ['unload', 'sack'], ['place', 'sack'], ['unload', 'sack'], ['place', 'sack'], ['pick', 'generator'], ['load', 'generator'], ['unload', 'generator'], ['place', 'generator'], ['install', 'generator']],
    stops: [
      { step: 'm21.s2', phase: 'drop', wait: 30, shot: 'm21_sandbags_loaded', check: (r) => (r.cargo.length === 3 ? '' : 'לא 3 שקים ברכב: ' + r.cargo.length) },
      { step: 'm21.s3', phase: 'install', hold: 120, shot: 'm21_generator_install', check: (r) => (r.pose === 'work' ? '' : 'לא עבודה: ' + r.pose) },
    ],
  },
  { id: 'm23', title: 'צידנית התרופות, והרופא באי מקבל אותה', actions: [['pick', 'parcel'], ['load', 'parcel'], ['unload', 'parcel'], ['place', 'parcel'], ['give', 'parcel']], stops: [] },
  { id: 'm24', title: 'התא הסודי במגדלור, ואלון לוקח את החצי מגדעון', actions: [['inspect', 'lighthouse_mech'], ['give', 'paper']], stops: [{ step: 'm24.s2', phase: 'look', wait: 150, shot: 'm24_secret_cell_empty', check: () => '' }] },
  { id: 'm25', title: 'שני החצאים מתחברים, והחותמות בארכיון', actions: [['inspect', 'map_join'], ['inspect', 'stamp_compare']], stops: [{ step: 'm25.s2', phase: 'look', wait: 150, shot: 'm25_halves_join', check: () => '' }] },
  // ---------- פרק 6 ----------
  { id: 'm26', title: 'השטר לידיים של ראש העיר', actions: [['pick', 'briefcase'], ['load', 'briefcase'], ['unload', 'briefcase'], ['give', 'briefcase']], stops: [] },
  {
    id: 'm27', title: 'ארבעה חלקים בעיר, והמכונית נבנית במוסך',
    actions: [['pick'], ['load'], ['pick'], ['load'], ['pick'], ['load'], ['pick'], ['load'], ['install', 'race_build']],
    stops: [{ step: 'm27.s2', phase: 'work', hold: 300, shot: 'm27_building_race_car', check: (r) => (r.pose === 'work' ? '' : 'לא עבודה: ' + r.pose) }],
  },
  {
    id: 'm28', title: 'גלגל השיניים לדלת המגדלור, ומתקינים אותו עם שבתאי',
    actions: [['pick', 'gear'], ['load', 'gear'], ['unload', 'gear'], ['place', 'gear'], ['install', 'lighthouse_mech']],
    stops: [
      { step: 'm28.s1', phase: 'load', wait: 90, shot: 'm28_carry_gear', check: (r) => (r.pose === 'carryHeavy' ? '' : 'לא סחיבה כבדה: ' + r.pose) },
      { step: 'm28.s2', phase: 'work', hold: 220, shot: 'm28_install_gear', check: () => '' },
    ],
  },
  { id: 'm29', title: 'שני רמקולים לכיכר, ומחברים אותם', actions: [['pick', 'speaker'], ['load', 'speaker'], ['pick', 'speaker'], ['load', 'speaker'], ['unload', 'speaker'], ['place', 'speaker'], ['unload', 'speaker'], ['place', 'speaker'], ['install', 'speaker']], stops: [] },
  // ---------- צמיחת המוסך (שלבים 2–5) ----------
  { id: 'g2', stage: 2, title: 'תא שלישי: חלקי מתקן ההרמה, והרכבה עם שבתאי ויוני', actions: [['pick', 'parcel'], ['load', 'parcel'], ['pick', 'parcel'], ['load', 'parcel'], ['unload', 'parcel'], ['place', 'parcel'], ['unload', 'parcel'], ['place', 'parcel'], ['install', 'lift']], stops: [{ step: 'g2.s2', phase: 'work', hold: 300, shot: 'g2_lift_install', check: (r) => (r.pose === 'work' ? '' : 'לא עבודה: ' + r.pose) }] },
  { id: 'g3', stage: 3, title: 'הסניף: ארגזי כלים ושלט', actions: [['pick'], ['load'], ['pick'], ['load'], ['pick', 'sign'], ['load', 'sign'], ['unload'], ['place'], ['unload'], ['place'], ['unload'], ['place'], ['install']], stops: [{ step: 'g3.s1', phase: 'install', hold: 120, shot: 'g3_branch_sign', check: () => '' }] },
  { id: 'g4', stage: 4, title: 'הכלים של זאב למתחם', actions: [['pick'], ['load'], ['pick'], ['load'], ['pick'], ['load'], ['unload'], ['place'], ['unload'], ['place'], ['unload'], ['place']], stops: [{ step: 'g4.s1', phase: 'drop', wait: 40, shot: 'g4_tools_loaded', check: (r) => (r.cargo.length === 3 ? '' : 'לא 3 חפצים ברכב: ' + r.cargo.length) }] },
  { id: 'g5', stage: 5, title: 'פתיחת המטה: גוזרים את הסרט', actions: [['install', 'ribbon']], stops: [{ step: 'g5.s2', phase: 'work', hold: 120, shot: 'g5_ribbon', check: () => '' }] },
];

let pass = 0, fail = 0;
const ok = (name, cond, info = '') => { if (cond) pass++; else fail++; console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

// ---------- גרסאות שורה לפי שלב המוסך (byStage) — בלי דפדפן ----------
{
  const { lineForStage, asGroup, setStageSource } = await import('../../src/systems/missions/story.js');
  const l = { id: 'm24.07', char: 'gideon', text: 'א', byStage: { 4: { id: 'm24.07b', char: 'gideon', text: 'ב' } } };
  ok('byStage: שלב 1 — השורה המקורית', lineForStage(l, 1).id === 'm24.07');
  ok('byStage: שלב 4 — הגרסה של המתחם', lineForStage(l, 4).id === 'm24.07b' && lineForStage(l, 5).text === 'ב');
  setStageSource(() => 4);
  ok('byStage: asGroup בוחר לפי השלב הנוכחי', asGroup({ kind: 'scene', lines: [l] }).lines[0].id === 'm24.07b');
  setStageSource(() => 1);
  // כל גרסה רשומה בתור ההקלטות
  const Q = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/voices/QUEUE.json'), 'utf8')).queue;
  const qk = new Map(Q.map((x) => [x.key, x]));
  const miss = [];
  for (const f of ['missions_ch1', 'missions_ch2', 'missions_ch3', 'missions_ch4', 'missions_ch5', 'missions_ch6', 'missions_growth']) {
    const walk = (o) => { if (Array.isArray(o)) return o.forEach(walk); if (!o || typeof o !== 'object') return; if (typeof o.id === 'string' && typeof o.text === 'string' && o.char) { const q = qk.get(o.id); if (!q || q.text !== o.text || q.char !== o.char) miss.push(o.id); } for (const v of Object.values(o)) walk(v); };
    walk(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story', f + '.json'), 'utf8')));
  }
  ok('כל שורה (גם גרסאות השלבים ומשימות הצמיחה) — בתור ההקלטות, עם אותו טקסט', !miss.length, miss.slice(0, 8).join(', '));
}

if (!argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
fs.mkdirSync(SHOTS, { recursive: true });
const solverSrc = fs.readFileSync(path.join(ROOT, 'tests/missions/solver.js'), 'utf8');
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ headless: !argv.includes('--headed'), args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test=missions');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 120000 });
  await page.addScriptTag({ content: solverSrc });
  await page.evaluate(() => window.__TC3D.step(30));

  for (const C of CASES) {
    if (only.length && !only.includes(C.id)) continue;
    console.log(`— ${C.id}: ${C.title}`);
    if (C.pre) await page.evaluate(C.pre);
    const seq0 = await page.evaluate(([id, stage, from]) => {
      const T = window.__TC3D;
      const h = T.api('missions').realState().hist || [];
      if (stage) T.api('missions').setFlag('growth_stage', stage);
      T.api('missions').start(id, { force: true, from });
      return h.length ? h[h.length - 1].n : 0;
    }, [C.id, C.stage || 0, C.from || 0]);
    const keys = [];
    const forcedStops = [];
    await page.setViewportSize({ width: 960, height: 540 });
    for (const S of C.stops) {
      const r = await page.evaluate(async ({ id, S }) => {
        const T = window.__TC3D, M = T.api('missions');
        const res = await window.__solveMission(id, { noStart: true, untilPhase: S.phase, untilStep: S.step });
        const at = M.active();
        if (S.hold) { M.trigger('interact'); T.step(S.hold); } else T.step(S.wait || 20);
        const st = M.realState();
        st.phase = at && at.phase;
        return { solved: res.ok, steps: res.steps, forced: res.forced || [], at: at && at.stepId + '|' + (at.phase || ''), state: st, log: st.log || [] };
      }, { id: C.id, S: { phase: S.phase, step: S.step, hold: S.hold, wait: S.wait } });
      keys.push(...(r.steps || []));
      forcedStops.push(...r.forced);
      try { await page.screenshot({ path: path.join(SHOTS, S.shot + '.png'), timeout: 60000 }); } catch (e) { console.log('  (צילום נכשל: ' + e.message.split('\n')[0] + ')'); }
      let why; try { why = r.solved ? S.check(r.state) : 'לא הגיע לנקודה: ' + (S.step || '') + ' ' + (S.phase || ''); } catch (e) { why = 'מצב: ' + JSON.stringify(r.state).slice(0, 200); }
      ok(`${C.id}: ${S.shot} (${r.at})`, !why, why);
    }
    // סוף המשימה בלי צילומים — בחלון קטן (כל צעד מצייר פריים; בציור בתוכנה זה היקר)
    await page.setViewportSize({ width: 192, height: 108 });
    const fin = await page.evaluate(async ({ id, seq0 }) => {
      const T = window.__TC3D, M = T.api('missions');
      const r = await window.__solveMission(id, { noStart: true });
      T.step(30);
      const ev = (M.realState().hist || []).filter((e) => e.n > seq0 && e.id === id).map((e) => [e.action, e.prop]);
      // מה שנשאר בעולם אחרי המשימה (השלט על הקיר)
      const R = T.api('render');
      const left = [];
      try { const sc = R.scene ? R.scene() : null; const g = sc && sc.getObjectByName('real-actions-left'); if (g) for (const c of g.children) { left.push({ kind: c.name.replace('real-prop-', ''), y: Math.round(c.position.y * 100) / 100 }); } } catch { /* */ }
      return { ok: r.ok, why: r.why, forced: r.forced, steps: r.steps, ev, done: M.isDone(id), left };
    }, { id: C.id, seq0 });
    keys.push(...(fin.steps || []));
    ok(`${C.id}: הושלמה בלי כפייה`, fin.ok && !fin.forced.length && !forcedStops.length, fin.why + ' ' + fin.forced.concat(forcedStops).join(','));
    const want = C.actions.map((a) => a.join(':')).join(' ');
    const got = fin.ev.map((a, i) => (C.actions[i] && C.actions[i].length === 1 ? a[0] : a.join(':'))).join(' ');
    ok(`${C.id}: הפעולות קרו בסדר`, got.startsWith(want) || got === want, `צפוי: ${want} · היה: ${got}`);
    if (C.phases) for (const ph of C.phases) ok(`${C.id}: עבר בשלב ${ph}`, keys.some((k) => k.startsWith(ph)), keys.filter((k) => k.startsWith(ph.split('|')[0])).join(' '));
    if (C.post) await page.evaluate(C.post);
    if (C.after) { const w = C.after(fin); ok(`${C.id}: אחרי המשימה`, !w, w); }
  }
  const se = await page.evaluate(() => { const e = window.__TC3D.errors(); return Object.entries(e).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')); });
  ok('אין שגיאות מערכת', !se.length, se.join(' | '));
  ok('אין שגיאות בקונסול', !errors.length, errors.slice(0, 3).join(' | '));
} finally {
  await browser.close();
  server.close && server.close();
}
console.log(`\n${pass}/${pass + fail} עברו · צילומים: ${SHOTS}`);
process.exit(fail ? 1 : 0);
