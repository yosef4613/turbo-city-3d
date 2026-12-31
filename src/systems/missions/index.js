// משימות וסיפור — המערכת המלאה (PLAN.md, סעיף 12.8).
// קורא את data/story/*.json לפי data/story/SCHEMA.md ואת data/activities/*.json (מירוצים, קפיצות, דפי יומן, ההצמדה של
// הנקודות המשוערות). המנוע — engine.js; סוגי השלבים — steps.js; משימות הצד — side.js; הדיבור — comms.js; הסימונים — markers3d.js;
// "הצוות מדבר" (ריבי, שמואל, שוקי, חני, אסתי ומלכי בין המשימות) — crew_chatter.js עם data/story/crew_chatter.json.
// מקשים: G — התחלת משימה ליד נקודת ההתחלה / מענה לשיחה / "נסה שוב" / דילוג על המתנה · F — פעולה במשימה, דילוג על שורה (E — כניסה/יציאה מרכב, כמו במשחק הקודם).
// (G עוד לא במפת המקשים של הליבה — מאזינים לו כאן, וגם לפעולה הווירטואלית 'mission' של __TC3D.input.)
import { ESC } from '../../shared/escape_state.js';
import { loadStory } from './story.js';
import { createEngine } from './engine.js';
import { setTaxiInput } from './jobs/taxi.js';
import { createMarkers3d } from './markers3d.js';
import { frameJobs } from './jobs/fx.js'; // הציור של הגרר והאמבולנס (אחרי vehicles, לפני הציור)
import { createBuyHint } from './buy_hint.js';
import { loadSideCode } from './sidestories/lazy.js';
import { loadStages, loadStages9 } from './actions/stage.js';
import { createFishLines } from './fish_lines.js'; // הדיג בסיפור: שיחות לילה של נחום, והדגים לאי (m23)
import { createNextDay } from './next_day.js';
import { createMap9 } from './map9.js'; import { createWallMap } from './wall_map.js'; import { createSmall9 } from './small9.js'; // השיחה מכפר הנשר, יום אחרי פרק 8
import { createShabbat } from './shabbat.js'; // השעון לא נכנס לשבת: כרטיס וממשיכים במוצאי שבת
import { createHomeLines } from './home_lines.js'; // שורה לכל עליית רמה בבית + ניקוי אחרי טעינה
import { createLicenses } from './licenses/index.js'; // הרישיונות (r5-careers)
import { createDesk } from './jobs/desk.js'; // לוח העבודות: מקומות, משימה מיוחדת, תוספת רישיון
import { setRoadData } from './actions/ch1_road.js';
import { worldInit, worldTick, worldDispose } from './actions/index.js'; // תפאורה קבועה של הפרקים (WORLD)

// האירועים ש"הצוות מדבר" מגיב להם (engine.crewEvent)
const CREW_EVS = ['job:completed', 'mission:completed', 'mission:failed', 'activity:stunt', 'vehicle:landed', 'vehicle:collision', 'vehicle:destroyed',
  'garage:upgraded', 'garage:vehicle', 'money:changed', 'clock:phase', 'weather:changed', 'settings:changed', 'police:escaped'];

export default function create() {
  let ctx = null;
  let eng = null, fishLines = null, nextDay, map9 = null, wall9 = null, small9 = null, shabbat = null;
  let marks = null;
  let gKey = false;
  let keyTarget = null;
  let addedTo = null;
  let frameT = 0;
  let pendingLoad = null;
  let markMax = 0; // הפריים הכבד ביותר של הסימונים (מ"ש) — לבדיקות ביצועים
  let visRamps = 0; // כמה רמפות מסומנות בפריים האחרון (לבדיקות)
  let lic = null, desk = null; // רישיונות ולוח העבודות (r5-careers)
  let hint = null; // "רמזים בכל מקום" — רמז לקנייה אחרי איסוף/משימה (buy_hint.js)

  const onKey = (e) => {
    if (e.code !== 'KeyG' || e.repeat) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    gKey = true;
  };
  const addToScene = () => {
    const r = ctx.api('render');
    if (marks && r.add) { r.add(marks.root); addedTo = r; }
  };

  // שגיאה אחת לא מוחקת לשחקן את הסיפור: core/systems.js מעביר מערכת לגיבוי, לתמיד, על כל חריגה ב-update, ב-frame או בקריאת api.
  // כאן כל כניסה מוגנת: השגיאה נרשמת פעם אחת בקונסול, והמשימות ממשיכות (engine.js — part ו-stepCrash מתקנים את השלב עצמו)
  const seen = new Set();
  const soft = (name, fn, d) => { try { return fn(); } catch (err) { if (!seen.has(name)) { seen.add(name); if (ctx && ctx.noteError) ctx.noteError(name, err); console.error(`[missions] שגיאה ב-${name} — המשימות ממשיכות:`, err); } return d; } };
  const DEF = { list: [], available: [], jobs: [], active: null, brief: null, progress: null };
  function shield(a) {
    for (const k of Object.keys(a)) { const f = a[k]; if (typeof f !== 'function') continue; a[k] = (...x) => soft('api.' + k, () => f.apply(a, x), k in DEF ? DEF[k] : false); }
    return a;
  }

  const sys = {
    id: 'missions',
    needs: ['player', 'economy'],
    async init(c) {
      ctx = c;
      const story = await loadStory(ctx.data);
      if (!story.defs.length) throw new Error('אין משימות ב-data/story');
      const acts = {
        races: await ctx.data.json('activities/races.json'),
        stunts: await ctx.data.json('activities/stunts.json'),
        journal: await ctx.data.json('activities/journal.json'),
        places: await ctx.data.json('activities/places.json'),
        delivery: await ctx.data.json('jobs/delivery.json').catch(() => null), // עבודת המשלוחים (jobs/delivery.js)
        gigs: await ctx.data.json('jobs/gigs.json').catch(() => null), // משימות צד על המשלוחים והמונית (jobs/gigs.js)
        port: await ctx.data.json('jobs/port.json').catch(() => null), // שורות יעקב למשמרות בנמל (jobs/port.js)
        npcLooks: await ctx.data.json('story/npc_looks.json').catch(() => null),
        // "הצוות מדבר" (crew_chatter.js) — השורות, ואיזו שורה הוקלטה (מפתח → חבילה)
        crew: await ctx.data.json('story/crew_chatter.json').catch(() => null),
        voiceIndex: await ctx.data.json('voices/index.json').catch(() => null),
        voiceDur: await ctx.data.json('voices/durations.json').catch(() => null), // אורך כל הקלטה (tools/voices_durations.mjs)
      };
      setRoadData(await ctx.data.json('story/road.json').catch(() => null)); // מה קורה בדרך (actions/ch1_road.js)
      lic = createLicenses(ctx);
      { const CM = await import('./jobs/careers/index.js'), list = await CM.loadCareers(ctx); acts.careers = { list, make: CM.careerJob, tools: CM.TOOLS, owned: lic.owned }; }
      if (ctx.test) await loadStages().then(loadStages9); // בבדיקות הצעדים סינכרוניים — הבמות של פרקים 5–6 טעונות מראש; במשחק — בעצלות (stage.js)
      eng = createEngine(ctx, story, acts);
      // הקוד של סיפורי הצד — ברקע, אחרי שהמשחק עלה (בבדיקות — מיד)
      { const e0 = eng, go = () => loadSideCode(ctx).then(() => e0.sidesReady()).catch((e) => ctx.warn('סיפורי הצד:', e && e.message)); if (ctx.test) await go(); else ctx.on('core:ready', () => setTimeout(go, 1500)); }
      setTaxiInput(ctx.input); // הצופר — לנוסעים שמבקשים שקט (jobs/taxi.js)
      lic.center = (await import('./licenses/center.js')).createCenter(ctx, () => eng, lic); // מרכז הרישוי (r5c-d)
      desk = createDesk(ctx, () => eng, lic, acts.careers.list);
      eng.api.license = lic; // missions.license.owned('LIC-05') · list() · grant(id)
      eng.api.desk = desk; // missions.desk.special(job) · arm(job) · reason(job)
      eng.api.careers = () => acts.careers.list;
      sys.api = shield(eng.api);
      for (const k of Object.keys(api)) delete api[k];
      Object.assign(api, eng.api);
      const evs = ['audio:voice-start', 'audio:voice-end', 'vehicle:collision', 'vehicle:airborne', 'vehicle:landed', 'vehicle:despawned', 'vehicle:destroyed', 'police:wanted', 'police:escaped', 'police:busted', 'player:enter-vehicle', 'player:exit-vehicle'];
      for (const type of evs) ctx.on(type, (e) => soft('אירוע ' + type, () => eng.onEvent(type, e || {})));
      ctx.on('ui:choice', (e) => soft('בחירה', () => eng.choice(e)));
      hint = createBuyHint(ctx, ctx.params.has('hintgap') ? { gap: Number(ctx.params.get('hintgap')) || 0, same: 0 } : {});
      for (const type of ['activity:collected', 'mission:completed', 'job:completed']) ctx.on(type, (e) => hint.on(type, e || {}));
      shabbat = createShabbat(ctx, () => !eng.free());
      createHomeLines(ctx, eng, await ctx.data.json('story/missions_home.json').catch(() => null));
      fishLines = createFishLines(ctx, eng, await ctx.data.json('story/fish_lines.json').catch(() => null));
      map9 = createMap9(ctx, eng); wall9 = createWallMap(ctx, map9.api, eng); small9 = createSmall9(ctx, map9.api, eng);
      nextDay = createNextDay(ctx, eng, await ctx.data.json('story/missions_ch8.json').catch(() => null));
      for (const type of CREW_EVS) ctx.on(type, (e) => eng.crewEvent(type, e || {}));
      ctx.on('core:system-fallback', (e) => { if (e.id === 'render') addToScene(); });
      if (!ctx.test || ctx.params.has('keys')) { keyTarget = window; window.addEventListener('keydown', onKey); }
      marks = createMarkers3d((x, z) => {
        const c = ctx.api('city'), r = c.heightOnRoad(x, z);
        return (r != null ? r : ctx.api('world').heightAt(x, z) || 0) + ((c && c.standLift && c.standLift(x, z)) || 0);
      });
      addToScene();
      // r3-perf3: בעלייה הרגילה — החימום של render (אחרי כל המערכות) מכסה גם את הסמנים המוסתרים, מול האורות, הערפל
      // ומאגר היעד האמיתיים. חימום משלנו — רק כשהמערכת עולה אחרי החימום של הליבה (החלפה/גיבוי), ומול הסצנה עצמה
      // (בלי היעד — עם 0 אורות ובלי ערפל: 6 תוכניות כפולות שאף פעם לא מצוירות)
      if (ctx.engine && ctx.engine.ready) { const r = ctx.api('render'); try { marks.prewarm(r.renderer && r.renderer(), r.camera && r.camera(), r.scene && r.scene()); } catch { /* בלי חימום */ } }
      if (pendingLoad) { eng.load(pendingLoad); lic.load(pendingLoad.lic, pendingLoad); desk.load(pendingLoad.desk); pendingLoad = null; }
      worldInit(ctx);
    },
    update(dt) {
      if (!eng) return;
      const g = gKey || ctx.input.pressed('mission');
      gKey = false;
      soft('update', () => eng.update(dt, g));
      soft('רמזים', () => hint && hint.update(dt));
      soft('עבודות מיוחדות', () => desk && desk.update(dt));
      soft('מרכז הרישוי', () => lic && lic.center && lic.center.update(dt));
      soft('שבת', () => shabbat && shabbat.tick(dt));
      soft('דיג', () => fishLines && fishLines.tick(dt));
      soft('כפר הנשר', () => nextDay && nextDay.tick(dt));
      soft('המפה של אליקים', () => { if (map9) map9.tick(dt); if (wall9) wall9.tick(dt); if (small9) small9.tick(dt); });
      soft('תפאורה', () => worldTick(dt));
    },
    frame(alpha, real) {
      if (!eng || !marks) return;
      marks.root.visible = !(ctx.engine && ctx.engine.still) && !ESC.on; // מצב צילום: בלי סמני משימה בתמונה
      frameT += Math.min(real || 0.016, 0.1);
      const cam = ctx.api('render').camera();
      const cp = cam && cam.position ? cam.position : (ctx.api('player').position() || { x: 0, y: 0, z: 0 });
      const t0 = performance.now();
      soft('סימונים', () => { let vis = eng.visuals(), cine = false; try { const U = ctx.api('ui'); cine = !!U.isCine(); if (vis.starts.length && U.bannerOn && U.bannerOn()) vis = { ...vis, quiet: true }; /* הכיתוב "המפתחות" עלה על "המשימה הושלמה" */ } catch { /* */ } if (cine && ((vis.pages && vis.pages.length) || (vis.sparks && vis.sparks.length))) vis = { ...vis, pages: [], sparks: [] }; /* דף יומן בוהק באמצע סצנה מושך את העין (m42) */ visRamps = vis.ramps.length; marks.update(vis, cp, frameT, !!ctx.api('render').isNight()); });
      const ms = performance.now() - t0;
      if (ms > markMax) markMax = ms;
      soft('ציור', () => frameJobs(real));
    },
    save: () => (eng ? { ...eng.save(), lic: lic.save(), desk: desk.save() } : pendingLoad || {}),
    load(s) {
      if (!s) return;
      if (eng) { eng.load(s); lic.load(s.lic, s); desk.load(s.desk); }
      else pendingLoad = s;
    },
    snapshot: () => (eng ? { ...eng.snapshot(), hints: hint ? hint.snapshot() : null, sparks: marks ? marks.sparks() : 0, markers: marks ? marks.count() : 0, ramps: visRamps, markMaxMs: Math.round(markMax * 10) / 10 } : { ready: false }),
    dispose() {
      worldDispose();
      if (lic && lic.center) lic.center.dispose();
      if (keyTarget) keyTarget.removeEventListener('keydown', onKey);
      if (marks) {
        if (addedTo) addedTo.remove(marks.root);
        marks.dispose();
      }
    },
    api: null,
  };
  // ה-api זמין מהרגע הראשון (בדיקת החוזה), והפונקציות האמיתיות נכנסות בסוף init
  const api = {};
  for (const n of ['list', 'available', 'active', 'start', 'advance', 'complete', 'fail', 'abort', 'trigger', 'register', 'isDone', 'progress', 'flag', 'setFlag', 'groupOpen', 'pickStory', 'jobs', 'startJob', 'brief']) {
    api[n] = () => (n === 'list' || n === 'available' || n === 'jobs' ? [] : n === 'progress' ? { chapter: 0, done: [], flags: {} } : n === 'active' || n === 'brief' ? null : false);
  }
  sys.api = api;
  return sys;
}

// לבדיקות ב-Node: הקוד הטהור
export { loadStory };
